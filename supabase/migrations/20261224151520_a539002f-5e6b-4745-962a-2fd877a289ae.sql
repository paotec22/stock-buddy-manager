SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b01db734-aaae-4a98-a437-01d50c124315', true);
DO $$
DECLARE
  v_summary jsonb;
  v_result jsonb;
  v_item public."inventory list"%ROWTYPE;
  v_after public."inventory list"%ROWTYPE;
  v_range text;
  v_count bigint;
BEGIN
  FOREACH v_range IN ARRAY ARRAY['today','7d','30d','month','all'] LOOP
    v_summary := public.get_dashboard_summary(p_time_range => v_range);
    IF NOT (v_summary ? 'totalRevenue' AND v_summary ? 'chartData' AND v_summary ? 'stockRunwaySummary') THEN
      RAISE EXCEPTION 'Dashboard summary missing expected fields for %', v_range;
    END IF;
    IF jsonb_typeof(v_summary->'chartData') <> 'array' THEN
      RAISE EXCEPTION 'Dashboard chart data is not an array';
    END IF;
  END LOOP;
  SELECT * INTO STRICT v_item FROM public."inventory list" ORDER BY id LIMIT 1;
  SELECT COUNT(*) INTO v_count FROM public.purchases;
  BEGIN
    v_result := public.record_stock_purchase(
      p_vendor_name => '__activation_rollback_test__',
      p_item_name => v_item."Item Description",
      p_unit_cost_price => 10,
      p_quantity => 2,
      p_inventory_id => v_item.id,
      p_location => v_item.location
    );
    SELECT * INTO STRICT v_after FROM public."inventory list" WHERE id=v_item.id;
    IF v_after."Quantity" IS DISTINCT FROM COALESCE(v_item."Quantity",0)+2
       OR v_after."Price" IS DISTINCT FROM COALESCE(v_item."Price",0)
       OR v_after."Total" IS DISTINCT FROM round(COALESCE(v_item."Price",0)*(COALESCE(v_item."Quantity",0)+2),2)
       OR (v_result->>'inventory_restocked')::boolean IS DISTINCT FROM true THEN
      RAISE EXCEPTION 'Restocking failed to preserve price or update quantity and total';
    END IF;
    IF (v_result->'purchase'->>'total_cost')::numeric <> 20 THEN
      RAISE EXCEPTION 'Purchase total cost is incorrect';
    END IF;
    v_result := public.record_stock_purchase(
      p_vendor_name => '__activation_rollback_test__',
      p_item_name => v_item."Item Description",
      p_unit_cost_price => 10,
      p_quantity => 1,
      p_inventory_id => v_item.id,
      p_retail_price => COALESCE(v_item."Price",0)+1,
      p_update_retail_price => true,
      p_location => v_item.location
    );
    SELECT * INTO STRICT v_after FROM public."inventory list" WHERE id=v_item.id;
    IF v_after."Quantity" IS DISTINCT FROM COALESCE(v_item."Quantity",0)+3
       OR v_after."Price" IS DISTINCT FROM COALESCE(v_item."Price",0)+1 THEN
      RAISE EXCEPTION 'Authorized retail-price update failed';
    END IF;
    RAISE EXCEPTION USING ERRCODE='PZ001', MESSAGE='Rollback successful activation test';
  EXCEPTION WHEN SQLSTATE 'PZ001' THEN
    NULL;
  END;
  SELECT * INTO STRICT v_after FROM public."inventory list" WHERE id=v_item.id;
  IF v_after."Quantity" IS DISTINCT FROM v_item."Quantity"
     OR v_after."Price" IS DISTINCT FROM v_item."Price"
     OR (SELECT COUNT(*) FROM public.purchases) <> v_count THEN
    RAISE EXCEPTION 'Activation test did not roll back';
  END IF;
END;
$$;
SELECT set_config('request.jwt.claim.sub', '7dff5200-66fc-4fad-81dd-f7eedc65ca90', true);
DO $$
BEGIN
  BEGIN
    PERFORM public.record_stock_purchase(
      p_vendor_name => '__activation_rejection_test__',
      p_item_name => 'Test',
      p_unit_cost_price => 10,
      p_quantity => 1,
      p_retail_price => 10,
      p_update_retail_price => true
    );
    RAISE EXCEPTION 'Unauthorized retail-price update was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Access Denied: Only authorized inventory staff can update showroom retail prices.' THEN
      RAISE;
    END IF;
  END;
END;
$$;
SELECT set_config('request.jwt.claim.sub', '', true);
RESET ROLE;