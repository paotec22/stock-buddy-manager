import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { InventoryItem } from "@/utils/inventoryUtils";
import { isSystemSentinelInventoryItem } from "@/utils/salesItemResolver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatCurrency } from "@/utils/formatters";
import { getProductCategory, PRODUCT_CATEGORIES, CategoryId } from "@/utils/catalogueCategories";
import { PageHeader, EmptyState } from "@/components/shared";
import { formatWhatsAppUrl } from "@/config/organization";
import {
  Sparkles,
  Share2,
  Copy,
  Check,
  MessageCircle,
  Search,
  Package,
  Layers,
  Loader2,
  Send,
  Globe,
  Flame,
} from "lucide-react";
import { toast } from "sonner";

const PLATFORMS = [
  { id: "WhatsApp", label: "WhatsApp Broadcast / Status", icon: MessageCircle },
  { id: "Instagram", label: "Instagram & Facebook Caption", icon: Share2 },
  { id: "Twitter", label: "Twitter / X Post", icon: Send },
  { id: "LinkedIn", label: "LinkedIn B2B Pitch", icon: Globe },
  { id: "TikTok", label: "TikTok / Reel Script Hook", icon: Flame },
];

const TONES = [
  { id: "High-Urgency Sales & Professional", label: "High-Urgency Flash Sale" },
  { id: "Professional Wholesale & B2B", label: "Professional B2B / Contractor Pitch" },
  { id: "Luxury Showcase & Premium", label: "Luxury & Premium Architectural Showcase" },
  { id: "Casual & Friendly Customer-Centric", label: "Friendly & Conversational" },
];

