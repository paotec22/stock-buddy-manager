/**
 * Shared helpers for safely calling optional/additive Supabase Postgres RPCs
 * with graceful client fallback when a SQL migration has not yet been executed.
 */

export const RPC_MIGRATION_FILE =
  "supabase/migrations/20261223235000_summary_and_purchase_rpcs.sql";

/**
 * Detects Postgres / PostgREST errors indicating an RPC function does not
 * exist yet in the connected Supabase database (before migration is run).
 */
export function isMissingRpcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string; details?: string; hint?: string };
  const code = String(err.code ?? "").toUpperCase();
  if (code === "42883" || code === "PGRST202") return true;

  const text = `${err.message ?? ""} ${err.details ?? ""} ${err.hint ?? ""}`.toLowerCase();
  return (
    text.includes("could not find the function") ||
    (text.includes("function ") && text.includes("does not exist")) ||
    text.includes("schema cache")
  );
}
