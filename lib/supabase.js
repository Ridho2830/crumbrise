import { createClient } from '@supabase/supabase-js';
import { ConfigError } from './helpers.js';

let cachedClient = null;

export function getSupabase() {
  if (cachedClient) return cachedClient;

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey =
    process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new ConfigError(
      'Konfigurasi Supabase belum lengkap. Pastikan SUPABASE_URL (atau NEXT_PUBLIC_SUPABASE_URL) dan SUPABASE_SECRET_KEY (atau SUPABASE_SERVICE_ROLE_KEY) sudah diisi di Environment Variables.'
    );
  }

  cachedClient = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}
