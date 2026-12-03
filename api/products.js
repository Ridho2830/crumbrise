import { getSupabase } from '../lib/supabase.js';
import { ConfigError, DELIVERY_FEE, sendJson } from '../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'GET' });
  }

  try {
    const supabase = getSupabase();
    let { data, error } = await supabase
      .from('products')
      .select('id, name, cat, tag, descr, price, stock, emoji, img')
      .order('id', { ascending: true });

    // Fallback aman jika kolom stock belum dimigrasi di Supabase
    if (error && error.code === '42703') {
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

    return sendJson(
      res,
      {
        products,
        deliveryFee: DELIVERY_FEE,
      },
      200,
      { 'Cache-Control': 'no-store, max-age=0' }
    );
  } catch (err) {
    console.error('Crumb Rise /api/products failed:', err);
    const msg =
      err instanceof ConfigError
        ? err.message
        : 'Gagal memuat daftar produk dari Supabase. Pastikan tabel sudah dibuat lewat supabase/schema.sql.';
    return sendJson(res, { error: msg }, 500);
  }
}
