import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const currentDir =
  import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "2mb" }));

// Baseline HTTP security headers (preserve framing inside AI Studio preview iframe)
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "frame-ancestors 'self' https://aistudio.google.com https://*.google.com https://*.googleusercontent.com"
  );
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(self), microphone=(), geolocation=(), interest-cohort=()"
  );
  next();
});

const SUPABASE_URL =
  process.env.VITE_SUPABASE_URL || "https://itycbazttpidqlgmmrot.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.VITE_SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml0eWNiYXp0dHBpZHFsZ21tcm90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzUwNTU3MDEsImV4cCI6MjA1MDYzMTcwMX0.S5Pa5PcYBQiOdJbDvTR_cAHKIfM8uGq-OVONyhpws9o";

const ALLOWED_PLATFORMS = new Set(["WhatsApp", "Instagram", "Twitter", "LinkedIn", "TikTok"]);
const MAX_MARKETING_ITEMS = 30;
const MAX_CUSTOM_PROMPT_LENGTH = 500;

// Server-side organization identity (env-overridable for future multi-org deployment)
const ORG_NAME = process.env.ORG_NAME || "Puido Smart Solutions";
const ORG_PRIMARY_BRANCH = process.env.ORG_PRIMARY_BRANCH || "Ikeja";
const ORG_WHATSAPP = process.env.ORG_WHATSAPP || "08131927116";
const ORG_HASHTAG = `#${ORG_NAME.replace(/[^a-zA-Z0-9]/g, "")}`;

