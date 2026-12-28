import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type FarmTask = {
  id: string;
  title: string;
  category: string | null;
  due_date: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'done' | 'cancelled';
  notes: string | null;
};

export async function listFarmTasks(farmId: string): Promise<FarmTask[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('farm_tasks').select('id, title, category, due_date, priority, status, notes').eq('farm_id', farmId).neq('status', 'cancelled').order('due_date', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return (data ?? []) as FarmTask[];
}

export async function createFarmTask(user: User, farmId: string, title: string, category: string, dueDate: string, priority: FarmTask['priority'], notes: string): Promise<FarmTask> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.from('farm_tasks').insert({ farm_id: farmId, title: title.trim(), category: category.trim() || null, due_date: dueDate.trim() || null, priority, notes: notes.trim() || null, created_by: user.id }).select('id, title, category, due_date, priority, status, notes').single();
  if (error) throw error;
  return data as FarmTask;
}

export async function updateFarmTaskStatus(farmId: string, taskId: string, status: FarmTask['status']): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.from('farm_tasks').update({ status }).eq('farm_id', farmId).eq('id', taskId);
  if (error) throw error;
}
