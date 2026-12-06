import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPER_ADMIN_EMAILS = new Set(["paotec22@gmail.com", "paotec22"]);
const MAX_IMPORT_ROWS_PER_TABLE = 25000;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isPlainRecordArray(val: unknown): val is Record<string, unknown>[] {
  return (
    Array.isArray(val) &&
    val.length <= MAX_IMPORT_ROWS_PER_TABLE &&
    val.every((row) => row !== null && typeof row === "object" && !Array.isArray(row))
  );
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token) {
      return jsonResponse({ error: "Authentication required" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Server configuration missing" }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Verify caller JWT against Supabase Auth
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired session" }, 401);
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
      return jsonResponse({ error: "Invalid request payload" }, 400);
    }

    const { action, data } = requestData as { action?: string; data?: Record<string, unknown> };

    if (action === "export") {
      if (!isAdmin) {
        return jsonResponse({ error: "Forbidden: administrator privileges required" }, 403);
      }

      const [inventoryData, salesData, expensesData] = await Promise.all([
        supabase.from("inventory list").select("*"),
        supabase.from("sales").select("*"),
        supabase.from("expenses").select("*"),
      ]);

      if (inventoryData.error || salesData.error || expensesData.error) {
        return jsonResponse({ error: "Failed to read database tables" }, 500);
      }

      const exportData = {
        inventory: inventoryData.data,
        sales: salesData.data,
        expenses: expensesData.data,
        exportDate: new Date().toISOString(),
      };

      return jsonResponse({ data: exportData });
    }

    if (action === "import") {
      if (!isSuperAdmin) {
        return jsonResponse({ error: "Forbidden: Super Admin privileges required" }, 403);
      }

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return jsonResponse({ error: "Invalid backup payload" }, 400);
      }

      const payload = (data as Record<string, unknown>).data && typeof (data as Record<string, unknown>).data === "object"
        ? ((data as Record<string, unknown>).data as Record<string, unknown>)
        : data;

      const hasInventory = payload.inventory !== undefined;
      const hasSales = payload.sales !== undefined;
      const hasExpenses = payload.expenses !== undefined;

      if (!hasInventory && !hasSales && !hasExpenses) {
        return jsonResponse({ error: "Backup file contains no recognizable tables" }, 400);
      }

      if (
        (hasInventory && !isPlainRecordArray(payload.inventory)) ||
        (hasSales && !isPlainRecordArray(payload.sales)) ||
        (hasExpenses && !isPlainRecordArray(payload.expenses))
      ) {
        return jsonResponse({ error: "Malformed or oversized backup table array" }, 400);
      }

      await Promise.all([
        supabase.from("sales").delete().neq("id", 0),
        supabase.from("expenses").delete().neq("id", 0),
        supabase.from("inventory list").delete().neq("id", 0),
      ]);

      const importPromises = [];
      if (hasInventory && (payload.inventory as Record<string, unknown>[]).length > 0) {
        importPromises.push(supabase.from("inventory list").insert(payload.inventory));
      }
      if (hasSales && (payload.sales as Record<string, unknown>[]).length > 0) {
        importPromises.push(supabase.from("sales").insert(payload.sales));
      }
      if (hasExpenses && (payload.expenses as Record<string, unknown>[]).length > 0) {
        importPromises.push(supabase.from("expenses").insert(payload.expenses));
      }

      const results = await Promise.all(importPromises);
      const failed = results.find((r) => r.error);
      if (failed?.error) {
        console.error("Import insert error:", failed.error);
        return jsonResponse({ error: "Database import encountered a constraint error" }, 500);
      }

      return jsonResponse({ message: "Data imported successfully" });
    }

    return jsonResponse({ error: "Invalid action" }, 400);
  } catch (error) {
    console.error("Error in database operation:", error);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});