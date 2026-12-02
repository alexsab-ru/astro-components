type ScriptsConfig = {
	calltouch?: unknown;
	metrika?: { value: unknown };
};

export function filterUtmScripts(scripts: ScriptsConfig, keywords: string[] = []) {
	if (keywords.length === 0) return false;

	const matchesUtm = [...new URLSearchParams(location.search)].some(([name, value]) => {
		if (!name.toLowerCase().startsWith('utm_')) return false;
		const utmValue = value.toLowerCase();
		return keywords.some((keyword) => utmValue.includes(keyword));
	});

	let filtered = matchesUtm;
	const storageKey = 'utmAnalyticsFiltered';
	try {
		if (matchesUtm) sessionStorage.setItem(storageKey, 'true');
		else filtered = sessionStorage.getItem(storageKey) === 'true';
	} catch {
		// Проверка текущего URL работает и при недоступном sessionStorage.
	}

	if (!filtered) return false;
	delete scripts.calltouch;
	if (scripts.metrika) scripts.metrika.value = [];
	return true;
}
