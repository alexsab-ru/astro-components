const formatters = new Map();

function calendarTime(timestamp, timeZone) {
	if (!formatters.has(timeZone)) {
		formatters.set(timeZone, new Intl.DateTimeFormat('en-GB', {
			timeZone,
			calendar: 'gregory',
			numberingSystem: 'latn',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23',
		}));
	}
	const parts = Object.fromEntries(
		formatters.get(timeZone).formatToParts(timestamp)
			.filter(({ type }) => type !== 'literal')
			.map(({ type, value }) => [type, Number(value)])
	);
	return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function endOfWeek(now, timeZone) {
	// Calendar arithmetic uses the dealer's zone, never the visitor's zone.
	const localDate = new Date(calendarTime(now, timeZone));
	const weekday = localDate.getUTCDay() || 7;
	localDate.setUTCDate(localDate.getUTCDate() + 8 - weekday);
	localDate.setUTCHours(0, 0, 0, 0);
	const localDeadline = localDate.getTime();
	let deadline = localDeadline;
	// Resolve next Monday's local midnight, including an offset change this week.
	for (let attempt = 0; attempt < 4; attempt++) {
		const correction = localDeadline - calendarTime(deadline, timeZone);
		if (correction === 0) return deadline;
		deadline += correction;
	}
	return null;
}

/**
 * @param {{ endtime?: string | Date, until?: 'endOfWeek', timeZone?: string }} options
 * @param {number} [now]
 * @returns {number | null} Future deadline, or null for an inactive/invalid timer.
 */
export function resolveTimerDeadline({ endtime, until, timeZone = 'Europe/Samara' }, now = Date.now()) {
	const limit = endtime == null ? Infinity : new Date(endtime).getTime();
	if (Number.isNaN(limit) || limit <= now) return null;
	if (until == null) return Number.isFinite(limit) ? limit : null;
	if (until !== 'endOfWeek') return null;
	try {
		const deadline = endOfWeek(now, timeZone);
		return deadline === null ? null : Math.min(limit, deadline);
	} catch {
		// Invalid zones/configuration must not produce a NaN countdown.
		return null;
	}
}

export function getTimerRemaining(deadline, now = Date.now()) {
	const total = Math.max(0, Math.ceil((deadline - now) / 1000));
	return {
		days: Math.floor(total / 86400),
		hours: Math.floor(total / 3600) % 24,
		minutes: Math.floor(total / 60) % 60,
		seconds: total % 60,
	};
}
