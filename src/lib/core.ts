import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { Farm } from '../storage';

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase.auth.signInWithPassword({ email: email.trim(), password });
}

export async function signUp(email: string, password: string, fullName: string) {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: fullName.trim() } } });
}

export async function signOut() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function getMyFarm(user: User): Promise<Farm | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.from('memberships').select('farm:farms(id, name, type)').eq('user_id', user.id).eq('status', 'active').limit(1).maybeSingle();
  if (error) throw error;
  const farm = Array.isArray(data?.farm) ? data?.farm[0] : data?.farm;
  return farm ? { id: farm.id, name: farm.name, type: farm.type } as Farm : null;
}

export async function createFarmForUser(user: User, farm: Farm) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data: organisation, error: organisationError } = await supabase.from('organisations').insert({ name: farm.name, created_by: user.id }).select('id').single();
  if (organisationError) throw organisationError;
  const { data: createdFarm, error: farmError } = await supabase.from('farms').insert({ organisation_id: organisation.id, name: farm.name, type: farm.type, country_code: 'TZ', created_by: user.id }).select('id').single();
  if (farmError) throw farmError;
  const { error: membershipError } = await supabase.from('memberships').insert({ organisation_id: organisation.id, farm_id: createdFarm.id, user_id: user.id, role: 'owner', status: 'active' });
  if (membershipError) throw membershipError;
  return farm;
}
