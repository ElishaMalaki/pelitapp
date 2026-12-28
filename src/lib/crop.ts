import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Field = { id: string; name: string; area: number | null; area_unit: 'ha' | 'acre' | 'sqm' };

export async function listFields(farmId: string): Promise<Field[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('fields').select('id, name, area, area_unit').eq('farm_id', farmId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Field[];
}

export async function createField(user: User, farmId: string, name: string, area: string, areaUnit: Field['area_unit']): Promise<Field> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedArea = area.trim() ? Number(area) : null;
  if (parsedArea !== null && (!Number.isFinite(parsedArea) || parsedArea <= 0)) throw new Error('Area must be a positive number.');
  const { data, error } = await supabase.from('fields').insert({ farm_id: farmId, name: name.trim(), area: parsedArea, area_unit: areaUnit, created_by: user.id }).select('id, name, area, area_unit').single();
  if (error) throw error;
  return data as Field;
}
