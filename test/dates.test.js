const test = require('node:test');
const assert = require('node:assert/strict');
const { dayBoundsForDate, dayBoundsForInstant } = require('../src/utils/dates');

test('local calendar bounds are converted to UTC correctly for half-hour time zones', () => {
  const day = dayBoundsForDate('2026-09-01', 'Asia/Kolkata');
  assert.equal(day.start.toISOString(), '2026-08-31T18:30:00.000Z');
  assert.equal(day.end.toISOString(), '2026-09-01T18:30:00.000Z');
  assert.equal(day.date, '2026-09-01');
});

test('local calendar bounds account for daylight-saving transitions', () => {
  const springForward = dayBoundsForDate('2026-03-08', 'America/New_York');
  const fallBack = dayBoundsForDate('2026-11-01', 'America/New_York');
  assert.equal((springForward.end - springForward.start) / 3_600_000, 23);
  assert.equal((fallBack.end - fallBack.start) / 3_600_000, 25);
});

test('an instant resolves to its calendar date in the requested zone', () => {
  const day = dayBoundsForInstant('2026-08-31T20:00:00.000Z', 'Asia/Kolkata');
  assert.equal(day.date, '2026-09-01');
});
