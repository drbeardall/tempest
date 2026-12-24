import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderSeconds, isConfiguredProjectId } from '../services/notification-policy.ts';

test('local reminders use elapsed seconds, independent of time-zone or daylight-saving changes', () => {
  assert.equal(reminderSeconds(30), 1800);
  assert.equal(reminderSeconds(1), 60);
  assert.equal(reminderSeconds(1440), 86400);
});
test('invalid reminder intervals cannot create a burst or unbounded schedule', () => {
  for (const value of [NaN, Infinity, -Infinity, 0, -1, .5, 1441]) assert.throws(() => reminderSeconds(value));
});
test('remote push cannot use a fabricated empty or malformed EAS project identity', () => {
  for (const value of [undefined, null, '', '00000000-0000-0000-0000-000000000000', '-'.repeat(36), 'not-a-project']) assert.equal(isConfiguredProjectId(value), false);
  assert.equal(isConfiguredProjectId('7e5e85b7-6d99-4c25-9f64-9e1aa84dfe8a'), true);
});
