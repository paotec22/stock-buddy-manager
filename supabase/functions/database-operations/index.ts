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

const SUPER_ADMIN_EMAILS = new Set(["paotec22@gmail.com"]);
const MAX_IMPORT_ROWS_PER_TABLE = 25000;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const ALLOWED_INVENTORY_COLS = new Set([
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
]);

const ALLOWED_SALES_COLS = new Set([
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
]);

const ALLOWED_EXPENSES_COLS = new Set([
  "id",
  "description",
  "amount",
  "category",
  "expense_date",
  "location",
  "created_at",
  "user_id",
  "notes",
]);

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

    const { action, data } = requestData as { action?: string; data?: Record<string, unknown> };

    if (action === "export") {
      if (!isAdmin) {
        return jsonResponse(req, { error: "Forbidden: administrator privileges required" }, 403);
      }

      const [inventoryData, salesData, expensesData] = await Promise.all([
        supabase.from("inventory list").select("*"),
        supabase.from("sales").select("*"),
        supabase.from("expenses").select("*"),
      ]);

      if (inventoryData.error || salesData.error || expensesData.error) {
        return jsonResponse(req, { error: "Failed to read database tables" }, 500);
      }

      const exportData = {
        inventory: inventoryData.data,
        sales: salesData.data,
        expenses: expensesData.data,
        exportDate: new Date().toISOString(),
      };

      return jsonResponse(req, { data: exportData });
    }

    if (action === "import") {
      if (!isSuperAdmin) {
        return jsonResponse(req, { error: "Forbidden: Super Admin privileges required" }, 403);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return jsonResponse(req, { error: "Invalid backup payload" }, 400);
      }

      const payload =
        (data as Record<string, unknown>).data &&
        typeof (data as Record<string, unknown>).data === "object" &&
        !Array.isArray((data as Record<string, unknown>).data)
          ? ((data as Record<string, unknown>).data as Record<string, unknown>)
          : data;

      const hasInventory = payload.inventory !== undefined;
      const hasSales = payload.sales !== undefined;
      const hasExpenses = payload.expenses !== undefined;

      if (!hasInventory && !hasSales && !hasExpenses) {
        return jsonResponse(req, { error: "Backup file contains no recognizable tables" }, 400);
      }

      const validatedInventory = hasInventory
        ? sanitizeRows(payload.inventory, ALLOWED_INVENTORY_COLS)
        : null;
      const validatedSales = hasSales
        ? sanitizeRows(payload.sales, ALLOWED_SALES_COLS)
        : null;
      const validatedExpenses = hasExpenses
        ? sanitizeRows(payload.expenses, ALLOWED_EXPENSES_COLS)
        : null;

      if (validatedInventory && !validatedInventory.ok) {
        return jsonResponse(req, { error: `Inventory validation failed: ${validatedInventory.error}` }, 400);
      }
      if (validatedSales && !validatedSales.ok) {
        return jsonResponse(req, { error: `Sales validation failed: ${validatedSales.error}` }, 400);
      }
      if (validatedExpenses && !validatedExpenses.ok) {
        return jsonResponse(req, { error: `Expenses validation failed: ${validatedExpenses.error}` }, 400);
      }

      // Snapshot current rows so we can roll back on insert failure
      const [prevInventory, prevSales, prevExpenses] = await Promise.all([
        hasInventory ? supabase.from("inventory list").select("*") : Promise.resolve({ data: null, error: null }),
        hasSales ? supabase.from("sales").select("*") : Promise.resolve({ data: null, error: null }),
        hasExpenses ? supabase.from("expenses").select("*") : Promise.resolve({ data: null, error: null }),
      ]);

      if (prevInventory.error || prevSales.error || prevExpenses.error) {
        return jsonResponse(req, { error: "Could not snapshot existing data before import" }, 500);
      }

      // Delete only the tables included in the backup and check every error
      const deleteResults = await Promise.all([
        hasSales ? supabase.from("sales").delete().neq("id", 0) : Promise.resolve({ error: null }),
        hasExpenses ? supabase.from("expenses").delete().neq("id", 0) : Promise.resolve({ error: null }),
        hasInventory ? supabase.from("inventory list").delete().neq("id", 0) : Promise.resolve({ error: null }),
      ]);

      const deleteFailed = deleteResults.find((r) => r.error);
      if (deleteFailed?.error) {
        console.error("Import delete error:", deleteFailed.error);
        return jsonResponse(req, { error: "Failed to prepare database tables for import" }, 500);
      }

      // Insert inventory first so foreign keys on sales resolve properly
      const insertInventory = async () => {
        if (validatedInventory?.ok && validatedInventory.rows.length > 0) {
          return supabase.from("inventory list").insert(validatedInventory.rows);
        }
        return { error: null };
      };

      const invResult = await insertInventory();
      const otherResults = !invResult.error
        ? await Promise.all([
            validatedSales?.ok && validatedSales.rows.length > 0
              ? supabase.from("sales").insert(validatedSales.rows)
              : Promise.resolve({ error: null }),
            validatedExpenses?.ok && validatedExpenses.rows.length > 0
              ? supabase.from("expenses").insert(validatedExpenses.rows)
              : Promise.resolve({ error: null }),
          ])
        : [];

      const failed = invResult.error ? invResult : otherResults.find((r) => r.error);
      if (failed?.error) {
        console.error("Import insert error, attempting rollback:", failed.error);
        // Best-effort rollback using pre-import snapshots
        await Promise.all([
          hasSales ? supabase.from("sales").delete().neq("id", 0) : Promise.resolve(),
          hasExpenses ? supabase.from("expenses").delete().neq("id", 0) : Promise.resolve(),
          hasInventory ? supabase.from("inventory list").delete().neq("id", 0) : Promise.resolve(),
        ]);
        if (hasInventory && prevInventory.data && prevInventory.data.length > 0) {
          await supabase.from("inventory list").insert(prevInventory.data);
        }
        await Promise.all([
          hasSales && prevSales.data && prevSales.data.length > 0
            ? supabase.from("sales").insert(prevSales.data)
            : Promise.resolve(),
          hasExpenses && prevExpenses.data && prevExpenses.data.length > 0
            ? supabase.from("expenses").insert(prevExpenses.data)
            : Promise.resolve(),
        ]);
        return jsonResponse(req, { error: "Database import failed constraint checks and was rolled back" }, 500);
      }

      return jsonResponse(req, { message: "Data imported successfully" });
    }

    return jsonResponse(req, { error: "Invalid action" }, 400);
  } catch (error) {
    console.error("Error in database operation:", error);
    return jsonResponse(req, { error: "Internal server error" }, 500);
  }
});