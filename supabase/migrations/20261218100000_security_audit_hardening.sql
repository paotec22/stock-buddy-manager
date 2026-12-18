-- Security Audit Hardening Migration (2026-12-18)
-- Idempotent SQL hardening for RLS policies, role escalation prevention,
-- storage bucket write restrictions, and SECURITY DEFINER functions.
-- Run this migration in the Supabase Dashboard SQL Editor to apply live.

-- 1. Remove anonymous full read/write/delete access on public.accessories
DROP POLICY IF EXISTS "Allow anon read write accessories" ON public.accessories;
DROP POLICY IF EXISTS "Allow all for authenticated users" ON public.accessories;

REVOKE ALL ON public.accessories FROM anon;

CREATE POLICY "Authenticated users can view accessories"
  ON public.accessories FOR SELECT TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Authorized staff can insert accessories"
  ON public.accessories FOR INSERT TO authenticated
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

CREATE POLICY "Authorized staff can update accessories"
  ON public.accessories FOR UPDATE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  )
  WITH CHECK (
    public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

CREATE POLICY "Admins can delete accessories"
  ON public.accessories FOR DELETE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin')
  );

-- 2. Restrict customer deletions to admins/super_admins (prevent any user wiping client directory)
DROP POLICY IF EXISTS "Authenticated users can delete customers" ON public.customers;

CREATE POLICY "Admins can delete customers"
  ON public.customers FOR DELETE TO authenticated
  USING (
    public.get_current_user_role() IN ('super_admin', 'admin')
  );

-- 3. Restrict inventory-images storage bucket writes to authorized staff roles
DROP POLICY IF EXISTS "Authenticated users can insert inventory images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update inventory images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete inventory images" ON storage.objects;

-- Drop earlier policy names if created under different labels
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND (qual LIKE '%inventory-images%' OR with_check LIKE '%inventory-images%')
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE')
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Authorized staff can upload inventory images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'inventory-images'
    AND public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

CREATE POLICY "Authorized staff can update inventory images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'inventory-images'
    AND public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  )
  WITH CHECK (
    bucket_id = 'inventory-images'
    AND public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

CREATE POLICY "Admins and staff can delete inventory images"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'inventory-images'
    AND public.get_current_user_role() IN ('super_admin', 'admin', 'uploader', 'inventory_manager')
  );

-- 4. Update prevent_role_escalation to recognize both 'admin' and 'super_admin'
--    and prevent non-super-admins from granting or modifying 'super_admin' accounts.
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    -- Allow service_role / trusted DB operations
    RETURN NEW;
  END IF;

  caller_role := public.get_current_user_role();

  IF OLD.role IS DISTINCT FROM NEW.role THEN
    IF auth.uid() = NEW.id THEN
      RAISE EXCEPTION 'Users cannot modify their own role';
    END IF;

    IF caller_role NOT IN ('admin', 'super_admin') THEN
      RAISE EXCEPTION 'Only administrators can modify user roles';
    END IF;

    IF (OLD.role = 'super_admin' OR NEW.role = 'super_admin') AND caller_role != 'super_admin' THEN
      RAISE EXCEPTION 'Only a Super Admin can modify or assign the super_admin role';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- 5. Update SECURITY DEFINER inventory functions to support 'super_admin' alongside 'admin'
CREATE OR REPLACE FUNCTION public.delete_multiple_inventory_items(item_ids bigint[])
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.get_current_user_role() NOT IN ('admin', 'super_admin') THEN
    RAISE EXCEPTION 'Access Denied: Only administrators are authorized to execute bulk inventory deletion.';
  END IF;

  IF item_ids IS NULL OR array_length(item_ids, 1) IS NULL THEN
    RAISE EXCEPTION 'Invalid item IDs provided.';
  END IF;

  DELETE FROM "inventory list"
  WHERE id = ANY(item_ids);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_multiple_inventory_items(bigint[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_multiple_inventory_items(bigint[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.upsert_inventory_item(
  p_item_description text,
  p_price numeric,
  p_quantity numeric,
  p_location text DEFAULT 'Main Store'::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.get_current_user_role() NOT IN ('super_admin', 'admin', 'uploader', 'inventory_manager') THEN
    RAISE EXCEPTION 'Access Denied: Only authorized staff can modify inventory.';
  END IF;

  IF p_price IS NULL OR p_price < 0 OR p_quantity IS NULL THEN
    RAISE EXCEPTION 'Invalid price or quantity values.';
  END IF;

  INSERT INTO "inventory list" ("Item Description", "Price", "Quantity", "location", "Total")
  VALUES (p_item_description, p_price, p_quantity, p_location, p_price * p_quantity)
  ON CONFLICT ("Item Description", "location")
  DO UPDATE SET
      "Quantity" = "inventory list"."Quantity" + EXCLUDED."Quantity",
      "Total" = "inventory list"."Price" * ("inventory list"."Quantity" + EXCLUDED."Quantity");
END;
$$;

REVOKE EXECUTE ON FUNCTION public.upsert_inventory_item(text, numeric, numeric, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.upsert_inventory_item(text, numeric, numeric, text) TO authenticated;
