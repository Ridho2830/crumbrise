import { getSupabase } from '../lib/supabase.js';
import {
  clearAdminSession,
  isAdminSession,
  setAdminSession,
} from '../lib/session.js';
import {
  checkRateLimit,
  recordRateLimitFailure,
  resetRateLimit,
} from '../lib/ratelimit.js';
import {
  adminPassword,
  adminUsesDefaultPassword,
  ConfigError,
  escapeLikePattern,
  getClientIp,
  getQuery,
  isSameOrigin,
  parseBody,
  quotePostgrestValue,
  sendJson,
  STATUSES,
  timingSafeEqualStr,
} from '../lib/helpers.js';

const ROBOTS_HEADER = { 'X-Robots-Tag': 'noindex, nofollow' };

export default async function handler(req, res) {
  try {
    if (req.method === 'POST' && !isSameOrigin(req)) {
      return sendJson(res, { error: 'Permintaan lintas origin tidak diizinkan.' }, 403, ROBOTS_HEADER);
    }
    const query = getQuery(req);
    const a = String(query.a || '');
    const isAdmin = isAdminSession(req);

    if (a === 'me') {
      return sendJson(
        res,
        {
          admin: isAdmin,
          defaultPassword: isAdmin && adminUsesDefaultPassword(),
          statuses: STATUSES,
        },
        200,
        ROBOTS_HEADER
      );
    }

    const supabase = getSupabase();

    if (a === 'login') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, {
          ...ROBOTS_HEADER,
          Allow: 'POST',
        });
      }

      const rlKey = `admin:${getClientIp(req)}`;
      const rl = await checkRateLimit(supabase, rlKey, 10);
      if (rl.blocked) {
        return sendJson(
          res,
          { error: 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi nanti.' },
          429,
          ROBOTS_HEADER
        );
      }

      const d = await parseBody(req);
      const pw = typeof d.password === 'string' ? d.password : '';
      if (!timingSafeEqualStr(adminPassword(), pw)) {
        await recordRateLimitFailure(supabase, rlKey);
        await new Promise((resolve) => setTimeout(resolve, 1000));
        return sendJson(res, { error: 'Kata sandi salah.' }, 401, ROBOTS_HEADER);
      }

      await resetRateLimit(supabase, rlKey);
      setAdminSession(req, res);
      return sendJson(
        res,
        {
          admin: true,
          defaultPassword: adminUsesDefaultPassword(),
          statuses: STATUSES,
        },
        200,
        ROBOTS_HEADER
      );
    }

    if (!isAdmin) {
      return sendJson(res, { error: 'Akses ditolak.' }, 401, ROBOTS_HEADER);
    }

    if (a === 'logout') {
      clearAdminSession(req, res);
      return sendJson(res, { ok: true }, 200, ROBOTS_HEADER);
    }

    if (a === 'orders') {
      const status = typeof query.status === 'string' ? query.status : '';
      const search = typeof query.q === 'string' ? query.q.trim() : '';

      let dbQuery = supabase
        .from('orders')
        .select(`
          id, user_id, guest_name, guest_phone, method, address, pickup, pay, note,
          total, delivery_fee, status, created,
          customer:customers ( name, phone ),
          items:order_items ( name, price, qty )
        `)
        .order('id', { ascending: false })
        .limit(200);

      if (status && STATUSES.includes(status)) {
        dbQuery = dbQuery.eq('status', status);
      }

      if (search !== '') {
        const pattern = `%${escapeLikePattern(search)}%`;
        const quotedPattern = quotePostgrestValue(pattern);

        // Cari customer yang cocok nama / nomor WA lebih dulu
        const { data: matchedCustomers, error: custErr } = await supabase
          .from('customers')
          .select('id')
          .or(`name.ilike.${quotedPattern},phone.ilike.${quotedPattern}`)
          .limit(200);

        if (custErr) throw custErr;

        const orFilters = [
          `guest_name.ilike.${quotedPattern}`,
          `guest_phone.ilike.${quotedPattern}`,
        ];

        if (/^\d+$/.test(search)) {
          orFilters.push(`id.eq.${Number(search)}`);
        }
        if (matchedCustomers && matchedCustomers.length > 0) {
          const ids = matchedCustomers.map((c) => Number(c.id)).filter(Number.isFinite);
          if (ids.length > 0) {
            orFilters.push(`user_id.in.(${ids.join(',')})`);
          }
        }

        dbQuery = dbQuery.or(orFilters.join(','));
      }

      const [{ data: rows, error: ordErr }, { data: statsRaw, error: statsErr }] = await Promise.all([
        dbQuery,
        supabase.rpc('get_admin_stats'),
      ]);

      if (ordErr) throw ordErr;
      if (statsErr) throw statsErr;

      const orders = (rows || []).map((r) => {
        const isGuest = r.user_id === null;
        return {
          id: r.id,
          user_id: r.user_id,
          guest_name: r.guest_name,
          guest_phone: r.guest_phone,
          method: r.method,
          address: r.address,
          pickup: r.pickup,
          pay: r.pay,
          note: r.note,
          total: r.total,
          delivery_fee: r.delivery_fee,
          status: r.status,
          created: r.created,
          items: r.items || [],
          is_guest: isGuest,
          who: isGuest ? r.guest_name : (r.customer?.name || ''),
          who_phone: isGuest ? r.guest_phone : (r.customer?.phone || ''),
        };
      });

      const s = Array.isArray(statsRaw) ? statsRaw[0] : statsRaw;
      const stats = {
        today_orders: Number(s?.today_orders || 0),
        today_revenue: Number(s?.today_revenue || 0),
        waiting: Number(s?.waiting || 0),
        active: Number(s?.active || 0),
        customers: Number(s?.customers || 0),
      };

      return sendJson(res, { orders, stats }, 200, ROBOTS_HEADER);
    }

    if (a === 'status') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, {
          ...ROBOTS_HEADER,
          Allow: 'POST',
        });
      }

      const d = await parseBody(req);
      const id = Number.parseInt(String(d.id || '0'), 10) || 0;
      const status = typeof d.status === 'string' ? d.status : '';
      if (!id || !STATUSES.includes(status)) {
        return sendJson(res, { error: 'Status tidak valid.' }, 422, ROBOTS_HEADER);
      }

      const { error: updErr } = await supabase
        .from('orders')
        .update({ status })
        .eq('id', id);

      if (updErr) throw updErr;

      return sendJson(res, { ok: true, id, status }, 200, ROBOTS_HEADER);
    }

    return sendJson(res, { error: 'Permintaan tidak dikenal.' }, 400, ROBOTS_HEADER);
  } catch (err) {
    console.error('Crumb Rise /api/admin failed:', err);
    const msg =
      err instanceof ConfigError
        ? err.message
        : 'Koneksi database admin bermasalah. Periksa konfigurasi Supabase.';
    return sendJson(res, { error: msg }, 500, ROBOTS_HEADER);
  }
}
