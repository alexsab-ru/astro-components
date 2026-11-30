import { getUtmValues, shouldFilterAnalytics } from './analytics-filter.js';

const configs = import.meta.glob('/src/data/common/utm-analytics-filter.json', {
	eager: true,
	import: 'default',
});
const fallbackKeywords = configs['/src/data/common/utm-analytics-filter.json'] ?? [];
const storageKey = 'utmAnalyticsFiltered';

async function resolveAnalyticsFilter() {
	let utmValues = getUtmValues(window.location.search);
	if (utmValues.length === 0 && document.referrer.startsWith(`${window.location.origin}/`)) {
		utmValues = getUtmValues(new URL(document.referrer).search);
		if (utmValues.length === 0) {
			try {
				return sessionStorage.getItem(storageKey) === 'true';
			} catch {
				return false;
			}
		}
	}

	const filtered = await shouldFilterAnalytics(utmValues, fallbackKeywords);
	try {
		if (filtered) sessionStorage.setItem(storageKey, 'true');
		else sessionStorage.removeItem(storageKey);
	} catch {
		// Сама проверка URL работает и при недоступном sessionStorage.
	}
	return filtered;
}

export const analyticsFiltered = import.meta.env.PROD
	? resolveAnalyticsFilter()
	: Promise.resolve(false);
