export type CelebrationId =
  | "new-year"
  | "valentines"
  | "womens-day"
  | "eid-fitr"
  | "easter"
  | "workers-day"
  | "childrens-day"
  | "eid-adha"
  | "democracy-day"
  | "independence-day"
  | "black-friday"
  | "christmas"
  | "new-years-eve";

export type CelebrationThemeKey =
  | "indigo-gold"
  | "rose"
  | "violet"
  | "emerald"
  | "teal"
  | "cobalt"
  | "sky"
  | "pine-festive"
  | "midnight";

export interface CelebrationDefinition {
  id: CelebrationId;
  name: string;
  shortLabel: string;
  greeting: string;
  message: string;
  loginMessage: string;
  themeKey: CelebrationThemeKey;
  dateLabel: string;
}

export interface ScheduledCelebration extends CelebrationDefinition {
  start: Date;
  end: Date;
}

export const SEASONAL_THEMES_STORAGE_KEY = "si-seasonal-themes-enabled";
export const DISMISSED_CELEBRATION_PREFIX = "si-celebration-dismissed-";

function startOfLocalDay(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 0, 0, 0, 0);
}

function endOfLocalDay(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 23, 59, 59, 999);
}

/**
 * Computes Gregorian Easter Sunday using the Anonymous Gregorian (Computus) algorithm.
 */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = March, 4 = April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/**
 * Computes Black Friday (the Friday immediately after the 4th Thursday of November).
 */
function getBlackFriday(year: number): Date {
  const nov1 = new Date(year, 10, 1);
  const dayOfWeek = nov1.getDay(); // 0 = Sun ... 4 = Thu
  const firstThursdayOffset = (4 - dayOfWeek + 7) % 7;
  const fourthThursdayDay = 1 + firstThursdayOffset + 21;
  return new Date(year, 10, fourthThursdayDay + 1);
}

function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

// Approximate Eid windows (may shift +/- 1 day with moon sighting)
const EID_FITR_WINDOWS: Record<number, [number, number, number, number]> = {
  2025: [2, 29, 3, 1],
  2026: [2, 19, 2, 22],
  2027: [2, 9, 2, 12],
  2028: [1, 26, 1, 29],
  2029: [1, 13, 1, 16],
  2030: [1, 3, 1, 6],
};

const EID_ADHA_WINDOWS: Record<number, [number, number, number, number]> = {
  2025: [5, 5, 5, 9],
  2026: [4, 26, 4, 30],
  2027: [4, 15, 4, 19],
  2028: [4, 3, 4, 7],
  2029: [3, 22, 3, 26],
  2030: [3, 12, 3, 16],
};

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatRangeLabel(start: Date, end: Date): string {
  if (start.getMonth() === end.getMonth()) {
    return `${MONTH_SHORT[start.getMonth()]} ${start.getDate()}–${end.getDate()}`;
  }
  return `${MONTH_SHORT[start.getMonth()]} ${start.getDate()} – ${MONTH_SHORT[end.getMonth()]} ${end.getDate()}`;
}

