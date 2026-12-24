# SI Manager — Product Roadmap & Multi-Organization Conversion Blueprint

> **Purpose**: Single, future-referenceable specification for engineers and AI coding agents continuing work on SI Manager.
> **Last updated**: 2026-12-23
> **Current stack**: React 18 · Vite 8 · TypeScript · Tailwind CSS · shadcn/ui · React Query · Supabase (Auth, Postgres, Storage, Realtime, Edge Functions) · Express (`server.ts`)

---

## Status Legend
- `[x]` Implemented in codebase (check migration/deploy notes if a Supabase Dashboard step is required)
- `[ ]` Planned / not yet implemented
- `[!]` External action required in Supabase Dashboard (SQL migration or Edge Function deploy)

---

## Part 1 — Immediate Stabilization & Hygiene (Completed Baseline)

- `[x]` Store future roadmap and multi-organization blueprint in `/ROADMAP.md`
- `[x]` Remove fake seed data (`DEFAULT_PURCHASES`, `DEFAULT_ACCOUNTS`, `initialTxns`) and `localStorage` persistence from **Purchases** and **Reconciliation**, backed by real Supabase tables (`public.purchases`, `public.company_accounts`, `public.bank_transactions`) — applied live via `20261223233247_9e084178-8c0d-43c4-9144-bd395315737b.sql` & `20261223233437_90080b6f-058a-4ca2-8028-545f44cbb5ec.sql`
- `[x]` Centralize organization branding, branches, contact/WhatsApp numbers, bank instructions, and invoice footer into `src/config/organization.ts` (and matching env-configurable server defaults in `server.ts`)
- `[x]` Harden `supabase/functions/database-operations/index.ts` so backup imports default to non-destructive **merge/upsert by ID**; destructive full replace requires explicit `mode: "replace"` + `confirmReplace: true` (Super Admin only) `[!]` Redeploy `database-operations` Edge Function in Supabase
- `[x]` Replace `window.confirm` in `src/pages/Catalogue.tsx` with an in-app shadcn `AlertDialog` for batch WebP optimization
- `[x]` Add full PWA installability (`vite-plugin-pwa`, crisp PNG icons including maskable + `apple-touch-icon.png`, iOS Safari meta tags, `usePWAInstall` hook, and `PWAInstallButton` with iOS instructions modal)
- `[x]` Remove unused hooks/components/shadcn wrappers/stub Drizzle files, unify lockfile on `package-lock.json` (matching GitHub Actions `npm ci`), and remove unused npm packages
- `[x]` Add non-breaking SQL compatibility view `public.inventory_items` aliasing `public."inventory list"` inside the migration (without breaking live queries)

---

## Part 2 — Recommended Future Product Roadmap

### Phase 1 — Stabilize Core Data & Modularize Oversized Pages (Near-Term)
- `[x]` Apply Purchases & Reconciliation persistence migration live (`20261223233247_...` & `20261223233437_...`); remaining deploy step: redeploy `database-operations`, `chat-agent`, and `public-catalogue` Edge Functions
- `[x]` Link **Stock Purchases** directly to inventory restock via an atomic Postgres RPC (`public.record_stock_purchase(...)` — updates `"inventory list"."Quantity"` & `"Total"`, and optionally `"Price"` for authorized staff, inside one DB transaction with graceful client fallback) `[!]` Run `supabase/migrations/20261223235000_summary_and_purchase_rpcs.sql` in Supabase SQL Editor
- `[x]` Push Dashboard KPIs, profit/COGS, runway intelligence, payment breakdown, and chart series into Postgres via `public.get_dashboard_summary(...)` (with supporting indexes and graceful client fallback) `[!]` Included in `supabase/migrations/20261223235000_summary_and_purchase_rpcs.sql`
- `[ ]` Link **Bank Reconciliation** directly to `sales`, `expenses`, and `purchases` via optional foreign keys (`matched_sale_id`, `matched_expense_id`, `matched_purchase_id`) and atomic auto-reconcile RPC
- `[ ]` Modularize oversized pages into domain components + hooks (target < 350 lines per page file):
  - `src/pages/Customers.tsx` (~1,525 lines) → `src/components/customers/` + `useCustomersPage.ts`
  - `src/pages/PublicCatalogue.tsx` (~1,403 lines) → `src/components/public-catalogue/` + `usePublicCatalogue.ts`
  - `src/pages/Reconciliation.tsx` → `src/components/reconciliation/` + `useReconciliationData.ts`
  - `src/pages/Catalogue.tsx` (~936 lines) → extract print/share/optimize handlers into hooks
  - `src/pages/Expenses.tsx` (~920 lines) → split Expenses tab & Installations tab cleanly
  - `src/pages/Dashboard.tsx` (~813 lines) → move KPI aggregations and queries into `src/hooks/useDashboardMetrics.ts`
