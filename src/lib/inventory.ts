import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type InventoryItem = { id: string; name: string; category: string | null; unit: 'kg' | 'litre' | 'bag' | 'piece' | 'crate' | 'other'; reorder_level: number | null };
export type InventoryMovement = { id: string; item_id: string; movement_type: 'receipt' | 'usage' | 'adjustment' | 'wastage' | 'transfer_in' | 'transfer_out'; quantity: number; movement_date: string; reference: string | null; notes: string | null };

export async function listInventoryItems(farmId: string): Promise<InventoryItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('inventory_items').select('id, name, category, unit, reorder_level').eq('farm_id', farmId).order('name');
  if (error) throw error;
  return (data ?? []) as InventoryItem[];
}

export async function listInventoryMovements(farmId: string): Promise<InventoryMovement[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('inventory_movements').select('id, item_id, movement_type, quantity, movement_date, reference, notes').eq('farm_id', farmId).order('movement_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as InventoryMovement[];
}

export async function createInventoryItem(user: User, farmId: string, name: string, category: string, unit: InventoryItem['unit'], reorderLevel: string): Promise<InventoryItem> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedLevel = reorderLevel.trim() ? Number(reorderLevel) : null;
  if (parsedLevel !== null && (!Number.isFinite(parsedLevel) || parsedLevel < 0)) throw new Error('Reorder level must be zero or more.');
  const { data, error } = await supabase.from('inventory_items').insert({ farm_id: farmId, name: name.trim(), category: category.trim() || null, unit, reorder_level: parsedLevel, created_by: user.id }).select('id, name, category, unit, reorder_level').single();
  if (error) throw error;
  return data as InventoryItem;
}

export async function createInventoryMovement(user: User, farmId: string, itemId: string, movementType: InventoryMovement['movement_type'], quantity: string, movementDate: string, reference: string, notes: string): Promise<InventoryMovement> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedQuantity = Number(quantity);
  if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) throw new Error('Quantity must be a positive number.');
  const { data, error } = await supabase.from('inventory_movements').insert({ farm_id: farmId, item_id: itemId, movement_type: movementType, quantity: parsedQuantity, movement_date: movementDate.trim() || new Date().toISOString().slice(0, 10), reference: reference.trim() || null, notes: notes.trim() || null, created_by: user.id }).select('id, item_id, movement_type, quantity, movement_date, reference, notes').single();
  if (error) throw error;
  return data as InventoryMovement;
}

export function inventoryOnHand(itemId: string, movements: InventoryMovement[]) {
  return movements.filter((movement) => movement.item_id === itemId).reduce((total, movement) => total + (['receipt', 'adjustment', 'transfer_in'].includes(movement.movement_type) ? movement.quantity : -movement.quantity), 0);
}
