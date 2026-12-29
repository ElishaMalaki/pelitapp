import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { User } from "@supabase/supabase-js";
import { Farm } from "../storage";
import { Animal } from "../lib/livestock";
import { TeamMember } from "../lib/team";
import { FinanceTransaction } from "../lib/finance";
import {
  Account,
  AccountingData,
  addFinanceRecord,
  accountAmount,
  financeAction,
  loadAccounting,
  statement,
} from "../lib/accounting";
import { colors } from "../theme";

type Section =
  | "overview"
  | "accounts"
  | "journals"
  | "ledger"
  | "income"
  | "expenses"
  | "customers"
  | "suppliers"
  | "invoices"
  | "bills"
  | "payments"
  | "bank"
  | "budgets"
  | "assets"
  | "loans"
  | "valuations"
  | "reports"
  | "controls"
  | "audit"
  | "legacy";
const sections: { id: Section; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "accounts", label: "Chart of accounts" },
  { id: "journals", label: "Journal entries" },
  { id: "ledger", label: "General ledger" },
  { id: "income", label: "Income" },
  { id: "expenses", label: "Expenses" },
  { id: "customers", label: "Customers" },
  { id: "suppliers", label: "Suppliers" },
  { id: "invoices", label: "Invoices" },
  { id: "bills", label: "Supplier bills" },
  { id: "payments", label: "Payments & receipts" },
  { id: "bank", label: "Bank reconciliation" },
  { id: "budgets", label: "Budgets" },
  { id: "assets", label: "Fixed assets" },
  { id: "loans", label: "Loans" },
  { id: "valuations", label: "Livestock values" },
  { id: "reports", label: "Reports" },
  { id: "controls", label: "Controls" },
  { id: "audit", label: "Audit trail" },
  { id: "legacy", label: "Earlier records" },
];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const amount = (value: unknown) =>
  Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const positive = (value: string) =>
  Number.isFinite(Number(value)) && Number(value) > 0;
const opening = (
  account: Account,
  row?: { id: string; debits: number; credits: number },
) => accountAmount(account, row);