- `[ ]` Migrate remaining queries from `public."inventory list"` to the clean `public.inventory_items` view (or perform a staged table rename behind compatibility views once all clients update)
- `[ ]` Add Playwright/E2E smoke tests covering Auth → Inventory → Sale → Invoice → Reconciliation → Public Catalogue

### Phase 2 — Operational Velocity & Financial Accuracy (Mid-Term)
- `[ ]` **Real POS / Receipt Workflows**: Thermal printer CSS template (58mm/80mm) + sequential server-generated receipt/invoice numbers per branch (`INV-IKJ-2026-0001`)
- `[ ]` **Branch Transfer Workflow**: Convert `installation_requests` / Stock Requests into full two-step transfer orders (`pending` → `in_transit` → `received`) with atomic stock decrement/increment between branches
- `[ ]` **Audit & Approval Controls**: Immutable audit trail for price changes, stock adjustments, discounts above threshold, voids, and credit sales
- `[ ]` **Automated Low-Stock & Receivables Alerts**: Scheduled Supabase Edge Function / cron job for low-stock reorder digests and overdue customer invoice reminders (Email / WhatsApp deep links)
- `[ ]` **True Cost of Goods Sold (COGS)**: Weighted-average or FIFO cost tracking fed by `purchases` instead of a single static `cost_price` column
- `[ ]` **Offline Conflict Resolution**: Upgrade `useSyncQueue` with optimistic timestamps/version checks so concurrent offline edits surface a merge prompt instead of last-write-wins

### Phase 3 — Multi-Organization SaaS Architecture (Strategic)
Execute **Part 3** below in full sequence.

### Phase 4 — Commercial & Scale Layer (Long-Term)
- `[ ]` **Self-Serve Onboarding & Billing**: Org creation wizard (branding, branches, currency, tax/VAT rate, bank details), Stripe/Paystack subscription billing, plan entitlements (seats, branches, storage, AI marketing credits)
- `[ ]` **White-Label Public Catalogues**: Per-organization custom slug (`/s/:orgSlug/catalogue`) and optional custom domain routing with dynamic OpenGraph meta tags
- `[ ]` **External Accounting & Payment Integrations**: Paystack/Flutterwave webhook reconciliation, bank feed imports, QuickBooks/Xero/CSV ledger exports
- `[ ]` **API Keys & Webhooks**: Scoped org API tokens + outbound webhooks for e-commerce / ERP sync
- `[ ]` **Observability & Compliance**: Structured error reporting, per-org backup export/restore schedules, GDPR/NDPR data retention and export tools

---

## Part 3 — Stepwise Multi-Organization (Multi-Tenant) Conversion Plan

**Recommended Architecture**: **Shared PostgreSQL database with strict `org_id` + Postgres Row-Level Security (RLS)** for Standard/Pro organizations, keeping the option to route Enterprise organizations to a dedicated Supabase project/database later.

### Step 1 — Add Organization & Membership Schema (Additive, Non-Breaking)
- `[ ]` Create core tenant tables in a new SQL migration:
  - `public.organizations` (`id uuid pk`, `slug text unique`, `name text`, `legal_name text`, `logo_url text`, `brand_color text`, `currency_code text default 'NGN'`, `tax_rate numeric default 0`, `phone text`, `whatsapp text`, `address text`, `invoice_bank_name text`, `invoice_account_number text`, `invoice_account_name text`, `settings jsonb default '{}'`, `created_at timestamptz`)
  - `public.org_branches` (`id uuid pk`, `org_id uuid fk`, `code text`, `name text`, `address text`, `is_default boolean`, `is_active boolean`, unique `(org_id, code)`)
  - `public.org_memberships` (`id uuid pk`, `org_id uuid fk`, `user_id uuid fk auth.users`, `role text`, `status text`, `invited_by uuid`, `created_at timestamptz`, unique `(org_id, user_id)`)
  - `public.org_invitations` (`id uuid pk`, `org_id uuid fk`, `email text`, `role text`, `token_hash text`, `expires_at timestamptz`, `accepted_at timestamptz`)
