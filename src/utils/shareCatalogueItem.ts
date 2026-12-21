import { InventoryItem } from "@/utils/inventoryUtils";
import { formatCurrency } from "@/utils/formatters";
import { getStockStatus } from "@/components/catalogue/CatalogueTypes";
import {
  getCachedInventoryImageUrl,
  getInventoryImageUrl,
} from "@/lib/inventoryImages";
import { toast } from "sonner";

export interface ShareCatalogueItemOptions {
  quantity?: number;
  includeInstallation?: boolean;
  installationFeePerUnit?: number;
  origin?: string;
}

export type ShareCatalogueItemMethod =
  | "native-file"
  | "native-text"
  | "clipboard-and-download"
  | "clipboard-only"
  | "cancelled"
  | "failed";

export interface ShareCatalogueItemResult {
  method: ShareCatalogueItemMethod;
  text: string;
  hadImage: boolean;
  imageDownloaded?: boolean;
  imageCopied?: boolean;
}

const SAFE_SHARE_MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};

const FETCH_TIMEOUT_MS = 8000;

/**
 * Sanitizes a product description into a safe filename stem for shared images.
 */
export function sanitizeShareFilename(name: string, id: number | string): string {
  const cleaned = String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || `product-${String(id).replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/**
 * Validates that an image URL uses a safe protocol before fetching it.
 */
function isSafeImageFetchUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "blob:";
  } catch {
    return false;
  }
}

/**
 * Formats an individual catalogue item's name, price, features, availability,
 * and showroom link into ready-to-share text (works cleanly in WhatsApp, SMS,
 * Telegram, Email, etc.).
 */
export function buildCatalogueItemShareText(
  item: InventoryItem,
  options: ShareCatalogueItemOptions = {}
): string {
  const {
    quantity = 1,
    includeInstallation = false,
    installationFeePerUnit = 15000,
    origin,
  } = options;

  const unitPrice = Number(item.Price) || 0;
  const stock = getStockStatus(item.Quantity ?? 0);
  const resolvedOrigin =
    origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  const publicLink = resolvedOrigin
    ? `${resolvedOrigin}/share/catalogue?ids=${item.id}`
    : "";

  const lines: string[] = [];
  lines.push(`*${item["Item Description"]}*`);

  if (unitPrice > 0) {
    lines.push(`💰 Price: ${formatCurrency(unitPrice)}`);
    if (quantity > 1) {
      const subtotal = unitPrice * quantity;
      lines.push(`🔢 Qty: ${quantity} units (${formatCurrency(subtotal)})`);
    }
    if (includeInstallation) {
      const installTotal = installationFeePerUnit * quantity;
      const grandTotal = unitPrice * quantity + installTotal;
      lines.push(
        `🔧 With Installation: ${formatCurrency(grandTotal)} (+${formatCurrency(installationFeePerUnit)}/unit)`
      );
    }
  } else {
    lines.push("💰 Price: Price on Request");
  }

  const cleanFeatures = (item.features || [])
    .map((f) => (typeof f === "string" ? f.trim() : ""))
    .filter(Boolean);

  if (cleanFeatures.length > 0) {
    lines.push("");
    lines.push("*Features:*");
    for (const feature of cleanFeatures) {
      lines.push(`• ${feature}`);
    }
  }

  lines.push("");
  const metaParts: string[] = [];
  if (item.location) metaParts.push(`📍 ${item.location} Showroom`);
  metaParts.push(`SKU #${item.id}`);
  metaParts.push(stock.label);
  lines.push(metaParts.join(" · "));

  if (publicLink) {
    lines.push(`🔗 ${publicLink}`);
  }

  return lines.join("\n");
}

/**
 * Builds a safe WhatsApp share URL for pre-formatted product text.
 */
export function buildCatalogueItemWhatsAppUrl(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/**
 * Copies text to the clipboard using the async Clipboard API with a textarea
 * fallback for older browsers or restricted iframes.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  if (typeof document === "undefined") return false;

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Converts a raster Blob (e.g. WebP or AVIF) to JPEG for universal compatibility
 * across WhatsApp, iOS/Android share sheets, and desktop image viewers.
 */
async function convertBlobToJpeg(blob: Blob): Promise<Blob | null> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return null;
  }

  try {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close?.();
      return null;
    }
    // Fill white background so transparent PNG/WebP images don't turn black in JPEG
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close?.();

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.9)
    );
  } catch {
    return null;
  }
}

/**
 * Downloads a product image file so desktop users can attach it directly.
 */
function triggerImageDownload(file: File): void {
  if (typeof document === "undefined" || typeof URL === "undefined") return;
  const objectUrl = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = file.name;
  anchor.rel = "noopener noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 4000);
}

/**
 * Fetches an inventory image URL into a safe, shareable File object.
 * Returns null if the URL is invalid, unreachable, or not a safe raster image.
 */
