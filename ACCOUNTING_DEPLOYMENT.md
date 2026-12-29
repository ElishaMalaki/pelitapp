# Accounting rollout

The finance workspace reads and writes real Supabase records. No example accounts, transactions, users, or balances are inserted by the application or the migrations.

## Database gate

Apply migrations in numeric order. The farm-creation migration `012_create_farm_for_user.sql` must be present before `013_accounting_foundation.sql`, followed by `014_accounting_workflows.sql` and `015_finance_controls.sql`. Apply each as a migration using the connected Supabase project, then confirm all three appear in migration history. Do not paste a service-role key into the app or commit it.

Before using the finance workspace in production, verify on the connected project that:

1. A farm owner can load the chart of accounts and create real accounts without permission errors.
2. A member without finance access cannot read financial tables or call posting RPCs.
3. A finance recorder can submit a balanced journal but cannot post without posting permission.
4. An approver cannot approve their own record when separation is enabled.
5. A posted entry cannot be edited; a reversal preserves both sides of the audit trail.
6. Invoices, bills, payments, loan repayments, depreciation, and bank matches produce the expected ledger balances using real farm records.
7. A closed period prevents new postings dated inside it.

The new statements are based on posted double-entry records. Earlier single-entry `finance_transactions` remain visible under “Earlier records” and are not silently converted into the new ledger. Reconcile and migrate those records deliberately before relying on combined historical reports.

## Not yet complete

The requested specification also includes livestock-sale and inventory journal automation, asset disposal, attachment storage, loan amortisation schedules, multi-farm comparison, full account maintenance, richer export formats, and owner-managed invitations. These need their own implementation and live database tests. Do not describe this rollout as the complete specification until those flows are delivered and verified.
