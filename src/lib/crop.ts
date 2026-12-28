import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Field = { id: string; name: string; area: number | null; area_unit: 'ha' | 'acre' | 'sqm' };
export type CropCycle = { id: string; field_id: string; crop_name: string; season_name: string | null; planted_on: string | null; status: 'planned' | 'active' | 'harvested' | 'closed' };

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

export async function listCropCycles(farmId: string): Promise<CropCycle[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('crop_cycles').select('id, field_id, crop_name, season_name, planted_on, status').eq('farm_id', farmId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as CropCycle[];
}

export async function createCropCycle(user: User, farmId: string, fieldId: string, cropName: string, seasonName: string, plantedOn: string): Promise<CropCycle> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from('crop_cycles').insert({ farm_id: farmId, field_id: fieldId, crop_name: cropName.trim(), season_name: seasonName.trim() || null, planted_on: plantedOn.trim() || null, status: 'planned', created_by: user.id }).select('id, field_id, crop_name, season_name, planted_on, status').single();
  if (error) throw error;
  return data as CropCycle;
}
