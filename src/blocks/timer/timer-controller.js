import { declOfNums } from '../../js/utils/numbers.format.js';
import { getTimerRemaining, resolveTimerDeadline } from './timer-deadline.js';

const units = {
	days: ['день', 'дня', 'дней'],
	hours: ['час', 'часа', 'часов'],
	minutes: ['минута', 'минуты', 'минут'],
	seconds: ['секунда', 'секунды', 'секунд'],
};

/** Initialize one timer; selectors and interval belong only to this instance. */
export function initializeTimer(block) {
	if (block.dataset.timerInitialized) return;
	block.dataset.timerInitialized = 'true';
	const view = block.ownerDocument.defaultView;
	const options = {
		endtime: block.dataset.endtime,
		until: block.dataset.until,
		timeZone: block.dataset.timeZone,
	};
	const values = Object.keys(units).map((unit) => ({
		unit,
		number: block.querySelector(`[data-timer-value="${unit}"]`),
		label: block.querySelector(`[data-timer-unit="${unit}"]`),
	}));
	const accessibleValue = block.querySelector('[data-timer-accessible]');
	let interval;
	let rolling = false;
	let disposed = false;
	let animations = [];
	const reducedMotion = view.matchMedia?.('(prefers-reduced-motion: reduce)');

	function dispose() {
		disposed = true;
		view.clearInterval(interval);
		animations.forEach((animation) => animation.cancel());
		reducedMotion?.removeEventListener('change', finishRoll);
		block.ownerDocument.removeEventListener('visibilitychange', update);
		delete block.dataset.timerInitialized;
	}

	function currentRemaining() {
		const now = view.Date.now();
		const deadline = resolveTimerDeadline(options, now);
		if (deadline === null) {
			dispose();
			block.remove();
			return null;
		}
		return getTimerRemaining(deadline, now);
	}

	function render(remaining) {
		const description = [];
		for (const { unit, number, label } of values) {
			const text = String(remaining[unit]).padStart(2, '0');
			// Keep the same fixed-width slots during the entrance and every tick.
			// Proportional brand fonts can otherwise pull narrow digits to the left.
			if (number.children.length !== text.length) {
				number.replaceChildren(...[...text].map(() => {
					const slot = block.ownerDocument.createElement('span');
					slot.className = 'timer-digit';
					return slot;
				}));
			}
			[...number.children].forEach((slot, index) => {
				if (slot.textContent !== text[index]) slot.textContent = text[index];
			});
			const unitText = declOfNums(remaining[unit], units[unit]);
			label.textContent = unitText;
			description.push(`${remaining[unit]} ${unitText}`);
		}
		accessibleValue.textContent = `Осталось: ${description.join(', ')}`;
	}

	function update() {
		if (disposed) return;
		const remaining = currentRemaining();
		if (remaining && !rolling) render(remaining);
	}

	function finishRoll() {
		if (disposed || !rolling) return;
		rolling = false;
		animations.forEach((animation) => animation.cancel());
		animations = [];
		update();
	}

	function startRoll() {
		rolling = true;
		let index = 0;
		for (const { number } of values) {
			for (const slot of number.children) {
				const digit = slot.textContent;
				const strip = block.ownerDocument.createElement('span');
				strip.className = 'timer-reel-strip';
				const steps = 10 + (index % 2) * 10 + Number(digit);
				for (let step = 0; step <= steps; step++) {
					const glyph = block.ownerDocument.createElement('span');
					glyph.textContent = String(step % 10);
					strip.append(glyph);
				}
				slot.replaceChildren(strip);
				animations.push(strip.animate([
					{ transform: 'translateY(0)' },
					{ transform: `translateY(-${steps}em)` },
				], {
					duration: 600 + index++ * 25,
					easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
					fill: 'forwards',
				}));
			}
		}
		Promise.all(animations.map((animation) => animation.finished)).then(finishRoll, finishRoll);
	}

	const remaining = currentRemaining();
	if (!remaining) return dispose;
	render(remaining);
	if (block.dataset.animation === 'roll' && !reducedMotion?.matches && view.Element.prototype.animate) {
		startRoll();
	}
	delete block.dataset.timerPending;
	interval = view.setInterval(update, 1000);
	reducedMotion?.addEventListener('change', finishRoll);
	block.ownerDocument.addEventListener('visibilitychange', update);
	return dispose;
}
