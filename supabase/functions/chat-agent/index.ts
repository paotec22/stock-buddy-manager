import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_MESSAGES = 50;
const MAX_CONTENT_LENGTH = 8000;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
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
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return jsonResponse({ error: "Invalid or expired session" }, 401);
    }

    const body = await req.json().catch(() => null);
    const rawMessages = body?.messages;
    if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
      return jsonResponse({ error: "Invalid messages payload" }, 400);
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
      return jsonResponse({ error: "At least one user or assistant message is required" }, 400);
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return jsonResponse({ error: "AI gateway is not configured" }, 500);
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
        return jsonResponse({ error: "Rate limits exceeded, please try again later." }, 429);
      }
      if (response.status === 402) {
        return jsonResponse({ error: "Payment required, please add funds to your AI workspace." }, 402);
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return jsonResponse({ error: "AI gateway error" }, 500);
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat-agent error:", e);
    return jsonResponse({ error: "Internal server error" }, 500);
  }
});
