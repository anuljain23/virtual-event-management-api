// Convert event wall-clock date and time into a UTC instant for reliable comparisons.

import { ApiError } from './apiError.js';
// Convert a local wall-clock time into an instant; reject nonexistent DST times.
// Ambiguous fall-back times use the earlier matching instant.
export function eventTimestamp(date, time, timezone) {
  const invalid = () => new ApiError(400, 'INVALID_EVENT_TIME', 'Invalid date, time or timezone');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw invalid();
  const local = Date.parse(`${date}T${time}:00Z`);
  if (!Number.isFinite(local) || new Date(local).toISOString().slice(0, 10) !== date)
    throw invalid();
  let formatter;
  try {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    });
  } catch {
    throw invalid();
  }

  // Format a UTC instant as local time in the requested timezone.
  const wallTime = (instant) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map(({ type, value }) => [type, value]));
    return Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`);
  };

  // Check nearby offsets for daylight-saving changes and keep only exact matches.
  const offsets = new Set([-86400000, 0, 86400000].map((delta) => wallTime(local + delta) - (local + delta)));
  const matches = [...offsets].map((offset) => local - offset).filter((instant) => wallTime(instant) === local);
  if (!matches.length) throw invalid();
  return Math.min(...matches);
}