function Field({
  label,
  value,
  onChange,
  placeholder,
  number = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  number?: boolean;
}) {
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={number ? "decimal-pad" : "default"}
        style={s.input}
      />
    </View>
  );
}
function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(!open)}
        style={s.input}
      >
        <Text style={s.value}>
          {options.find((x) => x.value === value)?.label || "Choose"}
        </Text>
      </Pressable>
      {open && (
        <ScrollView nestedScrollEnabled style={s.choices}>
          {options.map((option) => (
            <Pressable
              key={option.value}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
              style={s.choice}
            >
              <Text style={s.value}>{option.label}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
function Button({
  label,
  onPress,
  disabled = false,
  muted = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  muted?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[s.button, muted && s.mutedButton, disabled && s.disabled]}
    >
      <Text style={[s.buttonText, muted && s.mutedButtonText]}>{label}</Text>
    </Pressable>
  );
}
function Card({
  title,
  children,
}: {
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.card}>
      {title && <Text style={s.cardTitle}>{title}</Text>}
      {children}
    </View>
  );
}
function Row({
  label,
  value,
  detail,
}: {
  label: string;
  value?: string;
  detail?: string;
}) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {detail && <Text style={s.detail}>{detail}</Text>}
      </View>
      {value && <Text style={s.rowValue}>{value}</Text>}
    </View>
  );
}

export function FinanceWorkspace({
  farm,
  user,
  animals,
  team,
  legacy,
  onBack,
}: {
  farm: Farm;
  user: User;
  animals: Animal[];
  team: TeamMember[];
  legacy: FinanceTransaction[];
  onBack: () => void;
}) {
  const [section, setSection] = useState<Section>("overview");
  const [data, setData] = useState<AccountingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<Record<string, string>>({
    currency: "TZS",
    date: today(),
    due: today(),
    type: "manual",
    category: "asset",
    subtype: "",
    kind: "invoice",
    method: "cost",
  });
  const [draftLines, setDraftLines] = useState<
    { account_id: string; description: string; debit: string; credit: string }[]
  >([
    { account_id: "", description: "", debit: "", credit: "" },
    { account_id: "", description: "", debit: "", credit: "" },
  ]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const set = (key: string) => (value: string) =>
    setForm((old) => ({ ...old, [key]: value }));
  const refresh = useCallback(async () => {
    if (!farm.id) return;
    setLoading(true);
    try {
      const loaded = await loadAccounting(farm.id);
      setData(loaded);
      setForm((old) => ({
        ...old,
        currency: loaded.settings?.currency || old.currency,
        threshold:
          loaded.settings?.approval_threshold === null
            ? ""
            : String(
                loaded.settings?.approval_threshold ?? old.threshold ?? "",
              ),
        valuationPolicy:
          loaded.settings?.valuation_policy ?? old.valuationPolicy ?? "",
      }));
      setError("");
    } catch (e: any) {
      setError(
        e.message ||
          "Could not load accounting records. Apply the accounting migrations and retry.",
      );
    } finally {
      setLoading(false);
    }
  }, [farm.id]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
      await refresh();
    } catch (e: any) {
      setError(e.message || "This action could not be completed.");
    } finally {
      setBusy(false);
    }
  };
  const accounts = data?.accounts ?? [];
  const currency = form.currency || data?.settings?.currency || "TZS";
  const options = (filter?: (a: Account) => boolean) =>
    accounts
      .filter((a) => a.active && (!filter || filter(a)))
      .sort((a, b) => a.code.localeCompare(b.code))
      .map((a) => ({
        value: a.id,
        label: `${a.code} · ${a.name} (${a.currency})`,
      }));
  const account = (id: string) => accounts.find((a) => a.id === id);
  const party = (id: string) => data?.parties.find((p) => p.id === id);
  const main = useMemo(
    () => (data ? statement(data, currency) : null),
    [data, currency],
  );
  const relatedLines = (id: string) =>
    data?.lines.filter((l) => l.journal_id === id) ?? [];
  const posted =
    data?.journals.filter(
      (j) => j.status === "posted" || j.status === "reversed",
    ) ?? [];
  const balance = (id: string) =>
    data?.documentBalances.find((d) => d.id === id);
  const createAccount = () =>
    run(async () => {
      if (!farm.id || !form.code?.trim() || !form.name?.trim())
        throw new Error("Enter an account code and name.");
      await addFinanceRecord("accounting_accounts", {
        farm_id: farm.id,
        code: form.code.trim(),
        name: form.name.trim(),
        category: form.category,
        subtype: form.subtype || null,
        parent_id: form.parent || null,
        currency,
        created_by: user.id,
      });
      setForm((old) => ({ ...old, code: "", name: "" }));
    }, "Account created.");
  const createJournal = () =>
    run(async () => {
      if (!farm.id || !form.description?.trim())
        throw new Error("Add a journal description.");
      const lines = draftLines.map((l) => ({
        account_id: l.account_id,
        description: l.description,
        debit: Number(l.debit || 0),
        credit: Number(l.credit || 0),
      }));
      if (lines.some((l) => !l.account_id || (!l.debit && !l.credit)))
        throw new Error("Complete each debit or credit line.");
      await financeAction("finance_create_journal", {
        p_farm: farm.id,
        p_date: form.date || today(),
        p_type: form.type || "manual",
        p_description: form.description,
        p_reference: form.reference || "",
        p_currency: currency,
        p_lines: lines,
      });
      setDraftLines([
        { account_id: "", description: "", debit: "", credit: "" },
        { account_id: "", description: "", debit: "", credit: "" },
      ]);
      set("description")("");
    }, "Draft journal created. Submit it for approval.");
  const createParty = (kind: "customer" | "supplier") =>
    run(
      async () => {
        if (!farm.id || !form.name?.trim()) throw new Error("Enter a name.");
        await addFinanceRecord("finance_parties", {
          farm_id: farm.id,
          kind,
          name: form.name.trim(),
          phone: form.phone || null,
          email: form.email || null,
          address: form.address || null,
          payment_terms_days: Number(form.terms || 0),
          created_by: user.id,
        });
        set("name")("");
      },
      `${kind === "customer" ? "Customer" : "Supplier"} created.`,
    );
  const createDocument = (kind: "invoice" | "bill") =>
    run(async () => {
      if (
        !farm.id ||
        !form.party ||
        !form.account ||
        !form.item ||
        !positive(form.quantity || "") ||
        !positive(form.price || "")
      )
        throw new Error(
          "Complete the party, item, quantity, price and account.",
        );
      await financeAction("finance_create_document", {
        p_farm: farm.id,
        p_kind: kind,
        p_party: form.party,
        p_date: form.date || today(),
        p_due: form.due || today(),
        p_description: form.description || "",
        p_external: form.external || "",
        p_currency: currency,
        p_lines: [
          {
            account_id: form.account,
            animal_id: form.animal || null,
            description: form.item,
            quantity: Number(form.quantity),
            unit_price: Number(form.price),
            discount: Number(form.discount || 0),
            tax: Number(form.tax || 0),
          },
        ],
      });
      setForm((old) => ({
        ...old,
        item: "",
        quantity: "",
        price: "",
        discount: "",
        tax: "",
      }));
    }, "Draft document created. Submit it for approval.");
  const createBudget = () =>
    run(async () => {
      if (
        !farm.id ||
        !form.name?.trim() ||
        !form.start ||
        !form.end ||
        !form.account ||
        !positive(form.amount || "")
      )
        throw new Error("Complete the budget and expense allocation.");
      await financeAction("finance_create_budget", {
        p_farm: farm.id,
        p_name: form.name.trim(),
        p_start: form.start,
        p_end: form.end,
        p_account: form.account,
        p_amount: Number(form.amount),
      });
    }, "Budget draft created.");
  const createValuation = () =>
    run(async () => {
      if (
        !farm.id ||
        !form.animal ||
        !positive(form.amount || "") ||
        !form.policy?.trim()
      )
        throw new Error("Choose an animal, value and policy note.");
      await addFinanceRecord("finance_livestock_valuations", {
        farm_id: farm.id,
        animal_id: form.animal,
        valued_on: form.date || today(),
        amount: Number(form.amount),
        currency,
        method: form.method || "cost",
        policy_note: form.policy,
        created_by: user.id,
      });
    }, "Valuation recorded for review.");
  const transition = (entity: string, id: string, action: string) =>
    run(async () => {
      if (action === "reject" && !form.reason?.trim())
        throw new Error("Enter a rejection reason.");
      await financeAction("finance_transition", {
        p_entity: entity,
        p_id: id,
        p_action: action,
        p_reason: action === "reject" ? form.reason : null,
      });
    }, `${entity} ${action}d.`);
  const changeLine = (i: number, key: string, value: string) =>
    setDraftLines((old) =>
      old.map((line, index) =>
        index === i ? { ...line, [key]: value } : line,
      ),
    );
  const dateFilter = (date: string) =>
    (!fromDate || date >= fromDate) && (!toDate || date <= toDate);
  const moneyAccounts = options((a) =>
    ["cash", "bank", "mobile_money"].includes(a.subtype || ""),
  );

  function renderOverview() {
    if (!data || !main) return null;
    const outstanding = data.documentBalances.filter(
      (d) => d.status === "issued" && d.currency === currency,
    );
    const ar = outstanding
      .filter(
        (d) => data.documents.find((x) => x.id === d.id)?.kind === "invoice",
      )
      .reduce((n, d) => n + Number(d.outstanding), 0);
    const ap = outstanding
      .filter((d) => data.documents.find((x) => x.id === d.id)?.kind === "bill")
      .reduce((n, d) => n + Number(d.outstanding), 0);
    const loans = data.loans
      .filter(
        (l) =>
          accounts.find((a) => a.id === l.liability_account_id)?.currency ===
          currency,
      )
      .reduce(
        (sum, l) =>
          sum +
          Number(l.principal) -
          data.repayments
            .filter(
              (r) =>
                r.loan_id === l.id &&
                data.journals.find((j) => j.id === r.journal_id)?.status ===
                  "posted",
            )
            .reduce((n, r) => n + Number(r.principal), 0),
        0,
      );
    const approvedValues = data.valuations.filter(
      (v) => v.status === "approved" && v.currency === currency,
    );
    const latest = new Map<string, (typeof approvedValues)[number]>();
    approvedValues
      .sort((a, b) => a.valued_on.localeCompare(b.valued_on))
      .forEach((v) => latest.set(v.animal_id, v));
    const livestock = [...latest.values()]
      .filter(
        (v) => animals.find((a) => a.id === v.animal_id)?.status === "active",
      )
      .reduce((n, v) => n + Number(v.amount), 0);
    const cards = [
      ["Income", main.income],
      ["Expenses", main.expense],
      ["Net result", main.profit],
      ["Cash", main.cash],
      ["Bank", main.bank],
      ["Receivables", ar],
      ["Payables", ap],
      ["Recorded loan principal", loans],
      ["Ledger assets", main.asset],
      ["Ledger liabilities", main.liability],
      ["Approved livestock values", livestock],
    ];
    const months = new Map<string, { income: number; expense: number }>();
    posted
      .filter((j) => j.currency === currency)
      .forEach((j) => {
        const key = j.entry_date.slice(0, 7);
        const m = months.get(key) || { income: 0, expense: 0 };
        relatedLines(j.id).forEach((l) => {
          const a = account(l.account_id);
          if (a?.category === "income")
            m.income += Number(l.credit) - Number(l.debit);
          if (a?.category === "expense")
            m.expense += Number(l.debit) - Number(l.credit);
        });
        months.set(key, m);
      });
    return (
      <>
        <Text style={s.hint}>
          Posted ledger balances in {currency}. Figures from other currencies
          are excluded.
        </Text>
        <View style={s.grid}>
          {cards.map(([label, value]) => (
            <View key={String(label)} style={s.stat}>
              <Text style={s.label}>{label}</Text>
              <Text style={s.statValue}>{amount(value)}</Text>
            </View>
          ))}
        </View>
        <Card title="Monthly performance">
          {[...months.entries()]
            .sort((a, b) => b[0].localeCompare(a[0]))
            .map(([month, value]) => (
              <Row
                key={month}
                label={month}
                detail={`Income ${amount(value.income)} · Expenses ${amount(value.expense)}`}
                value={amount(value.income - value.expense)}
              />
            ))}
          {months.size === 0 && (
            <Text style={s.hint}>No posted journals yet.</Text>
          )}
        </Card>
        <Text style={s.hint}>
          Legacy income and expense records are separate from this ledger until
          classified and posted. Bank balances reflect recorded entries, not
          bank statements.
        </Text>
      </>
    );
  }
  function renderAccounts() {
    return (
      <>
        <Card title="New account">
          <Field label="Code" value={form.code || ""} onChange={set("code")} />
          <Field label="Name" value={form.name || ""} onChange={set("name")} />
          <Select
            label="Category"
            value={form.category || "asset"}
            onChange={set("category")}
            options={["asset", "liability", "equity", "income", "expense"].map(
              (x) => ({ value: x, label: x }),
            )}
          />
          <Select
            label="Subtype"
            value={form.subtype || ""}
            onChange={set("subtype")}
            options={[
              "",
              "cash",
              "bank",
              "mobile_money",
              "receivable",
              "payable",
              "livestock",
              "inventory",
              "fixed_asset",
              "loan",
              "tax",
              "cost_of_sales",
              "depreciation",
              "interest",
            ].map((x) => ({ value: x, label: x || "General" }))}
          />
          <Select
            label="Parent account (optional)"
            value={form.parent || ""}
            onChange={set("parent")}
            options={[{ value: "", label: "None" }, ...options()]}
          />
          <Field label="Currency" value={currency} onChange={set("currency")} />
          <Button
            label="Create account"
            disabled={busy}
            onPress={createAccount}
          />
        </Card>
        <Card title="Accounts and balances">
          {accounts
            .sort((a, b) => a.code.localeCompare(b.code))
            .map((a) => (
              <Row
                key={a.id}
                label={`${a.code} · ${a.name}`}
                detail={`${a.category}${a.subtype ? " / " + a.subtype : ""} · ${a.currency}`}
                value={amount(
                  opening(
                    a,
                    data?.accountBalances.find((x) => x.id === a.id),
                  ),
                )}
              />
            ))}
          {accounts.length === 0 && (
            <Text style={s.hint}>
              Create accounts that match your farm's accounting policy. No
              default balances have been entered.
            </Text>
          )}
        </Card>
      </>
    );
  }
  function renderJournals() {
    return (
      <>
        <Card title="Manual journal">
          <Select
            label="Entry type"
            value={form.type || "manual"}
            onChange={set("type")}
            options={[
              "manual",
              "opening",
              "adjustment",
              "accrual",
              "reclassification",
            ].map((x) => ({ value: x, label: x }))}
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Description"
            value={form.description || ""}
            onChange={set("description")}
          />
          <Field
            label="Reference"
            value={form.reference || ""}
            onChange={set("reference")}
          />
          <Field label="Currency" value={currency} onChange={set("currency")} />
          {draftLines.map((line, i) => (
            <View key={i} style={s.line}>
              <Text style={s.cardTitle}>Line {i + 1}</Text>
              <Select
                label="Account"
                value={line.account_id}
                onChange={(v) => changeLine(i, "account_id", v)}
                options={options((a) => a.currency === currency)}
              />
              <Field
                label="Debit"
                value={line.debit}
                onChange={(v) => changeLine(i, "debit", v)}
                number
              />
              <Field
                label="Credit"
                value={line.credit}
                onChange={(v) => changeLine(i, "credit", v)}
                number
              />
            </View>
          ))}
          <Button
            label="Add line"
            muted
            onPress={() =>
              setDraftLines((old) => [
                ...old,
                { account_id: "", description: "", debit: "", credit: "" },
              ])
            }
          />
          <Button
            label="Save draft journal"
            disabled={busy}
            onPress={createJournal}
          />
        </Card>
        <Card title="Journal entries">
          <Field
            label="Reversal or rejection reason"
            value={form.reason || ""}
            onChange={set("reason")}
          />
          {data?.journals
            .sort((a, b) => b.journal_number - a.journal_number)
            .map((j) => (
              <View key={j.id} style={s.record}>
                <Row
                  label={`#${j.journal_number} · ${j.description}`}
                  detail={`${j.entry_date} · ${j.entry_type} · ${j.currency}`}
                  value={j.status}
                />
                {relatedLines(j.id).map((l) => (
                  <Row
                    key={l.id}
                    label={account(l.account_id)?.name || "Account"}
                    value={`${amount(l.debit)} Dr / ${amount(l.credit)} Cr`}
                  />
                ))}
                <View style={s.actions}>
                  {j.status === "draft" && (
                    <Button
                      label="Submit"
                      disabled={busy}
                      muted
                      onPress={() => transition("journal", j.id, "submit")}
                    />
                  )}{" "}
                  {j.status === "submitted" && (
                    <>
                      <Button
                        label="Approve"
                        disabled={busy}
                        muted
                        onPress={() => transition("journal", j.id, "approve")}
                      />
                      <Button
                        label="Reject"
                        disabled={busy}
                        muted
                        onPress={() => transition("journal", j.id, "reject")}
                      />
                    </>
                  )}
                  {j.status === "approved" && (
                    <Button
                      label="Post"
                      disabled={busy}
                      onPress={() =>
                        run(
                          () =>
                            financeAction("finance_post", { p_journal: j.id }),
                          "Journal posted.",
                        )
                      }
                    />
                  )}
                  {j.status === "posted" && (
                    <Button
                      label="Reverse"
                      muted
                      disabled={busy}
                      onPress={() =>
                        run(async () => {
                          if (!form.reason?.trim())
                            throw new Error("Enter a reversal reason.");
                          await financeAction("finance_reverse", {
                            p_journal: j.id,
                            p_date: form.date || today(),
                            p_reason: form.reason,
                          });
                        }, "Reversal posted.")
                      }
                    />
                  )}
                </View>
              </View>
            ))}
          {!data?.journals.length && (
            <Text style={s.hint}>No journal entries yet.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderLedger() {
    const selected = form.ledgerAccount;
    const a = account(selected || "");
    let running =
      selected && fromDate
        ? posted
            .filter((j) => j.entry_date < fromDate)
            .flatMap((j) => relatedLines(j.id))
            .filter((l) => l.account_id === selected)
            .reduce((n, l) => n + Number(l.debit) - Number(l.credit), 0)
        : 0;
    const entries = posted
      .filter((j) => dateFilter(j.entry_date))
      .flatMap((j) =>
        relatedLines(j.id)
          .filter((l) => !selected || l.account_id === selected)
          .map((l) => ({ j, l })),
      )
      .sort(
        (x, y) =>
          x.j.entry_date.localeCompare(y.j.entry_date) ||
          x.j.journal_number - y.j.journal_number,
      );
    return (
      <>
        <Card title="Ledger filters">
          <Select
            label="Account"
            value={selected || ""}
            onChange={set("ledgerAccount")}
            options={[{ value: "", label: "All accounts" }, ...options()]}
          />
          <Field
            label="From date"
            value={fromDate}
            onChange={setFromDate}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="To date"
            value={toDate}
            onChange={setToDate}
            placeholder="YYYY-MM-DD"
          />
        </Card>
        <Card title={a ? `${a.code} · ${a.name}` : "Posted movements"}>
          {a && fromDate && (
            <Row label="Opening balance" value={amount(running)} />
          )}
          {entries.map(({ j, l }) => {
            running += Number(l.debit) - Number(l.credit);
            return (
              <Row
                key={l.id}
                label={`${j.entry_date} · #${j.journal_number} · ${j.description}`}
                detail={a ? "" : account(l.account_id)?.name}
                value={`${amount(l.debit)} Dr / ${amount(l.credit)} Cr${a ? " · " + amount(running) : ""}`}
              />
            );
          })}
          {entries.length === 0 && (
            <Text style={s.hint}>No posted movements for this filter.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderCashEntry(kind: "income" | "expense") {
    return (
      <Card
        title={kind === "income" ? "Record cash income" : "Record paid expense"}
      >
        <Text style={s.hint}>
          Creates a balanced draft journal. Review and post it in Journal
          entries.
        </Text>
        <Select
          label="Cash or bank account"
          value={form.cash || ""}
          onChange={set("cash")}
          options={moneyAccounts.filter(
            (option) => account(option.value)?.currency === currency,
          )}
        />
        <Select
          label={kind === "income" ? "Income account" : "Expense account"}
          value={form.account || ""}
          onChange={set("account")}
          options={options(
            (a) => a.category === kind && a.currency === currency,
          )}
        />
        <Select
          label="Animal or group (optional)"
          value={form.animal || ""}
          onChange={set("animal")}
          options={[
            { value: "", label: "Not allocated" },
            ...animals.map((a) => ({
              value: a.id,
              label: `${a.species_name} · ${a.identifier || a.id.slice(0, 8)}`,
            })),
          ]}
        />
        <Field
          label="Amount"
          value={form.amount || ""}
          onChange={set("amount")}
          number
        />
        <Field
          label="Date"
          value={form.date || ""}
          onChange={set("date")}
          placeholder="YYYY-MM-DD"
        />
        <Field
          label="Description"
          value={form.description || ""}
          onChange={set("description")}
        />
        <Field
          label="Reference"
          value={form.reference || ""}
          onChange={set("reference")}
        />
        <Field label="Currency" value={currency} onChange={set("currency")} />
        <Button
          label="Save draft"
          disabled={busy}
          onPress={() =>
            run(async () => {
              if (
                !farm.id ||
                !form.cash ||
                !form.account ||
                !positive(form.amount || "") ||
                !form.description?.trim()
              )
                throw new Error(
                  "Complete the accounts, amount and description.",
                );
              const n = Number(form.amount);
              const lines =
                kind === "income"
                  ? [
                      { account_id: form.cash, debit: n, credit: 0 },
                      {
                        account_id: form.account,
                        animal_id: form.animal || null,
                        debit: 0,
                        credit: n,
                      },
                    ]
                  : [
                      {
                        account_id: form.account,
                        animal_id: form.animal || null,
                        debit: n,
                        credit: 0,
                      },
                      { account_id: form.cash, debit: 0, credit: n },
                    ];
              await financeAction("finance_create_journal", {
                p_farm: farm.id,
                p_date: form.date || today(),
                p_type: "manual",
                p_description: form.description,
                p_reference: form.reference || "",
                p_currency: currency,
                p_lines: lines,
              });
              set("amount")("");
            }, "Draft saved. Submit and post it in Journal entries.")
          }
        />
      </Card>
    );
  }
  function renderLegacy() {
    return (
      <Card title="Earlier income and expense records">
        <Text style={s.hint}>
          These records were created before the accounting ledger. They are
          shown separately and are not included in posted statements.
        </Text>
        {legacy.map((item) => (
          <Row
            key={item.id}
            label={`${item.transaction_date} · ${item.category}`}
            detail={item.description || item.transaction_type}
            value={`${amount(item.amount)} ${item.currency}`}
          />
        ))}
        {legacy.length === 0 && <Text style={s.hint}>No earlier records.</Text>}
      </Card>
    );
  }
  function renderParties(kind: "customer" | "supplier") {
    const rows = data?.parties.filter((p) => p.kind === kind) || [];
    return (
      <>
        <Card title={`New ${kind}`}>
          <Field label="Name" value={form.name || ""} onChange={set("name")} />
          <Field
            label="Phone"
            value={form.phone || ""}
            onChange={set("phone")}
          />
          <Field
            label="Email"
            value={form.email || ""}
            onChange={set("email")}
          />
          <Field
            label="Address"
            value={form.address || ""}
            onChange={set("address")}
          />
          <Field
            label="Payment terms (days)"
            value={form.terms || "0"}
            onChange={set("terms")}
            number
          />
          <Button
            label={`Create ${kind}`}
            disabled={busy}
            onPress={() => createParty(kind)}
          />
        </Card>
        <Card title={kind === "customer" ? "Customers" : "Suppliers"}>
          {rows.map((p) => (
            <Row
              key={p.id}
              label={`#${p.party_number} · ${p.name}`}
              detail={[p.phone, p.email].filter(Boolean).join(" · ")}
              value={amount(
                data?.documentBalances
                  .filter((d) => d.party_id === p.id)
                  .reduce((n, d) => n + Number(d.outstanding), 0),
              )}
            />
          ))}
          {rows.length === 0 && (
            <Text style={s.hint}>No {kind}s recorded.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderDocuments(kind: "invoice" | "bill") {
    const parties =
      data?.parties.filter(
        (p) => p.kind === (kind === "invoice" ? "customer" : "supplier"),
      ) || [];
    const docs = data?.documents.filter((d) => d.kind === kind) || [];
    return (
      <>
        <Card title={`New ${kind}`}>
          <Select
            label={kind === "invoice" ? "Customer" : "Supplier"}
            value={form.party || ""}
            onChange={set("party")}
            options={parties.map((p) => ({ value: p.id, label: p.name }))}
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Due date"
            value={form.due || ""}
            onChange={set("due")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Description"
            value={form.description || ""}
            onChange={set("description")}
          />
          {kind === "bill" && (
            <Field
              label="Supplier invoice number"
              value={form.external || ""}
              onChange={set("external")}
            />
          )}
          <Field
            label="Item or service"
            value={form.item || ""}
            onChange={set("item")}
          />
          <Select
            label={kind === "invoice" ? "Income account" : "Expense account"}
            value={form.account || ""}
            onChange={set("account")}
            options={options(
              (a) =>
                a.category === (kind === "invoice" ? "income" : "expense") &&
                a.currency === currency,
            )}
          />
          <Field
            label="Quantity"
            value={form.quantity || ""}
            onChange={set("quantity")}
            number
          />
          <Field
            label="Unit price"
            value={form.price || ""}
            onChange={set("price")}
            number
          />
          <Field
            label="Discount"
            value={form.discount || ""}
            onChange={set("discount")}
            number
          />
          <Field
            label="Tax amount"
            value={form.tax || ""}
            onChange={set("tax")}
            number
          />
          <Field label="Currency" value={currency} onChange={set("currency")} />
          <Button
            label="Save draft"
            disabled={busy}
            onPress={() => createDocument(kind)}
          />
        </Card>
        <Card title={kind === "invoice" ? "Invoices" : "Bills"}>
          <Field
            label="Rejection reason"
            value={form.reason || ""}
            onChange={set("reason")}
          />
          {docs.map((d) => (
            <View key={d.id} style={s.record}>
              <Row
                label={`#${d.document_number} · ${party(d.party_id)?.name || "Party"}`}
                detail={`${d.document_date} · due ${d.due_date} · ${d.currency}`}
                value={balance(d.id)?.payment_status || d.status}
              />
              <Row
                label="Total / paid / outstanding"
                value={`${amount(balance(d.id)?.total)} / ${amount(balance(d.id)?.paid)} / ${amount(balance(d.id)?.outstanding)}`}
              />
              <View style={s.actions}>
                {d.status === "draft" && (
                  <Button
                    muted
                    label="Submit"
                    disabled={busy}
                    onPress={() => transition("document", d.id, "submit")}
                  />
                )}{" "}
                {d.status === "submitted" && (
                  <>
                    <Button
                      muted
                      label="Approve"
                      disabled={busy}
                      onPress={() => transition("document", d.id, "approve")}
                    />
                    <Button
                      muted
                      label="Reject"
                      disabled={busy}
                      onPress={() => transition("document", d.id, "reject")}
                    />
                  </>
                )}
                {d.status === "approved" && (
                  <Button
                    label="Issue & post"
                    disabled={busy}
                    onPress={() =>
                      run(
                        () =>
                          financeAction("finance_issue_document", {
                            p_document: d.id,
                            p_control_account: form.control,
                            p_tax_account: form.taxAccount || null,
                          }),
                        "Document issued and posted.",
                      )
                    }
                  />
                )}
              </View>
              {d.status === "approved" && (
                <>
                  <Select
                    label={
                      kind === "invoice"
                        ? "Receivable account"
                        : "Payable account"
                    }
                    value={form.control || ""}
                    onChange={set("control")}
                    options={options(
                      (a) =>
                        a.subtype ===
                          (kind === "invoice" ? "receivable" : "payable") &&
                        a.currency === d.currency,
                    )}
                  />
                  <Select
                    label="Tax account (if tax applies)"
                    value={form.taxAccount || ""}
                    onChange={set("taxAccount")}
                    options={[
                      { value: "", label: "No tax account" },
                      ...options(
                        (a) =>
                          a.category ===
                            (kind === "invoice" ? "liability" : "asset") &&
                          a.currency === d.currency,
                      ),
                    ]}
                  />
                </>
              )}
            </View>
          ))}
          {docs.length === 0 && (
            <Text style={s.hint}>No {kind}s recorded.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderPayments() {
    const outstanding =
      data?.documentBalances.filter(
        (d) => d.status === "issued" && Number(d.outstanding) > 0,
      ) || [];
    return (
      <>
        <Card title="Record payment or receipt">
          <Select
            label="Invoice or bill"
            value={form.document || ""}
            onChange={set("document")}
            options={outstanding.map((d) => ({
              value: d.id,
              label: `${data?.documents.find((x) => x.id === d.id)?.kind} #${d.document_number} · ${amount(d.outstanding)} ${d.currency}`,
            }))}
          />
          <Select
            label="Cash or bank account"
            value={form.cash || ""}
            onChange={set("cash")}
            options={moneyAccounts}
          />
          <Select
            label="Receivable or payable control"
            value={form.control || ""}
            onChange={set("control")}
            options={options((a) =>
              ["receivable", "payable"].includes(a.subtype || ""),
            )}
          />
          <Field
            label="Amount"
            value={form.amount || ""}
            onChange={set("amount")}
            number
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Reference"
            value={form.reference || ""}
            onChange={set("reference")}
          />
          <Button
            label="Record and post"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !form.document ||
                  !form.cash ||
                  !form.control ||
                  !positive(form.amount || "")
                )
                  throw new Error(
                    "Complete the document, accounts and amount.",
                  );
                await financeAction("finance_record_payment", {
                  p_document: form.document,
                  p_cash_account: form.cash,
                  p_control_account: form.control,
                  p_amount: Number(form.amount),
                  p_date: form.date || today(),
                  p_reference: form.reference || null,
                });
                set("amount")("");
              }, "Payment posted.")
            }
          />
        </Card>
        <Card title="Outstanding balances">
          {outstanding.map((d) => (
            <Row
              key={d.id}
              label={`${data?.documents.find((x) => x.id === d.id)?.kind} #${d.document_number}`}
              detail={`Due ${d.due_date}`}
              value={`${amount(d.outstanding)} ${d.currency}`}
            />
          ))}
          {outstanding.length === 0 && (
            <Text style={s.hint}>No outstanding issued documents.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderBudgets() {
    return (
      <>
        <Card title="New budget">
          <Field label="Name" value={form.name || ""} onChange={set("name")} />
          <Field
            label="Starts"
            value={form.start || ""}
            onChange={set("start")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Ends"
            value={form.end || ""}
            onChange={set("end")}
            placeholder="YYYY-MM-DD"
          />
          <Select
            label="Expense account"
            value={form.account || ""}
            onChange={set("account")}
            options={options((a) => a.category === "expense")}
          />
          <Field
            label="Allocated amount"
            value={form.amount || ""}
            onChange={set("amount")}
            number
          />
          <Button
            label="Create budget draft"
            disabled={busy}
            onPress={createBudget}
          />
        </Card>
        <Card title="Budget performance">
          {data?.budgets.map((b) => (
            <View key={b.id} style={s.record}>
              <Row
                label={b.name}
                detail={`${b.starts_on} to ${b.ends_on}`}
                value={b.status}
              />
              {data.budgetLines
                .filter((l) => l.budget_id === b.id)
                .map((l) => {
                  const actual = posted
                    .filter(
                      (j) =>
                        j.entry_date >= b.starts_on &&
                        j.entry_date <= b.ends_on,
                    )
                    .flatMap((j) => relatedLines(j.id))
                    .filter((x) => x.account_id === l.account_id)
                    .reduce(
                      (n, x) => n + Number(x.debit) - Number(x.credit),
                      0,
                    );
                  return (
                    <Row
                      key={l.id}
                      label={account(l.account_id)?.name || "Account"}
                      detail={`Budget ${amount(l.amount)} · Actual ${amount(actual)}`}
                      value={amount(Number(l.amount) - actual)}
                    />
                  );
                })}
              {b.status === "draft" && (
                <Button
                  muted
                  label="Submit"
                  disabled={busy}
                  onPress={() => transition("budget", b.id, "submit")}
                />
              )}{" "}
              {b.status === "submitted" && (
                <Button
                  muted
                  label="Approve"
                  disabled={busy}
                  onPress={() => transition("budget", b.id, "approve")}
                />
              )}
            </View>
          ))}
          {!data?.budgets.length && (
            <Text style={s.hint}>No budgets recorded.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderAssets() {
    return (
      <>
        <Card title="New fixed asset">
          <Field
            label="Asset code"
            value={form.code || ""}
            onChange={set("code")}
          />
          <Field label="Name" value={form.name || ""} onChange={set("name")} />
          <Field
            label="Category"
            value={form.assetCategory || ""}
            onChange={set("assetCategory")}
          />
          <Field
            label="Purchase date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Purchase price"
            value={form.price || ""}
            onChange={set("price")}
            number
          />
          <Field
            label="Salvage value"
            value={form.salvage || "0"}
            onChange={set("salvage")}
            number
          />
          <Field
            label="Useful life in months"
            value={form.months || ""}
            onChange={set("months")}
            number
          />
          <Select
            label="Asset account"
            value={form.assetAccount || ""}
            onChange={set("assetAccount")}
            options={options((a) => a.category === "asset")}
          />
          <Select
            label="Depreciation expense"
            value={form.expenseAccount || ""}
            onChange={set("expenseAccount")}
            options={options((a) => a.category === "expense")}
          />
          <Select
            label="Accumulated depreciation"
            value={form.accumulatedAccount || ""}
            onChange={set("accumulatedAccount")}
            options={options((a) => a.category === "asset")}
          />
          <Button
            label="Register asset"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !farm.id ||
                  !form.code ||
                  !form.name ||
                  !form.assetCategory ||
                  !positive(form.price || "") ||
                  !positive(form.months || "") ||
                  !form.assetAccount ||
                  !form.expenseAccount ||
                  !form.accumulatedAccount
                )
                  throw new Error("Complete the asset and accounts.");
                await addFinanceRecord("finance_assets", {
                  farm_id: farm.id,
                  code: form.code,
                  name: form.name,
                  category: form.assetCategory,
                  purchased_on: form.date || today(),
                  purchase_price: Number(form.price),
                  salvage_value: Number(form.salvage || 0),
                  useful_life_months: Number(form.months),
                  asset_account_id: form.assetAccount,
                  depreciation_expense_account_id: form.expenseAccount,
                  accumulated_depreciation_account_id: form.accumulatedAccount,
                  created_by: user.id,
                });
              }, "Asset registered. Post its acquisition to the ledger below.")
            }
          />
        </Card>
        <Card title="Asset register">
          <Select
            label="Acquisition funding account"
            value={form.counter || ""}
            onChange={set("counter")}
            options={options((a) =>
              ["asset", "liability", "equity"].includes(a.category),
            )}
          />
          {data?.assets.map((a) => (
            <View key={a.id} style={s.record}>
              <Row
                label={`${a.code} · ${a.name}`}
                detail={`${a.category} · purchased ${a.purchased_on} · ${a.status}`}
                value={amount(a.purchase_price)}
              />
              {!data.journals.some(
                (j) =>
                  j.source_type === "asset_purchase" && j.source_id === a.id,
              ) && (
                <Button
                  muted
                  label="Post acquisition"
                  disabled={busy}
                  onPress={() =>
                    run(async () => {
                      if (!form.counter)
                        throw new Error("Choose the funding account.");
                      await financeAction("finance_record_asset_purchase", {
                        p_asset: a.id,
                        p_counter_account: form.counter,
                      });
                    }, "Asset acquisition posted.")
                  }
                />
              )}
              {a.status === "active" && (
                <Button
                  muted
                  label="Post monthly depreciation"
                  disabled={busy}
                  onPress={() =>
                    run(
                      () =>
                        financeAction("finance_depreciate_asset", {
                          p_asset: a.id,
                          p_date: form.date || today(),
                        }),
                      "Depreciation posted.",
                    )
                  }
                />
              )}
            </View>
          ))}
          {!data?.assets.length && (
            <Text style={s.hint}>No assets registered.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderLoans() {
    return (
      <>
        <Card title="New loan">
          <Field
            label="Reference"
            value={form.reference || ""}
            onChange={set("reference")}
          />
          <Field
            label="Lender"
            value={form.lender || ""}
            onChange={set("lender")}
          />
          <Field
            label="Principal"
            value={form.principal || ""}
            onChange={set("principal")}
            number
          />
          <Field
            label="Annual interest rate (%)"
            value={form.rate || ""}
            onChange={set("rate")}
            number
          />
          <Field
            label="Start date"
            value={form.start || ""}
            onChange={set("start")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Maturity date"
            value={form.end || ""}
            onChange={set("end")}
            placeholder="YYYY-MM-DD"
          />
          <Select
            label="Repayment frequency"
            value={form.frequency || "monthly"}
            onChange={set("frequency")}
            options={["monthly", "quarterly", "annual", "custom"].map((x) => ({
              value: x,
              label: x,
            }))}
          />
          <Select
            label="Loan liability account"
            value={form.liability || ""}
            onChange={set("liability")}
            options={options((a) => a.category === "liability")}
          />
          <Select
            label="Interest expense account"
            value={form.interestAccount || ""}
            onChange={set("interestAccount")}
            options={options((a) => a.category === "expense")}
          />
          <Button
            label="Register loan"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !farm.id ||
                  !form.reference ||
                  !form.lender ||
                  !positive(form.principal || "") ||
                  !form.start ||
                  !form.end ||
                  !form.liability ||
                  !form.interestAccount
                )
                  throw new Error("Complete the loan details.");
                await addFinanceRecord("finance_loans", {
                  farm_id: farm.id,
                  reference: form.reference,
                  lender: form.lender,
                  principal: Number(form.principal),
                  annual_interest_rate: Number(form.rate || 0),
                  starts_on: form.start,
                  matures_on: form.end,
                  repayment_frequency: form.frequency || "monthly",
                  liability_account_id: form.liability,
                  interest_account_id: form.interestAccount,
                  created_by: user.id,
                });
              }, "Loan registered. Post its disbursement below.")
            }
          />
        </Card>
        <Card title="Loan balances">
          <Select
            label="Disbursement cash or bank account"
            value={form.cash || ""}
            onChange={set("cash")}
            options={moneyAccounts}
          />
          {data?.loans.map((l) => (
            <View key={l.id} style={s.record}>
              <Row
                label={`${l.reference} · ${l.lender}`}
                detail={`Matures ${l.matures_on} · ${l.annual_interest_rate}% · ${l.status}`}
                value={amount(
                  Number(l.principal) -
                    data.repayments
                      .filter(
                        (r) =>
                          r.loan_id === l.id &&
                          data.journals.find((j) => j.id === r.journal_id)
                            ?.status === "posted",
                      )
                      .reduce((n, r) => n + Number(r.principal), 0),
                )}
              />
              {!data.journals.some(
                (j) =>
                  j.source_type === "loan_disbursement" && j.source_id === l.id,
              ) && (
                <Button
                  muted
                  label="Post disbursement"
                  disabled={busy}
                  onPress={() =>
                    run(async () => {
                      if (!form.cash)
                        throw new Error("Choose a cash or bank account.");
                      await financeAction("finance_disburse_loan", {
                        p_loan: l.id,
                        p_cash: form.cash,
                        p_date: form.date || today(),
                      });
                    }, "Loan disbursement posted.")
                  }
                />
              )}
            </View>
          ))}
          {!data?.loans.length && (
            <Text style={s.hint}>No loans recorded.</Text>
          )}
        </Card>
        <Card title="Repayment">
          <Select
            label="Loan"
            value={form.loan || ""}
            onChange={set("loan")}
            options={(data?.loans || [])
              .filter((x) => x.status === "active")
              .map((x) => ({
                value: x.id,
                label: `${x.reference} · ${x.lender}`,
              }))}
          />
          <Select
            label="Cash or bank account"
            value={form.cash || ""}
            onChange={set("cash")}
            options={moneyAccounts}
          />
          <Field
            label="Principal paid"
            value={form.principalPaid || ""}
            onChange={set("principalPaid")}
            number
          />
          <Field
            label="Interest paid"
            value={form.interestPaid || ""}
            onChange={set("interestPaid")}
            number
          />
          <Field
            label="Date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Button
            label="Post repayment"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !form.loan ||
                  !form.cash ||
                  Number(form.principalPaid || 0) +
                    Number(form.interestPaid || 0) <=
                    0
                )
                  throw new Error(
                    "Choose a loan, money account and repayment.",
                  );
                await financeAction("finance_repay_loan", {
                  p_loan: form.loan,
                  p_cash: form.cash,
                  p_principal: Number(form.principalPaid || 0),
                  p_interest: Number(form.interestPaid || 0),
                  p_date: form.date || today(),
                });
              }, "Repayment posted.")
            }
          />
        </Card>
      </>
    );
  }
  function renderValuations() {
    return (
      <>
        <Card title="Livestock valuation">
          <Select
            label="Animal or group"
            value={form.animal || ""}
            onChange={set("animal")}
            options={animals
              .filter((a) => a.status === "active")
              .map((a) => ({
                value: a.id,
                label: `${a.species_name} · ${a.identifier || a.id.slice(0, 8)}`,
              }))}
          />
          <Field
            label="Valuation date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Value"
            value={form.amount || ""}
            onChange={set("amount")}
            number
          />
          <Select
            label="Method"
            value={form.method || "cost"}
            onChange={set("method")}
            options={["cost", "market", "other"].map((x) => ({
              value: x,
              label: x,
            }))}
          />
          <Field
            label="Method and basis"
            value={form.policy || ""}
            onChange={set("policy")}
          />
          <Button
            label="Record valuation"
            disabled={busy}
            onPress={createValuation}
          />
        </Card>
        <Card title="Valuation history">
          {data?.valuations.map((v) => (
            <View key={v.id} style={s.record}>
              <Row
                label={
                  animals.find((a) => a.id === v.animal_id)?.species_name ||
                  "Animal"
                }
                detail={`${v.valued_on} · ${v.method}`}
                value={`${amount(v.amount)} ${v.currency} · ${v.status}`}
              />
              {v.status === "draft" && (
                <Button
                  muted
                  label="Approve"
                  disabled={busy}
                  onPress={() =>
                    run(
                      () =>
                        financeAction("finance_approve_valuation", {
                          p_valuation: v.id,
                        }),
                      "Valuation approved.",
                    )
                  }
                />
              )}
            </View>
          ))}
          {!data?.valuations.length && (
            <Text style={s.hint}>No livestock valuations recorded.</Text>
          )}
        </Card>
      </>
    );
  }
  function renderReports() {
    if (!data || !main) return null;
    const inPeriod = posted.filter(
      (j) => j.currency === currency && dateFilter(j.entry_date),
    );
    const throughDate = posted.filter(
      (j) => j.currency === currency && (!toDate || j.entry_date <= toDate),
    );
    const sums = (entries: typeof posted, id: string) =>
      entries
        .flatMap((j) => relatedLines(j.id))
        .filter((l) => l.account_id === id)
        .reduce(
          (result, l) => ({
            debit: result.debit + Number(l.debit),
            credit: result.credit + Number(l.credit),
          }),
          { debit: 0, credit: 0 },
        );
    const category = (kind: Account["category"], entries: typeof posted) =>
      accounts
        .filter((a) => a.category === kind && a.currency === currency)
        .reduce((total, a) => {
          const row = sums(entries, a.id);
          return (
            total +
            accountAmount(a, {
              id: a.id,
              debits: row.debit,
              credits: row.credit,
            })
          );
        }, 0);
    const income = category("income", inPeriod),
      expenses = category("expense", inPeriod);
    const cost = accounts
      .filter((a) => a.subtype === "cost_of_sales" && a.currency === currency)
      .reduce((sum, a) => {
        const row = sums(inPeriod, a.id);
        return sum + row.debit - row.credit;
      }, 0);
    const assets = category("asset", throughDate),
      liabilities = category("liability", throughDate),
      equity = category("equity", throughDate);
    const earnings =
      category("income", throughDate) - category("expense", throughDate);
    const openDocs = data.documentBalances.filter(
      (d) =>
        d.status === "issued" &&
        d.currency === currency &&
        Number(d.outstanding) > 0,
    );
    const groups = new Map<string, { income: number; expense: number }>();
    inPeriod
      .flatMap((j) => relatedLines(j.id))
      .forEach((l) => {
        if (!l.animal_id) return;
        const a = account(l.account_id);
        if (!a || !["income", "expense"].includes(a.category)) return;
        const group = groups.get(l.animal_id) || { income: 0, expense: 0 };
        if (a.category === "income")
          group.income += Number(l.credit) - Number(l.debit);
        else group.expense += Number(l.debit) - Number(l.credit);
        groups.set(l.animal_id, group);
      });
    const canExport =
      team.some(
        (member) => member.user_id === user.id && member.role === "owner",
      ) || data.permissions.some((p) => p.user_id === user.id && p.can_export);
    const trial = accounts
      .filter((a) => a.currency === currency)
      .map((a) => ({ account: a, ...sums(inPeriod, a.id) }));
    return (
      <>
        <Card title="Report filters">
          <Field
            label="From date"
            value={fromDate}
            onChange={setFromDate}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="To date"
            value={toDate}
            onChange={setToDate}
            placeholder="YYYY-MM-DD"
          />
          <Field label="Currency" value={currency} onChange={set("currency")} />
          <Text style={s.hint}>
            Income and expense are for the selected dates. Balance sheet is
            cumulative through the end date.
          </Text>
        </Card>
        <Card title="Profit and loss">
          <Row label="Revenue" value={amount(income)} />
          <Row label="Cost of sales" value={amount(cost)} />
          <Row label="Gross profit" value={amount(income - cost)} />
          <Row label="Other expenses" value={amount(expenses - cost)} />
          <Row label="Net profit / loss" value={amount(income - expenses)} />
        </Card>
        <Card title="Balance sheet">
          <Row label="Assets" value={amount(assets)} />
          <Row label="Liabilities" value={amount(liabilities)} />
          <Row label="Equity" value={amount(equity)} />
          <Row label="Cumulative earnings" value={amount(earnings)} />
          <Row
            label="Balance difference"
            value={amount(assets - liabilities - equity - earnings)}
          />
        </Card>
        <Card title="Trial balance · period movements">
          {trial.map(({ account: a, debit, credit }) => (
            <Row
              key={a.id}
              label={`${a.code} · ${a.name}`}
              detail={a.category}
              value={`${amount(debit)} Dr / ${amount(credit)} Cr`}
            />
          ))}
        </Card>
        <Card title="Customer and supplier aging">
          {openDocs.map((d) => (
            <Row
              key={d.id}
              label={`${data.documents.find((x) => x.id === d.id)?.kind} #${d.document_number} · ${party(d.party_id)?.name || ""}`}
              detail={
                d.due_date < today()
                  ? `Overdue since ${d.due_date}`
                  : `Due ${d.due_date}`
              }
              value={amount(d.outstanding)}
            />
          ))}
          {openDocs.length === 0 && (
            <Text style={s.hint}>No outstanding documents.</Text>
          )}
        </Card>
        <Card title="Livestock income and costs">
          {[...groups.entries()].map(([id, value]) => (
            <Row
              key={id}
              label={
                animals.find((a) => a.id === id)?.identifier ||
                animals.find((a) => a.id === id)?.species_name ||
                id.slice(0, 8)
              }
              detail={`Income ${amount(value.income)} · Costs ${amount(value.expense)}`}
              value={amount(value.income - value.expense)}
            />
          ))}
          {groups.size === 0 && (
            <Text style={s.hint}>
              No posted entries allocated to animals or groups.
            </Text>
          )}
        </Card>
        <Card title="Cash movements">
          {inPeriod
            .filter((j) =>
              relatedLines(j.id).some((l) =>
                ["cash", "bank", "mobile_money"].includes(
                  account(l.account_id)?.subtype || "",
                ),
              ),
            )
            .map((j) => {
              const flow = relatedLines(j.id)
                .filter((l) =>
                  ["cash", "bank", "mobile_money"].includes(
                    account(l.account_id)?.subtype || "",
                  ),
                )
                .reduce((n, l) => n + Number(l.debit) - Number(l.credit), 0);
              return (
                <Row
                  key={j.id}
                  label={`${j.entry_date} · ${j.description}`}
                  detail={j.entry_type}
                  value={amount(flow)}
                />
              );
            })}
        </Card>
        {Platform.OS === "web" && canExport && (
          <View style={s.actions}>
            <Button
              label="Print / save PDF"
              muted
              onPress={() => window.print()}
            />
            <Button
              label="Export trial balance CSV"
              muted
              onPress={() => {
                const csv = [
                  "Code,Account,Category,Currency,Debits,Credits",
                  ...trial.map(({ account: a, debit, credit }) =>
                    [a.code, a.name, a.category, a.currency, debit, credit]
                      .map((x) => `"${String(x).replace(/"/g, '""')}"`)
                      .join(","),
                  ),
                ].join("\r\n");
                const url = URL.createObjectURL(
                  new Blob([csv], { type: "text/csv" }),
                );
                const anchor = document.createElement("a");
                anchor.href = url;
                anchor.download = `pelit-trial-balance-${farm.id}.csv`;
                anchor.click();
                URL.revokeObjectURL(url);
              }}
            />
          </View>
        )}
      </>
    );
  }
  function renderBank() {
    const bankAccounts = options((a) =>
      ["bank", "mobile_money"].includes(a.subtype || ""),
    );
    const unmatched =
      data?.bankLines.filter((line) => !line.matched_journal_line_id) || [];
    return (
      <>
        <Card title="Bank and mobile money balances">
          {accounts
            .filter((a) => ["bank", "mobile_money"].includes(a.subtype || ""))
            .map((a) => (
              <Row
                key={a.id}
                label={`${a.code} · ${a.name}`}
                detail={a.currency}
                value={amount(
                  accountAmount(
                    a,
                    data?.accountBalances.find((x) => x.id === a.id),
                  ),
                )}
              />
            ))}
        </Card>
        <Card title="Enter statement line">
          <Text style={s.hint}>
            Enter the amount as positive for money received and negative for
            money paid. Match it with a posted movement below.
          </Text>
          <Select
            label="Bank account"
            value={form.bank || ""}
            onChange={set("bank")}
            options={bankAccounts}
          />
          <Field
            label="Statement date"
            value={form.date || ""}
            onChange={set("date")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="Signed amount"
            value={form.bankAmount || ""}
            onChange={set("bankAmount")}
          />
          <Field
            label="Reference"
            value={form.reference || ""}
            onChange={set("reference")}
          />
          <Field
            label="Description"
            value={form.description || ""}
            onChange={set("description")}
          />
          <Button
            label="Add statement line"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !farm.id ||
                  !form.bank ||
                  !form.bankAmount ||
                  !Number.isFinite(Number(form.bankAmount)) ||
                  Number(form.bankAmount) === 0
                )
                  throw new Error(
                    "Choose an account and enter a signed amount.",
                  );
                await addFinanceRecord("finance_bank_statement_lines", {
                  farm_id: farm.id,
                  account_id: form.bank,
                  statement_date: form.date || today(),
                  amount: Number(form.bankAmount),
                  reference: form.reference || null,
                  description: form.description || null,
                  created_by: user.id,
                });
                set("bankAmount")("");
              }, "Statement line saved.")
            }
          />
        </Card>
        <Card title="Unmatched statement lines">
          {unmatched.map((line) => {
            const candidates = posted
              .filter((j) => j.status === "posted")
              .flatMap((j) =>
                relatedLines(j.id)
                  .filter(
                    (l) =>
                      l.account_id === line.account_id &&
                      Number(l.debit) - Number(l.credit) ===
                        Number(line.amount),
                  )
                  .map((l) => ({
                    value: l.id,
                    label: `${j.entry_date} · #${j.journal_number} · ${j.description}`,
                  })),
              )
              .filter(
                (item) =>
                  !data?.bankLines.some(
                    (x) => x.matched_journal_line_id === item.value,
                  ),
              );
            return (
              <View key={line.id} style={s.record}>
                <Row
                  label={`${line.statement_date} · ${line.reference || "Statement"}`}
                  detail={line.description || account(line.account_id)?.name}
                  value={amount(line.amount)}
                />
                <Select
                  label="Matching posted movement"
                  value={form[`match_${line.id}`] || ""}
                  onChange={set(`match_${line.id}`)}
                  options={candidates}
                />
                <Button
                  muted
                  label="Match"
                  disabled={busy || !form[`match_${line.id}`]}
                  onPress={() =>
                    run(
                      () =>
                        financeAction("finance_match_bank_line", {
                          p_statement: line.id,
                          p_journal_line: form[`match_${line.id}`],
                        }),
                      "Statement movement matched.",
                    )
                  }
                />
              </View>
            );
          })}
          {unmatched.length === 0 && (
            <Text style={s.hint}>No unmatched statement lines.</Text>
          )}
        </Card>
        <Card title="Matched lines">
          {data?.bankLines
            .filter((line) => !!line.matched_journal_line_id)
            .map((line) => (
              <View key={line.id} style={s.record}>
                <Row
                  label={`${line.statement_date} · ${line.reference || "Statement"}`}
                  detail={account(line.account_id)?.name}
                  value={amount(line.amount)}
                />
                <Button
                  muted
                  label="Unmatch"
                  disabled={busy}
                  onPress={() =>
                    run(
                      () =>
                        financeAction("finance_unmatch_bank_line", {
                          p_statement: line.id,
                        }),
                      "Statement movement unmatched.",
                    )
                  }
                />
              </View>
            ))}
        </Card>
      </>
    );
  }
  function renderControls() {
    return (
      <>
        <Card title="Accounting policy">
          <Field
            label="Farm currency"
            value={form.currency || data?.settings?.currency || "TZS"}
            onChange={set("currency")}
          />
          <Field
            label="Approval threshold"
            value={form.threshold || ""}
            onChange={set("threshold")}
            number
          />
          <Field
            label="Livestock valuation policy"
            value={
              form.valuationPolicy || data?.settings?.valuation_policy || ""
            }
            onChange={set("valuationPolicy")}
          />
          <Button
            label="Save policy"
            disabled={busy}
            onPress={() =>
              run(async () => {
                const { supabase } = await import("../lib/supabase");
                const { error } = await supabase!
                  .from("finance_settings")
                  .upsert({
                    farm_id: farm.id,
                    currency,
                    approval_threshold: form.threshold
                      ? Number(form.threshold)
                      : null,
                    valuation_policy: form.valuationPolicy || null,
                    separate_approval_from_creator:
                      data?.settings?.separate_approval_from_creator || false,
                  });
                if (error) throw error;
              }, "Policy saved.")
            }
          />
        </Card>
        <Card title="Transfer between cash and bank">
          <Select
            label="From"
            value={form.from || ""}
            onChange={set("from")}
            options={moneyAccounts}
          />
          <Select
            label="To"
            value={form.to || ""}
            onChange={set("to")}
            options={moneyAccounts}
          />
          <Field
            label="Amount"
            value={form.amount || ""}
            onChange={set("amount")}
            number
          />
          <Field label="Date" value={form.date || ""} onChange={set("date")} />
          <Button
            label="Post transfer"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (
                  !farm.id ||
                  !form.from ||
                  !form.to ||
                  !positive(form.amount || "")
                )
                  throw new Error("Choose accounts and an amount.");
                await financeAction("finance_transfer", {
                  p_farm: farm.id,
                  p_from: form.from,
                  p_to: form.to,
                  p_amount: Number(form.amount),
                  p_date: form.date || today(),
                  p_reference: form.reference || "",
                });
              }, "Transfer posted.")
            }
          />
        </Card>
      </>
    );
  }
  function renderAudit() {
    return (
      <Card title="Financial activity">
        {data?.audit
          .sort((a, b) => b.id - a.id)
          .slice(0, 200)
          .map((item) => (
            <Row
              key={item.id}
              label={`${item.action} · ${item.entity}`}
              detail={item.changed_at}
              value={item.actor_id?.slice(0, 8) || "System"}
            />
          ))}
        {!data?.audit.length && (
          <Text style={s.hint}>No financial activity recorded.</Text>
        )}
      </Card>
    );
  }
  function renderAdmin() {
    if (
      !team.some(
        (member) => member.user_id === user.id && member.role === "owner",
      )
    )
      return (
        <Text style={s.hint}>
          Only a farm owner can assign finance permissions or change approval
          policy.
        </Text>
      );
    return (
      <>
        <Card title="Approval separation">
          <Row
            label="Different approver required"
            value={
              data?.settings?.separate_approval_from_creator ? "On" : "Off"
            }
          />
          <Button
            muted
            label={
              data?.settings?.separate_approval_from_creator
                ? "Allow creator approval"
                : "Require different approver"
            }
            disabled={busy}
            onPress={() =>
              run(async () => {
                const { supabase } = await import("../lib/supabase");
                const { error } = await supabase!
                  .from("finance_settings")
                  .upsert({
                    farm_id: farm.id,
                    separate_approval_from_creator:
                      !data?.settings?.separate_approval_from_creator,
                    currency,
                    approval_threshold:
                      data?.settings?.approval_threshold ?? null,
                    valuation_policy: data?.settings?.valuation_policy || null,
                  });
                if (error) throw error;
              }, "Approval policy updated.")
            }
          />
        </Card>
        <Card title="Finance permissions">
          {team
            .filter((member) => member.status === "active")
            .map((member) => {
              const p = data?.permissions.find(
                (row) => row.user_id === member.user_id,
              );
              return (
                <View key={member.user_id} style={s.record}>
                  <Row
                    label={member.full_name || member.user_id.slice(0, 8)}
                    detail={member.role}
                  />
                  {member.role === "owner" ? (
                    <Text style={s.hint}>
                      Farm owner has all finance permissions.
                    </Text>
                  ) : (
                    <View style={s.actions}>
                      {(
                        [
                          "record",
                          "approve",
                          "post",
                          "manage",
                          "export",
                        ] as const
                      ).map((action) => {
                        const key = `can_${action}` as const;
                        return (
                          <Button
                            key={action}
                            muted
                            disabled={busy}
                            label={`${p?.[key] ? "Granted: " : "Grant: "}${action}`}
                            onPress={() =>
                              run(async () => {
                                const { supabase } =
                                  await import("../lib/supabase");
                                const { error } = await supabase!
                                  .from("finance_permissions")
                                  .upsert({
                                    farm_id: farm.id,
                                    user_id: member.user_id,
                                    can_record: p?.can_record ?? false,
                                    can_approve: p?.can_approve ?? false,
                                    can_post: p?.can_post ?? false,
                                    can_manage: p?.can_manage ?? false,
                                    can_export: p?.can_export ?? false,
                                    [key]: !p?.[key],
                                  });
                                if (error) throw error;
                              }, "Finance permission updated.")
                            }
                          />
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })}
          {team.length === 0 && (
            <Text style={s.hint}>No team members loaded.</Text>
          )}
        </Card>
        <Card title="Accounting periods">
          <Field
            label="Start date"
            value={form.start || ""}
            onChange={set("start")}
            placeholder="YYYY-MM-DD"
          />
          <Field
            label="End date"
            value={form.end || ""}
            onChange={set("end")}
            placeholder="YYYY-MM-DD"
          />
          <Button
            label="Create period"
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (!farm.id || !form.start || !form.end)
                  throw new Error("Enter both dates.");
                await addFinanceRecord("accounting_periods", {
                  farm_id: farm.id,
                  starts_on: form.start,
                  ends_on: form.end,
                });
              }, "Period created.")
            }
          />
          {data?.periods.map((period) => (
            <View key={period.id} style={s.record}>
              <Row
                label={`${period.starts_on} to ${period.ends_on}`}
                value={period.status}
              />
              {period.status === "open" && (
                <Button
                  muted
                  label="Close period"
                  disabled={busy}
                  onPress={() =>
                    run(
                      () =>
                        financeAction("finance_close_period", {
                          p_period: period.id,
                        }),
                      "Period closed.",
                    )
                  }
                />
              )}
            </View>
          ))}
        </Card>
      </>
    );
  }
  const render = () => {
    switch (section) {
      case "overview":
        return renderOverview();
      case "accounts":
        return renderAccounts();
      case "journals":
        return renderJournals();
      case "ledger":
        return renderLedger();
      case "income":
        return renderCashEntry("income");
      case "expenses":
        return renderCashEntry("expense");
      case "customers":
        return renderParties("customer");
      case "suppliers":
        return renderParties("supplier");
      case "invoices":
        return renderDocuments("invoice");
      case "bills":
        return renderDocuments("bill");
      case "payments":
        return renderPayments();
      case "bank":
        return renderBank();
      case "budgets":
        return renderBudgets();
      case "assets":
        return renderAssets();
      case "loans":
        return renderLoans();
      case "valuations":
        return renderValuations();
      case "reports":
        return renderReports();
      case "controls":
        return (
          <>
            {renderControls()}
            {renderAdmin()}
          </>
        );
      case "audit":
        return renderAudit();
      case "legacy":
        return renderLegacy();
    }
  };
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={s.page}
    >
      <Pressable onPress={onBack}>
        <Text style={s.back}>← Back to overview</Text>
      </Pressable>
      <Text style={s.title}>Finance & accounting</Text>
      <Text style={s.subtitle}>
        {farm.name} · Structured records and posted ledger
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.tabs}
      >
        {sections.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              setSection(item.id);
              setError("");
              setNotice("");
            }}
            style={[s.tab, section === item.id && s.activeTab]}
          >
            <Text style={[s.tabText, section === item.id && s.activeTabText]}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {loading && <Text style={s.hint}>Loading finance records…</Text>}
      {!!error && (
        <Card>
          <Text style={s.error}>{error}</Text>
          <Button label="Retry" muted onPress={refresh} />
        </Card>
      )}
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.notice}>
          {notice}
        </Text>
      )}
      {!loading && data && render()}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: {
    padding: 24,
    paddingBottom: 80,
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
  },
  back: { color: colors.primary, fontSize: 13, marginBottom: 20 },
  title: { fontSize: 30, color: colors.ink, fontWeight: "500" },
  subtitle: {
    fontSize: 14,
    color: colors.muted,
    marginTop: 7,
    marginBottom: 24,
  },
  tabs: { flexGrow: 0, marginBottom: 22 },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  activeTab: { borderColor: colors.primary, borderBottomWidth: 2 },
  tabText: { color: colors.muted, fontSize: 13 },
  activeTabText: { color: colors.primary, fontWeight: "600" },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 18,
    marginBottom: 18,
  },
  cardTitle: {
    fontSize: 17,
    color: colors.ink,
    fontWeight: "600",
    marginBottom: 15,
  },
  field: { marginBottom: 14 },
  label: { fontSize: 12, color: colors.muted, marginBottom: 6 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 5,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    justifyContent: "center",
    color: colors.ink,
    fontSize: 14,
  },
  choices: {
    maxHeight: 180,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  choice: {
    minHeight: 42,
    padding: 10,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  value: { color: colors.ink, fontSize: 14 },
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: 17,
    minHeight: 42,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 9,
    alignSelf: "flex-start",
  },
  buttonText: { color: colors.card, fontSize: 13, fontWeight: "600" },
  mutedButton: { backgroundColor: colors.primarySoft },
  mutedButtonText: { color: colors.primary },
  disabled: { opacity: 0.5 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  rowLabel: { color: colors.ink, fontSize: 14 },
  rowValue: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "right",
    maxWidth: "50%",
  },
  detail: { fontSize: 12, color: colors.muted, marginTop: 4 },
  hint: { color: colors.muted, fontSize: 13, lineHeight: 20, marginBottom: 15 },
  error: { color: colors.error, fontSize: 13, marginBottom: 10 },
  notice: { color: colors.success, fontSize: 13, marginBottom: 15 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 20 },
  stat: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 7,
    padding: 16,
    minWidth: 160,
    flexGrow: 1,
  },
  statValue: { fontSize: 19, color: colors.ink, fontWeight: "600" },
  line: {
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingTop: 15,
    marginTop: 7,
  },
  record: {
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
});
