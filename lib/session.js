import crypto from 'node:crypto';
import { ConfigError } from './helpers.js';

const USER_COOKIE = 'cr_session';
const ADMIN_COOKIE = 'cr_admin';
const USER_TTL_SEC = 60 * 60 * 24 * 7; // 7 hari
const ADMIN_TTL_SEC = 60 * 60 * 12; // 12 jam

function getSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 16) return secret;

  const isProd = process.env.VERCEL === '1' || process.env.NODE_ENV === 'production';
  if (isProd) {
    throw new ConfigError(
      'SESSION_SECRET belum diatur (minimal 16 karakter). Atur di Vercel Environment Variables.'
    );
  }
  return 'crumbrise-local-dev-secret-change-in-prod';
}

function isSecureRequest(req) {
  if (process.env.VERCEL === '1') return true;
  const proto = req.headers['x-forwarded-proto'];
  return typeof proto === 'string' && proto.split(',')[0].trim() === 'https';
}

function signToken(payload) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const dot = token.indexOf('.');
  if (dot <= 0) return null;
  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  const expected = crypto.createHmac('sha256', getSecret()).update(encoded).digest();
  const actual = Buffer.from(sig, 'base64url');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload || typeof payload !== 'object') return null;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (typeof header !== 'string' || !header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function appendCookie(res, cookieStr) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieStr);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieStr]);
  } else {
    res.setHeader('Set-Cookie', [existing, cookieStr]);
  }
}

function buildCookie(name, value, maxAge, secure) {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function setUserSession(req, res, uid) {
  const token = signToken({
    uid: Number(uid),
    exp: Date.now() + USER_TTL_SEC * 1000,
  });
  appendCookie(res, buildCookie(USER_COOKIE, token, USER_TTL_SEC, isSecureRequest(req)));
}

export function clearUserSession(req, res) {
  appendCookie(res, buildCookie(USER_COOKIE, '', 0, isSecureRequest(req)));
}

export function getUserSessionId(req) {
  const cookies = parseCookies(req);
  const payload = verifyToken(cookies[USER_COOKIE]);
  if (!payload || !Number.isInteger(payload.uid) || payload.uid <= 0) return null;
  return payload.uid;
}

export function setAdminSession(req, res) {
  const token = signToken({
    admin: true,
    exp: Date.now() + ADMIN_TTL_SEC * 1000,
  });
  appendCookie(res, buildCookie(ADMIN_COOKIE, token, ADMIN_TTL_SEC, isSecureRequest(req)));
}

export function clearAdminSession(req, res) {
  appendCookie(res, buildCookie(ADMIN_COOKIE, '', 0, isSecureRequest(req)));
}

export function isAdminSession(req) {
  const cookies = parseCookies(req);
  const payload = verifyToken(cookies[ADMIN_COOKIE]);
  return Boolean(payload && payload.admin === true);
}
