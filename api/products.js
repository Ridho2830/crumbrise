import { getSupabase } from '../lib/supabase.js';
import { ConfigError, DELIVERY_FEE, sendJson } from '../lib/helpers.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, { error: 'Metode permintaan tidak diizinkan.' }, 405, { Allow: 'GET' });
  }

  try {
    const supabase = getSupabase();
    const { data, error } = await supabase
      .from('products')
      .select('id, name, cat, tag, descr, price, emoji, img')
      .order('id', { ascending: true });

    if (error) throw error;

    return sendJson(
      res,
      {
        products: data || [],
        deliveryFee: DELIVERY_FEE,
      },
      200,
      { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' }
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
