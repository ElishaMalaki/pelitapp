import { supabase } from './supabase';

export type TeamMember = { user_id: string; full_name: string | null; role: 'owner' | 'manager' | 'worker' | 'adviser'; status: 'active' | 'invited' | 'suspended' };

export async function listTeamMembers(farmId: string): Promise<TeamMember[]> {
  if (!supabase) return [];
  const { data: memberships, error: membershipError } = await supabase.from('memberships').select('user_id, role, status').eq('farm_id', farmId).order('created_at');
  if (membershipError) throw membershipError;
  const rows = memberships ?? [];
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.user_id);
  const { data: profiles, error: profileError } = await supabase.from('profiles').select('id, full_name').in('id', ids);
  if (profileError) throw profileError;
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name]));
  return rows.map((row) => ({ user_id: row.user_id, full_name: names.get(row.user_id) ?? null, role: row.role, status: row.status })) as TeamMember[];
}
