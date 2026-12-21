import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildCatalogueItemShareText,
  sanitizeShareFilename,
  shareCatalogueItemWithImage,
} from "./shareCatalogueItem";
import type { InventoryItem } from "./inventoryUtils";

const sampleItem: InventoryItem = {
  id: 42,
  "Item Description": "Smart Wi-Fi Touch Switch (3 Gang)",
  Price: 28500,
  Quantity: 15,
  Total: 427500,
  location: "Ikeja",
  image_url: "42/switch.jpg",
  features: ["Tempered glass panel", "Voice control ready", "  "],
};

describe("shareCatalogueItem utility", () => {
  const originalShare = navigator.share;
  const originalCanShare = navigator.canShare;
  const originalClipboard = navigator.clipboard;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "share", {
      value: originalShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "canShare", {
      value: originalCanShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
      writable: true,
    });
    globalThis.fetch = originalFetch;
  });

  it("sanitizes filenames safely", () => {
    expect(sanitizeShareFilename("Smart Switch / 3-Gang (Pro)!", 42)).toBe(
      "smart-switch-3-gang-pro"
    );
    expect(sanitizeShareFilename("!!!", 99)).toBe("product-99");
  });

  it("builds formatted text with name, price, features, stock, and link", () => {
    const text = buildCatalogueItemShareText(sampleItem, {
      origin: "https://example.com",
    });
    expect(text).toContain("Smart Wi-Fi Touch Switch (3 Gang)");
    expect(text).toContain("28,500.00");
    expect(text).toContain("• Tempered glass panel");
    expect(text).toContain("• Voice control ready");
    expect(text).toContain("Ikeja Showroom");
    expect(text).toContain("SKU #42");
    expect(text).toContain("In Stock");
    expect(text).toContain("https://example.com/share/catalogue?ids=42");
  });

  it("formats zero price as Price on Request and includes calculator totals", () => {
    const zeroPriceText = buildCatalogueItemShareText(
      { ...sampleItem, Price: 0 },
      { origin: "https://example.com" }
    );
    expect(zeroPriceText).toContain("Price on Request");

    const quoteText = buildCatalogueItemShareText(sampleItem, {
      quantity: 2,
      includeInstallation: true,
      installationFeePerUnit: 15000,
      origin: "https://example.com",
    });
    expect(quoteText).toContain("Qty: 2 units");
    expect(quoteText).toContain("57,000.00");
    expect(quoteText).toContain("87,000.00");
  });

  it("uses native Web Share with image file and text when supported", async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const canShareMock = vi.fn().mockReturnValue(true);

    Object.defineProperty(navigator, "share", {
      value: shareMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "canShare", {
      value: canShareMock,
      configurable: true,
      writable: true,
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["fake-image"], { type: "image/jpeg" }),
    });

    const result = await shareCatalogueItemWithImage(
      sampleItem,
      "https://cdn.example.com/42/switch.jpg",
      { origin: "https://example.com" }
    );

    expect(result.method).toBe("native-file");
    expect(result.hadImage).toBe(true);
    expect(shareMock).toHaveBeenCalledTimes(1);
    const callArg = shareMock.mock.calls[0][0];
    expect(callArg.files).toHaveLength(1);
    expect(callArg.files[0].type).toBe("image/jpeg");
    expect(callArg.text).toContain("Tempered glass panel");
    expect(callArg.text).toContain("28,500.00");
  });

  it("returns cancelled silently when user dismisses the native share sheet", async () => {
    const abortErr = Object.assign(new Error("User cancelled"), {
      name: "AbortError",
    });
    Object.defineProperty(navigator, "share", {
      value: vi.fn().mockRejectedValue(abortErr),
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "canShare", {
      value: vi.fn().mockReturnValue(true),
      configurable: true,
      writable: true,
    });

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(["img"], { type: "image/png" }),
    });

    const result = await shareCatalogueItemWithImage(
      sampleItem,
      "https://cdn.example.com/42/switch.png",
      { origin: "https://example.com" }
    );

    expect(result.method).toBe("cancelled");
  });

  it("falls back to clipboard copy when native share is unavailable and no image exists", async () => {
    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const result = await shareCatalogueItemWithImage(
      { ...sampleItem, image_url: undefined },
      null,
      { origin: "https://example.com" }
    );

    expect(result.method).toBe("clipboard-only");
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain("Smart Wi-Fi Touch Switch");
    expect(writeTextMock.mock.calls[0][0]).toContain("Tempered glass panel");
  });
});