- `[ ]` Add nullable `org_id uuid references public.organizations(id)` + `branch_id uuid references public.org_branches(id)` (where applicable) to **every operational table**:
  - `"inventory list"`, `accessories`, `sales`, `customers`, `expenses`, `installations`, `installation_requests`, `invoices`, `invoice_items`, `purchases`, `company_accounts`, `bank_transactions`, `activity_logs`, `profile_assignments`
- `[ ]` Add `default_org_id uuid` to `public.profiles`

### Step 2 — Seed Default Tenant & Backfill Existing Data
- `[ ]` Insert the existing business (Puido Smart Solutions) into `public.organizations` with its current branding/bank/contact values
- `[ ]` Seed `Ikeja`, `Cement`, and `Uyo` into `public.org_branches`
- `[ ]` Backfill every existing `public.profiles` row into `public.org_memberships` preserving existing roles (`super_admin`, `admin`, `uploader`, `inventory_manager`, `user`)
- `[ ]` Backfill `org_id` (and `branch_id` where `location` matches) across all existing rows in all operational tables
- `[ ]` Verify zero `NULL` `org_id` rows across all tables, then apply `ALTER COLUMN org_id SET NOT NULL` and create composite indexes `(org_id, created_at DESC)`, `(org_id, branch_id)`, etc.
- `[ ]` Replace global unique constraints (e.g., `("Item Description", "location")`, `invoice_number`, customer email/phone) with **org-scoped** unique constraints `(org_id, ...)`

### Step 3 — Tenant-Scoped RLS Policies & Hardened RPCs
- `[ ]` Create `SECURITY DEFINER` helpers with locked `SET search_path = public`:
  - `public.current_org_ids()` → returns set of `org_id`s where `auth.uid()` has an active membership
  - `public.has_org_role(target_org_id uuid, allowed_roles text[])` → checks membership + role for that specific org
  - `public.is_platform_super_admin()` → separate platform-level role check (never rely on hardcoded email strings in app code)
- `[ ]` Rewrite RLS policies on **all operational tables** to require:
  - `USING (org_id IN (SELECT public.current_org_ids()))`
  - `WITH CHECK (org_id IN (SELECT public.current_org_ids()) AND public.has_org_role(org_id, ...))`
- `[ ]` Update all `SECURITY DEFINER` RPCs (`delete_multiple_inventory_items`, `upsert_inventory_item`, future purchase/reconcile RPCs) to accept/validate `p_org_id` and assert `public.has_org_role(p_org_id, ...)`
- `[ ]` Add DB triggers ensuring child foreign keys (`sales.item_id`, `sales.customer_id`, `invoice_items.invoice_id`, `bank_transactions.account_id`) belong to the **same `org_id`** as the parent row (prevents cross-tenant FK linking)

### Step 4 — Isolate Storage, Realtime, Edge Functions & Offline Cache
- `[ ]` **Storage (`inventory-images`)**: Prefix all object paths as `{org_id}/{item_id}/{filename}`. Update storage RLS policies to enforce `(storage.foldername(name))[1]::uuid IN (SELECT public.current_org_ids())` and role check on writes
- `[ ]` **Realtime (`useGlobalRealtimeSync.ts` & `src/lib/realtimeSync.ts`)**:
  - Change channel name from global `"global-app-realtime-sync"` to ``org:${activeOrgId}:sync``
  - Add `filter: `org_id=eq.${activeOrgId}`` to every `postgres_changes` listener
  - Never allow broadcast events from another org to invalidate queries