async function verifySupabaseBearerToken(authHeader?: string): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return false;

  try {
    const resp = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface MarketingItemInput {
  description: string;
  price: number;
  quantity: number | string;
  location: string;
  features: string[];
}

// Helper to generate template marketing copy if all AI models are temporarily unavailable
function generateFallbackMarketingPosts(
  items: MarketingItemInput[],
  targetPlatforms: string[],
  _campaignTone: string,
  customPrompt?: string
): Record<string, string> {
  const itemsList = items
    .map(
      (it) =>
        `• ${it.description} - ₦${(it.price || 0).toLocaleString()} ${it.location ? `(${it.location} Store)` : ""}`
    )
    .join("\n");

  const promoLine = customPrompt ? `\n📌 Note: ${customPrompt}\n` : "";
  const result: Record<string, string> = {};

  for (const platform of targetPlatforms) {
    if (platform === "WhatsApp") {
      result["WhatsApp"] = `🔥 *EXCLUSIVE SHOWROOM OFFER - LIMITED STOCK!* 🔥\n\nUpgrade your smart living space today with top-rated solutions from *${ORG_NAME}*! ⚡\n\n📦 *Featured Items Available Now:*\n${itemsList}\n${promoLine}\n✅ 100% Genuine & Tested\n✅ Nationwide Delivery & Same-Day Dispatch\n✅ Professional Installation Available\n\n📲 *Reply to this message or WhatsApp ${ORG_WHATSAPP} to order yours today!*`;
    } else if (platform === "Instagram") {
      result["Instagram"] = `✨ Transform your space with effortless smart technology! ✨\n\nExperience luxury, convenience, and superior control with our certified product collection:\n\n${itemsList}\n${promoLine}\n🏢 Visit our ${ORG_PRIMARY_BRANCH} showroom or enjoy fast delivery across Nigeria.\n\n💬 Send us a DM or click the link in bio to order via WhatsApp: ${ORG_WHATSAPP} 📲\n\n#SmartHomeNigeria #LagosLiving ${ORG_HASHTAG} #SmartSecurity #HomeAutomationNigeria #${ORG_PRIMARY_BRANCH} #InteriorDesignLagos`;
    } else if (platform === "Twitter") {
      result["Twitter"] = `Modernize your setup with genuine smart tech from ${ORG_NAME}! 🚀\n\n${itemsList}\n${promoLine}\n📦 Ready for same-day pickup in ${ORG_PRIMARY_BRANCH} & nationwide delivery.\n\n👉 WhatsApp ${ORG_WHATSAPP} to order now!\n\n#SmartTech #Lagos ${ORG_HASHTAG}`;
    } else if (platform === "LinkedIn") {
      result["LinkedIn"] = `🏢 Enterprise & Residential Smart Infrastructure Solutions\n\nAt ${ORG_NAME}, we equip modern residential homes, hotels, and corporate offices with high-performance automation hardware.\n\nFeatured inventory:\n${itemsList}\n${promoLine}\nFor project procurement, bulk contractor rates, and installation consultations, reach out via WhatsApp at ${ORG_WHATSAPP} or connect with our technical sales team.\n\n#BuildingAutomation #SmartOffices #NigerianContractors ${ORG_HASHTAG}`;
    } else if (platform === "TikTok") {
      result["TikTok"] = `🔥 Wait till you see what this smart upgrade does! \n\nCheck these out before they sell out:\n${itemsList}\n${promoLine}\nTap the link in bio or WhatsApp ${ORG_WHATSAPP} to get yours delivered today! 🚀\n\n#SmartHomeHacks #TechTok #NigeriaTech #LagosShopping`;
    } else {
      result[platform] = `✨ Special Showcase from ${ORG_NAME}:\n\n${itemsList}\n${promoLine}\nContact ${ORG_WHATSAPP} via WhatsApp for orders and fast delivery!`;
    }
  }

  return result;
}

// API endpoint for AI Marketing Agent (protected by verified Supabase session token)
app.post("/api/marketing/generate-posts", async (req, res) => {
  try {
    const isAuthenticated = await verifySupabaseBearerToken(req.headers.authorization);
    if (!isAuthenticated) {
      return res.status(401).json({ error: "Authentication required to generate marketing campaigns." });
    }

    const { items, platforms, tone, customPrompt } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "Please select at least one inventory item for marketing." });
    }

    if (items.length > MAX_MARKETING_ITEMS) {
      return res.status(400).json({ error: `Please select at most ${MAX_MARKETING_ITEMS} items per campaign.` });
    }

    const sanitizedItems: MarketingItemInput[] = items
      .filter((it: unknown): it is Record<string, unknown> => Boolean(it) && typeof it === "object")
      .map((it) => ({
        description: String(it.description ?? "").trim().slice(0, 200),
        price: Number.isFinite(Number(it.price)) ? Number(it.price) : 0,
        quantity:
          typeof it.quantity === "number" && Number.isFinite(it.quantity)
            ? it.quantity
            : typeof it.quantity === "string"
              ? it.quantity.trim().slice(0, 40)
              : "In Stock",
        location: String(it.location ?? "Showroom").trim().slice(0, 60),
        features: Array.isArray(it.features)
          ? it.features.slice(0, 10).map((f) => String(f).trim().slice(0, 100))
          : [],
      }))
      .filter((it) => it.description.length > 0);

    if (sanitizedItems.length === 0) {
      return res.status(400).json({ error: "Selected items must include valid product descriptions." });
    }

    const requestedPlatforms = Array.isArray(platforms)
      ? platforms.filter((p): p is string => typeof p === "string" && ALLOWED_PLATFORMS.has(p))
      : [];
    const targetPlatforms = requestedPlatforms.length > 0 ? requestedPlatforms : ["WhatsApp", "Instagram", "Twitter"];
    const campaignTone = typeof tone === "string" && tone.trim()
      ? tone.trim().slice(0, 120)
      : "High-Urgency Sales & Professional";
    const safeCustomPrompt = typeof customPrompt === "string"
      ? customPrompt.trim().slice(0, MAX_CUSTOM_PROMPT_LENGTH)
      : "";

    const inventorySummary = sanitizedItems
      .map(
        (it, idx) =>
          `${idx + 1}. ${it.description} | Price: ₦${it.price.toLocaleString()} | Stock: ${it.quantity} | Location: ${it.location || "Showroom"} ${it.features.length > 0 ? `| Features: ${it.features.join(", ")}` : ""}`
      )
      .join("\n");

    const prompt = `You are an expert Social Media Growth Marketer and Copywriter for an enterprise showroom and smart solutions distributor ("${ORG_NAME}").
Generate high-converting, professional, and engaging marketing social media posts for the following selected inventory items.

Selected Inventory Items:
${inventorySummary}

Target Platforms to generate content for: ${targetPlatforms.join(", ")}
Campaign Tone & Style: ${campaignTone}
${safeCustomPrompt ? `Additional User Instructions / Promo: ${safeCustomPrompt}` : ""}

For EACH requested platform (${targetPlatforms.join(", ")}), provide:
1. A catchy hook / headline with relevant emojis.
2. The main body copy highlighting the value proposition, specifications, and urgency/benefits.
3. A clear Call to Action (CTA) pointing customers to order via WhatsApp (${ORG_WHATSAPP}) or visit our showroom.
4. Relevant hashtags (where applicable).

Format your response as valid JSON object mapping each platform name (e.g. "WhatsApp", "Instagram", "Twitter", "LinkedIn", "TikTok") to its generated post content (string). Make the copy sound professional, human, persuasive, and tailored specifically to each platform's best practices.`;

    const candidateModels = [
      "gemini-3.5-flash",
      "gemini-3.1-flash-lite",
      "gemini-flash-latest",
      "gemini-3.8-flash",
    ];

    let generatedText: string | null = null;

    const ai = getGeminiClient();
    if (ai) {
      for (const model of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              responseMimeType: "application/json",
              temperature: 0.7,
            },
          });

          const rawText = typeof (response as { text?: unknown }).text === "function"
            ? (response as unknown as { text: () => string }).text()
            : response.text;
          if (rawText && typeof rawText === "string" && rawText.trim().length > 0) {
            generatedText = rawText.trim();
            break;
          }
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          console.warn(`Model ${model} failed or high-demand, trying next fallback...`, msg);
        }
      }
    }

    if (generatedText) {
      const cleaned = generatedText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
      try {
        const parsed = JSON.parse(cleaned);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const safePosts: Record<string, string> = {};
          for (const platform of targetPlatforms) {
            const value = (parsed as Record<string, unknown>)[platform];
            if (typeof value === "string" && value.trim().length > 0) {
              safePosts[platform] = value.trim().slice(0, 5000);
            }
          }
          if (Object.keys(safePosts).length > 0) {
            return res.json({ posts: safePosts });
          }
        }
      } catch (parseErr) {
        console.warn("JSON parsing error on AI output, falling back to structured generator:", parseErr);
      }
    }

    const fallbackPosts = generateFallbackMarketingPosts(sanitizedItems, targetPlatforms, campaignTone, safeCustomPrompt);
    return res.json({ posts: fallbackPosts, note: "Generated via template copywriter" });
  } catch (error) {
    console.error("Marketing generation error:", error);
    return res.status(500).json({ error: "Failed to generate marketing campaign" });
  }
});

async function startServer() {
  const isDev = process.env.NODE_ENV !== "production";
  const port = Number(process.env.PORT) || 3000;

  if (isDev) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(currentDir, "dist");
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.resolve(distDir, "index.html"));
    });
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer();
