-- Enable Supabase Realtime replication (postgres_changes) on all operational tables
-- so updates made by one user automatically stream to all connected users.
-- This migration is idempotent and safe to run multiple times.

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'sales',
    'inventory list',
    'customers',
    'expenses',
    'installations',
    'installation_requests',
    'invoices',
    'invoice_items',
    'accessories',
    'profiles',
    'profile_assignments',
    'activity_logs'
  ];
BEGIN
  -- Ensure supabase_realtime publication exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    CREATE PUBLICATION supabase_realtime;
  END IF;

  FOREACH tbl IN ARRAY tables LOOP
    IF EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public'
        AND table_name = tbl
    ) THEN
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
      END IF;
    END IF;
  END LOOP;
END $$;
