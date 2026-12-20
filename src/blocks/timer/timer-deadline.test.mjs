import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimerRemaining, resolveTimerDeadline } from './timer-deadline.js';

const weekly = { until: 'endOfWeek', timeZone: 'Europe/Samara' };
const resolveAt = (now, options = weekly) => resolveTimerDeadline(options, Date.parse(now));

test('week ends at Monday midnight in Samara, including a month/year boundary', () => {
	assert.equal(resolveAt('2026-12-03T12:00:00+04:00'), Date.parse('2026-12-07T00:00:00+04:00'));
	assert.equal(resolveAt('2026-12-31T12:00:00+04:00'), Date.parse('2027-01-04T00:00:00+04:00'));
});

test('Sunday remains in this week until the exact local Monday boundary', () => {
	assert.deepEqual(getTimerRemaining(resolveAt('2026-12-06T23:59:59.500+04:00'), Date.parse('2026-12-06T23:59:59.500+04:00')), {
		days: 0, hours: 0, minutes: 0, seconds: 1,
	});
	assert.equal(resolveAt('2026-12-07T00:00:00+04:00'), Date.parse('2026-12-14T00:00:00+04:00'));
});

test('endtime caps the week and expires, while an omitted limit keeps repeating', () => {
	const options = { ...weekly, endtime: '2026-12-31T23:59:59+04:00' };
	assert.equal(resolveAt('2026-12-28T12:00:00+04:00', options), Date.parse(options.endtime));
	assert.equal(resolveAt(options.endtime, options), null);
	assert.equal(resolveAt('2027-01-01T12:00:00+04:00', options), null);
	assert.equal(resolveAt('2027-01-01T12:00:00+04:00'), Date.parse('2027-01-04T00:00:00+04:00'));
	assert.equal(resolveAt('2027-01-01T12:00:00+04:00', { ...weekly, endtime: '2027-01-31T23:59:59+04:00' }), Date.parse('2027-01-04T00:00:00+04:00'));
});

test('a later endtime does not extend this week', () => {
	assert.equal(resolveAt('2026-12-03T12:00:00+04:00', { ...weekly, endtime: '2026-12-31T23:59:59+04:00' }), Date.parse('2026-12-07T00:00:00+04:00'));
});

test('fixed string and Date deadlines keep their existing behavior', () => {
	const endtime = '2026-12-31T23:59:59+04:00';
	for (const value of [endtime, new Date(endtime)]) {
		assert.equal(resolveAt('2026-12-03T12:00:00+04:00', { endtime: value }), Date.parse(endtime));
	}
	assert.equal(resolveAt(endtime, { endtime }), null);
});

test('uses the zone offset at the deadline, including daylight saving time', () => {
	assert.equal(resolveAt('2026-03-05T12:00:00-05:00', { until: 'endOfWeek', timeZone: 'America/New_York' }), Date.parse('2026-03-09T00:00:00-04:00'));
});

test('inactive or invalid configuration does not produce a countdown', () => {
	for (const options of [{}, { endtime: 'invalid' }, { until: 'unknown' }, { ...weekly, timeZone: 'invalid' }, { ...weekly, endtime: 'invalid' }]) {
		assert.equal(resolveAt('2026-12-03T12:00:00+04:00', options), null);
	}
});
