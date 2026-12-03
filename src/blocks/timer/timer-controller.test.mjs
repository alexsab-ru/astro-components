import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initializeTimer } from './timer-controller.js';

function setup(attributes = 'data-until="endOfWeek"', { reducedMotion = false, animate = false } = {}) {
	const dom = new JSDOM(`<section data-countdown data-timer-pending ${attributes}>
		<p data-timer-accessible></p>
		${['days', 'hours', 'minutes', 'seconds'].map((unit) => `<span data-timer-value="${unit}">00</span><span data-timer-unit="${unit}"></span>`).join('')}
	</section>`, { runScripts: 'outside-only' });
	const view = dom.window;
	let now = Date.parse('2026-12-06T23:59:59+04:00');
	view.Date.now = () => now;
	const callbacks = new Map();
	let nextInterval = 0;
	view.setInterval = (callback) => {
		callbacks.set(++nextInterval, callback);
		return nextInterval;
	};
	view.clearInterval = (id) => callbacks.delete(id);
	view.matchMedia = () => ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {} });
	const animations = [];
	if (animate) {
		view.Element.prototype.animate = function () {
			let finish;
			const animation = { finished: new Promise((resolve) => { finish = resolve; }), cancel() {}, finish: () => finish() };
			animations.push(animation);
			return animation;
		};
	}
	const block = view.document.querySelector('section');
	return {
		dom, block, callbacks, animations,
		setNow: (value) => { now = Date.parse(value); },
		tick: () => [...callbacks.values()].forEach((callback) => callback()),
		value: (unit) => block.querySelector(`[data-timer-value="${unit}"]`).textContent,
	};
}

test('an open weekly timer rolls into Monday without rebuilding or restarting the animation', () => {
	const timer = setup();
	const cleanup = initializeTimer(timer.block);
	assert.equal(timer.value('seconds'), '01');
	assert.equal(timer.block.hasAttribute('data-timer-pending'), false);
	timer.setNow('2026-12-07T00:00:00+04:00');
	timer.tick();
	assert.equal(timer.value('days'), '07');
	assert.equal(timer.value('seconds'), '00');
	assert.equal(timer.block.querySelector('[data-timer-unit="days"]').textContent, 'дней');
	assert.equal(timer.block.isConnected, true);
	cleanup();
	assert.equal(timer.callbacks.size, 0);
	timer.dom.window.close();
});

test('a fixed cap removes the block at expiry and stops its interval', () => {
	const timer = setup('data-until="endOfWeek" data-endtime="2026-12-06T23:59:59.500+04:00"');
	initializeTimer(timer.block);
	timer.setNow('2026-12-06T23:59:59.500+04:00');
	timer.tick();
	assert.equal(timer.block.isConnected, false);
	assert.equal(timer.callbacks.size, 0);
	timer.dom.window.close();
});

test('a cached page with an already expired cap is removed before starting an interval', () => {
	const timer = setup('data-until="endOfWeek" data-endtime="2026-01-31T23:59:59+04:00"');
	initializeTimer(timer.block);
	assert.equal(timer.block.isConnected, false);
	assert.equal(timer.callbacks.size, 0);
	timer.dom.window.close();
});

test('initialization is idempotent and different timers have independent deadlines', () => {
	const timer = setup();
	const second = timer.block.cloneNode(true);
	delete second.dataset.until;
	second.dataset.endtime = '2026-12-07T00:01:00+04:00';
	timer.block.after(second);
	initializeTimer(timer.block);
	initializeTimer(timer.block);
	initializeTimer(second);
	assert.equal(timer.callbacks.size, 2);
	assert.equal(timer.value('minutes'), '00');
	assert.equal(second.querySelector('[data-timer-value="minutes"]').textContent, '01');
	timer.setNow('2026-12-07T00:01:00+04:00');
	timer.tick();
	assert.equal(second.isConnected, false);
	assert.equal(timer.block.isConnected, true);
	assert.equal(timer.callbacks.size, 1);
	timer.dom.window.close();
});

test('reduced motion shows the real digits immediately, without reels', () => {
	const timer = setup('data-until="endOfWeek" data-animation="roll"', { reducedMotion: true, animate: true });
	initializeTimer(timer.block);
	assert.equal(timer.animations.length, 0);
	assert.equal(timer.value('seconds'), '01');
	timer.dom.window.close();
});

test('rolling finishes on the current time, even if Monday arrives during the entrance', async () => {
	const timer = setup('data-until="endOfWeek" data-animation="roll"', { animate: true });
	initializeTimer(timer.block);
	assert.equal(timer.animations.length, 8);
	const slots = [...timer.block.querySelectorAll('.timer-digit')];
	assert.equal(slots.length, 8);
	assert.equal(timer.block.querySelectorAll('.timer-reel-strip').length, 8);
	timer.setNow('2026-12-07T00:00:00+04:00');
	timer.animations.forEach((animation) => animation.finish());
	await Promise.resolve();
	await Promise.resolve();
	assert.equal(timer.block.querySelectorAll('.timer-reel-strip').length, 0);
	assert.deepEqual([...timer.block.querySelectorAll('.timer-digit')], slots);
	assert.equal(timer.value('days'), '07');
	assert.equal(timer.value('seconds'), '00');
	assert.equal(timer.block.querySelector('[data-timer-accessible]').textContent, 'Осталось: 7 дней, 0 часов, 0 минут, 0 секунд');
	timer.dom.window.close();
});

test('narrow digits retain their slots when the normal countdown changes 11 to 10', () => {
	const timer = setup();
	timer.setNow('2026-12-03T12:48:49+04:00');
	initializeTimer(timer.block);
	const slots = [...timer.block.querySelectorAll('.timer-digit')];
	assert.equal(slots.length, 8);
	assert.equal(timer.value('hours'), '11');
	assert.equal(timer.value('minutes'), '11');
	assert.equal(timer.value('seconds'), '11');
	timer.setNow('2026-12-03T12:48:50+04:00');
	timer.tick();
	assert.equal(timer.value('seconds'), '10');
	assert.deepEqual([...timer.block.querySelectorAll('.timer-digit')], slots);
	timer.dom.window.close();
});
