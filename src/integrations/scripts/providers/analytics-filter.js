const filterUrl = 'https://raw.githubusercontent.com/alexsab-ru/astro-components/runtime-config/utm-analytics-filter.json';
const filterTimeoutMs = 1500;

export function getUtmValues(search) {
	return [...new URLSearchParams(search)]
		.filter(([name]) => name.toLowerCase().startsWith('utm_'))
		.map(([, value]) => value.toLowerCase())
		.filter(Boolean);
}

function normalizeKeywords(keywords) {
	if (!Array.isArray(keywords) || keywords.some((keyword) => typeof keyword !== 'string' || !keyword.trim())) {
		throw new Error('Expected an array of non-empty UTM filter keywords');
	}
	return keywords.map((keyword) => keyword.trim().toLowerCase());
}

export async function shouldFilterAnalytics(utmValues, fallbackKeywords, fetchConfig = fetch) {
	if (utmValues.length === 0) return false;

	let keywords;
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), filterTimeoutMs);
	try {
		const response = await fetchConfig(filterUrl, { signal: controller.signal, credentials: 'omit' });
		if (!response.ok) throw new Error('UTM filter configuration is unavailable');
		keywords = normalizeKeywords(await response.json());
	} catch {
		keywords = normalizeKeywords(fallbackKeywords);
	} finally {
		clearTimeout(timeout);
	}

	return utmValues.some((value) => keywords.some((keyword) => value.includes(keyword)));
}
