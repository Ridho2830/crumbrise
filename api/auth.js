import { getSupabase } from '../lib/supabase.js';
import { getCurrentUser } from '../lib/user.js';
import { clearUserSession, setUserSession } from '../lib/session.js';
import {
  ConfigError,
  getQuery,
  hashPassword,
  isSameOrigin,
  normalizePhone,
  parseBody,
  sendJson,
  truncate,
  verifyPassword,
} from '../lib/helpers.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'POST' && !isSameOrigin(req)) {
      return sendJson(res, { error: 'Permintaan lintas origin tidak diizinkan.' }, 403);
    }
    const supabase = getSupabase();
    const query = getQuery(req);
    const a = String(query.a || '');

    if (a === 'me') {
      if (req.method !== 'GET') {
        return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'GET' });
      }
      const user = await getCurrentUser(req, supabase);
      return sendJson(res, { user });
    }

    if (a === 'logout') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'POST' });
      }
      clearUserSession(req, res);
      return sendJson(res, { ok: true });
    }

    if (a === 'register' || a === 'login' || a === 'profile') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'POST' });
      }
      const d = await parseBody(req);

      if (a === 'register') {
        const name = typeof d.name === 'string' ? d.name.trim() : '';
        const phone = normalizePhone(d.phone ?? '');
        const pw = typeof d.password === 'string' ? d.password : '';
        const pwBytes = Buffer.byteLength(pw, 'utf8');

        if (Array.from(name).length < 2) {
          return sendJson(res, { error: 'Isi nama minimal 2 huruf.' }, 422);
        }
        if (!phone) {
          return sendJson(res, { error: 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890' }, 422);
        }
        if (pwBytes < 6 || pwBytes > 72) {
          return sendJson(res, { error: 'Password harus minimal 6 karakter dan maksimal 72 byte.' }, 422);
        }

        const { data: existing, error: checkErr } = await supabase
          .from('customers')
          .select('id')
          .eq('phone', phone)
          .maybeSingle();

        if (checkErr) throw checkErr;
        if (existing) {
          return sendJson(res, { error: 'Nomor ini sudah terdaftar. Silakan masuk.' }, 409);
        }

        const address = typeof d.address === 'string' ? truncate(d.address.trim(), 300) : '';
        const passHash = await hashPassword(pw);

        const { data: created, error: insErr } = await supabase
          .from('customers')
          .insert({
            name: truncate(name, 60),
            phone,
            address,
            pass: passHash,
          })
          .select('id, name, phone, address')
          .single();

        if (insErr) {
          if (insErr.code === '23505') {
            return sendJson(res, { error: 'Nomor ini sudah terdaftar. Silakan masuk.' }, 409);
          }
          throw insErr;
        }

        setUserSession(req, res, created.id);
        return sendJson(res, { user: created });
      }

      if (a === 'profile') {
        const u = await getCurrentUser(req, supabase);
        if (!u) {
          return sendJson(res, { error: 'Silakan masuk dulu.' }, 401);
        }
        const name = typeof d.name === 'string' ? d.name.trim() : '';
        const address = typeof d.address === 'string' ? truncate(d.address.trim(), 300) : '';
        if (Array.from(name).length < 2) {
          return sendJson(res, { error: 'Isi nama minimal 2 huruf.' }, 422);
        }

        const { data: updated, error: updErr } = await supabase
          .from('customers')
          .update({ name: truncate(name, 60), address })
          .eq('id', u.id)
          .select('id, name, phone, address')
          .single();

        if (updErr) throw updErr;
        return sendJson(res, { user: updated });
      }

      if (a === 'login') {
        const phone = normalizePhone(d.phone ?? '');
        const pw = typeof d.password === 'string' ? d.password : '';

        if (!phone) {
          return sendJson(res, { error: 'Nomor atau password salah. Coba periksa lagi.' }, 401);
        }

        const { data: u, error: fetchErr } = await supabase
          .from('customers')
          .select('id, name, phone, address, pass')
          .eq('phone', phone)
          .maybeSingle();

        if (fetchErr) throw fetchErr;

        const valid = u ? await verifyPassword(pw, u.pass) : false;
        if (!u || !valid) {
          return sendJson(res, { error: 'Nomor atau password salah. Coba periksa lagi.' }, 401);
        }

        setUserSession(req, res, u.id);
        return sendJson(res, {
          user: { id: u.id, name: u.name, phone: u.phone, address: u.address },
        });
      }
    }

    return sendJson(res, { error: 'Permintaan tidak dikenal.' }, 400);
  } catch (err) {
    console.error('Crumb Rise /api/auth failed:', err);
    const msg =
      err instanceof ConfigError
        ? err.message
        : 'Koneksi database belum siap. Periksa konfigurasi Supabase.';
    return sendJson(res, { error: msg }, 500);
  }
}
