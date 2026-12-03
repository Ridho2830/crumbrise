import { getUserSessionId } from './session.js';

export async function getCurrentUser(req, supabase) {
  const uid = getUserSessionId(req);
  if (!uid) return null;

  const { data, error } = await supabase
    .from('customers')
    .select('id, name, phone, address')
    .eq('id', uid)
    .maybeSingle();

  if (error) {
    throw error;
  }
  return data || null;
}
