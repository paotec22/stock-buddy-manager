/**
 * Shared CSV & JSON export utilities with spreadsheet formula-injection protection
 * and reliable Blob object-URL downloads.
 */

const FORMULA_TRIGGER_RE = /^[\s\t\r]*[=+\-@]/;

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and safely quotes CSV cells.
 * Any value whose trimmed/leading characters begin with =, +, -, @ (or raw \t / \r)
 * is prefixed with a single quote so Excel / Google Sheets treat it strictly as text.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }

  let str = String(value);
  if (FORMULA_TRIGGER_RE.test(str) || str.startsWith("\t") || str.startsWith("\r")) {
    str = `'${str}`;
  }

  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Formats an array of cells into a formula-safe CSV line.
 */
export function formatCsvRow(cells: unknown[]): string {
  return cells.map(sanitizeCsvCell).join(",");
}

/**
 * Builds and downloads a CSV file via Blob + object URL (avoids data-URI length/char limits).
 */
export function downloadCsvFile(
  filename: string,
  rows: unknown[][],
  headers?: unknown[]
): void {
  const lines: string[] = [];
  if (headers && headers.length > 0) {
    lines.push(formatCsvRow(headers));
  }
  for (const row of rows) {
    lines.push(row.length === 0 ? "" : formatCsvRow(row));
  }

  const csvContent = lines.join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Builds and downloads a JSON file via Blob + object URL.
 */
export function downloadJsonFile(filename: string, data: unknown): void {
  const jsonContent = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonContent], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
