import { supabase } from "./supabase";

export type Account = {
  id: string;
  code: string;
  name: string;
  category: "asset" | "liability" | "equity" | "income" | "expense";
  subtype: string | null;
  currency: string;
  active: boolean;
};
export type Journal = {
  id: string;
  journal_number: number;
  entry_date: string;
  entry_type: string;
  description: string;
  reference: string | null;
  currency: string;
  status: string;
  created_by: string;
  source_type: string | null;
  source_id: string | null;
};
export type JournalLine = {
  id: string;
  journal_id: string;
  account_id: string;
  animal_id: string | null;
  debit: number;
  credit: number;
  description: string | null;
};
export type Party = {
  id: string;
  party_number: number;
  kind: "customer" | "supplier";
  name: string;
  phone: string | null;
  email: string | null;
  payment_terms_days: number;
};
export type Document = {
  id: string;
  document_number: number;
  kind: "invoice" | "bill";
  party_id: string;
  document_date: string;
  due_date: string;
  description: string | null;
  currency: string;
  status: string;
  external_number: string | null;
};
export type DocumentLine = {
  id: string;
  document_id: string;
  account_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  tax: number;
};
export type DocumentBalance = {
  id: string;
  party_id: string;
  document_number: number;
  currency: string;
  total: number;
  paid: number;
  outstanding: number;
  due_date: string;
  status: string;
  payment_status: string;
};
export type Budget = {
  id: string;
  name: string;
  starts_on: string;
  ends_on: string;
  status: string;
};
export type BudgetLine = {
  id: string;
  budget_id: string;
  account_id: string;
  amount: number;
};
export type Asset = {
  id: string;
  code: string;
  name: string;
  category: string;
  purchased_on: string;
  purchase_price: number;
  salvage_value: number;
  useful_life_months: number;
  status: string;
};
export type Loan = {
  id: string;
  reference: string;
  lender: string;
  principal: number;
  annual_interest_rate: number;
  liability_account_id: string;
  starts_on: string;
  matures_on: string;
  status: string;
};
export type Valuation = {
  id: string;
  animal_id: string;
  valued_on: string;
  amount: number;
  currency: string;
  method: string;
  status: string;
};
export type Audit = {
  id: number;
  entity: string;
  action: string;
  changed_at: string;
  actor_id: string | null;
};
export type AccountBalance = { id: string; debits: number; credits: number };
export type FinanceSettings = {
  currency: string;
  approval_threshold: number | null;
  separate_approval_from_creator: boolean;
  valuation_policy: string | null;
};
export type FinancePermission = {
  user_id: string;
  can_record: boolean;
  can_approve: boolean;
  can_post: boolean;
  can_manage: boolean;
  can_export: boolean;
};
export type AccountingPeriod = {
  id: string;
  starts_on: string;
  ends_on: string;
  status: string;
};
export type LoanRepayment = {
  id: string;
  loan_id: string;
  journal_id: string;
  principal: number;
  interest: number;
  paid_on: string;
};
export type BankStatementLine = {
  id: string;
  account_id: string;
  statement_date: string;
  amount: number;
  reference: string | null;
  description: string | null;
  matched_journal_line_id: string | null;
};

export type AccountingData = {
  accounts: Account[];
  journals: Journal[];
  lines: JournalLine[];
  parties: Party[];
  documents: Document[];
  documentLines: DocumentLine[];
  documentBalances: DocumentBalance[];
  budgets: Budget[];
  budgetLines: BudgetLine[];
  assets: Asset[];
  loans: Loan[];
  valuations: Valuation[];
  audit: Audit[];
  accountBalances: AccountBalance[];
  settings: FinanceSettings | null;
  permissions: FinancePermission[];
  periods: AccountingPeriod[];
  repayments: LoanRepayment[];
  bankLines: BankStatementLine[];
};

function client() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

async function rows<T>(
  table: string,
  farmId: string,
  columns = "*",
): Promise<T[]> {
  const result: T[] = [];
  const pageSize = 500;
  const sort =
    table === "finance_permissions"
      ? "user_id"
      : table === "finance_settings"
        ? "farm_id"
        : "id";
  for (let start = 0; ; start += pageSize) {
    const { data, error } = await client()
      .from(table)
      .select(columns)
      .eq("farm_id", farmId)
      .order(sort)
      .range(start, start + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as T[];
    result.push(...page);
    if (page.length < pageSize) return result;
  }
}

export async function loadAccounting(farmId: string): Promise<AccountingData> {
  const [
    accounts,
    journals,
    lines,
    parties,
    documents,
    documentLines,
    documentBalances,
    budgets,
    budgetLines,
    assets,
    loans,
    valuations,
    audit,
    accountBalances,
    settingsRows,
    permissions,
    periods,
    repayments,
    bankLines,
  ] = await Promise.all([
    rows<Account>("accounting_accounts", farmId),
    rows<Journal>("journal_entries", farmId),
    rows<JournalLine>("journal_lines", farmId),
    rows<Party>("finance_parties", farmId),
    rows<Document>("finance_documents", farmId),
    rows<DocumentLine>("finance_document_lines", farmId),
    rows<DocumentBalance>("finance_document_balances", farmId),
    rows<Budget>("finance_budgets", farmId),
    rows<BudgetLine>("finance_budget_lines", farmId),
    rows<Asset>("finance_assets", farmId),
    rows<Loan>("finance_loans", farmId),
    rows<Valuation>("finance_livestock_valuations", farmId),
    rows<Audit>("finance_audit", farmId),
    rows<AccountBalance>("finance_account_balances", farmId),
    rows<FinanceSettings>("finance_settings", farmId),
    rows<FinancePermission>("finance_permissions", farmId),
    rows<AccountingPeriod>("accounting_periods", farmId),
    rows<LoanRepayment>("finance_loan_repayments", farmId),
    rows<BankStatementLine>("finance_bank_statement_lines", farmId),
  ]);
  return {
    accounts,
    journals,
    lines,
    parties,
    documents,
    documentLines,
    documentBalances,
    budgets,
    budgetLines,
    assets,
    loans,
    valuations,
    audit,
    accountBalances,
    settings: settingsRows[0] ?? null,
    permissions,
    periods,
    repayments,
    bankLines,
  };
}

export async function addFinanceRecord(
  table: string,
  values: Record<string, unknown>,
) {
  const { error } = await client().from(table).insert(values);
  if (error) throw error;
}
export async function financeAction(
  name: string,
  args: Record<string, unknown> = {},
) {
  const { data, error } = await client().rpc(name, args);
  if (error) throw error;
  return data;
}

export function accountAmount(
  account: Account,
  balance: AccountBalance | undefined,
) {
  const debit = Number(balance?.debits ?? 0);
  const credit = Number(balance?.credits ?? 0);
  return ["asset", "expense"].includes(account.category)
    ? debit - credit
    : credit - debit;
}

export function statement(data: AccountingData, currency: string) {
  const sums = {
    asset: 0,
    liability: 0,
    equity: 0,
    income: 0,
    expense: 0,
    cash: 0,
    bank: 0,
    livestock: 0,
  };
  for (const account of data.accounts) {
    if (account.currency !== currency) continue;
    const amount = accountAmount(
      account,
      data.accountBalances.find((row) => row.id === account.id),
    );
    sums[account.category] += amount;
    if (
      account.subtype === "cash" ||
      account.subtype === "bank" ||
      account.subtype === "livestock"
    )
      sums[account.subtype] += amount;
  }
  return { ...sums, profit: sums.income - sums.expense };
}
