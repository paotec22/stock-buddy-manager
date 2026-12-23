-- Purchases & Reconciliation Persistence Migration (corrected)
-- Creates real Supabase tables for Stock Purchases, Company Accounts, and
-- Bank Statement Transactions with strict RLS, indexes, updated_at triggers,
-- Realtime publication, and a non-breaking clean view over "inventory list".

-- Shared updated_at trigger helper (locked search_path)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 1. Stock Purchases
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_name TEXT NOT NULL CHECK (char_length(trim(vendor_name)) > 0),
  item_name TEXT NOT NULL CHECK (char_length(trim(item_name)) > 0),
  inventory_id BIGINT NULL REFERENCES public."inventory list"(id) ON DELETE SET NULL,
  unit_cost_price NUMERIC(14, 2) NOT NULL CHECK (unit_cost_price >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  total_cost NUMERIC(14, 2) NOT NULL CHECK (total_cost >= 0),
  retail_price NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (retail_price >= 0),
  payment_account TEXT NOT NULL DEFAULT 'Unassigned',
  invoice_ref TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT 'Ikeja',
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NULL,
  user_id UUID NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.purchases TO authenticated;
GRANT ALL ON public.purchases TO service_role;

ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.purchases FROM anon;

DROP POLICY IF EXISTS "Authenticated users can view purchases" ON public.purchases;
DROP POLICY IF EXISTS "Authorized staff can insert purchases" ON public.purchases;
DROP POLICY IF EXISTS "Authorized staff can update purchases" ON public.purchases;
DROP POLICY IF EXISTS "Admins can delete purchases" ON public.purchases;

CREATE POLICY "Authenticated users can view purchases"
  ON public.purchases FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authorized staff can insert purchases"
  ON public.purchases FOR INSERT TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager', 'user')
  );

CREATE POLICY "Authorized staff can update purchases"
  ON public.purchases FOR UPDATE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  )
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

CREATE POLICY "Admins can delete purchases"
  ON public.purchases FOR DELETE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin')
  );

CREATE INDEX IF NOT EXISTS idx_purchases_purchase_date ON public.purchases (purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchases_location ON public.purchases (location);
CREATE INDEX IF NOT EXISTS idx_purchases_vendor_name ON public.purchases (vendor_name);
CREATE INDEX IF NOT EXISTS idx_purchases_inventory_id ON public.purchases (inventory_id);

DROP TRIGGER IF EXISTS trg_purchases_updated_at ON public.purchases;
CREATE TRIGGER trg_purchases_updated_at
  BEFORE UPDATE ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Company Accounts (Bank Accounts, POS Merchants, Cash Tills)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.company_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
  account_number TEXT NOT NULL CHECK (char_length(trim(account_number)) > 0),
  bank_name TEXT NOT NULL DEFAULT 'Commercial Bank',
  type TEXT NOT NULL CHECK (type IN ('bank', 'pos', 'cash_till')) DEFAULT 'bank',
  opening_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  user_id UUID NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.company_accounts TO authenticated;
GRANT ALL ON public.company_accounts TO service_role;

ALTER TABLE public.company_accounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.company_accounts FROM anon;

DROP POLICY IF EXISTS "Authenticated users can view company accounts" ON public.company_accounts;
DROP POLICY IF EXISTS "Admins can insert company accounts" ON public.company_accounts;
DROP POLICY IF EXISTS "Admins can update company accounts" ON public.company_accounts;
DROP POLICY IF EXISTS "Admins can delete company accounts" ON public.company_accounts;

CREATE POLICY "Authenticated users can view company accounts"
  ON public.company_accounts FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can insert company accounts"
  ON public.company_accounts FOR INSERT TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  );

CREATE POLICY "Admins can update company accounts"
  ON public.company_accounts FOR UPDATE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  )
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  );

CREATE POLICY "Admins can delete company accounts"
  ON public.company_accounts FOR DELETE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin')
  );

CREATE INDEX IF NOT EXISTS idx_company_accounts_type ON public.company_accounts (type);

DROP TRIGGER IF EXISTS trg_company_accounts_updated_at ON public.company_accounts;
CREATE TRIGGER trg_company_accounts_updated_at
  BEFORE UPDATE ON public.company_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Bank Statement Transactions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bank_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES public.company_accounts(id) ON DELETE CASCADE,
  account_name TEXT NOT NULL DEFAULT 'Company Account',
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal')),
  reference TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'Bank Transfer',
  reconciled BOOLEAN NOT NULL DEFAULT false,
  matched_sale_id TEXT NULL,
  matched_expense_id TEXT NULL,
  user_id UUID NULL DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bank_transactions TO authenticated;
GRANT ALL ON public.bank_transactions TO service_role;

ALTER TABLE public.bank_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bank_transactions FROM anon;

DROP POLICY IF EXISTS "Authenticated users can view bank transactions" ON public.bank_transactions;
DROP POLICY IF EXISTS "Authorized staff can insert bank transactions" ON public.bank_transactions;
DROP POLICY IF EXISTS "Authorized staff can update bank transactions" ON public.bank_transactions;
DROP POLICY IF EXISTS "Admins can delete bank transactions" ON public.bank_transactions;

CREATE POLICY "Authenticated users can view bank transactions"
  ON public.bank_transactions FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authorized staff can insert bank transactions"
  ON public.bank_transactions FOR INSERT TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  );

CREATE POLICY "Authorized staff can update bank transactions"
  ON public.bank_transactions FOR UPDATE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  )
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader')
  );

CREATE POLICY "Admins can delete bank transactions"
  ON public.bank_transactions FOR DELETE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin')
  );

CREATE INDEX IF NOT EXISTS idx_bank_transactions_date ON public.bank_transactions (transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_account ON public.bank_transactions (account_id);
CREATE INDEX IF NOT EXISTS idx_bank_transactions_reconciled ON public.bank_transactions (reconciled);

DROP TRIGGER IF EXISTS trg_bank_transactions_updated_at ON public.bank_transactions;
CREATE TRIGGER trg_bank_transactions_updated_at
  BEFORE UPDATE ON public.bank_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Enable Realtime Publication (Idempotent)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH tbl IN ARRAY ARRAY['purchases', 'company_accounts', 'bank_transactions']
    LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END LOOP;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 5. Non-breaking Compatibility View for cleaner inventory naming
--    (Existing queries against "inventory list" continue working unchanged.)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.inventory_items
WITH (security_invoker = true) AS
SELECT * FROM public."inventory list";

GRANT SELECT ON public.inventory_items TO authenticated;
GRANT SELECT ON public.inventory_items TO service_role;