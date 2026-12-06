import { describe, it, expect } from "vitest";
import {
  parseInventoryCsv,
  parseSalesCsv,
  parseBankStatementCsv,
  cleanCsvNumber,
} from "./csvImport";

describe("csvImport utilities", () => {
  describe("cleanCsvNumber", () => {
    it("parses formatted currency and quoted numbers cleanly", () => {
      expect(cleanCsvNumber("₦150,000.50")).toBe(150000.5);
      expect(cleanCsvNumber("  25,000  ")).toBe(25000);
      expect(cleanCsvNumber("'-42")).toBe(-42);
      expect(cleanCsvNumber("")).toBeNaN();
    });
  });

  describe("parseInventoryCsv", () => {
    it("parses standard CSVs with UTF-8 BOM, currency formatting, and trailing blank lines", () => {
      const csv =
        '\uFEFFProduct Name,"Unit Price (NGN)",Qty,Branch\r\n' +
        '"Smart Switch, 2-Gang","₦25,000",10,Cement\r\n' +
        'Door Lock Pro,"185,000",4,\r\n\r\n';

      const result = parseInventoryCsv(csv, "Ikeja");
      expect(result.items).toHaveLength(2);
      expect(result.items[0]).toEqual({
        "Item Description": "Smart Switch, 2-Gang",
        Price: 25000,
        Quantity: 10,
        Total: 250000,
        location: "Cement",
      });
      expect(result.items[1]).toEqual({
        "Item Description": "Door Lock Pro",
        Price: 185000,
        Quantity: 4,
        Total: 740000,
        location: "Ikeja",
      });
    });

    it("handles exported inventory reports that begin with summary metadata rows", () => {
      const exportedCsv = [
        "Inventory Stock Report (Snapshot)",
        'Location:,"Ikeja"',
        'Period From:,"—"',
        'Total Items:,1',
        'Total Value:,50000',
        "",
        "Item Description,Location,Quantity (as of period),Price,Total,Date Added",
        '"Zigbee Hub","Ikeja",2,"25,000",50000,"06/12/2026"',
      ].join("\n");

      const result = parseInventoryCsv(exportedCsv, "Ikeja");
      expect(result.items).toHaveLength(1);
      expect(result.items[0]).toMatchObject({
        "Item Description": "Zigbee Hub",
        Quantity: 2,
        Price: 25000,
        location: "Ikeja",
      });
    });

    it("throws a clear row-level error on negative quantity", () => {
      const badCsv = "Item Description,Price,Quantity\nSmart Bulb,5000,-3\n";
      expect(() => parseInventoryCsv(badCsv, "Ikeja")).toThrow(/Row 2.*Quantity/);
    });
  });

  describe("parseSalesCsv", () => {
    const sampleInventory = [
      { id: 10, "Item Description": "Smart Switch", Price: 25000, Quantity: 8, location: "Ikeja" },
    ];

    it("matches items by description or item_id and ignores trailing blank lines", () => {
      const csv =
        "Item Description,quantity,sale_price,payment_status\n" +
        'Smart Switch,2,"24,500",paid\n\n';

      const rows = parseSalesCsv(csv, sampleInventory);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        item_id: 10,
        quantity: 2,
        sale_price: 24500,
        total_amount: 49000,
        payment_status: "paid",
        is_custom: false,
      });
    });

    it("rejects sales exceeding available showroom stock", () => {
      const csv = "item_id,quantity,sale_price\n10,20,25000\n";
      expect(() => parseSalesCsv(csv, sampleInventory)).toThrow(/Not enough stock/);
    });
  });

  describe("parseBankStatementCsv", () => {
    it("correctly handles quoted commas in amounts and descriptions", () => {
      const csv =
        "Date,Amount,Description,Reference\n" +
        '2026-12-01,"150,000.00","Transfer, Client A",NIP100291\n';

      const rows = parseBankStatementCsv(csv);
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        dateStr: "2026-12-01",
        amount: 150000,
        description: "Transfer, Client A",
        reference: "NIP100291",
        type: "deposit",
      });
    });
  });
});
