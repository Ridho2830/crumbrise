import { getSupabase } from '../lib/supabase.js';
import { getCurrentUser } from '../lib/user.js';
import {
  checkRateLimit,
  recordRateLimitFailure,
  resetRateLimit,
} from '../lib/ratelimit.js';
import {
  ConfigError,
  DELIVERY_FEE,
  getClientIp,
  getQuery,
  isSameOrigin,
  normalizePhone,
  parseBody,
  sendJson,
  truncate,
} from '../lib/helpers.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'POST' && !isSameOrigin(req)) {
      return sendJson(res, { error: 'Permintaan lintas origin tidak diizinkan.' }, 403);
    }
    const supabase = getSupabase();
    const query = getQuery(req);
    const u = await getCurrentUser(req, supabase);

    // 1. Lacak pesanan tanpa login (GET /api/order?a=track&id=...&phone=...)
    if (req.method === 'GET' && String(query.a || '') === 'track') {
      const rlKey = `track:${getClientIp(req)}`;
      const rl = await checkRateLimit(supabase, rlKey, 8);
      if (rl.blocked) {
        return sendJson(
          res,
          { error: 'Terlalu banyak percobaan. Coba lagi nanti atau hubungi kami lewat WhatsApp.' },
          429
        );
      }

      const id = Number.parseInt(String(query.id || '0'), 10) || 0;
      const ph = normalizePhone(query.phone ?? '');

      if (!id || !ph) {
        await recordRateLimitFailure(supabase, rlKey);
        return sendJson(
          res,
          { error: 'Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor WhatsApp yang dipakai saat memesan.' },
          404
        );
      }

      const { data: o, error } = await supabase
        .from('orders')
        .select(`
          id, method, address, pickup, pay, note, total, delivery_fee, status, created,
          guest_name, guest_phone,
          customer:customers ( name, phone ),
          items:order_items ( name, price, qty )
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;

      const who = (o?.guest_name && o.guest_name.trim()) || o?.customer?.name || '';
      const whoPhone = o?.customer?.phone || (o?.guest_phone && o.guest_phone.trim()) || '';

      if (!o || whoPhone !== ph) {
        await recordRateLimitFailure(supabase, rlKey);
        return sendJson(
          res,
          { error: 'Pesanan tidak ditemukan. Periksa nomor pesanan dan nomor WhatsApp yang dipakai saat memesan.' },
          404
        );
      }

      await resetRateLimit(supabase, rlKey);
      return sendJson(res, {
        order: {
          id: o.id,
          method: o.method,
          address: o.address,
          pickup: o.pickup,
          pay: o.pay,
          note: o.note,
          total: o.total,
          delivery_fee: o.delivery_fee,
          status: o.status,
          created: o.created,
          who,
          items: o.items || [],
        },
      });
    }

    // 2. Riwayat pesanan pelanggan login (GET /api/order)
    if (req.method === 'GET') {
      if (!u) {
        return sendJson(res, { error: 'Silakan masuk untuk melihat riwayat pesanan.' }, 401);
      }

      const { data: rows, error } = await supabase
        .from('orders')
        .select(`
          id, user_id, guest_name, guest_phone, method, address, pickup, pay, note,
          total, delivery_fee, status, created,
          items:order_items ( name, price, qty )
        `)
        .eq('user_id', u.id)
        .order('id', { ascending: false })
        .limit(30);

      if (error) throw error;

      const orders = (rows || []).map((r) => ({ ...r, items: r.items || [] }));
      return sendJson(res, { orders });
    }

    if (req.method !== 'POST') {
      return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'GET, POST' });
    }

    // 3. Buat pesanan baru (POST /api/order)
    const d = await parseBody(req);

    let guestName = '';
    let guestPhone = '';
    if (!u) {
      guestName = typeof d.guest_name === 'string' ? d.guest_name.trim() : '';
      guestPhone = normalizePhone(d.guest_phone ?? '');
      if (Array.from(guestName).length < 2) {
        return sendJson(res, { error: 'Isi nama kamu dulu (minimal 2 huruf).' }, 422);
      }
      if (!guestPhone) {
        return sendJson(res, { error: 'Nomor WhatsApp belum benar. Contoh: 0812 3456 7890' }, 422);
      }
      guestName = truncate(guestName, 60);
    }

    const method = d.method === 'ambil' || d.method === 'antar' ? d.method : null;
    const pay = d.pay === 'qris' || d.pay === 'cash' ? d.pay : null;
    let addr = typeof d.address === 'string' ? d.address.trim() : '';
    if (method === 'antar' && addr === '' && u && typeof u.address === 'string' && u.address.trim() !== '') {
      addr = u.address.trim();
    }

    if (!method || !pay) {
      return sendJson(res, { error: 'Pilih cara menerima pesanan dan cara bayar dulu.' }, 422);
    }
    if (method === 'antar' && Array.from(addr).length < 10) {
      return sendJson(
        res,
        { error: 'Alamat antar belum lengkap. Tulis nama jalan, nomor rumah, dan patokan.' },
        422
      );
    }
    if (method === 'antar' && d.delivery_area !== 'mataram') {
      return sendJson(
        res,
        { error: 'Ongkir Rp10.000 berlaku untuk wilayah Kota Mataram. Jika berada di luar Mataram, hubungi admin dulu.' },
        422
      );
    }

    const items = d.items;
    if (!Array.isArray(items) || items.length === 0) {
      return sendJson(res, { error: 'Keranjang masih kosong.' }, 422);
    }

    const requested = new Map();
    for (const item of items) {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !item.id || item.qty === undefined) {
        return sendJson(res, { error: 'Rincian keranjang tidak valid. Muat ulang halaman dan coba lagi.' }, 422);
      }
      const rawQty = item.qty;
      const validInt =
        (typeof rawQty === 'number' && Number.isInteger(rawQty)) ||
        (typeof rawQty === 'string' && /^\d+$/.test(rawQty));
      if (!validInt) {
        return sendJson(res, { error: 'Jumlah produk harus berupa bilangan bulat.' }, 422);
      }
      const quantity = Number(rawQty);
      if (quantity < 1 || quantity > 50) {
        return sendJson(res, { error: 'Jumlah produk harus antara 1 dan 50.' }, 422);
      }
      const nextTotalQty = (requested.get(item.id) || 0) + quantity;
      if (nextTotalQty > 50) {
        return sendJson(res, { error: 'Jumlah produk maksimal 50 per jenis.' }, 422);
      }
      requested.set(item.id, nextTotalQty);
    }

    const productIds = Array.from(requested.keys());
    let { data: productRows, error: prodErr } = await supabase
      .from('products')
      .select('id, name, price, stock')
      .in('id', productIds);

    let hasStockCol = true;
    if (prodErr && prodErr.code === '42703') {
      hasStockCol = false;
      const fb = await supabase
        .from('products')
        .select('id, name, price')
        .in('id', productIds);
      productRows = fb.data;
      prodErr = fb.error;
    }

    if (prodErr) throw prodErr;

    const productMap = new Map((productRows || []).map((p) => [p.id, p]));
    const orderItems = [];
    let subtotal = 0;

    for (const [productId, quantity] of requested.entries()) {
      const p = productMap.get(productId);
      if (!p) {
        return sendJson(
          res,
          { error: 'Ada produk yang sudah tidak tersedia. Perbarui keranjang dan coba lagi.', code: 'INSUFFICIENT_STOCK' },
          409
        );
      }
      if (hasStockCol) {
        const available = Number(p.stock) || 0;
        if (available <= 0) {
          return sendJson(
            res,
            { error: `Stok ${p.name} sedang habis.`, code: 'INSUFFICIENT_STOCK' },
            409
          );
        }
        if (available < quantity) {
          return sendJson(
            res,
            {
              error: `Stok ${p.name} tinggal ${available} (kamu memesan ${quantity}).`,
              code: 'INSUFFICIENT_STOCK',
            },
            409
          );
        }
      }
      orderItems.push({
        product_id: p.id,
        name: p.name,
        price: Number(p.price),
        qty: quantity,
      });
      subtotal += Number(p.price) * quantity;
    }

    const deliveryFee = method === 'antar' ? DELIVERY_FEE : 0;
    const total = subtotal + deliveryFee;
    const status = pay === 'qris' ? 'Menunggu pembayaran QRIS' : 'Menunggu konfirmasi';
    const pickup = truncate(typeof d.pickup === 'string' ? d.pickup.trim() : '', 40);
    const note = truncate(typeof d.note === 'string' ? d.note.trim() : '', 200);
    const finalAddress = method === 'antar' ? truncate(addr, 300) : '';
    const saveAddress = Boolean(u && method === 'antar' && d.save_address);

    const { data: orderId, error: rpcErr } = await supabase.rpc('create_order', {
      p_user_id: u ? u.id : null,
      p_guest_name: guestName,
      p_guest_phone: guestPhone,
      p_method: method,
      p_address: finalAddress,
      p_pickup: pickup,
      p_pay: pay,
      p_note: note,
      p_total: total,
      p_delivery_fee: deliveryFee,
      p_status: status,
      p_items: orderItems,
      p_save_address: saveAddress,
    });

    if (rpcErr) {
      const msg = String(rpcErr.message || '');
      if (msg.includes('OUT_OF_STOCK:')) {
        const clean = msg.split('OUT_OF_STOCK:').slice(1).join('OUT_OF_STOCK:').trim();
        return sendJson(
          res,
          { error: clean || 'Stok produk tidak mencukupi. Periksa kembali keranjangmu.', code: 'INSUFFICIENT_STOCK' },
          409
        );
      }
      console.error('Crumb Rise order creation RPC failed:', rpcErr);
      return sendJson(
        res,
        { error: 'Pesanan belum tersimpan karena masalah database. Coba lagi atau hubungi toko.' },
        500
      );
    }

    return sendJson(res, {
      id: Number(orderId),
      subtotal,
      deliveryFee,
      total,
      name: u ? u.name : guestName,
      phone: u ? u.phone : guestPhone,
      guest: !u,
    });
  } catch (err) {
    console.error('Crumb Rise /api/order failed:', err);
    const msg =
      err instanceof ConfigError
        ? err.message
        : 'Pesanan belum dapat diproses karena masalah server. Coba lagi atau hubungi toko.';
    return sendJson(res, { error: msg }, 500);
  }
}