- `[ ]` **Edge Functions**:
  - `database-operations`: Require `orgId`, verify caller holds `admin`/`super_admin` in **that** org, filter all exports and merge/replace imports strictly by `.eq("org_id", orgId)`, never accept caller-supplied `org_id` mismatches
  - `public-catalogue`: Require `orgSlug` (or signed org token) and return only that org's catalogue items + org branding (never leak another org's inventory)
  - `chat-agent` & `/api/marketing/generate-posts` (`server.ts`): Scope context, prompts, and fallback copy strictly to the caller's active `org` metadata (name, WhatsApp, branches, tone)
- `[ ]` **Client Cache & Offline Storage**:
  - Prefix IndexedDB database name and localStorage keys by `orgId` (`si-manager-offline-${orgId}`, `si_img_url_${orgId}_...`)
  - Prefix every React Query key with `activeOrgId` (or call `queryClient.clear()` + switch IndexedDB store on org switch) so stale records from Org A never flash inside Org B

### Step 5 — Frontend `OrganizationProvider` & Org Switching UX
- `[ ]` Replace direct imports of `DEFAULT_ORGANIZATION` from `src/config/organization.ts` with a `useOrganization()` hook backed by `OrganizationProvider` (keeping `DEFAULT_ORGANIZATION` only as fallback type/seed defaults)
- `[ ]` Load active memberships on sign-in; auto-select `default_org_id` (or show Org Picker if user belongs to 2+ orgs with no default)
- `[ ]` Add Org Switcher dropdown in `TopNavbar` and Organization Settings tab in `/settings` (edit name, logo, branches, bank instructions, WhatsApp/phone, currency, tax rate, invite members)
- `[ ]` Replace hardcoded branch dropdowns (`"Ikeja"`, `"Cement"`, `"Uyo"`) across Inventory, Sales, Expenses, Purchases, Reports, and Catalogue with dynamic `orgBranches` from `useOrganization()`
- `[ ]` Update public routes to support `/s/:orgSlug/catalogue` while preserving `/share/catalogue` as an alias for the default organization during migration

### Step 6 — Cross-Tenant Security Verification & Enterprise Isolation Tier
- `[ ]` Write automated cross-tenant isolation tests using two test orgs (`Org A`, `Org B`):
  - Org A user cannot `SELECT`, `INSERT`, `UPDATE`, or `DELETE` Org B rows on any table
  - Org A user cannot read/overwrite Org B Storage files or pass Org B IDs to Edge Functions/RPCs
  - Switching Org A → Org B in UI clears query cache, re-subscribes Realtime channel, swaps branding/currency/branches, and never flashes Org A records
- `[ ]` Verify role boundaries per org (e.g., Admin in Org A + Read-only User in Org B cannot edit Org B)
- `[ ]` **Optional Enterprise DB-per-Org Tier**: Introduce a lightweight tenant control plane mapping `orgSlug → { supabaseUrl, supabaseAnonKey }` so high-compliance customers can run on completely isolated Supabase projects using the exact same frontend codebase

---

## Codebase Reference Map

| Concern | Key Files |
| --- | --- |
| Org branding & branches config | `src/config/organization.ts`, `server.ts` |
| Finance tables persistence | `supabase/migrations/20261223233247_9e084178-8c0d-43c4-9144-bd395315737b.sql`, `src/services/financeTables.ts`, `src/pages/Purchases.tsx`, `src/pages/Reconciliation.tsx` |
| Server-side RPCs & summary | `supabase/migrations/20261223235000_summary_and_purchase_rpcs.sql`, `src/utils/supabaseRpc.ts`, `src/hooks/useDashboardData.ts` |
| Realtime autosync | `src/lib/realtimeSync.ts`, `src/hooks/useGlobalRealtimeSync.ts` |
| Offline sync queue | `src/hooks/useBackgroundSync.ts`, `src/hooks/usePullSync.ts`, `src/hooks/useSyncQueue.ts`, `src/hooks/useOfflineInventoryOperations.ts` |
| Backup/restore Edge Function | `supabase/functions/database-operations/index.ts`, `src/components/settings/DatabaseManagementSection.tsx` |
| Security hardening baseline | `supabase/migrations/20261218100000_security_audit_hardening.sql` |
| PWA setup | `vite.config.ts`, `index.html`, `src/hooks/usePWAInstall.ts`, `src/components/PWAInstallButton.tsx` |
