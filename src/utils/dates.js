const { badRequest } = require('./errors');

function isValidTimeZone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone || timeZone.length > 100) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== 'literal').map(({ type, value }) => [type, Number(value)]));
}

function zonedMidnightToUtc(year, month, day, timeZone) {
  const targetAsUtc = Date.UTC(year, month - 1, day);
  let guess = targetAsUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = zonedParts(new Date(guess), timeZone);
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const adjustment = targetAsUtc - representedAsUtc;
    guess += adjustment;
    if (adjustment === 0) break;
  }
  return new Date(guess);
}

function parseCalendarDate(value) {
  const match = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) return null;
  return { year, month, day };
}

function formatDateKey({ year, month, day }) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function dayBoundsForDate(value, timeZone = 'UTC') {
  if (!isValidTimeZone(timeZone)) throw badRequest('Use a valid time zone, such as Asia/Kolkata.');
  const parts = parseCalendarDate(value);
  if (!parts) throw badRequest('Use a valid date in YYYY-MM-DD format.');
  const next = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1));
  return {
    date: formatDateKey(parts),
    start: zonedMidnightToUtc(parts.year, parts.month, parts.day, timeZone),
    end: zonedMidnightToUtc(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), timeZone),
  };
}

function dayBoundsForInstant(value, timeZone = 'UTC') {
  const instant = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(instant.getTime())) throw badRequest('Use a valid date and time.');
  if (!isValidTimeZone(timeZone)) throw badRequest('Use a valid time zone, such as Asia/Kolkata.');
  const parts = zonedParts(instant, timeZone);
  return dayBoundsForDate(formatDateKey(parts), timeZone);
}

module.exports = { isValidTimeZone, dayBoundsForDate, dayBoundsForInstant };
