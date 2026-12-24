ALTER FUNCTION public.record_stock_purchase(
  text, text, numeric, integer, numeric, text, text, text, date, bigint, text, boolean
) SECURITY INVOKER;

ALTER FUNCTION public.get_dashboard_summary(
  text, text, timestamptz, timestamptz, timestamptz, timestamptz, text, jsonb
) SECURITY INVOKER;