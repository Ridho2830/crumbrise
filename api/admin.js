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
  truncate,
} from '../lib/helpers.js';

const ROBOTS_HEADER = { 'X-Robots-Tag': 'noindex, nofollow' };

function sanitizeImagePath(raw) {
  const s = typeof raw === 'string' ? raw.trim() : '';
  if (!s) return '';
  if (/^(img\/|\/img\/|https?:\/\/)/i.test(s)) return truncate(s, 255);
  return '';
}

function isMissingStockErr(err) {
  return err?.code === '42703' || err?.code === 'PGRST204';
}

function parseNonNegInt(val, max = 10000000) {
  if (val === '' || val === null || val === undefined) return null;
  const n = Number(val);
  if (!Number.isInteger(n) || n < 0 || n > max) return null;
  return n;
}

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

      const { error: rpcErr } = await supabase.rpc('update_order_status', {
        p_order_id: id,
        p_new_status: status,
      });

      if (rpcErr) {
        const msg = String(rpcErr.message || '');
        if (msg.includes('OUT_OF_STOCK:')) {
          const clean = msg.split('OUT_OF_STOCK:').slice(1).join('OUT_OF_STOCK:').trim();
          return sendJson(res, { error: clean }, 409, ROBOTS_HEADER);
        }
        if (msg.includes('ORDER_NOT_FOUND:')) {
          return sendJson(res, { error: 'Pesanan tidak ditemukan.' }, 404, ROBOTS_HEADER);
        }
        // Fallback jika RPC update_order_status belum dimigrasi
        if (rpcErr.code === 'PGRST202' || rpcErr.code === '42883') {
          const { error: updErr } = await supabase
            .from('orders')
            .update({ status })
            .eq('id', id);
          if (updErr) throw updErr;
        } else {
          throw rpcErr;
        }
      }

      return sendJson(res, { ok: true, id, status }, 200, ROBOTS_HEADER);
    }

    if (a === 'products') {
      let { data, error } = await supabase
        .from('products')
        .select('id, name, cat, tag, descr, price, stock, emoji, img')
        .order('id', { ascending: true });

      let needsStockMigration = false;
      if (isMissingStockErr(error)) {
        needsStockMigration = true;
        const fb = await supabase
          .from('products')
          .select('id, name, cat, tag, descr, price, emoji, img')
          .order('id', { ascending: true });
        if (fb.error) throw fb.error;
        data = (fb.data || []).map((p) => ({ ...p, stock: 20 }));
        error = null;
      }
      if (error) throw error;

      const products = (data || []).map((p) => ({
        ...p,
        price: Number(p.price) || 0,
        stock: Number.isFinite(Number(p.stock)) ? Math.max(0, Number(p.stock)) : 0,
      }));
      return sendJson(res, { products, needsStockMigration }, 200, ROBOTS_HEADER);
    }

    if (a === 'product-create') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, { ...ROBOTS_HEADER, Allow: 'POST' });
      }
      const d = await parseBody(req);
      const name = truncate(typeof d.name === 'string' ? d.name.trim() : '', 100);
      const cat = truncate(typeof d.cat === 'string' ? d.cat.trim() : '', 60);
      const tag = truncate(typeof d.tag === 'string' ? d.tag.trim() : '', 80) || 'Menu baru';
      const descr = truncate(typeof d.descr === 'string' ? d.descr.trim() : '', 500);
      const price = parseNonNegInt(d.price, 10000000);
      const stock = parseNonNegInt(d.stock ?? 0, 99999);
      const img = sanitizeImagePath(d.img);
      const emoji = truncate(typeof d.emoji === 'string' ? d.emoji.trim() : '', 16);

      if (Array.from(name).length < 2) return sendJson(res, { error: 'Nama produk minimal 2 karakter.' }, 422, ROBOTS_HEADER);
      if (!cat) return sendJson(res, { error: 'Kategori produk wajib diisi.' }, 422, ROBOTS_HEADER);
      if (!descr) return sendJson(res, { error: 'Deskripsi singkat produk wajib diisi.' }, 422, ROBOTS_HEADER);
      if (price === null) return sendJson(res, { error: 'Harga harus berupa bilangan bulat >= 0.' }, 422, ROBOTS_HEADER);
      if (stock === null) return sendJson(res, { error: 'Stok harus berupa bilangan bulat 0 - 99999.' }, 422, ROBOTS_HEADER);
      if (d.img && typeof d.img === 'string' && d.img.trim() && !img) {
        return sendJson(res, { error: 'Path gambar harus diawali img/, /img/, atau https://.' }, 422, ROBOTS_HEADER);
      }

      const { data: existingIds, error: idErr } = await supabase.from('products').select('id');
      if (idErr) throw idErr;
      const used = new Set((existingIds || []).map((r) => r.id));
      let nextNum = (existingIds || []).length + 1;
      let newId = `p${nextNum}`;
      while (used.has(newId)) {
        nextNum += 1;
        newId = `p${nextNum}`;
      }

      const { data: created, error: insErr } = await supabase
        .from('products')
        .insert({ id: newId, name, cat, tag, descr, price, stock, emoji, img })
        .select('id, name, cat, tag, descr, price, stock, emoji, img')
        .single();

      if (insErr) {
        if (isMissingStockErr(insErr)) {
          return sendJson(res, { error: 'Kolom stock belum ada di Supabase. Jalankan supabase/migration_stock.sql dulu.' }, 500, ROBOTS_HEADER);
        }
        throw insErr;
      }

      return sendJson(res, { product: created }, 201, ROBOTS_HEADER);
    }

    if (a === 'product-update') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, { ...ROBOTS_HEADER, Allow: 'POST' });
      }
      const d = await parseBody(req);
      const id = typeof d.id === 'string' ? d.id.trim() : '';
      if (!id || !/^[a-z0-9_-]{1,40}$/i.test(id)) {
        return sendJson(res, { error: 'ID produk tidak valid.' }, 422, ROBOTS_HEADER);
      }

      const name = truncate(typeof d.name === 'string' ? d.name.trim() : '', 100);
      const cat = truncate(typeof d.cat === 'string' ? d.cat.trim() : '', 60);
      const tag = truncate(typeof d.tag === 'string' ? d.tag.trim() : '', 80) || 'Menu';
      const descr = truncate(typeof d.descr === 'string' ? d.descr.trim() : '', 500);
      const price = parseNonNegInt(d.price, 10000000);
      const stock = parseNonNegInt(d.stock, 99999);
      const img = sanitizeImagePath(d.img);

      if (Array.from(name).length < 2) return sendJson(res, { error: 'Nama produk minimal 2 karakter.' }, 422, ROBOTS_HEADER);
      if (!cat) return sendJson(res, { error: 'Kategori produk wajib diisi.' }, 422, ROBOTS_HEADER);
      if (!descr) return sendJson(res, { error: 'Deskripsi produk wajib diisi.' }, 422, ROBOTS_HEADER);
      if (price === null) return sendJson(res, { error: 'Harga tidak valid.' }, 422, ROBOTS_HEADER);
      if (stock === null) return sendJson(res, { error: 'Stok harus bilangan bulat 0 - 99999.' }, 422, ROBOTS_HEADER);
      if (d.img && typeof d.img === 'string' && d.img.trim() && !img) {
        return sendJson(res, { error: 'Path gambar harus diawali img/, /img/, atau https://.' }, 422, ROBOTS_HEADER);
      }

      const { data: updated, error: updErr } = await supabase
        .from('products')
        .update({ name, cat, tag, descr, price, stock, img })
        .eq('id', id)
        .select('id, name, cat, tag, descr, price, stock, emoji, img')
        .maybeSingle();

      if (updErr) {
        if (isMissingStockErr(updErr)) {
          return sendJson(res, { error: 'Kolom stock belum ada di Supabase. Jalankan supabase/migration_stock.sql dulu.' }, 500, ROBOTS_HEADER);
        }
        throw updErr;
      }
      if (!updated) return sendJson(res, { error: 'Produk tidak ditemukan.' }, 404, ROBOTS_HEADER);

      return sendJson(res, { product: updated }, 200, ROBOTS_HEADER);
    }

    if (a === 'product-stock') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, { ...ROBOTS_HEADER, Allow: 'POST' });
      }
      const d = await parseBody(req);
      const id = typeof d.id === 'string' ? d.id.trim() : '';
      if (!id || !/^[a-z0-9_-]{1,40}$/i.test(id)) {
        return sendJson(res, { error: 'ID produk tidak valid.' }, 422, ROBOTS_HEADER);
      }

      let nextStock = null;
      if (d.stock !== undefined) {
        nextStock = parseNonNegInt(d.stock, 99999);
        if (nextStock === null) {
          return sendJson(res, { error: 'Stok harus bilangan bulat 0 - 99999.' }, 422, ROBOTS_HEADER);
        }
      } else if (d.delta !== undefined) {
        const delta = Number(d.delta);
        if (!Number.isInteger(delta) || delta < -9999 || delta > 9999) {
          return sendJson(res, { error: 'Perubahan stok tidak valid.' }, 422, ROBOTS_HEADER);
        }
        const { data: cur, error: curErr } = await supabase
          .from('products')
          .select('stock')
          .eq('id', id)
          .maybeSingle();
        if (curErr) {
          if (isMissingStockErr(curErr)) {
            return sendJson(res, { error: 'Kolom stock belum ada di Supabase. Jalankan supabase/migration_stock.sql dulu.' }, 500, ROBOTS_HEADER);
          }
          throw curErr;
        }
        if (!cur) return sendJson(res, { error: 'Produk tidak ditemukan.' }, 404, ROBOTS_HEADER);
        nextStock = Math.max(0, Math.min(99999, (Number(cur.stock) || 0) + delta));
      } else {
        return sendJson(res, { error: 'Masukkan nilai stok atau perubahan stok.' }, 422, ROBOTS_HEADER);
      }

      const { data: updated, error: updErr } = await supabase
        .from('products')
        .update({ stock: nextStock })
        .eq('id', id)
        .select('id, name, cat, tag, descr, price, stock, emoji, img')
        .maybeSingle();

      if (updErr) {
        if (isMissingStockErr(updErr)) {
          return sendJson(res, { error: 'Kolom stock belum ada di Supabase. Jalankan supabase/migration_stock.sql dulu.' }, 500, ROBOTS_HEADER);
        }
        throw updErr;
      }
      if (!updated) return sendJson(res, { error: 'Produk tidak ditemukan.' }, 404, ROBOTS_HEADER);

      return sendJson(res, { product: updated }, 200, ROBOTS_HEADER);
    }

    if (a === 'product-delete') {
      if (req.method !== 'POST') {
        return sendJson(res, { error: 'Metode tidak diizinkan.' }, 405, { ...ROBOTS_HEADER, Allow: 'POST' });
      }
      const d = await parseBody(req);
      const id = typeof d.id === 'string' ? d.id.trim() : '';
      if (!id || !/^[a-z0-9_-]{1,40}$/i.test(id)) {
        return sendJson(res, { error: 'ID produk tidak valid.' }, 422, ROBOTS_HEADER);
      }

      const { error: delErr } = await supabase.from('products').delete().eq('id', id);
      if (delErr) throw delErr;

      return sendJson(res, { ok: true, id }, 200, ROBOTS_HEADER);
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
