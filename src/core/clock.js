// Reporting clocks.
//
// Day Zero counts from the calendar day on which the company became aware of
// the event ("Day 0"), in the company's own time zone. Dates are handled as
// plain YYYY-MM-DD strings so daylight-saving changes cannot shift a deadline.

export const PATHWAYS = {
  'device-30': {
    id: 'device-30',
    label: 'Device MDR, 30 calendar days',
    short: '30-day MDR',
    days: 30,
    regulation: '21 CFR 803.50(a)',
    quote:
      'no later than 30 calendar days after the day that you receive or otherwise become aware of information, from any source, that reasonably suggests that a device that you market: (1) May have caused or contributed to a death or serious injury or (2) Has malfunctioned and this device or a similar device that you market would be likely to cause or contribute to a death or serious injury, if the malfunction were to recur.',
  },
  'device-5wd': {
    id: 'device-5wd',
    label: 'Device 5-day report, 5 work days',
    short: '5-day report',
    workDays: 5,
    regulation: '21 CFR 803.53',
    quote:
      'no later than 5 work days after the day that you become aware that: (a) An MDR reportable event necessitates remedial action to prevent an unreasonable risk of substantial harm to the public health.',
  },
  'drug-15': {
    id: 'drug-15',
    label: 'Drug 15-day Alert report, 15 calendar days',
    short: '15-day Alert',
    days: 15,
    regulation: '21 CFR 314.80(c)(1)(i)',
    quote:
      'The applicant must report each adverse drug experience that is both serious and unexpected, whether foreign or domestic, as soon as possible but no later than 15 calendar days from initial receipt of the information by the applicant.',
  },
};

const DAY_MS = 86400000;

function parseDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function formatDate(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(ymd, n) {
  return formatDate(parseDate(ymd) + n * DAY_MS);
}

export function daysBetween(fromYmd, toYmd) {
  return Math.round((parseDate(toYmd) - parseDate(fromYmd)) / DAY_MS);
}

function weekday(ymd) {
  return new Date(parseDate(ymd)).getUTCDay(); // 0 Sunday ... 6 Saturday
}

function nthWeekday(year, month, dow, n) {
  // month is 1-12; n is 1-based
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const day = 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
  return formatDate(Date.UTC(year, month - 1, day));
}

function lastWeekday(year, month, dow) {
  const last = new Date(Date.UTC(year, month, 0)); // day 0 of next month
  const diff = (last.getUTCDay() - dow + 7) % 7;
  return formatDate(Date.UTC(year, month - 1, last.getUTCDate() - diff));
}

function observed(ymd) {
  const dow = weekday(ymd);
  if (dow === 6) return addDays(ymd, -1); // Saturday -> Friday
  if (dow === 0) return addDays(ymd, 1); // Sunday -> Monday
  return ymd;
}

function holidaysOfYear(year) {
  const pad = (n) => String(n).padStart(2, '0');
  const fixed = (m, d) => observed(`${year}-${pad(m)}-${pad(d)}`);
  return [
    fixed(1, 1), // New Year's Day
    nthWeekday(year, 1, 1, 3), // Birthday of Martin Luther King, Jr.
    nthWeekday(year, 2, 1, 3), // Washington's Birthday
    lastWeekday(year, 5, 1), // Memorial Day
    fixed(6, 19), // Juneteenth National Independence Day
    fixed(7, 4), // Independence Day
    nthWeekday(year, 9, 1, 1), // Labor Day
    nthWeekday(year, 10, 1, 2), // Columbus Day
    fixed(11, 11), // Veterans Day
    nthWeekday(year, 11, 4, 4), // Thanksgiving Day
    fixed(12, 25), // Christmas Day
  ];
}

/**
 * Federal holidays (5 U.S.C. 6103) as observed days falling in `year`.
 * Includes next year's New Year's Day when it is observed on December 31.
 * @param {number} year
 * @returns {Set<string>}
 */
export function usFederalHolidays(year) {
  const all = [...holidaysOfYear(year), ...holidaysOfYear(year + 1)];
  return new Set(all.filter((d) => d.startsWith(`${year}-`)));
}

function isWorkDay(ymd) {
  const dow = weekday(ymd);
  if (dow === 0 || dow === 6) return false;
  return !usFederalHolidays(Number(ymd.slice(0, 4))).has(ymd);
}

/**
 * Calendar date of an instant in the given IANA time zone.
 * @param {string|Date} instant
 * @param {string} timeZone
 */
export function localDate(instant, timeZone = 'UTC') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * Last permitted calendar day for a report.
 * @param {{ awareAt: string, pathway: keyof PATHWAYS, timeZone?: string }} args
 */
export function dueDate({ awareAt, pathway, timeZone = 'UTC' }) {
  const rule = PATHWAYS[pathway];
  if (!rule) throw new Error(`Unknown reporting pathway: ${pathway}`);
  const day0 = localDate(awareAt, timeZone);
  if (rule.days) return addDays(day0, rule.days);
  let d = day0;
  let counted = 0;
  while (counted < rule.workDays) {
    d = addDays(d, 1);
    if (isWorkDay(d)) counted += 1;
  }
  return d;
}

/**
 * Where a clock stands today.
 * @param {{ awareDate: string, due: string, now?: string|Date, timeZone?: string, soonDays?: number }} args
 */
export function clockStatus({ awareDate, due, now = new Date(), timeZone = 'UTC', soonDays = 7 }) {
  const today = localDate(now, timeZone);
  const daysLeft = daysBetween(today, due);
  let state = 'on-track';
  if (daysLeft < 0) state = 'overdue';
  else if (daysLeft === 0) state = 'due-today';
  else if (daysLeft <= soonDays) state = 'due-soon';
  return {
    today,
    dayNumber: daysBetween(awareDate, today),
    totalDays: daysBetween(awareDate, due),
    daysLeft,
    state,
  };
}
