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

const MAX_MESSAGES = 50;
const MAX_CONTENT_LENGTH = 8000;

function jsonResponse(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), "Content-Type": "application/json" },
  });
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
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse(req, { error: "Invalid or expired session" }, 401);
    }

    const body = await req.json().catch(() => null);
    const rawMessages = body?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
      return jsonResponse(req, { error: "Invalid messages payload" }, 400);
    }

    const sanitizedMessages = rawMessages
      .filter(
        (m: unknown): m is { role: string; content: string } =>
          Boolean(m) &&
          typeof m === "object" &&
          (m as { role?: unknown }).role !== "system" &&
          ((m as { role?: unknown }).role === "user" || (m as { role?: unknown }).role === "assistant") &&
          typeof (m as { content?: unknown }).content === "string"
      )
      .map((m) => ({
        role: m.role,
        content: m.content.slice(0, MAX_CONTENT_LENGTH),
      }));

    if (sanitizedMessages.length === 0) {
      return jsonResponse(req, { error: "At least one user or assistant message is required" }, 400);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return jsonResponse(req, { error: "AI gateway is not configured" }, 500);
    }

    const systemPrompt = `You are an AI assistant for the SI Manager application with full database access. This is an inventory, sales, and business management system.

You have access to these database tables and can query/modify them:
- inventory list: Items with description, price, quantity, location, total
- sales: Sales records with item_id, quantity, sale_price, total_amount, sale_date
- expenses: Business expenses with description, amount, category, expense_date, location
- invoices: Invoice records with customer info, totals, dates
- invoice_items: Line items for invoices
- installations: Installation records
- profiles: User profiles with roles (admin, user, uploader, inventory_manager)

Available tools you can use:
1. query_database: Query any table to get information
2. create_invoice: Create a new invoice with items
3. add_inventory: Add or update inventory items
4. record_sale: Record a new sale
5. add_expense: Add a new expense

When users ask questions about data, query the database to provide accurate answers. When they ask to perform actions, use the appropriate tools.

Always be helpful, accurate, and use real data from the database.`;

    const tools = [
      {
        type: "function",
        function: {
          name: "query_database",
          description: "Query the database to retrieve information from any table",
          parameters: {
            type: "object",
            properties: {
              table: { type: "string", description: "Table name to query" },
              filters: { type: "object", description: "Filters to apply" },
              limit: { type: "number", description: "Limit results" },
            },
            required: ["table"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "create_invoice",
          description: "Create a new invoice with customer details and items",
          parameters: {
            type: "object",
            properties: {
              customer_name: { type: "string" },
              customer_address: { type: "string" },
              customer_phone: { type: "string" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    description: { type: "string" },
                    quantity: { type: "number" },
                    unit_price: { type: "number" },
                  },
                },
              },
            },
            required: ["customer_name", "items"],
          },
        },
      },
    ];

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          ...sanitizedMessages,
        ],
        tools,
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return jsonResponse(req, { error: "Rate limits exceeded, please try again later." }, 429);
      }
      if (response.status === 402) {
        return jsonResponse(req, { error: "Payment required, please add funds to your AI workspace." }, 402);
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return jsonResponse(req, { error: "AI gateway error" }, 500);
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat-agent error:", e);
    return jsonResponse(req, { error: "Internal server error" }, 500);
  }
});
