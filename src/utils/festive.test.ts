import assert from 'node:assert/strict';
import test from 'node:test';
import { getFestiveGreeting, getNewYear2027Countdown, NEW_YEAR_2027_EAT_MS } from './festive';

test('getNewYear2027Countdown computes exact days/hours/minutes/seconds before 2027 EAT', () => {
  const now = NEW_YEAR_2027_EAT_MS - (10 * 86400 + 5 * 3600 + 32 * 60 + 18) * 1000;
  const cd = getNewYear2027Countdown(now);
  assert.deepEqual(cd, { days: 10, hours: 5, minutes: 32, seconds: 18, isNewYear: false });
});

test('getNewYear2027Countdown clamps to zero and sets isNewYear after midnight EAT', () => {
  assert.deepEqual(getNewYear2027Countdown(NEW_YEAR_2027_EAT_MS), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isNewYear: true,
  });
  assert.deepEqual(getNewYear2027Countdown(NEW_YEAR_2027_EAT_MS + 60_000), {
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isNewYear: true,
  });
});

test('getFestiveGreeting switches cleanly at New Year 2027 EAT', () => {
  assert.equal(getFestiveGreeting(NEW_YEAR_2027_EAT_MS - 1000).headline, 'Merry Christmas & Happy New Year 2027');
  assert.equal(getFestiveGreeting(NEW_YEAR_2027_EAT_MS + 1000).headline, 'Happy New Year 2027!');
});