export default function MarketingAgent() {
  const { session } = useAuth();
  const [location, setLocation] = useState<"All" | "Ikeja" | "Cement">("Ikeja");

  // Fetch inventory items
  const { data: inventoryData, isLoading: loadingInventory } = useQuery({
    queryKey: ["marketing-inventory", location],
    queryFn: async () => {
      let query = supabase
        .from("inventory list")
        .select('id, "Item Description", Price, Quantity, location, image_url, features')
        .order("Item Description", { ascending: true });

      if (location !== "All") {
        query = query.eq("location", location);
      }

      const { data, error } = await query;
      if (error) throw error;
      return ((data as InventoryItem[]) || []).filter(
        (item) => !isSystemSentinelInventoryItem(item["Item Description"])
      );
    },
  });

  const items = useMemo(() => inventoryData || [], [inventoryData]);

  // Agent configuration state
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<CategoryId>("all");
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>(["WhatsApp", "Instagram", "Twitter"]);
  const [selectedTone, setSelectedTone] = useState(TONES[0].id);
  const [customPromoPrompt, setCustomPromoPrompt] = useState("");

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [generatedPosts, setGeneratedPosts] = useState<Record<string, string> | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Filter items in picker
  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (selectedCategory !== "all") {
        const cat = getProductCategory(it);
        if (cat.id !== selectedCategory) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const descMatch = it["Item Description"]?.toLowerCase().includes(q);
        const skuMatch = String(it.id).includes(q);
        if (!descMatch && !skuMatch) return false;
      }
      return true;
    });
  }, [items, search, selectedCategory]);

  const toggleItemSelection = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllFiltered = () => {
    const allFilteredIds = filteredItems.map((i) => i.id);
    const allSelected = allFilteredIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        allFilteredIds.forEach((id) => next.delete(id));
      } else {
        allFilteredIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const togglePlatform = (id: string) => {
    setSelectedPlatforms((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleGenerateCampaign = async () => {
    if (selectedIds.size === 0) {
      toast.error("Please select at least one inventory item to market.");
      return;
    }
    if (selectedPlatforms.length === 0) {
      toast.error("Please select at least one target social media platform.");
      return;
    }

    setGenerating(true);
    setGeneratedPosts(null);

    const targetItems = items
      .filter((i) => selectedIds.has(i.id))
      .map((i) => ({
        description: i["Item Description"],
        price: i.Price,
        quantity: i.Quantity,
        location: i.location,
        features: i.features,
      }));

    try {
      if (!session?.access_token) {
        toast.error("Please sign in again before generating a campaign.");
        return;
      }

      const res = await fetch("/api/marketing/generate-posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          items: targetItems,
          platforms: selectedPlatforms,
          tone: selectedTone,
          customPrompt: customPromoPrompt,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to generate marketing posts");

      setGeneratedPosts(json.posts);
      toast.success("Marketing campaign successfully generated!");
    } catch (err: unknown) {
      console.error("Marketing generation error:", err);
      toast.error(err instanceof Error ? err.message : "Failed to generate marketing campaign");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopyText = async (platform: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(platform);
      toast.success(`${platform} post copied to clipboard!`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error("Failed to copy text");
    }
  };

  const handleWhatsAppShare = (text: string) => {
    const url = formatWhatsAppUrl(text);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "inventory_manager", "user"]}>
      <div className="space-y-6 pb-20">
        <PageHeader
          title="Marketing Agent"
          description="Select showroom inventory and create ready-to-publish promotional campaigns"
          meta={`${selectedIds.size} item${selectedIds.size === 1 ? "" : "s"} selected`}
          primaryAction={{
            label: generating
              ? "Generating..."
              : `Generate Campaign (${selectedIds.size})`,
            icon: generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            ),
            onClick: handleGenerateCampaign,
            disabled: generating || selectedIds.size === 0,
          }}
        />

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Inventory Picker & Config (7 Cols) */}
          <div className="lg:col-span-7 space-y-5">
            {/* Step 1: Pick Items */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-brand-deep dark:text-primary" />
                    1. Select Inventory Items
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAllFiltered}
                    className="h-8 text-xs"
                  >
                    {filteredItems.every((i) => selectedIds.has(i.id)) && filteredItems.length > 0
                      ? "Deselect Filtered"
                      : `Select All (${filteredItems.length})`}
                  </Button>
                </CardTitle>
                <CardDescription className="text-xs">
                  Search and select the products you want to feature in this campaign.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* Search & Branch filter */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search products by name or SKU..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9 h-10 text-xs sm:text-sm"
                    />
                  </div>
                  <Select
                    value={location}
                    onValueChange={(v) => setLocation(v as "All" | "Ikeja" | "Cement")}
                  >
                    <SelectTrigger className="h-10 sm:w-44 text-xs sm:text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Ikeja">Ikeja Branch</SelectItem>
                      <SelectItem value="Cement">Cement Branch</SelectItem>
                      <SelectItem value="All">All Branches</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Category tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("all")}
                    className={`px-3 py-1.5 rounded-lg border font-medium shrink-0 transition-colors ${
                      selectedCategory === "all"
                        ? "bg-primary text-primary-foreground border-primary font-semibold"
                        : "bg-card text-muted-foreground hover:text-foreground border-border"
                    }`}
                  >
                    All ({items.length})
                  </button>
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const count = items.filter((i) => getProductCategory(i).id === cat.id).length;
                    if (count === 0) return null;
                    const active = selectedCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className={`px-3 py-1.5 rounded-lg border font-medium shrink-0 transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground border-primary font-semibold"
                            : "bg-card text-muted-foreground hover:text-foreground border-border"
                        }`}
                      >
                        {cat.shortName} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* Inventory List Scrollable Checklist */}
                <div className="max-h-72 overflow-y-auto rounded-lg border border-border divide-y divide-border bg-card">
                  {loadingInventory ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      Loading inventory showroom...
                    </div>
                  ) : filteredItems.length === 0 ? (
                    <div className="p-8 text-center text-xs text-muted-foreground">
                      No matching inventory products found.
                    </div>
                  ) : (
                    filteredItems.map((it) => {
                      const isChecked = selectedIds.has(it.id);
                      return (
                        <div
                          key={it.id}
                          onClick={() => toggleItemSelection(it.id)}
                          className={`flex items-center gap-3 px-3.5 py-2.5 text-xs cursor-pointer transition-colors ${
                            isChecked ? "bg-brand-tint/25 dark:bg-primary/15" : "hover:bg-muted/40"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {}}
                            className="h-4 w-4 rounded accent-primary pointer-events-none shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <span className="font-semibold text-foreground block truncate">
                              {it["Item Description"]}
                            </span>
                            <span className="text-xs text-muted-foreground font-mono tabular-nums">
                              SKU #{it.id} · {it.location || "Showroom"} · Stock: {it.Quantity ?? 0}
                            </span>
                          </div>
                          <span className="font-mono font-semibold text-brand-deep dark:text-primary text-xs shrink-0 tabular-nums">
                            {formatCurrency(it.Price || 0)}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Step 2: Campaign Settings */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-brand-deep dark:text-primary" />
                  2. Configure Channels &amp; Tone
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground block">
                    Target social media channels
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {PLATFORMS.map((p) => {
                      const Icon = p.icon;
                      const active = selectedPlatforms.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePlatform(p.id)}
                          className={`p-2.5 rounded-lg border text-left text-xs font-medium transition-colors flex items-center gap-2.5 ${
                            active
                              ? "border-primary bg-brand-tint/25 dark:bg-primary/15 text-foreground"
                              : "border-border bg-card text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          <div
                            className={`p-1.5 rounded-md ${
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <span className="truncate">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground block">
                    Marketing tone &amp; angle
                  </label>
                  <Select value={selectedTone} onValueChange={setSelectedTone}>
                    <SelectTrigger className="h-10 text-xs sm:text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TONES.map((t) => (
                        <SelectItem key={t.id} value={t.id}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground block">
                    Custom promo instructions (optional)
                  </label>
                  <Input
                    placeholder="e.g. Include 10% weekend discount and free Lagos delivery..."
                    value={customPromoPrompt}
                    onChange={(e) => setCustomPromoPrompt(e.target.value)}
                    className="h-10 text-xs sm:text-sm"
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Generated Campaign Results (5 Cols) */}
          <div className="lg:col-span-5">
            <Card className="h-full flex flex-col">
              <CardHeader className="pb-3 border-b border-border">
                <CardTitle className="text-base font-semibold flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Share2 className="h-4 w-4 text-brand-deep dark:text-primary" />
                    Generated Campaign Output
                  </span>
                  {generatedPosts && (
                    <Badge className="bg-success/15 text-success border border-success/25 text-xs">
                      Ready to Publish
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription className="text-xs">
                  Copy posts or launch WhatsApp broadcasts directly with your selected items.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 p-5 space-y-4 overflow-y-auto">
                {!generatedPosts && !generating ? (
                  <EmptyState
                    icon={<Sparkles className="h-5 w-5 text-brand-deep dark:text-primary" />}
                    title="No campaign generated yet"
                    description="Select your inventory items, choose target channels, and click Generate Campaign above."
                    className="border-0 py-14"
                  />
                ) : generating ? (
                  <div className="py-24 text-center space-y-3">
                    <Loader2 className="h-8 w-8 text-brand-deep dark:text-primary animate-spin mx-auto" />
                    <p className="text-sm font-medium text-foreground">
                      Drafting campaign copy...
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Preparing posts for your selected channels and pricing.
                    </p>
                  </div>
                ) : (
                  Object.entries(generatedPosts || {}).map(([platform, text]) => (
                    <div
                      key={platform}
                      className="rounded-xl border border-border bg-background p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-brand-deep dark:text-primary uppercase tracking-wider">
                          {platform}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleCopyText(platform, text)}
                            className="h-8 text-xs px-2.5 gap-1"
                          >
                            {copiedKey === platform ? (
                              <Check className="h-3.5 w-3.5 text-success" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedKey === platform ? "Copied" : "Copy"}</span>
                          </Button>
                          {platform === "WhatsApp" && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleWhatsAppShare(text)}
                              className="h-8 text-xs px-2.5 bg-success hover:bg-success/90 text-white gap-1"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              <span>Send</span>
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="rounded-lg bg-secondary/40 border border-border p-3 text-xs font-sans whitespace-pre-wrap text-foreground leading-relaxed select-all">
                        {text}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </RoleProtectedRoute>
  );
}
