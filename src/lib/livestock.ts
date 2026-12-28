import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type Animal = { id: string; record_type: 'individual' | 'group'; species_name: string; identifier: string | null; sex: 'female' | 'male' | 'unknown' | null; status: 'active' | 'sold' | 'deceased' | 'transferred'; quantity: number; acquired_on: string | null; notes: string | null };
export type AnimalEvent = { id: string; animal_id: string; event_type: 'health' | 'weight' | 'breeding' | 'lifecycle' | 'other'; event_date: string; weight: number | null; weight_unit: 'kg' | 'lb' | null; notes: string | null };

export async function listAnimals(farmId: string): Promise<Animal[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('livestock_animals').select('id, record_type, species_name, identifier, sex, status, quantity, acquired_on, notes').eq('farm_id', farmId).order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Animal[];
}

export async function createAnimal(user: User, farmId: string, recordType: Animal['record_type'], speciesName: string, identifier: string, sex: NonNullable<Animal['sex']>, quantity: string, acquiredOn: string, notes: string): Promise<Animal> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedQuantity = Number(quantity || '1');
  if (!Number.isInteger(parsedQuantity) || parsedQuantity <= 0) throw new Error('Quantity must be a positive whole number.');
  const { data, error } = await supabase.from('livestock_animals').insert({ farm_id: farmId, record_type: recordType, species_name: speciesName.trim(), identifier: identifier.trim() || null, sex, quantity: parsedQuantity, acquired_on: acquiredOn.trim() || null, notes: notes.trim() || null, created_by: user.id }).select('id, record_type, species_name, identifier, sex, status, quantity, acquired_on, notes').single();
  if (error) throw error;
  return data as Animal;
}

export async function listAnimalEvents(farmId: string): Promise<AnimalEvent[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('livestock_events').select('id, animal_id, event_type, event_date, weight, weight_unit, notes').eq('farm_id', farmId).order('event_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as AnimalEvent[];
}

export async function createAnimalEvent(user: User, farmId: string, animalId: string, eventType: AnimalEvent['event_type'], eventDate: string, weight: string, weightUnit: NonNullable<AnimalEvent['weight_unit']>, notes: string): Promise<AnimalEvent> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedWeight = weight.trim() ? Number(weight) : null;
  if (parsedWeight !== null && (!Number.isFinite(parsedWeight) || parsedWeight <= 0)) throw new Error('Weight must be a positive number.');
  const { data, error } = await supabase.from('livestock_events').insert({ farm_id: farmId, animal_id: animalId, event_type: eventType, event_date: eventDate.trim() || new Date().toISOString().slice(0, 10), weight: parsedWeight, weight_unit: parsedWeight === null ? null : weightUnit, notes: notes.trim() || null, created_by: user.id }).select('id, animal_id, event_type, event_date, weight, weight_unit, notes').single();
  if (error) throw error;
  return data as AnimalEvent;
}
