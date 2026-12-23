import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const EXTRA_ALLOWED_ORIGINS = new Set(
  (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean)
);

function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  if (EXTRA_ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol === "http:" && (host === "localhost" || host === "127.0.0.1")) {
      return true;
    }
    if (parsed.protocol !== "https:") return false;
    return (
      host.endsWith(".run.app") ||
      host.endsWith(".lovable.app") ||
      host.endsWith(".lovable.dev") ||
      host.endsWith(".vercel.app") ||
      host.endsWith(".netlify.app")
    );
  } catch {
    return false;
  }
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
  if (origin && isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

const SUPER_ADMIN_EMAILS = new Set(
  (Deno.env.get("SUPER_ADMIN_EMAILS") ?? "paotec22@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
);
const MAX_IMPORT_ROWS_PER_TABLE = 25000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const TABLE_SCHEMAS = {
  inventory: {
    table: "inventory list",
    optional: false,
    allowedCols: new Set([
      "id",
      "Item Description",
      "Price",
      "Quantity",
      "Total",
      "location",
      "created_at",
      "updated_at",
      "image_url",
      "features",
      "cost_price",
    ]),
  },
  sales: {
    table: "sales",
    optional: false,
    allowedCols: new Set([
      "id",
      "item_id",
      "quantity",
      "sale_price",
      "total_amount",
      "sale_date",
      "created_at",
      "user_id",
      "customer_id",
      "customer_name",
      "customer_phone",
      "location",
      "payment_status",
      "amount_paid",
      "notes",
      "custom_item_description",
    ]),
  },
  expenses: {
    table: "expenses",
    optional: false,
    allowedCols: new Set([
      "id",
      "description",
      "amount",
      "category",
      "expense_date",
      "location",
      "created_at",
      "user_id",
      "notes",
    ]),
  },
  purchases: {
    table: "purchases",
    optional: true,
    allowedCols: new Set([
      "id",
      "vendor_name",
      "item_name",
      "inventory_id",
      "unit_cost_price",
      "quantity",
      "total_cost",
      "retail_price",
      "payment_account",
      "invoice_ref",
      "location",
      "purchase_date",
      "notes",
      "user_id",
      "created_at",
      "updated_at",
    ]),
  },
  companyAccounts: {
    table: "company_accounts",
    optional: true,
    allowedCols: new Set([
      "id",
      "name",
      "account_number",
      "bank_name",
      "type",
      "opening_balance",
      "current_balance",
      "user_id",
      "created_at",
      "updated_at",
    ]),
  },
  bankTransactions: {
    table: "bank_transactions",
    optional: true,
    allowedCols: new Set([
      "id",
      "account_id",
      "account_name",
      "transaction_date",
      "amount",
      "type",
      "reference",
      "description",
      "payment_method",
      "reconciled",
      "matched_sale_id",
      "matched_expense_id",
      "user_id",
      "created_at",
      "updated_at",
    ]),
  },
} as const;

type TableKey = keyof typeof TABLE_SCHEMAS;
// Safe dependency order for inserts/upserts (parent tables first)
const IMPORT_ORDER: readonly TableKey[] = [
  "inventory",
  "sales",
  "expenses",
  "purchases",
  "companyAccounts",
  "bankTransactions",
];

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  const code = String(err.code ?? "").toUpperCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    String(err.message ?? "").toLowerCase().includes("does not exist")
  );
}

function jsonResponse(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
}

function sanitizeRows(
  val: unknown,
  allowedCols: Set<string>
): { ok: true; rows: Record<string, unknown>[] } | { ok: false; error: string } {
  if (!Array.isArray(val)) {
    return { ok: false, error: "Backup table must be an array" };
  }
  if (val.length > MAX_IMPORT_ROWS_PER_TABLE) {
    return { ok: false, error: "Backup table exceeds maximum allowed row count" };
  }

  const sanitized: Record<string, unknown>[] = [];
  for (const row of val) {
    if (row === null || typeof row !== "object" || Array.isArray(row)) {
      return { ok: false, error: "Backup table contains malformed row entries" };
    }
    const cleanRow: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(row as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return { ok: false, error: "Backup file contains disallowed property names" };
      }
      if (allowedCols.has(key)) {
        cleanRow[key] = value;
      }
    }
    if (Object.keys(cleanRow).length === 0) {
      return { ok: false, error: "Backup row contains no recognized columns" };
    }
    sanitized.push(cleanRow);
  }
  return { ok: true, rows: sanitized };
}

