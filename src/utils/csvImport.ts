import Papa from "papaparse";
import type { NewInventoryItem } from "./inventoryUtils";
import { safeParseDate, toSafeSaleDateISO } from "./dateParsing";

const VALID_LOCATIONS = ["Ikeja", "Cement", "Uyo"] as const;

export function normalizeHeaderName(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[()]/g, " ")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function cleanCsvNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (value === null || value === undefined) return NaN;
  const cleaned = String(value)
    .trim()
    .replace(/^['=]+/, "")
    .replace(/[₦$€£,\s]/g, "")
    .replace(/^(ngn|usd|eur|gbp)/i, "")
    .trim();
  if (!cleaned) return NaN;
  return Number(cleaned);
}

export function normalizeBranchLocation(raw: unknown, fallback = "Ikeja"): string {
  const value = String(raw ?? "").trim();
  if (!value) return fallback;
  const matched = VALID_LOCATIONS.find((loc) => loc.toLowerCase() === value.toLowerCase());
  return matched ?? fallback;
}

/**
 * Parses CSV text into raw string rows using PapaParse with BOM removal,
 * greedy blank-line skipping, and quoted-comma support.
 */
function parseCsvGrid(rawText: string): string[][] {
  const cleanedText = rawText.replace(/^\uFEFF/, "").trim();
  if (!cleanedText) {
    throw new Error("The selected CSV file is empty.");
  }

  const parsed = Papa.parse<string[]>(cleanedText, {
    header: false,
    skipEmptyLines: "greedy",
  });

  const rows = (parsed.data || []).filter(
    (row) => Array.isArray(row) && row.some((cell) => String(cell ?? "").trim() !== "")
  );

  // Only fail on fatal quote errors if no usable rows were extracted
  const fatalErrors = (parsed.errors || []).filter(
    (err) => err.code !== "TooFewFields" && err.code !== "TooManyFields"
  );
  if (rows.length === 0 && fatalErrors.length > 0) {
    throw new Error(fatalErrors[0]?.message || "Unable to parse CSV format.");
  }

  return rows;
}

function findHeaderRowIndex(
  rows: string[][],
  requiredAliases: string[][]
): number {
  const limit = Math.min(rows.length, 20);
  for (let i = 0; i < limit; i++) {
    const normalizedCells = rows[i].map((c) => normalizeHeaderName(String(c ?? "")));
    const matchesRequired = requiredAliases.every((aliases) =>
      aliases.some((alias) => normalizedCells.includes(alias))
    );
    if (matchesRequired) {
      return i;
    }
  }
  return -1;
}

function buildRowObject(headers: string[], values: string[]): Record<string, string> {
  const obj: Record<string, string> = {};
  headers.forEach((h, idx) => {
    if (h) {
      obj[h] = String(values[idx] ?? "").trim();
    }
  });
  return obj;
}

function getField(row: Record<string, string>, aliases: string[]): string {
  for (const key of aliases) {
    if (row[key] !== undefined && row[key] !== "") {
      return row[key];
    }
  }
  return "";
}

const INVENTORY_DESC_ALIASES = [
  "item_description",
  "description",
  "item_name",
  "item",
  "product_name",
  "product",
  "name",
  "title",
];
const INVENTORY_PRICE_ALIASES = [
  "price",
  "unit_price",
  "unit_price_ngn",
  "sale_price",
  "selling_price",
  "cost",
  "amount",
];
const INVENTORY_QTY_ALIASES = [
  "quantity",
  "quantity_as_of_period",
  "quantity_added",
  "qty",
  "stock",
  "units",
  "count",
];
const INVENTORY_LOCATION_ALIASES = ["location", "branch", "store", "warehouse"];

export interface InventoryCsvParseResult {
  items: NewInventoryItem[];
  skippedRows: number;
  warnings: string[];
}

export function parseInventoryCsv(
  rawText: string,
  fallbackLocation = "Ikeja"
): InventoryCsvParseResult {
  const rows = parseCsvGrid(rawText);

  let headerIdx = findHeaderRowIndex(rows, [
    INVENTORY_DESC_ALIASES,
    [...INVENTORY_PRICE_ALIASES, ...INVENTORY_QTY_ALIASES],
  ]);

  if (headerIdx === -1) {
    // Fallback: if row 0 has description-like header or at least 3 columns with numeric price/qty on row 1
    if (rows.length >= 2 && rows[0].length >= 3) {
      const firstRowNorm = rows[0].map((c) => normalizeHeaderName(String(c ?? "")));
      const hasDesc = INVENTORY_DESC_ALIASES.some((a) => firstRowNorm.includes(a));
      if (hasDesc) {
        headerIdx = 0;
      }
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      "Could not find inventory columns. Include headers such as Item Description, Price, and Quantity (optional: Location)."
    );
  }

  const headers = rows[headerIdx].map((c) => normalizeHeaderName(String(c ?? "")));
  const dataRows = rows.slice(headerIdx + 1);

  if (dataRows.length === 0) {
    throw new Error("CSV contains headers but no inventory item rows.");
  }

  const items: NewInventoryItem[] = [];
  const warnings: string[] = [];
  let skippedRows = 0;

  dataRows.forEach((rawRow, idx) => {
    const rowNumber = headerIdx + idx + 2;
    const rowObj = buildRowObject(headers, rawRow);

    const description = getField(rowObj, INVENTORY_DESC_ALIASES)
      .replace(/^'(?=[=+\-@])/, "")
      .trim();

    if (!description) {
      skippedRows++;
      return;
    }

    // Skip sentinel/summary rows if user re-imports an exported sheet
    const lowerDesc = description.toLowerCase();
    if (
      lowerDesc.startsWith("grand total") ||
      lowerDesc.startsWith("total value") ||
      lowerDesc.startsWith("total items") ||
      lowerDesc === "__custom_product_service__"
    ) {
      skippedRows++;
      return;
    }

    const priceRaw = getField(rowObj, INVENTORY_PRICE_ALIASES);
    const qtyRaw = getField(rowObj, INVENTORY_QTY_ALIASES);
    const locRaw = getField(rowObj, INVENTORY_LOCATION_ALIASES);

    const parsedPrice = priceRaw ? cleanCsvNumber(priceRaw) : 0;
    const parsedQtyRaw = qtyRaw ? cleanCsvNumber(qtyRaw) : 0;
    const parsedQty = Math.round(parsedQtyRaw);

    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      throw new Error(`Row ${rowNumber} ("${description}"): Invalid price "${priceRaw}".`);
    }

    if (
      Number.isNaN(parsedQtyRaw) ||
      parsedQtyRaw < 0 ||
      Math.abs(parsedQtyRaw - parsedQty) > 0.0001
    ) {
      throw new Error(
        `Row ${rowNumber} ("${description}"): Quantity must be a whole number >= 0 (got "${qtyRaw}").`
      );
    }

    const location = normalizeBranchLocation(locRaw, fallbackLocation);
    if (
      locRaw &&
      !VALID_LOCATIONS.some((loc) => loc.toLowerCase() === locRaw.toLowerCase())
    ) {
      warnings.push(
        `Row ${rowNumber}: Unknown branch "${locRaw}" defaulted to "${location}".`
      );
    }

    items.push({
      "Item Description": description.slice(0, 150),
      Price: parsedPrice,
      Quantity: parsedQty,
      Total: parsedPrice * parsedQty,
      location,
    });
  });

  if (items.length === 0) {
    throw new Error("No valid inventory rows were found in the CSV file.");
  }

  return { items, skippedRows, warnings };
}

export interface InventoryLookupItem {
  id: number;
  "Item Description": string;
  Price: number;
  Quantity: number;
  location?: string | null;
}

export interface ParsedSaleUploadRow {
  item_id: number | null;
  item_label: string;
  quantity: number;
  sale_price: number;
  total_amount: number;
  sale_date: string;
  payment_status: "paid" | "partial" | "unpaid";
  amount_paid: number;
  notes: string | null;
  is_custom: boolean;
  location: string;
}

export function parseSalesCsv(
  rawText: string,
  inventoryItems: InventoryLookupItem[],
  fallbackLocation = "Ikeja"
): ParsedSaleUploadRow[] {
  const rows = parseCsvGrid(rawText);

  const itemIdAliases = ["item_id", "sku", "id"];
  const descAliases = INVENTORY_DESC_ALIASES;
  const qtyAliases = ["quantity", "qty", "units"];
  const priceAliases = ["sale_price", "unit_price", "price", "amount"];
  const dateAliases = ["sale_date", "date", "transaction_date"];
  const statusAliases = ["payment_status", "status"];
  const paidAliases = ["amount_paid", "paid"];
  const notesAliases = ["notes", "note", "remarks"];
  const locAliases = INVENTORY_LOCATION_ALIASES;

  const headerIdx = findHeaderRowIndex(rows, [
    [...itemIdAliases, ...descAliases],
    qtyAliases,
  ]);

  if (headerIdx === -1) {
    throw new Error(
      "Could not find required sales columns. Include item_id (or Item Description) and quantity (optional: sale_price, sale_date, payment_status, notes)."
    );
  }

  const headers = rows[headerIdx].map((c) => normalizeHeaderName(String(c ?? "")));
  const dataRows = rows.slice(headerIdx + 1);
  if (dataRows.length === 0) {
    throw new Error("CSV contains headers but no sales rows.");
  }

  const parsedRows: ParsedSaleUploadRow[] = [];

  dataRows.forEach((rawRow, idx) => {
    const rowNumber = headerIdx + idx + 2;
    const rowObj = buildRowObject(headers, rawRow);

    const itemIdRaw = getField(rowObj, itemIdAliases);
    const descRaw = getField(rowObj, descAliases);
    const qtyRaw = getField(rowObj, qtyAliases);
    const priceRaw = getField(rowObj, priceAliases);
    const dateRaw = getField(rowObj, dateAliases);
    const statusRaw = getField(rowObj, statusAliases).toLowerCase();
    const paidRaw = getField(rowObj, paidAliases);
    const notesRaw = getField(rowObj, notesAliases);
    const locRaw = getField(rowObj, locAliases);
    const location = normalizeBranchLocation(locRaw, fallbackLocation);

    if (!itemIdRaw && !descRaw && !qtyRaw) {
      return;
    }

    const quantity = Math.round(cleanCsvNumber(qtyRaw));
    if (Number.isNaN(quantity) || quantity <= 0) {
      throw new Error(`Row ${rowNumber}: Quantity must be greater than 0 (got "${qtyRaw}").`);
    }

    let matchedItem: InventoryLookupItem | undefined;
    if (itemIdRaw) {
      const numericId = cleanCsvNumber(itemIdRaw);
      if (!Number.isNaN(numericId)) {
        matchedItem = inventoryItems.find((it) => it.id === numericId);
      }
      if (!matchedItem) {
        throw new Error(`Row ${rowNumber}: Inventory item ID "${itemIdRaw}" was not found.`);
      }
    } else if (descRaw) {
      const lower = descRaw.toLowerCase();
      matchedItem =
        inventoryItems.find(
          (it) =>
            it["Item Description"]?.trim().toLowerCase() === lower &&
            (!locRaw || (it.location || "").toLowerCase() === location.toLowerCase())
        ) ??
        inventoryItems.find(
          (it) => it["Item Description"]?.trim().toLowerCase() === lower
        );
    }

    const salePrice = priceRaw
      ? cleanCsvNumber(priceRaw)
      : matchedItem
      ? Number(matchedItem.Price ?? 0)
      : NaN;

    if (Number.isNaN(salePrice) || salePrice < 0) {
      throw new Error(`Row ${rowNumber}: Invalid or missing sale_price "${priceRaw}".`);
    }

    if (matchedItem && quantity > Number(matchedItem.Quantity ?? 0)) {
      throw new Error(
        `Row ${rowNumber}: Not enough stock for "${matchedItem["Item Description"]}" (available: ${matchedItem.Quantity}, requested: ${quantity}).`
      );
    }

    const totalAmount = quantity * salePrice;
    const paymentStatus: "paid" | "partial" | "unpaid" =
      statusRaw === "unpaid" || statusRaw === "partial" ? statusRaw : "paid";
    const parsedPaid = paidRaw ? cleanCsvNumber(paidRaw) : NaN;
    const amountPaid =
      paymentStatus === "paid"
        ? totalAmount
        : paymentStatus === "unpaid"
        ? 0
        : !Number.isNaN(parsedPaid)
        ? Math.min(Math.max(0, parsedPaid), totalAmount)
        : 0;

    const parsedDate = dateRaw ? safeParseDate(dateRaw) : null;
    if (dateRaw && !parsedDate) {
      throw new Error(`Row ${rowNumber}: Unrecognized date format "${dateRaw}".`);
    }

    const isCustom = !matchedItem;
    parsedRows.push({
      item_id: matchedItem ? matchedItem.id : null,
      item_label: matchedItem
        ? matchedItem["Item Description"]
        : descRaw || `Item #${itemIdRaw}`,
      quantity,
      sale_price: salePrice,
      total_amount: totalAmount,
      sale_date: toSafeSaleDateISO(parsedDate ?? new Date()),
      payment_status: paymentStatus,
      amount_paid: amountPaid,
      notes: notesRaw || null,
      is_custom: isCustom,
      location: matchedItem?.location || location,
    });
  });

  if (parsedRows.length === 0) {
    throw new Error("No valid sales rows were found in the CSV file.");
  }

  return parsedRows;
}

export interface ParsedBankStatementRow {
  dateStr: string;
  amount: number;
  description: string;
  reference: string;
  type: "deposit" | "withdrawal";
}

export function parseBankStatementCsv(rawText: string): ParsedBankStatementRow[] {
  const rows = parseCsvGrid(rawText);
  const results: ParsedBankStatementRow[] = [];

  rows.forEach((parts, index) => {
    const joined = parts.join(" ").toLowerCase();
    if (index === 0 && (joined.includes("date") || joined.includes("amount"))) {
      return;
    }
    if (parts.length < 2) return;

    const dateStr = String(parts[0] ?? "").trim() || new Date().toISOString().slice(0, 10);
    const rawAmount = cleanCsvNumber(parts[1]);
    const amountNum = Number.isNaN(rawAmount) ? 0 : Math.abs(rawAmount);
    const description = String(parts[2] ?? "").trim() || "Imported Bank Statement Deposit";
    const reference = String(parts[3] ?? "").trim() || `CSV-REF-${index + 1}`;
    const typeCol = String(parts[4] ?? "").toLowerCase();
    const type: "deposit" | "withdrawal" =
      typeCol.includes("out") || typeCol.includes("debit") || typeCol.includes("withdraw")
        ? "withdrawal"
        : "deposit";

    if (amountNum > 0) {
      results.push({
        dateStr,
        amount: amountNum,
        description,
        reference,
        type,
      });
    }
  });

  return results;
}
