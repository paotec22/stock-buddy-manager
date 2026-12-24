-- Atomic Purchase-to-Inventory Restock & Dashboard Summary RPCs (2026-12-23)
-- Additive migration: does not alter or drop any existing tables or policies.
-- Run this migration in your Supabase Dashboard SQL Editor to activate
-- server-side transactional restocking and Postgres dashboard aggregations.

-- ---------------------------------------------------------------------------
-- 1. Performance Indexes (Idempotent)
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_sales_sale_date_id
  ON public.sales (sale_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_sales_item_id_sale_date
  ON public.sales (item_id, sale_date DESC)
  WHERE item_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_expenses_expense_date_id
  ON public.expenses (expense_date DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_expenses_location
  ON public.expenses (location);

CREATE INDEX IF NOT EXISTS idx_invoices_created_at
  ON public.invoices (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_installation_requests_status_location
  ON public.installation_requests (status, location);

-- ---------------------------------------------------------------------------
-- 2. Atomic Stock Purchase & Showroom Restock RPC
--    Inserts a row into public.purchases and, when p_inventory_id is provided,
--    locks and increments public."inventory list"."Quantity" and recalculates
--    "Total" in a single ACID transaction.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_stock_purchase(
  p_vendor_name text,
  p_item_name text,
  p_unit_cost_price numeric,
  p_quantity integer,
  p_retail_price numeric DEFAULT 0,
  p_payment_account text DEFAULT 'Bank Transfer',
  p_invoice_ref text DEFAULT '',
  p_location text DEFAULT 'Ikeja',
  p_purchase_date date DEFAULT CURRENT_DATE,
  p_inventory_id bigint DEFAULT NULL,
  p_notes text DEFAULT NULL,
  p_update_retail_price boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
  v_vendor text;
  v_item_name text;
  v_location text;
  v_payment_account text;
  v_invoice_ref text;
  v_purchase_date date;
  v_retail_price numeric(14, 2);
  v_unit_cost numeric(14, 2);
  v_total_cost numeric(14, 2);
  v_purchase public.purchases%ROWTYPE;
  v_inv_row public."inventory list"%ROWTYPE;
  v_new_quantity numeric;
  v_effective_price numeric;
  v_restocked boolean := false;
  v_price_updated boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Access Denied: Authentication required.';
  END IF;

  v_role := public.get_current_user_role();
  IF v_role NOT IN ('super_admin', 'admin', 'uploader', 'inventory_manager', 'user') THEN
    RAISE EXCEPTION 'Access Denied: Insufficient role to record stock purchases.';
  END IF;

  v_vendor := trim(COALESCE(p_vendor_name, ''));
  v_item_name := trim(COALESCE(p_item_name, ''));
  IF v_vendor = '' THEN
    RAISE EXCEPTION 'Vendor name is required.';
  END IF;
  IF v_item_name = '' THEN
    RAISE EXCEPTION 'Item description is required.';
  END IF;
  IF p_unit_cost_price IS NULL OR p_unit_cost_price < 0 THEN
    RAISE EXCEPTION 'Unit cost price must be zero or greater.';
  END IF;
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be a positive integer.';
  END IF;
  IF COALESCE(p_retail_price, 0) < 0 THEN
    RAISE EXCEPTION 'Retail price cannot be negative.';
  END IF;

  IF p_update_retail_price AND v_role NOT IN ('super_admin', 'admin', 'uploader', 'inventory_manager') THEN
    RAISE EXCEPTION 'Access Denied: Only authorized inventory staff can update showroom retail prices.';
  END IF;

  v_unit_cost := round(p_unit_cost_price::numeric, 2);
  v_retail_price := round(COALESCE(p_retail_price, 0)::numeric, 2);
  v_total_cost := round((v_unit_cost * p_quantity)::numeric, 2);
  v_location := COALESCE(NULLIF(trim(p_location), ''), 'Ikeja');
  v_payment_account := COALESCE(NULLIF(trim(p_payment_account), ''), 'Bank Transfer');
  v_invoice_ref := COALESCE(trim(p_invoice_ref), '');
  v_purchase_date := COALESCE(p_purchase_date, CURRENT_DATE);

  -- Lock & update linked inventory row inside the same transaction
  IF p_inventory_id IS NOT NULL THEN
    SELECT *
    INTO v_inv_row
    FROM public."inventory list"
    WHERE id = p_inventory_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Linked inventory item (ID %) was not found.', p_inventory_id;
    END IF;

    v_new_quantity := COALESCE(v_inv_row."Quantity", 0) + p_quantity;

    IF p_update_retail_price AND v_retail_price > 0 THEN
      v_effective_price := v_retail_price;
      v_price_updated := (v_effective_price IS DISTINCT FROM COALESCE(v_inv_row."Price", 0));
    ELSE
      v_effective_price := COALESCE(v_inv_row."Price", 0);
    END IF;

    UPDATE public."inventory list"
    SET
      "Quantity" = v_new_quantity,
      "Price" = v_effective_price,
      "Total" = round((v_effective_price * v_new_quantity)::numeric, 2)
    WHERE id = p_inventory_id;

    v_restocked := true;
  END IF;

  INSERT INTO public.purchases (
    vendor_name,
    item_name,
    inventory_id,
    unit_cost_price,
    quantity,
    total_cost,
    retail_price,
    payment_account,
    invoice_ref,
    location,
    purchase_date,
    notes,
    user_id
  )
  VALUES (
    v_vendor,
    v_item_name,
    p_inventory_id,
    v_unit_cost,
    p_quantity,
    v_total_cost,
    v_retail_price,
    v_payment_account,
    v_invoice_ref,
    v_location,
    v_purchase_date,
    NULLIF(trim(COALESCE(p_notes, '')), ''),
    auth.uid()
  )
  RETURNING * INTO v_purchase;

  RETURN jsonb_build_object(
    'purchase', to_jsonb(v_purchase),
    'inventory_restocked', v_restocked,
    'price_updated', v_price_updated,
    'new_quantity', CASE WHEN v_restocked THEN v_new_quantity ELSE NULL END,
    'new_price', CASE WHEN v_restocked THEN v_effective_price ELSE NULL END
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.record_stock_purchase(
  text, text, numeric, integer, numeric, text, text, text, date, bigint, text, boolean
) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.record_stock_purchase(
  text, text, numeric, integer, numeric, text, text, text, date, bigint, text, boolean
) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Server-Side Dashboard Summary RPC
--    Aggregates sales KPIs, growth %, COGS/profit, expenses, inventory valuation,
--    30-day stock runway intelligence, payment breakdown, chart series, recent
--    sales/invoices, and pending installations inside Postgres.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
  p_time_range text DEFAULT '30d',
  p_location text DEFAULT 'all',
  p_start_at timestamptz DEFAULT NULL,
  p_end_at timestamptz DEFAULT NULL,
  p_prev_start_at timestamptz DEFAULT NULL,
  p_prev_end_at timestamptz DEFAULT NULL,
  p_timezone text DEFAULT 'UTC',
  p_cost_overrides jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tz text := 'UTC';
  v_range text;
  v_loc text;
  v_now timestamptz := now();
  v_start timestamptz;
  v_end timestamptz;
  v_prev_start timestamptz;
  v_prev_end timestamptz;
  v_thirty_days_ago timestamptz := now() - interval '30 days';
  v_cost_map jsonb := COALESCE(p_cost_overrides, '{}'::jsonb);

  v_total_revenue numeric := 0;
  v_previous_revenue numeric := 0;
  v_revenue_growth_pct integer := NULL;
  v_total_sales_count integer := 0;
  v_total_units_sold numeric := 0;
  v_total_cogs numeric := 0;
  v_average_order_value numeric := 0;
  v_gross_profit numeric := 0;
  v_total_expenses numeric := 0;
  v_net_profit numeric := 0;
  v_profit_margin_pct integer := 0;

  v_inventory_valuation numeric := 0;
  v_total_stock_units numeric := 0;
  v_total_skus integer := 0;
  v_out_of_stock_count integer := 0;
  v_critical_count integer := 0;
  v_warning_count integer := 0;
  v_healthy_count integer := 0;
  v_available_locations jsonb := '[]'::jsonb;
  v_low_stock_items jsonb := '[]'::jsonb;

  v_total_invoices_count integer := 0;
  v_total_invoiced_amount numeric := 0;
  v_recent_invoices jsonb := '[]'::jsonb;
  v_recent_sales jsonb := '[]'::jsonb;
  v_pending_installations_count integer := 0;
  v_payment_breakdown jsonb := '[]'::jsonb;
  v_chart_data jsonb := '[]'::jsonb;
  v_chart_days integer := 30;
  v_chart_end_date date;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Access Denied: Authentication required.';
  END IF;

  -- Validate timezone safely against pg_timezone_names
  SELECT name INTO v_tz
  FROM pg_timezone_names
  WHERE name = COALESCE(NULLIF(trim(p_timezone), ''), 'UTC')
  LIMIT 1;
  v_tz := COALESCE(v_tz, 'UTC');

  v_range := lower(COALESCE(NULLIF(trim(p_time_range), ''), '30d'));
  v_loc := lower(COALESCE(NULLIF(trim(p_location), ''), 'all'));

  -- Resolve date windows (prefers explicit client timezone boundaries when passed)
  IF p_start_at IS NOT NULL AND p_end_at IS NOT NULL AND p_prev_start_at IS NOT NULL AND p_prev_end_at IS NOT NULL THEN
    v_start := p_start_at;
    v_end := p_end_at;
    v_prev_start := p_prev_start_at;
    v_prev_end := p_prev_end_at;
  ELSIF v_range = 'today' THEN
    v_start := (date_trunc('day', v_now AT TIME ZONE v_tz)) AT TIME ZONE v_tz;
    v_end := (date_trunc('day', v_now AT TIME ZONE v_tz) + interval '1 day' - interval '1 millisecond') AT TIME ZONE v_tz;
    v_prev_start := v_start - interval '1 day';
    v_prev_end := v_end - interval '1 day';
  ELSIF v_range = '7d' THEN
    v_start := (date_trunc('day', v_now AT TIME ZONE v_tz) - interval '6 days') AT TIME ZONE v_tz;
    v_end := (date_trunc('day', v_now AT TIME ZONE v_tz) + interval '1 day' - interval '1 millisecond') AT TIME ZONE v_tz;
    v_prev_start := v_start - interval '7 days';
    v_prev_end := v_start - interval '1 millisecond';
  ELSIF v_range = 'month' THEN
    v_start := (date_trunc('month', v_now AT TIME ZONE v_tz)) AT TIME ZONE v_tz;
    v_end := (date_trunc('month', v_now AT TIME ZONE v_tz) + interval '1 month' - interval '1 millisecond') AT TIME ZONE v_tz;
    v_prev_start := (date_trunc('month', v_now AT TIME ZONE v_tz) - interval '1 month') AT TIME ZONE v_tz;
    v_prev_end := (date_trunc('month', v_now AT TIME ZONE v_tz) - interval '1 millisecond') AT TIME ZONE v_tz;
  ELSIF v_range = 'all' THEN
    v_start := '2020-01-01T00:00:00Z'::timestamptz;
    v_end := (date_trunc('day', v_now AT TIME ZONE v_tz) + interval '1 day' - interval '1 millisecond') AT TIME ZONE v_tz;
    v_prev_start := '2019-01-01T00:00:00Z'::timestamptz;
    v_prev_end := '2019-12-31T23:59:59.999Z'::timestamptz;
  ELSE
    v_start := (date_trunc('day', v_now AT TIME ZONE v_tz) - interval '29 days') AT TIME ZONE v_tz;
    v_end := (date_trunc('day', v_now AT TIME ZONE v_tz) + interval '1 day' - interval '1 millisecond') AT TIME ZONE v_tz;
    v_prev_start := v_start - interval '30 days';
    v_prev_end := v_start - interval '1 millisecond';
  END IF;

  -- Available inventory locations (excluding system sentinel entry)
  SELECT COALESCE(jsonb_agg(loc ORDER BY loc), '[]'::jsonb)
  INTO v_available_locations
  FROM (
    SELECT DISTINCT trim(inv.location) AS loc
    FROM public."inventory list" inv
    WHERE lower(trim(COALESCE(inv."Item Description", ''))) <> '__custom product entry__'
      AND NULLIF(trim(COALESCE(inv.location, '')), '') IS NOT NULL
  ) locs;

  -- Sales KPIs (active window + previous comparison window)
  WITH enriched_sales AS (
    SELECT
      s.id,
      s.item_id,
      s.sale_date::timestamptz AS sale_ts,
      COALESCE(s.total_amount, 0)::numeric AS amount,
      COALESCE(s.quantity, 1)::numeric AS qty,
      COALESCE(NULLIF(trim(s.payment_status), ''), 'Paid') AS payment_status,
      s.actual_purchase_price,
      s.notes,
      inv."Item Description" AS inv_desc,
      inv.location AS inv_loc,
      regexp_match(
        COALESCE(s.notes, ''),
        '^\s*\[Product:\s*(.+?)(?:\s*\|\s*Location:\s*(.+?))?\]\s*(.*)$',
        's'
      ) AS custom_parts
    FROM public.sales s
    LEFT JOIN public."inventory list" inv ON inv.id = s.item_id
    WHERE (
      v_range = 'all'
      OR s.sale_date::timestamptz >= LEAST(v_prev_start, v_start)
    )
  ),
  filtered_sales AS (
    SELECT
      es.*,
      CASE
        WHEN NULLIF(trim(es.custom_parts[1]), '') IS NOT NULL
          THEN COALESCE(NULLIF(trim(es.custom_parts[2]), ''), NULLIF(trim(es.inv_loc), ''), '')
        ELSE COALESCE(NULLIF(trim(es.inv_loc), ''), NULLIF(trim(es.custom_parts[2]), ''), '')
      END AS effective_location,
      CASE
        WHEN es.actual_purchase_price IS NOT NULL AND es.actual_purchase_price > 0
          THEN es.actual_purchase_price::numeric
        WHEN es.item_id IS NOT NULL
          AND (v_cost_map ->> es.item_id::text) ~ '^\d+(\.\d+)?$'
          THEN (v_cost_map ->> es.item_id::text)::numeric
        ELSE 0::numeric
      END AS unit_cost
    FROM enriched_sales es
  ),
  loc_sales AS (
    SELECT *
    FROM filtered_sales fs
    WHERE v_loc = 'all'
      OR lower(fs.effective_location) = v_loc
  )
  SELECT
    COALESCE(SUM(CASE WHEN ls.sale_ts BETWEEN v_start AND v_end THEN ls.amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN ls.sale_ts BETWEEN v_prev_start AND v_prev_end THEN ls.amount ELSE 0 END), 0),
    COALESCE(COUNT(*) FILTER (WHERE ls.sale_ts BETWEEN v_start AND v_end), 0)::int,
    COALESCE(SUM(CASE WHEN ls.sale_ts BETWEEN v_start AND v_end THEN ls.qty ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN ls.sale_ts BETWEEN v_start AND v_end THEN ls.unit_cost * ls.qty ELSE 0 END), 0)
  INTO
    v_total_revenue,
    v_previous_revenue,
    v_total_sales_count,
    v_total_units_sold,
    v_total_cogs
  FROM loc_sales ls;

  IF v_previous_revenue > 0 THEN
    v_revenue_growth_pct := round(((v_total_revenue - v_previous_revenue) / v_previous_revenue) * 100)::int;
  ELSIF v_total_revenue > 0 THEN
    v_revenue_growth_pct := 100;
  ELSE
    v_revenue_growth_pct := NULL;
  END IF;

  v_average_order_value := CASE
    WHEN v_total_sales_count > 0 THEN v_total_revenue / v_total_sales_count
    ELSE 0
  END;
  v_gross_profit := v_total_revenue - v_total_cogs;

  -- Payment status breakdown for active window
  WITH enriched_sales AS (
    SELECT
      s.sale_date::timestamptz AS sale_ts,
      COALESCE(s.total_amount, 0)::numeric AS amount,
      COALESCE(NULLIF(trim(s.payment_status), ''), 'Paid') AS payment_status,
      inv.location AS inv_loc,
      regexp_match(
        COALESCE(s.notes, ''),
        '^\s*\[Product:\s*(.+?)(?:\s*\|\s*Location:\s*(.+?))?\]\s*(.*)$',
        's'
      ) AS custom_parts
    FROM public.sales s
    LEFT JOIN public."inventory list" inv ON inv.id = s.item_id
    WHERE s.sale_date::timestamptz BETWEEN v_start AND v_end
  ),
  loc_sales AS (
    SELECT
      payment_status,
      amount
    FROM enriched_sales es
    WHERE v_loc = 'all'
      OR lower(
        CASE
          WHEN NULLIF(trim(es.custom_parts[1]), '') IS NOT NULL
            THEN COALESCE(NULLIF(trim(es.custom_parts[2]), ''), NULLIF(trim(es.inv_loc), ''), '')
          ELSE COALESCE(NULLIF(trim(es.inv_loc), ''), NULLIF(trim(es.custom_parts[2]), ''), '')
        END
      ) = v_loc
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'status', pb.payment_status,
        'count', pb.cnt,
        'amount', pb.amt
      )
      ORDER BY pb.amt DESC
    ),
    '[]'::jsonb
  )
  INTO v_payment_breakdown
  FROM (
    SELECT payment_status, COUNT(*)::int AS cnt, COALESCE(SUM(amount), 0) AS amt
    FROM loc_sales
    GROUP BY payment_status
  ) pb;

  -- Recent 8 sales (overall most recent matching location)
  WITH recent_raw AS (
    SELECT
      s.id,
      COALESCE(s.quantity, 1) AS quantity,
      COALESCE(s.total_amount, 0) AS total_amount,
      COALESCE(NULLIF(trim(s.payment_status), ''), 'Paid') AS payment_status,
      s.sale_date,
      s.notes,
      inv."Item Description" AS inv_desc,
      inv.location AS inv_loc,
      regexp_match(
        COALESCE(s.notes, ''),
        '^\s*\[Product:\s*(.+?)(?:\s*\|\s*Location:\s*(.+?))?\]\s*(.*)$',
        's'
      ) AS custom_parts
    FROM public.sales s
    LEFT JOIN public."inventory list" inv ON inv.id = s.item_id
    ORDER BY s.sale_date DESC, s.id DESC
    LIMIT 200
  ),
  recent_resolved AS (
    SELECT
      rr.id,
      COALESCE(
        NULLIF(trim(rr.custom_parts[1]), ''),
        CASE
          WHEN lower(trim(COALESCE(rr.inv_desc, ''))) = '__custom product entry__' THEN NULL
          ELSE NULLIF(trim(rr.inv_desc), '')
        END,
        CASE
          WHEN lower(trim(COALESCE(rr.notes, ''))) LIKE 'installation:%'
            THEN NULLIF(trim(split_part(substr(trim(rr.notes), 14), ' - ', 1)), '')
          ELSE NULL
        END,
        'Unspecified item'
      ) AS item_name,
      rr.quantity,
      rr.total_amount,
      rr.payment_status,
      rr.sale_date,
      COALESCE(
        CASE
          WHEN NULLIF(trim(rr.custom_parts[1]), '') IS NOT NULL
            THEN COALESCE(NULLIF(trim(rr.custom_parts[2]), ''), NULLIF(trim(rr.inv_loc), ''))
          ELSE COALESCE(NULLIF(trim(rr.inv_loc), ''), NULLIF(trim(rr.custom_parts[2]), ''))
        END,
        ''
      ) AS resolved_location,
      CASE
        WHEN NULLIF(trim(rr.custom_parts[1]), '') IS NOT NULL
          THEN NULLIF(trim(rr.custom_parts[3]), '')
        ELSE NULLIF(trim(rr.notes), '')
      END AS resolved_notes
    FROM recent_raw rr
  )
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'itemName', r.item_name,
        'quantity', r.quantity,
        'totalAmount', r.total_amount,
        'paymentStatus', r.payment_status,
        'saleDate', r.sale_date,
        'location', NULLIF(r.resolved_location, ''),
        'notes', r.resolved_notes
      )
      ORDER BY r.sale_date DESC, r.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_recent_sales
  FROM (
    SELECT *
    FROM recent_resolved
    WHERE v_loc = 'all' OR lower(resolved_location) = v_loc
    ORDER BY sale_date DESC, id DESC
    LIMIT 8
  ) r;

  -- Operating Expenses in active interval
  SELECT COALESCE(SUM(COALESCE(e.amount, 0)), 0)
  INTO v_total_expenses
  FROM public.expenses e
  WHERE (v_loc = 'all' OR lower(COALESCE(e.location, '')) = v_loc)
    AND e.expense_date::date BETWEEN (v_start AT TIME ZONE v_tz)::date AND (v_end AT TIME ZONE v_tz)::date;

  v_net_profit := v_gross_profit - v_total_expenses;
  v_profit_margin_pct := CASE
    WHEN v_total_revenue > 0 THEN round((v_net_profit / v_total_revenue) * 100)::int
    ELSE 0
  END;

  -- Inventory valuation & 30-day stock runway intelligence
  WITH velocity_30d AS (
    SELECT
      s.item_id,
      COALESCE(SUM(COALESCE(s.quantity, 0)), 0)::numeric AS sold_30d
    FROM public.sales s
    WHERE s.item_id IS NOT NULL
      AND s.sale_date::timestamptz >= v_thirty_days_ago
    GROUP BY s.item_id
  ),
  inv_metrics AS (
    SELECT
      inv.id,
      COALESCE(NULLIF(trim(inv."Item Description"), ''), 'Unnamed product') AS description,
      COALESCE(inv."Quantity", 0)::numeric AS qty,
      COALESCE(inv."Price", 0)::numeric AS price,
      COALESCE(inv."Total", COALESCE(inv."Price", 0) * COALESCE(inv."Quantity", 0))::numeric AS line_total,
      COALESCE(NULLIF(trim(inv.location), ''), 'Default') AS location,
      COALESCE(v30.sold_30d, 0)::numeric AS sold_30d,
      COALESCE(v30.sold_30d, 0)::numeric / 30.0 AS daily_burn,
      CASE
        WHEN COALESCE(v30.sold_30d, 0) > 0
          THEN round(COALESCE(inv."Quantity", 0) / (COALESCE(v30.sold_30d, 0)::numeric / 30.0))::int
        WHEN COALESCE(inv."Quantity", 0) = 0
          THEN 0
        ELSE NULL
      END AS runway_days,
      CASE
        WHEN COALESCE(inv."Quantity", 0) <= 5
          THEN GREATEST(10, ceil((COALESCE(v30.sold_30d, 0)::numeric / 30.0) * 30.0 * 1.5)::int)
        ELSE 0
      END AS recommended_reorder
    FROM public."inventory list" inv
    LEFT JOIN velocity_30d v30 ON v30.item_id = inv.id
    WHERE lower(trim(COALESCE(inv."Item Description", ''))) <> '__custom product entry__'
      AND (v_loc = 'all' OR lower(COALESCE(inv.location, '')) = v_loc)
  ),
  classified AS (
    SELECT
      im.*,
      CASE
        WHEN im.qty <= 0 OR (im.runway_days IS NOT NULL AND im.runway_days <= 7) THEN 'critical'
        WHEN (im.runway_days IS NOT NULL AND im.runway_days <= 14) OR im.qty <= 5 THEN 'warning'
        ELSE 'healthy'
      END AS runway_bucket
    FROM inv_metrics im
  )
  SELECT
    COALESCE(SUM(c.line_total), 0),
    COALESCE(SUM(c.qty), 0),
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE c.qty <= 0)::int,
    COUNT(*) FILTER (WHERE c.runway_bucket = 'critical')::int,
    COUNT(*) FILTER (WHERE c.runway_bucket = 'warning')::int,
    COUNT(*) FILTER (WHERE c.runway_bucket = 'healthy')::int,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', l.id,
            'description', l.description,
            'quantity', l.qty,
            'price', l.price,
            'location', l.location,
            'unitsSold30d', l.sold_30d,
            'runwayDays', l.runway_days,
            'recommendedReorder', l.recommended_reorder
          )
          ORDER BY
            (l.qty <= 0) DESC,
            COALESCE(l.runway_days, 999) ASC,
            l.qty ASC
        )
        FROM (
          SELECT *
          FROM classified
          WHERE qty <= 5 OR (runway_days IS NOT NULL AND runway_days <= 7)
          ORDER BY
            (qty <= 0) DESC,
            COALESCE(runway_days, 999) ASC,
            qty ASC
          LIMIT 10
        ) l
      ),
      '[]'::jsonb
    )
  INTO
    v_inventory_valuation,
    v_total_stock_units,
    v_total_skus,
    v_out_of_stock_count,
    v_critical_count,
    v_warning_count,
    v_healthy_count,
    v_low_stock_items
  FROM classified c;

  -- Invoices summary + recent 6
  SELECT
    COUNT(*)::int,
    COALESCE(SUM(COALESCE(i.total_amount, 0)), 0)
  INTO
    v_total_invoices_count,
    v_total_invoiced_amount
  FROM public.invoices i;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', inv.id,
        'invoiceNumber', COALESCE(NULLIF(inv.invoice_number, ''), 'INV-' || inv.id::text),
        'customerName', COALESCE(NULLIF(inv.customer_name, ''), 'Guest Customer'),
        'totalAmount', COALESCE(inv.total_amount, 0),
        'invoiceDate', COALESCE(inv.invoice_date::text, inv.created_at::text),
        'dueDate', inv.due_date
      )
      ORDER BY inv.created_at DESC, inv.id DESC
    ),
    '[]'::jsonb
  )
  INTO v_recent_invoices
  FROM (
    SELECT id, invoice_number, customer_name, total_amount, invoice_date, due_date, created_at
    FROM public.invoices
    ORDER BY created_at DESC, id DESC
    LIMIT 6
  ) inv;

  -- Pending installation requests count
  SELECT COUNT(*)::int
  INTO v_pending_installations_count
  FROM public.installation_requests ir
  WHERE ir.status = 'Not installed'
    AND (v_loc = 'all' OR lower(COALESCE(ir.location, '')) = v_loc);

  -- Chart Data Series
  IF v_range = 'today' THEN
    WITH buckets AS (
      SELECT generate_series(0, 21, 3) AS hr
    ),
    hourly_sales AS (
      SELECT
        (floor(extract(hour FROM (s.sale_date::timestamptz AT TIME ZONE v_tz)) / 3)::int * 3) AS hr,
        COALESCE(SUM(COALESCE(s.total_amount, 0)), 0) AS revenue
      FROM public.sales s
      LEFT JOIN public."inventory list" inv ON inv.id = s.item_id
      CROSS JOIN LATERAL (
        SELECT regexp_match(
          COALESCE(s.notes, ''),
          '^\s*\[Product:\s*(.+?)(?:\s*\|\s*Location:\s*(.+?))?\]',
          's'
        ) AS custom_parts
      ) cp
      WHERE s.sale_date::timestamptz BETWEEN v_start AND v_end
        AND (
          v_loc = 'all'
          OR lower(
            CASE
              WHEN NULLIF(trim(cp.custom_parts[1]), '') IS NOT NULL
                THEN COALESCE(NULLIF(trim(cp.custom_parts[2]), ''), NULLIF(trim(inv.location), ''), '')
              ELSE COALESCE(NULLIF(trim(inv.location), ''), NULLIF(trim(cp.custom_parts[2]), ''), '')
            END
          ) = v_loc
        )
      GROUP BY 1
    )
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'date', lpad(b.hr::text, 2, '0') || ':00',
          'revenue', round(COALESCE(hs.revenue, 0))::bigint,
          'expenses', 0,
          'profit', 0
        )
        ORDER BY b.hr
      ),
      '[]'::jsonb
    )
    INTO v_chart_data
    FROM buckets b
    LEFT JOIN hourly_sales hs ON hs.hr = b.hr;
  ELSE
    v_chart_days := CASE WHEN v_range = '7d' THEN 7 ELSE 30 END;
    v_chart_end_date := (v_now AT TIME ZONE v_tz)::date;

    WITH days AS (
      SELECT generate_series(
        v_chart_end_date - (v_chart_days - 1),
        v_chart_end_date,
        interval '1 day'
      )::date AS day_key
    ),
    daily_sales AS (
      SELECT
        (s.sale_date::timestamptz AT TIME ZONE v_tz)::date AS day_key,
        COALESCE(SUM(COALESCE(s.total_amount, 0)), 0) AS revenue
      FROM public.sales s
      LEFT JOIN public."inventory list" inv ON inv.id = s.item_id
      CROSS JOIN LATERAL (
        SELECT regexp_match(
          COALESCE(s.notes, ''),
          '^\s*\[Product:\s*(.+?)(?:\s*\|\s*Location:\s*(.+?))?\]',
          's'
        ) AS custom_parts
      ) cp
      WHERE s.sale_date::timestamptz BETWEEN v_start AND v_end
        AND (
          v_loc = 'all'
          OR lower(
            CASE
              WHEN NULLIF(trim(cp.custom_parts[1]), '') IS NOT NULL
                THEN COALESCE(NULLIF(trim(cp.custom_parts[2]), ''), NULLIF(trim(inv.location), ''), '')
              ELSE COALESCE(NULLIF(trim(inv.location), ''), NULLIF(trim(cp.custom_parts[2]), ''), '')
            END
          ) = v_loc
        )
      GROUP BY 1
    ),
    daily_expenses AS (
      SELECT
        e.expense_date::date AS day_key,
        COALESCE(SUM(COALESCE(e.amount, 0)), 0) AS expenses
      FROM public.expenses e
      WHERE (v_loc = 'all' OR lower(COALESCE(e.location, '')) = v_loc)
        AND e.expense_date::date BETWEEN (v_start AT TIME ZONE v_tz)::date AND (v_end AT TIME ZONE v_tz)::date
      GROUP BY 1
    )
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'date', to_char(d.day_key, 'Mon DD'),
          'revenue', round(COALESCE(ds.revenue, 0))::bigint,
          'expenses', round(COALESCE(de.expenses, 0))::bigint,
          'profit', round(COALESCE(ds.revenue, 0) - COALESCE(de.expenses, 0))::bigint
        )
        ORDER BY d.day_key
      ),
      '[]'::jsonb
    )
    INTO v_chart_data
    FROM days d
    LEFT JOIN daily_sales ds ON ds.day_key = d.day_key
    LEFT JOIN daily_expenses de ON de.day_key = d.day_key;
  END IF;

  RETURN jsonb_build_object(
    'totalRevenue', v_total_revenue,
    'previousRevenue', v_previous_revenue,
    'revenueGrowthPct', v_revenue_growth_pct,
    'totalSalesCount', v_total_sales_count,
    'totalUnitsSold', v_total_units_sold,
    'averageOrderValue', v_average_order_value,
    'netProfit', v_net_profit,
    'grossProfit', v_gross_profit,
    'profitMarginPct', v_profit_margin_pct,
    'totalExpenses', v_total_expenses,
    'inventoryValuation', v_inventory_valuation,
    'totalStockUnits', v_total_stock_units,
    'totalSkus', v_total_skus,
    'lowStockItems', v_low_stock_items,
    'outOfStockCount', v_out_of_stock_count,
    'availableLocations', v_available_locations,
    'totalInvoicesCount', v_total_invoices_count,
    'totalInvoicedAmount', v_total_invoiced_amount,
    'recentInvoices', v_recent_invoices,
    'recentSales', v_recent_sales,
    'pendingInstallationsCount', v_pending_installations_count,
    'paymentBreakdown', v_payment_breakdown,
    'chartData', v_chart_data,
    'stockRunwaySummary', jsonb_build_object(
      'criticalCount', v_critical_count,
      'warningCount', v_warning_count,
      'healthyCount', v_healthy_count
    )
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_dashboard_summary(
  text, text, timestamptz, timestamptz, timestamptz, timestamptz, text, jsonb
) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(
  text, text, timestamptz, timestamptz, timestamptz, timestamptz, text, jsonb
) TO authenticated;
