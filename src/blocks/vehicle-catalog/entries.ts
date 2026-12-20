import { calculateCarPrice } from '@/js/utils/car';
import {
	catalogCondition,
	catalogNumber,
	catalogText,
	catalogValue,
} from './catalog.js';

/** Optional feed values are never replaced with invented technical specifications. */
function numberWithUnit(value: unknown) {
	const text = catalogText(value);
	if (!text || !/^\d/.test(text)) return null;
	return catalogNumber(text.match(/^\d+(?:[.,]\d+)?/)?.[0]);
}

function location(data: any, salons: any[], fallbackCity = '') {
	const dealer = catalogText(
		data.dealer_name || data.dealer || data.salon || data.salon_name
	);
	const id = catalogText(data.dealer_id || data.salon_id);
	const salon = salons.find(
		(s) =>
			(id && catalogText(s.id) === id) ||
			(dealer && catalogValue(s.name) === catalogValue(dealer))
	);
	const cities = [
		...new Set(
			salons.map((s) => catalogText(s.legal_city)).filter(Boolean)
		),
	];
	return {
		dealer: dealer || catalogText(salon?.name),
		city:
			catalogText(data.city || data.dealer_city || salon?.legal_city) ||
			(cities.length === 1
				? cities[0]
				: salons.length === 0
					? fallbackCity
					: ''),
	};
}

export function carCatalogData(
	car: any,
	{
		salons = [],
		fallbackCity = '',
		collection = '',
	}: { salons?: any[]; fallbackCity?: string; collection?: string } = {}
) {
	const data = car?.data || {};
	const place = location(data, salons, fallbackCity);
	const engine = catalogText(data.engine);
	const power =
		numberWithUnit(data.enginePower ?? data.engine_power ?? data.power) ??
		catalogNumber(
			catalogText(data.modification_id).match(
				/(\d+(?:[.,]\d+)?)\s*л\.?\s*с/i
			)?.[1]
		);
	const cc = numberWithUnit(data.engine_capacity ?? data.displacement);
	const explicitVolume = data.engine_volume ?? data.volume;
	const volume =
		cc !== null
			? cc / 1000
			: numberWithUnit(explicitVolume ?? (engine || data.modification_id));
	return {
		brand: catalogText(data.mark_id),
		model: catalogText(data.folder_id),
		color: catalogText(data.color),
		complectation: catalogText(data.complectation_name),
		engine: catalogValue(engine)
			? `${engine}${power === null ? '' : ` (${power} л.с.)`}`
			: '',
		drive: catalogText(data.drive || data.drive_type),
		fuel: catalogText(data.fuel || data.engineType || data.engine_type),
		gearbox: catalogText(
			data.gearboxType || data.gearbox || data.transmission
		),
		body: catalogText(data.body_type),
		seats: catalogText(data.seats ?? data.seats_count),
		...place,
		condition: catalogCondition(
			data.condition,
			car?.collection || collection
		),
		availability: catalogText(data.availability),
		price: catalogNumber(calculateCarPrice(data)),
		year: catalogNumber(data.year),
		run: catalogNumber(data.run),
		volume,
		power,
		total: catalogNumber(data.total) ?? 1,
		order: catalogNumber(data.order),
		maxDiscount: catalogNumber(data.max_discount),
	};
}

export function carCatalogAttributes(car: any, options = {}) {
	return Object.fromEntries(
		Object.entries(carCatalogData(car, options)).map(([key, value]) => [
			'data-' +
				key.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()),
			value ?? '',
		])
	);
}
