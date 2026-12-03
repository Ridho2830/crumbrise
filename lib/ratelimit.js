const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 menit

export async function checkRateLimit(supabase, key, limit) {
  try {
    const { data, error } = await supabase
      .from('rate_limits')
      .select('fails, reset_at')
      .eq('key', key)
      .maybeSingle();

    if (error || !data) return { blocked: false, fails: 0 };

    const resetAt = new Date(data.reset_at).getTime();
    if (Number.isNaN(resetAt) || resetAt <= Date.now()) {
      return { blocked: false, fails: 0 };
    }
    return { blocked: data.fails >= limit, fails: data.fails };
  } catch (err) {
    console.warn('Rate limit check skipped:', err.message);
    return { blocked: false, fails: 0 };
  }
}

export async function recordRateLimitFailure(supabase, key, windowMs = DEFAULT_WINDOW_MS) {
  try {
    const now = Date.now();
    const { data } = await supabase
      .from('rate_limits')
      .select('fails, reset_at')
      .eq('key', key)
      .maybeSingle();

    const active = data && new Date(data.reset_at).getTime() > now;
    const nextFails = active ? Number(data.fails) + 1 : 1;
    const nextReset = active ? data.reset_at : new Date(now + windowMs).toISOString();

    await supabase
      .from('rate_limits')
      .upsert({ key, fails: nextFails, reset_at: nextReset }, { onConflict: 'key' });
  } catch (err) {
    console.warn('Rate limit record skipped:', err.message);
  }
}

export async function resetRateLimit(supabase, key) {
  try {
    await supabase.from('rate_limits').delete().eq('key', key);
  } catch (err) {
    console.warn('Rate limit reset skipped:', err.message);
  }
}