export function getCelebrationsForYear(year: number): ScheduledCelebration[] {
  const list: ScheduledCelebration[] = [
    {
      id: "new-year",
      name: "New Year",
      shortLabel: "New Year",
      greeting: "Happy New Year",
      message: "Wishing you record sales, smooth operations, and a prosperous year ahead.",
      loginMessage: "Happy New Year — here's to a strong and prosperous year ahead.",
      themeKey: "indigo-gold",
      start: startOfLocalDay(year, 0, 1),
      end: endOfLocalDay(year, 0, 7),
      dateLabel: "Jan 1–7",
    },
    {
      id: "valentines",
      name: "Valentine's Day",
      shortLabel: "Valentine's",
      greeting: "Happy Valentine's Day",
      message: "Warm wishes to our team and customers—bring extra care to every order today.",
      loginMessage: "Happy Valentine's Day — sending warmth to you and your team.",
      themeKey: "rose",
      start: startOfLocalDay(year, 1, 12),
      end: endOfLocalDay(year, 1, 15),
      dateLabel: "Feb 12–15",
    },
    {
      id: "womens-day",
      name: "International Women's Day",
      shortLabel: "Women's Day",
      greeting: "Happy Women's Day",
      message: "Celebrating the women driving leadership, innovation, and growth across every branch.",
      loginMessage: "Celebrating International Women's Day across our team and community.",
      themeKey: "violet",
      start: startOfLocalDay(year, 2, 7),
      end: endOfLocalDay(year, 2, 9),
      dateLabel: "Mar 7–9",
    },
    {
      id: "workers-day",
      name: "Workers' Day",
      shortLabel: "Workers' Day",
      greeting: "Happy Workers' Day",
      message: "Thank you for the dedication and teamwork that keeps every branch running smoothly.",
      loginMessage: "Happy Workers' Day — appreciating your dedication every day.",
      themeKey: "cobalt",
      start: startOfLocalDay(year, 3, 30),
      end: endOfLocalDay(year, 4, 2),
      dateLabel: "Apr 30 – May 2",
    },
    {
      id: "childrens-day",
      name: "Children's Day",
      shortLabel: "Children's Day",
      greeting: "Happy Children's Day",
      message: "Celebrating the bright next generation we're building a smarter future for.",
      loginMessage: "Happy Children's Day from SI Manager.",
      themeKey: "sky",
      start: startOfLocalDay(year, 4, 26),
      end: endOfLocalDay(year, 4, 28),
      dateLabel: "May 26–28",
    },
    {
      id: "democracy-day",
      name: "Democracy Day",
      shortLabel: "Democracy Day",
      greeting: "Happy Democracy Day",
      message: "Honouring unity, progress, and shared growth across Nigeria.",
      loginMessage: "Happy Democracy Day — wishing you a peaceful celebration.",
      themeKey: "emerald",
      start: startOfLocalDay(year, 5, 11),
      end: endOfLocalDay(year, 5, 13),
      dateLabel: "Jun 11–13",
    },
    {
      id: "independence-day",
      name: "Independence Day",
      shortLabel: "Independence Day",
      greeting: "Happy Independence Day",
      message: "Celebrating Nigeria's strength, resilience, and spirit of enterprise.",
      loginMessage: "Happy Independence Day — celebrating Nigeria's spirit of enterprise.",
      themeKey: "emerald",
      start: startOfLocalDay(year, 8, 29),
      end: endOfLocalDay(year, 9, 3),
      dateLabel: "Sep 29 – Oct 3",
    },
    {
      id: "christmas",
      name: "Christmas & Festive Season",
      shortLabel: "Festive Season",
      greeting: "Merry Christmas",
      message: "Season's greetings—thank you for a wonderful year of building and growing together.",
      loginMessage: "Season's greetings — wishing you joy, peace, and warm holidays.",
      themeKey: "pine-festive",
      start: startOfLocalDay(year, 11, 15),
      end: endOfLocalDay(year, 11, 27),
      dateLabel: "Dec 15–27",
    },
    {
      id: "new-years-eve",
      name: "Year-End Countdown",
      shortLabel: "New Year's Eve",
      greeting: "Cheers to the New Year",
      message: "Wrapping up the year strong—here's to closing every goal on a high note.",
      loginMessage: "Almost a new year — finishing strong together.",
      themeKey: "midnight",
      start: startOfLocalDay(year, 11, 28),
      end: endOfLocalDay(year, 11, 31),
      dateLabel: "Dec 28–31",
    },
  ];

  // Dynamic Easter (Good Friday through Easter Monday)
  const easterSunday = getEasterSunday(year);
  const easterStart = addDays(easterSunday, -2);
  const easterEnd = addDays(easterSunday, 1);
  list.push({
    id: "easter",
    name: "Easter",
    shortLabel: "Easter",
    greeting: "Happy Easter",
    message: "Wishing you renewal, joy, and a restful holiday weekend.",
    loginMessage: "Happy Easter — wishing you peace and a restful weekend.",
    themeKey: "teal",
    start: startOfLocalDay(easterStart.getFullYear(), easterStart.getMonth(), easterStart.getDate()),
    end: endOfLocalDay(easterEnd.getFullYear(), easterEnd.getMonth(), easterEnd.getDate()),
    dateLabel: formatRangeLabel(easterStart, easterEnd),
  });

  // Dynamic Black Friday through Cyber Tuesday
  const blackFriday = getBlackFriday(year);
  const cyberEnd = addDays(blackFriday, 4);
  list.push({
    id: "black-friday",
    name: "Black Friday Week",
    shortLabel: "Black Friday",
    greeting: "Happy Black Friday Week",
    message: "Peak sales week is here—keep stock counts sharp and checkout moving smoothly.",
    loginMessage: "Peak sales week is live — ready to power through Black Friday.",
    themeKey: "midnight",
    start: startOfLocalDay(blackFriday.getFullYear(), blackFriday.getMonth(), blackFriday.getDate()),
    end: endOfLocalDay(cyberEnd.getFullYear(), cyberEnd.getMonth(), cyberEnd.getDate()),
    dateLabel: formatRangeLabel(blackFriday, cyberEnd),
  });

  // Eid al-Fitr (lookup window)
  const fitr = EID_FITR_WINDOWS[year];
  if (fitr) {
    const start = startOfLocalDay(year, fitr[0], fitr[1]);
    const end = endOfLocalDay(year, fitr[2], fitr[3]);
    list.push({
      id: "eid-fitr",
      name: "Eid al-Fitr",
      shortLabel: "Eid Mubarak",
      greeting: "Eid Mubarak",
      message: "Wishing you peace, joy, and abundant blessings this Eid al-Fitr.",
      loginMessage: "Eid Mubarak — wishing you peace and blessings.",
      themeKey: "emerald",
      start,
      end,
      dateLabel: formatRangeLabel(start, end),
    });
  }

  // Eid al-Adha (lookup window)
  const adha = EID_ADHA_WINDOWS[year];
  if (adha) {
    const start = startOfLocalDay(year, adha[0], adha[1]);
    const end = endOfLocalDay(year, adha[2], adha[3]);
    list.push({
      id: "eid-adha",
      name: "Eid al-Adha",
      shortLabel: "Eid al-Adha",
      greeting: "Eid al-Adha Mubarak",
      message: "May this season bring gratitude, peace, and continued prosperity.",
      loginMessage: "Eid al-Adha Mubarak — warm wishes to you and your loved ones.",
      themeKey: "emerald",
      start,
      end,
      dateLabel: formatRangeLabel(start, end),
    });
  }

  return list.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function getActiveCelebration(date: Date = new Date()): ScheduledCelebration | null {
  const ts = date.getTime();
  const celebrations = getCelebrationsForYear(date.getFullYear());
  // Prioritize shorter/specific overlapping holidays first
  const matches = celebrations.filter((c) => ts >= c.start.getTime() && ts <= c.end.getTime());
  if (matches.length === 0) return null;
  matches.sort((a, b) => a.end.getTime() - a.start.getTime() - (b.end.getTime() - b.start.getTime()));
  return matches[0];
}

export function getNextCelebration(date: Date = new Date()): ScheduledCelebration | null {
  const ts = date.getTime();
  const year = date.getFullYear();
  const upcoming = [
    ...getCelebrationsForYear(year),
    ...getCelebrationsForYear(year + 1),
  ].filter((c) => c.start.getTime() > ts);

  return upcoming[0] ?? null;
}

export function isSeasonalThemesEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const stored = window.localStorage.getItem(SEASONAL_THEMES_STORAGE_KEY);
    return stored === null ? true : stored === "true";
  } catch {
    return true;
  }
}

export function getCelebrationDismissKey(celebration: ScheduledCelebration): string {
  return `${DISMISSED_CELEBRATION_PREFIX}${celebration.id}-${celebration.start.getFullYear()}`;
}

export function isCelebrationDismissed(celebration: ScheduledCelebration): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(getCelebrationDismissKey(celebration)) === "true";
  } catch {
    return false;
  }
}

export function dismissCelebration(celebration: ScheduledCelebration): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(getCelebrationDismissKey(celebration), "true");
  } catch {
    // ignore storage failures
  }
}