async function upsertTableRows(
  supabase: ReturnType<typeof createClient>,
  tableName: string,
  rows: Record<string, unknown>[]
): Promise<{ error: unknown | null; processed: number }> {
  if (rows.length === 0) return { error: null, processed: 0 };

  const withId = rows.filter((r) => r.id !== undefined && r.id !== null && r.id !== "");
  const withoutId = rows.filter((r) => r.id === undefined || r.id === null || r.id === "");

  const BATCH_SIZE = 500;
  for (let i = 0; i < withId.length; i += BATCH_SIZE) {
    const chunk = withId.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from(tableName).upsert(chunk, { onConflict: "id" });
    if (error) return { error, processed: i };
  }

  for (let i = 0; i < withoutId.length; i += BATCH_SIZE) {
    const chunk = withoutId.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from(tableName).insert(chunk);
    if (error) return { error, processed: withId.length + i };
  }

  return { error: null, processed: rows.length };
}

async function clearTableByIds(
  supabase: ReturnType<typeof createClient>,
  tableName: string,
  existingIds: unknown[]
): Promise<{ error: unknown | null }> {
  const BATCH_SIZE = 500;
  for (let i = 0; i < existingIds.length; i += BATCH_SIZE) {
    const chunk = existingIds.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from(tableName).delete().in("id", chunk);
    if (error) return { error };
  }
  return { error: null };
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, { error: "Method not allowed" }, 405);
  }

  const origin = req.headers.get("Origin");
  if (origin && !isAllowedOrigin(origin)) {
    return jsonResponse(req, { error: "Origin not permitted" }, 403);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token) {
      return jsonResponse(req, { error: "Authentication required" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(req, { error: "Server configuration missing" }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Verify caller JWT against Supabase Auth
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse(req, { error: "Invalid or expired session" }, 401);
    }

    // 2. Fetch caller role from profiles table
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, email")
      .eq("id", user.id)
      .maybeSingle();

    const callerEmail = (user.email ?? profile?.email ?? "").toLowerCase().trim();
    const callerRole = profile?.role ?? "user";
    const isSuperAdmin = callerRole === "super_admin" || SUPER_ADMIN_EMAILS.has(callerEmail);
    const isAdmin = isSuperAdmin || callerRole === "admin";

    const requestData = await req.json().catch(() => null);
    if (!requestData || typeof requestData !== "object") {
      return jsonResponse(req, { error: "Invalid request payload" }, 400);
    }

    const { action, data, mode, confirmReplace } = requestData as {
      action?: string;
      data?: Record<string, unknown>;
      mode?: "merge" | "replace";
      confirmReplace?: boolean;
    };

    if (action === "export") {
      if (!isAdmin) {
        return jsonResponse(req, { error: "Forbidden: administrator privileges required" }, 403);
      }

      const exportData: Record<string, unknown> = {
        exportDate: new Date().toISOString(),
        schemaVersion: 2,
      };

      const results = await Promise.all(
        IMPORT_ORDER.map(async (key) => {
          const schema = TABLE_SCHEMAS[key];
          const res = await supabase.from(schema.table).select("*");
          return { key, schema, res };
        })
      );

      for (const { key, schema, res } of results) {
        if (res.error) {
          if (schema.optional && isMissingTableError(res.error)) {
            continue;
          }
          console.error(`Export error on ${schema.table}:`, res.error);
          return jsonResponse(req, { error: `Failed to read table: ${schema.table}` }, 500);
        }
        exportData[key] = res.data ?? [];
      }

      return jsonResponse(req, { data: exportData });
    }

    if (action === "import") {
      if (!isSuperAdmin) {
        return jsonResponse(req, { error: "Forbidden: Super Admin privileges required" }, 403);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return jsonResponse(req, { error: "Invalid backup payload" }, 400);
      }

      const effectiveMode: "merge" | "replace" = mode === "replace" ? "replace" : "merge";

      // Guard destructive replace behind explicit double confirmation
      if (effectiveMode === "replace" && confirmReplace !== true) {
        return jsonResponse(
          req,
          {
            error:
              "Full replace requires confirmReplace: true. Omit mode (or pass mode: 'merge') for a safe non-destructive upsert.",
          },
          400
        );
      }

      const payload =
        (data as Record<string, unknown>).data &&
        typeof (data as Record<string, unknown>).data === "object" &&
        !Array.isArray((data as Record<string, unknown>).data)
          ? ((data as Record<string, unknown>).data as Record<string, unknown>)
          : data;

      const validatedTables: Partial<Record<TableKey, Record<string, unknown>[]>> = {};
      for (const key of IMPORT_ORDER) {
        if (payload[key] === undefined) continue;
        const result = sanitizeRows(payload[key], TABLE_SCHEMAS[key].allowedCols);
        if (!result.ok) {
          return jsonResponse(req, { error: `${key} validation failed: ${result.error}` }, 400);
        }
        validatedTables[key] = result.rows;
      }

      const includedKeys = IMPORT_ORDER.filter((k) => validatedTables[k] !== undefined);
      if (includedKeys.length === 0) {
        return jsonResponse(req, { error: "Backup file contains no recognizable tables" }, 400);
      }

      // SAFE DEFAULT: Non-destructive merge/upsert (never wipes live records)
      if (effectiveMode === "merge") {
        const counts: Record<string, number> = {};
        const skippedTables: string[] = [];

        for (const key of includedKeys) {
          const schema = TABLE_SCHEMAS[key];
          const rows = validatedTables[key] ?? [];
          const { error, processed } = await upsertTableRows(supabase, schema.table, rows);
          if (error) {
            if (schema.optional && isMissingTableError(error)) {
              skippedTables.push(schema.table);
              continue;
            }
            console.error(`Merge import error on ${schema.table}:`, error);
            return jsonResponse(
              req,
              {
                error: `Merge failed on table "${schema.table}". Earlier tables upserted cleanly; no existing records were deleted.`,
                counts,
              },
              500
            );
          }
          counts[key] = processed;
        }

        return jsonResponse(req, {
          message: "Backup merged safely without deleting existing records.",
          mode: "merge",
          counts,
          skippedTables,
        });
      }

      // EXPLICIT REPLACE MODE (Super Admin + confirmReplace === true)
      // Snapshot existing rows first so we can restore by exact captured IDs on failure.
      const snapshots: Partial<Record<TableKey, Record<string, unknown>[]>> = {};
      const activeKeys: TableKey[] = [];

      for (const key of includedKeys) {
        const schema = TABLE_SCHEMAS[key];
        const snap = await supabase.from(schema.table).select("*");
        if (snap.error) {
          if (schema.optional && isMissingTableError(snap.error)) {
            continue;
          }
          return jsonResponse(
            req,
            { error: `Could not snapshot "${schema.table}" before replace.` },
            500
          );
        }
        snapshots[key] = (snap.data ?? []) as Record<string, unknown>[];
        activeKeys.push(key);
      }

      // Delete captured IDs only in reverse dependency order (children before parents)
      for (const key of [...activeKeys].reverse()) {
        const schema = TABLE_SCHEMAS[key];
        const ids = (snapshots[key] ?? [])
          .map((row) => row.id)
          .filter((id) => id !== undefined && id !== null);
        if (ids.length > 0) {
          const del = await clearTableByIds(supabase, schema.table, ids);
          if (del.error) {
            console.error(`Replace delete error on ${schema.table}:`, del.error);
            return jsonResponse(
              req,
              { error: `Failed to clear "${schema.table}" for replace.` },
              500
            );
          }
        }
      }

      // Re-insert in parent-first dependency order
      const counts: Record<string, number> = {};
      let replaceError: { key: TableKey; error: unknown } | null = null;
      for (const key of activeKeys) {
        const schema = TABLE_SCHEMAS[key];
        const rows = validatedTables[key] ?? [];
        const { error, processed } = await upsertTableRows(supabase, schema.table, rows);
        if (error) {
          replaceError = { key, error };
          break;
        }
        counts[key] = processed;
      }

      if (replaceError) {
        console.error(
          `Replace insert error on ${TABLE_SCHEMAS[replaceError.key].table}, attempting rollback:`,
          replaceError.error
        );
        // Roll back only rows inserted for active tables and restore pre-replace snapshots
        for (const key of activeKeys) {
          const prevRows = snapshots[key] ?? [];
          if (prevRows.length > 0) {
            await upsertTableRows(supabase, TABLE_SCHEMAS[key].table, prevRows);
          }
        }
        return jsonResponse(
          req,
          { error: "Database replace failed constraint checks and previous snapshots were restored." },
          500
        );
      }

      return jsonResponse(req, {
        message: "Database replaced successfully.",
        mode: "replace",
        counts,
      });
    }

    return jsonResponse(req, { error: "Invalid action" }, 400);
  } catch (error) {
    console.error("Error in database operation:", error);
    return jsonResponse(req, { error: "Internal server error" }, 500);
  }
});