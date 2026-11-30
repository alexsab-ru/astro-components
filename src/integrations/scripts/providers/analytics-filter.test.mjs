import assert from 'node:assert/strict';
import test from 'node:test';
import { getUtmValues, shouldFilterAnalytics } from './analytics-filter.js';

const fallback = ['kvality', 'gnusnyi'];
const responseWith = (keywords) => async () => ({ ok: true, json: async () => keywords });
const check = (search, fetchConfig) => shouldFilterAnalytics(getUtmValues(search), fallback, fetchConfig);

test('matches decoded UTM values case-insensitively, including custom and repeated fields', async () => {
	assert.equal(await check('?utm_extra=clean&UTM_extra=pre-%47nUsNyi', responseWith(fallback)), true);
	assert.equal(await check('?utm_content=prefix-KVALITY-suffix', responseWith(fallback)), true);
	assert.equal(await check('?utm_kvality=clean', responseWith(fallback)), false);
});

test('ordinary URL parameters do not match or trigger a config request', async () => {
	let requests = 0;
	assert.equal(await check('?q=kvality&utm_source=', () => { requests++; }), false);
	assert.equal(requests, 0);
});

test('the published list replaces the build snapshot, including when intentionally empty', async () => {
	assert.equal(await check('?utm_source=NewKeyword', responseWith([' newkeyword '])), true);
	assert.equal(await check('?utm_source=kvality', responseWith([])), false);
});

test('uses the build snapshot on HTTP errors, invalid config, and network failures', async () => {
	for (const fetchConfig of [async () => ({ ok: false }), responseWith(['']), async () => { throw new Error('network'); }]) {
		assert.equal(await check('?utm_source=gnusnyi', fetchConfig), true);
		assert.equal(await check('?utm_source=normal', fetchConfig), false);
	}
});
