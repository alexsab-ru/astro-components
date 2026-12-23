// Static pages may stay open or return from the back/forward cache after midnight.
export function untilExpiry(timestamp: string, expire: () => void) {
	const end = Date.parse(timestamp);
	let timer: number;
	function check() {
		window.clearTimeout(timer);
		const remaining = end - Date.now();
		if (remaining > 0) {
			timer = window.setTimeout(check, Math.min(remaining, 2_147_483_647));
			return;
		}
		window.removeEventListener('pageshow', check);
		document.removeEventListener('visibilitychange', check);
		expire();
	}
	window.addEventListener('pageshow', check);
	document.addEventListener('visibilitychange', check);
	check();
}