export async function fetchShareableImageFile(
  imageUrl: string,
  item: InventoryItem
): Promise<File | null> {
  if (!imageUrl || !isSafeImageFetchUrl(imageUrl)) return null;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(imageUrl, {
      mode: "cors",
      credentials: "omit",
      signal: controller.signal,
    });
    if (!response.ok) return null;

    const rawBlob = await response.blob();
    const mimeType = (rawBlob.type || "").split(";")[0].trim().toLowerCase();
    const verifiedExt = SAFE_SHARE_MIME_EXT[mimeType];
    if (!verifiedExt) return null;

    const stem = sanitizeShareFilename(item["Item Description"], item.id);

    // Prefer JPEG over WebP/AVIF for maximum WhatsApp & desktop app compatibility
    if (mimeType === "image/webp" || mimeType === "image/avif") {
      const jpegBlob = await convertBlobToJpeg(rawBlob);
      if (jpegBlob) {
        return new File([jpegBlob], `${stem}.jpg`, { type: "image/jpeg" });
      }
    }

    return new File([rawBlob], `${stem}.${verifiedExt}`, { type: mimeType });
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Shares an individual catalogue item with its product image, features, and
 * price details in one click.
 *
 * Strategy:
 * 1. On devices supporting Web Share with files (mobile Safari/Chrome, etc.),
 *    opens the native share sheet with both the picture and formatted text.
 * 2. If only text Web Share is supported (or no image is available), opens the
 *    native text share sheet.
 * 3. On desktop/iframes where Web Share is unavailable or blocked, copies the
 *    formatted text (name, price, features, link) to the clipboard and downloads
 *    the product image so both are ready to send.
 */
export async function shareCatalogueItemWithImage(
  item: InventoryItem,
  imageUrl?: string | null,
  options: ShareCatalogueItemOptions = {}
): Promise<ShareCatalogueItemResult> {
  const title = item["Item Description"];
  const text = buildCatalogueItemShareText(item, options);

  // Resolve signed image URL if not already provided
  let resolvedImageUrl = imageUrl || null;
  if (!resolvedImageUrl && item.image_url) {
    resolvedImageUrl = getCachedInventoryImageUrl(item.image_url) ?? null;
    if (!resolvedImageUrl) {
      try {
        resolvedImageUrl = await getInventoryImageUrl(item.image_url);
      } catch {
        resolvedImageUrl = null;
      }
    }
  }

  const imageFile = resolvedImageUrl
    ? await fetchShareableImageFile(resolvedImageUrl, item)
    : null;

  const canUseNativeShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  // 1. Try native Web Share with BOTH image file and formatted text
  if (canUseNativeShare && imageFile) {
    const supportsFiles =
      typeof navigator.canShare === "function"
        ? navigator.canShare({ files: [imageFile] })
        : false;

    if (supportsFiles) {
      try {
        await navigator.share({
          title,
          text,
          files: [imageFile],
        });
        return {
          method: "native-file",
          text,
          hadImage: true,
        };
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") {
          return {
            method: "cancelled",
            text,
            hadImage: true,
          };
        }
        // NotAllowedError (e.g. iframe restriction or gesture timeout) -> fall through
      }
    }
  }

  // 2. If we have no image file, try native text-only share
  if (canUseNativeShare && !imageFile) {
    try {
      await navigator.share({ title, text });
      return {
        method: "native-text",
        text,
        hadImage: Boolean(resolvedImageUrl),
      };
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") {
        return {
          method: "cancelled",
          text,
          hadImage: Boolean(resolvedImageUrl),
        };
      }
      // Fall through to clipboard fallback
    }
  }

  // 3. Desktop / restricted iframe fallback: copy rich text + download image
  const copied = await copyTextToClipboard(text);
  let imageDownloaded = false;

  if (imageFile) {
    try {
      triggerImageDownload(imageFile);
      imageDownloaded = true;
    } catch {
      imageDownloaded = false;
    }
  }

  if (!copied && !imageDownloaded) {
    return {
      method: "failed",
      text,
      hadImage: Boolean(resolvedImageUrl),
    };
  }

  return {
    method: imageDownloaded ? "clipboard-and-download" : "clipboard-only",
    text,
    hadImage: Boolean(resolvedImageUrl),
    imageDownloaded,
  };
}

/**
 * Convenience wrapper that executes one-click sharing and displays clear
 * toast feedback with a WhatsApp shortcut on desktop fallback.
 */
export async function shareCatalogueItemWithToast(
  item: InventoryItem,
  imageUrl?: string | null,
  options: ShareCatalogueItemOptions = {}
): Promise<ShareCatalogueItemResult> {
  const result = await shareCatalogueItemWithImage(item, imageUrl, options);

  const openWhatsApp = () => {
    window.open(
      buildCatalogueItemWhatsAppUrl(result.text),
      "_blank",
      "noopener,noreferrer"
    );
  };

  switch (result.method) {
    case "native-file":
      // Native share sheet already gave visual feedback
      break;
    case "native-text":
      if (result.hadImage) {
        toast.info("Details shared (product photo could not be attached directly).");
      }
      break;
    case "cancelled":
      break;
    case "clipboard-and-download":
      toast.success("Details copied & photo downloaded", {
        description: "Paste the text and attach the downloaded image to send.",
        action: {
          label: "WhatsApp",
          onClick: openWhatsApp,
        },
        duration: 6000,
      });
      break;
    case "clipboard-only":
      toast.success(
        result.hadImage
          ? "Details copied (photo unavailable to download)"
          : "Product details & price copied",
        {
          description: "Ready to paste in WhatsApp, SMS, or email.",
          action: {
            label: "WhatsApp",
            onClick: openWhatsApp,
          },
          duration: 5000,
        }
      );
      break;
    case "failed":
      toast.error("Could not share this product. Please try again.");
      break;
  }

  return result;
}
