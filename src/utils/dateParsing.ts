import { isValid, parseISO } from "date-fns";

/**
 * Robust date parser supporting ISO strings, SQL datetime strings (YYYY-MM-DD HH:mm:ss),
 * European dates (DD/MM/YYYY), YYYY/MM/DD, and numeric/epoch timestamps.
 */
export function safeParseDate(dateInput: string | number | Date | null | undefined): Date | null {
  if (!dateInput && dateInput !== 0) return null;
  
  if (dateInput instanceof Date) {
    return isValid(dateInput) && !isNaN(dateInput.getTime()) ? dateInput : null;
  }
  
  if (typeof dateInput === "number") {
    const d = new Date(dateInput);
    return isValid(d) && !isNaN(d.getTime()) ? d : null;
  }

  const str = String(dateInput).trim();
  if (!str) return null;

  // 1. If numeric string (epoch timestamp)
  if (/^\d{10,13}$/.test(str)) {
    const num = Number(str);
    const d = new Date(num > 1e11 ? num : num * 1000);
    if (isValid(d) && !isNaN(d.getTime())) return d;
  }

  // 2. Normalize SQL datetimes like "2024-05-12 10:30:00" to ISO "2024-05-12T10:30:00"
  const normalized = str.includes(" ") && !str.includes("T") ? str.replace(" ", "T") : str;

  // 3. Try parseISO from date-fns
  const isoParsed = parseISO(normalized);
  if (isValid(isoParsed) && !isNaN(isoParsed.getTime())) {
    return isoParsed;
  }

  // 4. Try YYYY/MM/DD or YYYY-MM-DD (before native Date fallback)
  const ymdMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (ymdMatch) {
    const year = parseInt(ymdMatch[1], 10);
    const month = parseInt(ymdMatch[2], 10) - 1;
    const day = parseInt(ymdMatch[3], 10);
    const hour = ymdMatch[4] ? parseInt(ymdMatch[4], 10) : 0;
    const minute = ymdMatch[5] ? parseInt(ymdMatch[5], 10) : 0;
    const second = ymdMatch[6] ? parseInt(ymdMatch[6], 10) : 0;
    const d = new Date(year, month, day, hour, minute, second);
    if (
      isValid(d) &&
      !isNaN(d.getTime()) &&
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
  }

  // 5. Try DD/MM/YYYY or DD-MM-YYYY (before native Date constructor, which defaults to MM/DD/YYYY for day <= 12)
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[T\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?$/);
  if (dmyMatch) {
    const first = parseInt(dmyMatch[1], 10);
    const second = parseInt(dmyMatch[2], 10);
    const year = parseInt(dmyMatch[3], 10);
    const hour = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
    const minute = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
    const secondTime = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;

    // Prefer DD/MM/YYYY; only treat first as month if second > 12 (explicit MM/DD/YYYY like 05/18/2024)
    const isUsFallback = second > 12 && first >= 1 && first <= 12;
    const day = isUsFallback ? second : first;
    const month = (isUsFallback ? first : second) - 1;

    const d = new Date(year, month, day, hour, minute, secondTime);
    if (
      isValid(d) &&
      !isNaN(d.getTime()) &&
      d.getFullYear() === year &&
      d.getMonth() === month &&
      d.getDate() === day
    ) {
      return d;
    }
  }

  // 6. Try native Date constructor for RFC/natural date strings (e.g. "Nov 5, 2024")
  const nativeDate = new Date(str);
  if (isValid(nativeDate) && !isNaN(nativeDate.getTime())) {
    return nativeDate;
  }

  return null;
}

/**
 * Converts a user-selected sale date (Date object or date string) into a timezone-safe ISO string.
 * - If no valid date is provided, returns current timestamp ISO.
 * - If selected date is today's local calendar date, preserves the current time of day.
 * - If selected date is a different calendar date, uses local noon (12:00:00) so `.toISOString()`
 *   never shifts the calendar day backwards/forwards in UTC+1 / other timezones.
 */
export function toSafeSaleDateISO(dateInput?: Date | string | number | null): string {
  const now = new Date();
  const parsed = safeParseDate(dateInput);
  if (!parsed) {
    return now.toISOString();
  }

  const isToday =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();

  if (isToday) {
    return now.toISOString();
  }

  const localNoon = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate(),
    12,
    0,
    0,
    0
  );
  return localNoon.toISOString();
}

