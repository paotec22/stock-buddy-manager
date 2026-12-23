import { format } from "date-fns";
import { formatCurrency } from "./formatters";
import type { Currency } from "@/components/invoice/CurrencyChanger";
import { toast } from "sonner";
import { INVOICE_LOGO_DATA_URI, COMPANY_LOGO_DATA_URI } from "./companyLogo";
import { DEFAULT_ORGANIZATION, getFormattedPhones } from "@/config/organization";

export interface InvoicePrintItem {
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface InvoicePrintData {
  invoiceNumber: string;
  invoiceDate: Date | string;
  dueDate?: Date | string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  customerEmail?: string;
  items: InvoicePrintItem[];
  currency?: Currency;
  subtotal: number;
  discountPercent?: number;
  discountAmount?: number;
  vatRate?: number;
  vatAmount?: number;
  grandTotal: number;
  amountPaid: number;
  balance: number;
  isPaidInFull: boolean;
  notes?: string;
}

/**
 * Generates a clean, filesystem-safe filename base combining customer name and date.
 * Example: "Alhaji Musa - 17-09-2026"
 */
export const getInvoiceDocumentBaseName = (
  customerName?: string | null,
  invoiceDate?: Date | string | null,
  fallbackDocType: string = "Invoice"
): string => {
  // 1. Format date safely into dd-MM-yyyy
  let dateStr = "";
  try {
    if (invoiceDate instanceof Date && !isNaN(invoiceDate.getTime())) {
      dateStr = format(invoiceDate, "dd-MM-yyyy");
    } else if (typeof invoiceDate === "string" && invoiceDate.trim()) {
      const trimmed = invoiceDate.trim();
      const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (dmyMatch) {
        const day = dmyMatch[1].padStart(2, "0");
        const month = dmyMatch[2].padStart(2, "0");
        const year = dmyMatch[3];
        dateStr = `${day}-${month}-${year}`;
      } else {
        const parsed = new Date(trimmed);
        if (!isNaN(parsed.getTime())) {
          dateStr = format(parsed, "dd-MM-yyyy");
        } else {
          dateStr = trimmed.replace(/[/\\:*?"<>|]/g, "-");
        }
      }
    }
  } catch {
    dateStr = "";
  }

  if (!dateStr) {
    dateStr = format(new Date(), "dd-MM-yyyy");
  }

  // 2. Sanitize customer name
  const rawCustomer = typeof customerName === "string" ? customerName.trim() : "";
  const sanitizedCustomer = rawCustomer
    .replace(/[/\\:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  // 3. Return sanitized customer name + date
  if (sanitizedCustomer) {
    return `${sanitizedCustomer} - ${dateStr}`;
  }

  return `${fallbackDocType} - ${dateStr}`;
};

/**
 * Generate a standalone, styled HTML document for high-fidelity printing
 */
export const generateInvoicePrintHtml = (data: InvoicePrintData): string => {
  const {
    invoiceNumber,
    invoiceDate,
    dueDate,
    customerName,
    customerPhone,
    customerAddress,
    customerEmail,
    items,
    currency,
    subtotal,
    discountPercent = 0,
    discountAmount = 0,
    vatRate = 0,
    vatAmount = 0,
    grandTotal,
    amountPaid,
    balance,
    isPaidInFull,
    notes,
  } = data;

  const docTitle = isPaidInFull ? "RECEIPT" : "INVOICE";
  const docFileName = getInvoiceDocumentBaseName(customerName, invoiceDate, docTitle);
  const formattedDate = typeof invoiceDate === "string" 
    ? invoiceDate 
    : format(invoiceDate, "dd/MM/yyyy");
  const formattedDueDate = dueDate 
    ? (typeof dueDate === "string" ? dueDate : format(dueDate, "dd/MM/yyyy")) 
    : null;

  const safeTrim = (val: unknown): string => {
    if (typeof val === "string") return val.trim();
    if (typeof val === "number") return String(val).trim();
    return "";
  };

  const trimmedCustomerName = safeTrim(customerName);
  const trimmedCustomerPhone = safeTrim(customerPhone);
  const trimmedCustomerEmail = safeTrim(customerEmail);
  const trimmedCustomerAddress = safeTrim(customerAddress);
  const hasCustomerInfo = Boolean(
    trimmedCustomerName ||
    trimmedCustomerPhone ||
    trimmedCustomerEmail ||
    trimmedCustomerAddress
  );

  const escapeHtml = (value: string): string =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const itemsRows = items.map((item) => `
    <tr>
      <td style="padding: 13px 14px; font-size: 13px; border-bottom: 1px solid #e2e8f0; text-align: left; line-height: 1.5;">
        ${escapeHtml(String(item.description ?? ""))}
      </td>
      <td style="padding: 13px 14px; font-size: 13px; border-bottom: 1px solid #e2e8f0; text-align: center;">
        ${escapeHtml(String(item.quantity ?? 0))}
      </td>
      <td style="padding: 13px 14px; font-size: 13px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace;">
        ${escapeHtml(formatCurrency(item.unit_price, currency))}
      </td>
      <td style="padding: 13px 14px; font-size: 13px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 600; font-family: monospace;">
        ${escapeHtml(formatCurrency(item.amount, currency))}
      </td>
    </tr>
  `).join("");

  const brandPrimary = "#2563EB";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: https:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com;" />
  <title>${escapeHtml(docFileName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #0F172A;
      background: #ffffff;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .page-container {
      max-width: 820px;
      margin: 0 auto;
      min-height: calc(100vh - 48px);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .main-section {
      flex: 1;
    }
    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid ${brandPrimary};
      padding-bottom: 16px;
      margin-bottom: 20px;
      gap: 16px;
    }
    .brand-group {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
    .company-logo {
      height: 48px;
      width: auto;
      max-width: 220px;
      object-fit: contain;
      display: block;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .doc-type-badge {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      background: ${isPaidInFull ? "#ecfdf5" : "#f1f5f9"};
      color: ${isPaidInFull ? "#047857" : "#334155"};
      border: 1px solid ${isPaidInFull ? "#a7f3d0" : "#cbd5e1"};
      margin-top: 2px;
    }
    .meta-box {
      text-align: right;
    }
    .meta-number {
      font-size: 18px;
      font-weight: 800;
      color: #0F172A;
      font-family: monospace;
      margin: 0;
    }
    .meta-date {
      font-size: 12px;
      color: #475569;
      margin: 4px 0 0 0;
    }
    .grid-info {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-bottom: 20px;
      padding: 14px 16px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .info-label {
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 700;
      color: #475569;
      letter-spacing: 0.5px;
      margin-bottom: 4px;
    }
    .info-value-name {
      font-size: 14px;
      font-weight: 700;
      color: #0F172A;
      margin: 0 0 2px 0;
    }
    .info-text {
      font-size: 12px;
      color: #475569;
      margin: 1px 0;
    }
    table.items-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
    }
    table.items-table th {
      background: #f8fafc;
      padding: 12px 14px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      color: #0F172A;
      border-bottom: 2px solid #cbd5e1;
    }
    .summary-bank-section {
      display: flex;
      justify-content: space-between;
      align-items: stretch;
      gap: 24px;
      margin-top: 14px;
      margin-bottom: 20px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .bank-card {
      flex: 1;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 16px 18px;
      font-size: 12px;
      color: #0F172A;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .bank-card p {
      margin: 2px 0;
    }
    .summary-table {
      width: 340px;
      min-width: 320px;
      font-size: 13px;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      padding: 6px 0;
      border-bottom: 1px solid #e2e8f0;
      color: #475569;
    }
    .summary-row.bold {
      font-weight: 700;
      color: #0F172A;
      border-bottom: 2px solid #cbd5e1;
      font-size: 14px;
    }
    .summary-row.grand {
      font-size: 16px;
      font-weight: 800;
      color: ${brandPrimary};
      border-top: 2px solid ${brandPrimary};
      border-bottom: 2px solid ${brandPrimary};
      padding: 8px 0;
      margin-top: 4px;
    }
    .summary-row.balance {
      font-size: 15px;
      font-weight: 800;
      color: ${balance <= 0 ? "#059669" : "#dc2626"};
      padding-top: 7px;
    }
    .bottom-section {
      margin-top: auto;
      padding-top: 16px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .footer-bar {
      background: #2563EB;
      color: #ffffff;
      padding: 10px 16px;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 500;
    }
    @media print {
      body { padding: 0; }
      @page { margin: 12mm 10mm; size: auto; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="page-container">
    <div class="main-section">
      <!-- Header -->
      <div class="header-bar">
        <div class="brand-group">
          <img 
            src="${INVOICE_LOGO_DATA_URI || COMPANY_LOGO_DATA_URI}" 
            alt="${escapeHtml(DEFAULT_ORGANIZATION.legalName)}" 
            class="company-logo" 
          />
          <div class="doc-type-badge">
            ${isPaidInFull ? "Official Payment Receipt" : "Commercial Invoice"}
          </div>
        </div>
        <div class="meta-box">
          <p class="meta-number">${escapeHtml(docTitle)} #${escapeHtml(String(invoiceNumber ?? ""))}</p>
          <p class="meta-date">Date: <strong>${escapeHtml(formattedDate)}</strong></p>
          ${formattedDueDate ? `<p class="meta-date">Due: <strong>${escapeHtml(formattedDueDate)}</strong></p>` : ""}
        </div>
      </div>

      <!-- Info Grid -->
      <div class="grid-info" style="${!hasCustomerInfo ? 'display: flex; justify-content: flex-end;' : ''}">
        ${hasCustomerInfo ? `
        <div>
          <div class="info-label">${isPaidInFull ? "Receipt Issued To" : "Invoice To"}</div>
          ${trimmedCustomerName ? `<p class="info-value-name">${escapeHtml(trimmedCustomerName)}</p>` : ""}
          ${trimmedCustomerPhone ? `<p class="info-text">Phone: ${escapeHtml(trimmedCustomerPhone)}</p>` : ""}
          ${trimmedCustomerEmail ? `<p class="info-text">Email: ${escapeHtml(trimmedCustomerEmail)}</p>` : ""}
          ${trimmedCustomerAddress ? `<p class="info-text">Address: ${escapeHtml(trimmedCustomerAddress)}</p>` : ""}
        </div>
        ` : ""}
        <div style="text-align: right;">
          <div class="info-label">Payment Status</div>
          <p style="margin: 0 0 6px 0;">
            <span style="display: inline-block; padding: 3px 9px; border-radius: 9999px; font-size: 11px; font-weight: 800; letter-spacing: 0.4px; background: ${isPaidInFull ? "#059669" : "#fef3c7"}; color: ${isPaidInFull ? "#ffffff" : "#92400e"};">
              ${isPaidInFull ? "PAID IN FULL" : (amountPaid > 0 ? "PARTIALLY PAID" : "PAYMENT PENDING")}
            </span>
          </p>
          <p class="info-text">Currency: <strong>${escapeHtml(currency?.code || "NGN")} (${escapeHtml(currency?.symbol || "₦")})</strong></p>
          ${notes ? `<p class="info-text" style="margin-top: 4px; font-style: italic;">Notes: ${escapeHtml(String(notes))}</p>` : ""}
        </div>
      </div>

      <!-- Line Items Table -->
      <table class="items-table">
        <thead>
          <tr>
            <th style="text-align: left;">Item Description</th>
            <th style="text-align: center; width: 60px;">Qty</th>
            <th style="text-align: right; width: 140px;">Unit Price</th>
            <th style="text-align: right; width: 140px;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemsRows}
        </tbody>
      </table>

      <!-- Payment Instructions taking up empty space beside Financial Totals -->
      <div class="summary-bank-section">
        <!-- Official Payment Instructions (Takes up the empty space) -->
        <div class="bank-card">
          <div>
            <p style="font-weight: 800; text-transform: uppercase; margin: 0 0 8px 0; color: #2563EB; font-size: 11px; letter-spacing: 0.5px;">
              Official Payment Instructions (Bank Transfer)
            </p>
            <div style="font-size: 12.5px; line-height: 1.6;">
              <p style="margin: 3px 0;">Bank Name: <strong style="color: #0F172A;">${escapeHtml(DEFAULT_ORGANIZATION.bankDetails.bankName)}</strong></p>
              <p style="margin: 3px 0;">Account Number: <strong style="color: #0F172A; font-family: monospace; font-size: 14px; letter-spacing: 0.5px;">${escapeHtml(DEFAULT_ORGANIZATION.bankDetails.accountNumber)}</strong></p>
              <p style="margin: 3px 0;">Account Name: <strong style="color: #0F172A;">${escapeHtml(DEFAULT_ORGANIZATION.bankDetails.accountName)}</strong></p>
            </div>
          </div>
          <p style="font-size: 11px; color: #475569; margin: 12px 0 0 0; padding-top: 8px; border-top: 1px solid #e2e8f0;">
            Please specify invoice number in transfer narration. Thank you for your patronage!
          </p>
        </div>

        <!-- Financial Totals -->
        <div class="summary-table">
          <div class="summary-row">
            <span>Subtotal</span>
            <span style="font-family: monospace; font-weight: 600;">${escapeHtml(formatCurrency(subtotal, currency))}</span>
          </div>
          ${(discountAmount > 0 || discountPercent > 0) ? `
            <div class="summary-row" style="color: #2563EB;">
              <span>Discount${Number.isFinite(Number(discountPercent)) && Number(discountPercent) > 0 ? ` (${escapeHtml(Number(discountPercent) % 1 === 0 ? String(Number(discountPercent)) : Number(discountPercent).toFixed(1))}%)` : ""}</span>
              <span style="font-family: monospace;">-${escapeHtml(formatCurrency(discountAmount, currency))}</span>
            </div>
          ` : ""}
          ${vatRate > 0 ? `
            <div class="summary-row">
              <span>VAT (${escapeHtml(String(vatRate))}%)</span>
              <span style="font-family: monospace;">${escapeHtml(formatCurrency(vatAmount, currency))}</span>
            </div>
          ` : ""}
          <div class="summary-row grand">
            <span>Grand Total</span>
            <span style="font-family: monospace;">${escapeHtml(formatCurrency(grandTotal, currency))}</span>
          </div>
          <div class="summary-row" style="font-weight: 600; color: #0F172A; padding-top: 6px;">
            <span>Amount Paid</span>
            <span style="font-family: monospace;">${escapeHtml(formatCurrency(amountPaid, currency))}</span>
          </div>
          <div class="summary-row balance">
            <span>${isPaidInFull ? "Balance Settled" : "Outstanding Balance"}</span>
            <span style="font-family: monospace;">${escapeHtml(formatCurrency(balance, currency))}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Printable Footer at Bottom -->
    <div class="bottom-section">
      <div class="footer-bar">
        <span>Phone: ${escapeHtml(getFormattedPhones())}</span>
        <span>${escapeHtml(DEFAULT_ORGANIZATION.address)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;
};

/**
 * Universal print handler that works whether running inside sandboxed iframes
 * or standalone browser tabs.
 */
export const printInvoiceDocument = (data: InvoicePrintData): void => {
  const docType = data.isPaidInFull ? "Receipt" : "Invoice";
  const baseFilename = getInvoiceDocumentBaseName(data.customerName, data.invoiceDate, docType);
  toast.info(`Preparing ${docType} for printing...`);

  const html = generateInvoicePrintHtml(data);

  // Strategy 1: If top-level window (not embedded in an iframe), native print is fastest
  const isTopLevel = window.self === window.top;
  if (isTopLevel) {
    const originalTitle = document.title;
    try {
      document.title = baseFilename;
      window.print();
      return;
    } catch (e) {
      console.warn("Direct window.print() failed, falling back to popup/iframe print:", e);
    } finally {
      setTimeout(() => {
        try {
          document.title = originalTitle;
        } catch {}
      }, 1000);
    }
  }

  // Strategy 2: Open dedicated printable window (works across sandbox constraints when allow-popups is granted)
  try {
    const printWindow = window.open("", "_blank", "width=850,height=900");
    if (printWindow) {
      try {
        printWindow.opener = null;
      } catch {}
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      try {
        printWindow.document.title = baseFilename;
      } catch {}

      setTimeout(() => {
        try {
          printWindow.focus();
          printWindow.print();
        } catch (err) {
          console.warn("Popup print invocation failed, falling back:", err);
        }
      }, 350);
      return;
    }
  } catch (err) {
    console.warn("window.open print failed:", err);
  }

  // Strategy 3: Hidden iframe print
  try {
    const printIframe = document.createElement("iframe");
    printIframe.style.position = "fixed";
    printIframe.style.right = "0";
    printIframe.style.bottom = "0";
    printIframe.style.width = "0";
    printIframe.style.height = "0";
    printIframe.style.border = "0";
    document.body.appendChild(printIframe);

    const frameDoc = printIframe.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(html);
      frameDoc.close();
      try {
        frameDoc.title = baseFilename;
        if (printIframe.contentWindow) {
          printIframe.contentWindow.document.title = baseFilename;
        }
      } catch {}

      // Keep parent document title aligned during print dialog
      const originalTitle = document.title;
      try {
        document.title = baseFilename;
      } catch {}

      setTimeout(() => {
        try {
          printIframe.contentWindow?.focus();
          printIframe.contentWindow?.print();
        } catch (iframeErr) {
          console.warn("Iframe print error:", iframeErr);
          // If browser completely blocks modal dialogs, export to PDF automatically
          toast.warning("Print modal was blocked by browser preview. Generating PDF download instead...");
          exportInvoiceToPdf(data);
        } finally {
          setTimeout(() => {
            try {
              document.title = originalTitle;
            } catch {}
            if (document.body.contains(printIframe)) {
              document.body.removeChild(printIframe);
            }
          }, 3000);
        }
      }, 350);
      return;
    }
  } catch (err) {
    console.error("Iframe print failed:", err);
  }

  // Strategy 4: Direct fallback to PDF generation
  toast.info("Generating PDF download...");
  exportInvoiceToPdf(data);
};

/**
 * Generate and download a PDF document using jsPDF & autoTable
 */
export const exportInvoiceToPdf = async (data: InvoicePrintData): Promise<void> => {
  try {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    const {
      invoiceNumber,
      invoiceDate,
      dueDate,
      customerName,
      customerPhone,
      customerAddress,
      customerEmail,
      items,
      currency,
      subtotal,
      discountPercent = 0,
      discountAmount = 0,
      vatRate = 0,
      vatAmount = 0,
      grandTotal,
      amountPaid,
      balance,
      isPaidInFull,
      notes,
    } = data;

    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
    });

    const docTitle = isPaidInFull ? "RECEIPT" : "INVOICE";
    const primaryColor: [number, number, number] = isPaidInFull ? [59, 130, 246] : [29, 78, 216];

    // Header Background Accent Bar
    doc.setFillColor(...primaryColor);
    doc.rect(0, 0, 210, 5, "F");

    // Official supplied Puido Smart Solutions primary logo
    doc.addImage(INVOICE_LOGO_DATA_URI, "PNG", 14, 10, 58, 13.66);

    // Document Title & Meta Box
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(15, 23, 42);
    doc.text(`${docTitle} #${invoiceNumber}`, 196, 18, { align: "right" });

    const formattedDate = typeof invoiceDate === "string"
      ? invoiceDate
      : format(invoiceDate, "dd/MM/yyyy");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(`Date: ${formattedDate}`, 196, 23, { align: "right" });
    if (dueDate) {
      const formattedDueDate = typeof dueDate === "string" ? dueDate : format(dueDate, "dd/MM/yyyy");
      doc.text(`Due: ${formattedDueDate}`, 196, 28, { align: "right" });
    }

    // Divider (Slate-200)
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.5);
    doc.line(14, 32, 196, 32);

    // Customer & Payment Status Box (Clean Slate-50 + Slate-200 border)
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, 35, 182, 28, 2, 2, "F");
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, 35, 182, 28, 2, 2, "S");

    const safeTrim = (val: unknown): string => {
      if (typeof val === "string") return val.trim();
      if (typeof val === "number") return String(val).trim();
      return "";
    };

    const pdfCustomerName = safeTrim(customerName);
    const pdfCustomerPhone = safeTrim(customerPhone);
    const pdfCustomerEmail = safeTrim(customerEmail);
    const pdfCustomerAddress = safeTrim(customerAddress);
    const hasPdfCustomerInfo = Boolean(
      pdfCustomerName ||
      pdfCustomerPhone ||
      pdfCustomerEmail ||
      pdfCustomerAddress
    );

    // Bill To
    if (hasPdfCustomerInfo) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(isPaidInFull ? "RECEIPT ISSUED TO" : "INVOICE TO", 18, 41);

      let currentCustomerY = 47;
      if (pdfCustomerName) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        doc.text(pdfCustomerName, 18, currentCustomerY);
        currentCustomerY += 5;
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);

      const contactParts = [
        pdfCustomerPhone ? `Phone: ${pdfCustomerPhone}` : null,
        pdfCustomerEmail ? `Email: ${pdfCustomerEmail}` : null,
      ].filter(Boolean);

      if (contactParts.length > 0) {
        doc.text(contactParts.join("   |   "), 18, currentCustomerY);
        currentCustomerY += 4.5;
      }

      if (pdfCustomerAddress) {
        doc.text(`Address: ${pdfCustomerAddress}`, 18, currentCustomerY);
      }
    }

    // Status pill on right side of card
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text("PAYMENT STATUS", 192, 41, { align: "right" });

    if (isPaidInFull) {
      doc.setFillColor(5, 150, 105); // Emerald-600 #059669
      doc.roundedRect(160, 43.5, 32, 6, 1.5, 1.5, "F");
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text("PAID IN FULL", 176, 47.7, { align: "center" });
    } else if (amountPaid > 0) {
      doc.setFillColor(245, 166, 35); // Amber #F5A623
      doc.roundedRect(156, 43.5, 36, 6, 1.5, 1.5, "F");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42); // Slate Ink #0F172A on Amber
      doc.text("PARTIALLY PAID", 174, 47.7, { align: "center" });
    } else {
      doc.setFillColor(245, 166, 35); // Amber #F5A623 for pending
      doc.roundedRect(165, 43.5, 27, 6, 1.5, 1.5, "F");
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text("PENDING", 178.5, 47.7, { align: "center" });
    }

    // Line Items Table
    const tableBody = items.map((item) => [
      item.description,
      item.quantity.toString(),
      formatCurrency(item.unit_price, currency),
      formatCurrency(item.amount, currency),
    ]);

    autoTable(doc, {
      startY: 68,
      head: [["Item Description", "Qty", "Unit Price", "Amount"]],
      body: tableBody,
      theme: "plain",
      headStyles: {
        fillColor: [248, 250, 252],
        textColor: [15, 23, 42],
        fontStyle: "bold",
        fontSize: 9,
      },
      styles: {
        fontSize: 8.5,
        textColor: [15, 23, 42],
        cellPadding: 4.5,
      },
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 20, halign: "center" },
        2: { cellWidth: 35, halign: "right" },
        3: { cellWidth: 35, halign: "right", fontStyle: "bold" },
      },
      margin: { left: 14, right: 14 },
    });

    const finalY = (doc as any).lastAutoTable?.finalY || 130;

    // Financial Totals block on right
    let totalsY = finalY + 8;
    const totalsXLabel = 140;
    const totalsXVal = 196;

    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("Subtotal:", totalsXLabel, totalsY);
    doc.text(formatCurrency(subtotal, currency), totalsXVal, totalsY, { align: "right" });

    if (discountAmount > 0 || discountPercent > 0) {
      totalsY += 5;
      doc.setTextColor(37, 99, 235);
      const discLabel = discountPercent > 0
        ? `Discount (${discountPercent % 1 === 0 ? discountPercent : discountPercent.toFixed(1)}%):`
        : `Discount:`;
      doc.text(discLabel, totalsXLabel, totalsY);
      doc.text(`-${formatCurrency(discountAmount, currency)}`, totalsXVal, totalsY, { align: "right" });
    }

    if (vatRate > 0) {
      totalsY += 5;
      doc.setTextColor(71, 85, 105);
      doc.text(`VAT (${vatRate}%):`, totalsXLabel, totalsY);
      doc.text(formatCurrency(vatAmount, currency), totalsXVal, totalsY, { align: "right" });
    }

    totalsY += 6;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(...primaryColor);
    doc.text("Grand Total:", totalsXLabel, totalsY);
    doc.text(formatCurrency(grandTotal, currency), totalsXVal, totalsY, { align: "right" });

    totalsY += 5;
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text("Amount Paid:", totalsXLabel, totalsY);
    doc.text(formatCurrency(amountPaid, currency), totalsXVal, totalsY, { align: "right" });

    totalsY += 5;
    doc.setFontSize(9.5);
    if (isPaidInFull) {
      doc.setTextColor(5, 150, 105);
      doc.text("Balance Settled:", totalsXLabel, totalsY);
      doc.text(formatCurrency(0, currency), totalsXVal, totalsY, { align: "right" });
    } else {
      doc.setTextColor(220, 38, 38);
      doc.text("Outstanding Balance:", totalsXLabel, totalsY);
      doc.text(formatCurrency(balance, currency), totalsXVal, totalsY, { align: "right" });
    }

    // Official Payment Instructions taking up empty space on the left
    const bankBoxY = finalY + 8;
    const bankBoxWidth = 114;
    const bankBoxHeight = 36;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(14, bankBoxY, bankBoxWidth, bankBoxHeight, 2, 2, "F");
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(14, bankBoxY, bankBoxWidth, bankBoxHeight, 2, 2, "S");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.setTextColor(37, 99, 235); // Brand Blue #2563EB
    doc.text("OFFICIAL PAYMENT INSTRUCTIONS (BANK TRANSFER)", 18, bankBoxY + 6);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text("Bank Name:", 18, bankBoxY + 13);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(DEFAULT_ORGANIZATION.bankDetails.bankName, 48, bankBoxY + 13);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Account Number:", 18, bankBoxY + 19);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(DEFAULT_ORGANIZATION.bankDetails.accountNumber, 48, bankBoxY + 19);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    doc.text("Account Name:", 18, bankBoxY + 25);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(15, 23, 42);
    doc.text(DEFAULT_ORGANIZATION.bankDetails.accountName, 48, bankBoxY + 25);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(71, 85, 105);
    doc.text("Please specify invoice number in transfer narration.", 18, bankBoxY + 31.5);

    // Printable footer at bottom of page (Brand Blue #2563EB)
    const maxSectionY = Math.max(totalsY, bankBoxY + bankBoxHeight);
    const footerY = Math.max(maxSectionY + 14, 272);

    doc.setFillColor(37, 99, 235);
    doc.rect(14, footerY, 182, 9, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(`Phone: ${getFormattedPhones()}`, 18, footerY + 6);
    doc.text(DEFAULT_ORGANIZATION.address, 192, footerY + 6, { align: "right" });

    // Save File
    const baseFilename = getInvoiceDocumentBaseName(customerName, invoiceDate, docTitle);
    const filename = `${baseFilename}.pdf`;
    doc.save(filename);
    toast.success(`${docTitle} PDF downloaded successfully!`);
  } catch (err: any) {
    console.error("PDF export error:", err);
    toast.error("Failed to generate PDF document");
  }
};
