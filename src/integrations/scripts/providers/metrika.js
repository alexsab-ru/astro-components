const sharedCounterId = 94754424;

export function startMetrikaCounter(counter, params = {}) {
	window.ym ||= function () {
		(window.ym.a ||= []).push(arguments);
	};
	window.ym.l = window.__pageStart || Date.now();

	const src = `https://mc.yandex.ru/metrika/tag.js?id=${counter.id}`;
	if (![...document.scripts].some((script) => script.src === src)) {
		const script = document.createElement('script');
		script.async = true;
		script.src = src;
		document.head.appendChild(script);
	}

	window.ym(counter.id, 'init', counter);
	window.ym(counter.id, 'params', params);
}

export function startSharedMetrika({ domain_region, region } = {}, filtered = false) {
	startMetrikaCounter({
		id: sharedCounterId,
		clickmap: true,
		trackLinks: true,
		accurateTrackBounce: true,
	}, { domain_region, region, ...(filtered && { utm_filtered: true }) });
}
