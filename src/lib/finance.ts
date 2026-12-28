import { User } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type FinanceTransaction = {
  id: string;
  transaction_type: 'income' | 'expense';
  category: string;
  amount: number;
  currency: string;
  transaction_date: string;
  description: string | null;
  reference: string | null;
};

export async function listFinanceTransactions(farmId: string): Promise<FinanceTransaction[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('finance_transactions').select('id, transaction_type, category, amount, currency, transaction_date, description, reference').eq('farm_id', farmId).order('transaction_date', { ascending: false });
  if (error) throw error;
  return (data ?? []) as FinanceTransaction[];
}

export async function createFinanceTransaction(user: User, farmId: string, type: FinanceTransaction['transaction_type'], category: string, amount: string, currency: string, date: string, description: string, reference: string): Promise<FinanceTransaction> {
  if (!supabase) throw new Error('Supabase is not configured.');
  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) throw new Error('Amount must be a positive number.');
  const { data, error } = await supabase.from('finance_transactions').insert({ farm_id: farmId, transaction_type: type, category: category.trim(), amount: parsedAmount, currency: currency.trim().toUpperCase() || 'TZS', transaction_date: date.trim() || new Date().toISOString().slice(0, 10), description: description.trim() || null, reference: reference.trim() || null, created_by: user.id }).select('id, transaction_type, category, amount, currency, transaction_date, description, reference').single();
  if (error) throw error;
  return data as FinanceTransaction;
}

export function financeTotals(transactions: FinanceTransaction[]) {
  return transactions.reduce((totals, item) => {
    if (item.transaction_type === 'income') totals.income += item.amount;
    else totals.expense += item.amount;
    totals.balance = totals.income - totals.expense;
    return totals;
  }, { income: 0, expense: 0, balance: 0 });
}
