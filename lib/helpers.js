import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';

export const DELIVERY_FEE = 10000;

export const STATUSES = [
  'Menunggu konfirmasi',
  'Menunggu pembayaran QRIS',
  'Pembayaran diterima',
  'Sedang diproses',
  'Siap diambil',
  'Sedang diantar',
  'Selesai',
  'Dibatalkan',
];

export const ADMIN_DEFAULT_PASS = 'crumbrise-admin';

export class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

export function adminPassword() {
  const envPass = process.env.CRUMBRISE_ADMIN_PASS;
  return envPass && envPass.length > 0 ? envPass : ADMIN_DEFAULT_PASS;
}

export function adminUsesDefaultPassword() {
  return adminPassword() === ADMIN_DEFAULT_PASS;
}

export function sendJson(res, data, code = 200, extraHeaders = {}) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store, private');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(data));
}

export function isSameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  const host = req.headers?.['x-forwarded-host'] || req.headers?.host;
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() === String(host).split(',')[0].trim().toLowerCase();
  } catch {
    return false;
  }
}

export function getQuery(req) {
  if (req.query && typeof req.query === 'object') {
    return req.query;
  }
  const url = new URL(req.url || '/', 'http://localhost');
  return Object.fromEntries(url.searchParams.entries());
}

export async function parseBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return req.body;
    }
    try {
      const parsed = JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  if (!chunks.length) return {};
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function normalizePhone(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  let digits = String(value).replace(/\D/g, '');
  if (digits.startsWith('0')) {
    digits = '62' + digits.slice(1);
  }
  return digits.startsWith('62') && digits.length >= 10 && digits.length <= 15 ? digits : null;
}

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export function timingSafeEqualStr(a, b) {
  const digestA = crypto.createHash('sha256').update(String(a)).digest();
  const digestB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string' || !storedHash) {
    return false;
  }
  // Kompatibel juga dengan hash bcrypt bawaan PHP ($2y$)
  const normalizedHash = storedHash.replace(/^\$2y\$/, '$2a$');
  return bcrypt.compare(password, normalizedHash);
}

export function truncate(str, maxLen) {
  return Array.from(String(str)).slice(0, maxLen).join('');
}

export function escapeLikePattern(str) {
  return String(str).replace(/[\\%_]/g, (ch) => '\\' + ch);
}

export function quotePostgrestValue(str) {
  return `"${String(str).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}
