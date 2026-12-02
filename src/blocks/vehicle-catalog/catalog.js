/** Shared, DOM-independent catalog rules. Stock and model configurations use the same records. */
export const CATALOG_FACETS = [
	['brand', 'Марка', 'Brands'],
	['model', 'Модель', 'Models'],
	['year', 'Год', 'Years'],
	['color', 'Цвет', 'Colors'],
	['complectation', 'Комплектация', 'Complectations'],
	['engine', 'Двигатель', 'Engines'],
	['drive', 'Привод', 'Drives'],
	['fuel', 'Тип двигателя', 'Fuels'],
	['gearbox', 'Коробка передач', 'Gearboxes'],
	['body', 'Кузов', 'Bodies'],
	['seats', 'Количество мест', 'Seats'],
	['dealer', 'Дилерский центр', 'Dealers'],
	['availability', 'Наличие', 'Availability'],
	['city', 'Город', 'Cities'],
	['condition', 'Состояние', 'Conditions'],
].map(([key, label, legacy]) => ({ key, label, legacy }));

export const CATALOG_RANGES = [
	{
		key: 'price',
		label: 'Цена, ₽',
		min: 'price_min',
		max: 'price_max',
		step: 10000,
	},
	{
		key: 'year',
		label: 'Год выпуска',
		min: 'year_min',
		max: 'year_max',
		step: 1,
	},
	{
		key: 'run',
		label: 'Пробег, км',
		min: 'run_min',
		max: 'run_max',
		step: 1000,
	},
	{
		key: 'volume',
		label: 'Объём двигателя, л',
		min: 'volume_min',
		max: 'volume_max',
		step: 0.1,
	},
	{
		key: 'power',
		label: 'Мощность, л.с.',
		min: 'power_min',
		max: 'power_max',
		step: 1,
	},
];

export const CATALOG_SORTS = [
	['actual', 'По актуальности'],
	['price_up', 'По возрастанию цены'],
	['price_down', 'По убыванию цены'],
	['discount_min', 'По минимальной выгоде'],
	['discount_max', 'По максимальной выгоде'],
	['year_up', 'По году: старше'],
	['year_down', 'По году: новее'],
	['name', 'По названию'],
].map(([id, title]) => ({ id, title }));

export const CATALOG_FILTER_ORDER = [
	'city',
	'condition',
	'dealer',
	'price',
	'brand',
	'model',
	'complectation',
	'color',
	'year',
	'run',
	'volume',
	'power',
	'engine',
	'drive',
	'fuel',
	'gearbox',
	'body',
	'seats',
	'availability',
];

export const CATALOG_CONDITIONS = [
	{ value: 'new', label: 'Новые' },
	{ value: 'used', label: 'С пробегом' },
];

/** A partial order moves named fields first; remaining fields stay available. */
export function catalogFilterOrder(order = []) {
	const requested = Array.isArray(order) ? order : [];
	const keys = [...new Set([...requested, ...CATALOG_FILTER_ORDER])].filter(
		(key) => CATALOG_FILTER_ORDER.includes(key)
	);
	// Existing site orders predate this field; place it after city unless explicitly ordered.
	if (!requested.includes('condition')) {
		keys.splice(keys.indexOf('condition'), 1);
		keys.splice(keys.indexOf('city') + 1, 0, 'condition');
	}
	return keys;
}

export const catalogText = (value) =>
	typeof value === 'string' || typeof value === 'number'
		? String(value).trim()
		: '';

export function catalogValue(value) {
	const text = catalogText(value)
		.normalize('NFC')
		.toLocaleLowerCase('ru')
		.replace(/,/g, '')
		.replace(/\s+/g, ' ');
	return ['н/д', 'undefined', 'null', 'не указано'].includes(text)
		? ''
		: text;
}

export function catalogNumber(value) {
	if (value === null || value === undefined || catalogText(value) === '')
		return null;
	const text = catalogText(value)
		.replace(/[\s\u00a0\u202f]/g, '')
		.replace(',', '.');
	if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
	const number = Number(text);
	return Number.isFinite(number) && number >= 0 ? number : null;
}

export function catalogFilterValue(key, value) {
	const token = catalogValue(value);
	if (key === 'condition') return catalogCondition(token) || token;
	if (key === 'drive') {
		if (/перед|front|fwd/.test(token)) return 'передний';
		if (/зад|rear|rwd/.test(token)) return 'задний';
		if (/полн|awd|4wd|4x4/.test(token)) return 'полный';
	}
	if (key === 'gearbox') {
		if (/вариатор|cvt/.test(token)) return 'вариатор';
		if (/робот|dct|dsg|amt/.test(token)) return 'робот';
		if (/механ|manual|мкп|\bmt\b|\dmt/.test(token)) return 'механическая';
		if (/автомат|automatic|акп|\bat\b|\dat/.test(token))
			return 'автоматическая';
	}
	if (key === 'fuel') {
		if (
			/гибрид|hybrid|phev|hev/.test(token) ||
			(/бенз|petrol|gasoline/.test(token) &&
				/электр|electric/.test(token))
		)
			return 'гибрид';
		if (/диз|diesel/.test(token)) return 'дизель';
		if (/электр|electric/.test(token)) return 'электро';
		if (/бенз|petrol|gasoline/.test(token)) return 'бензин';
	}
	return token;
}

export function catalogCondition(value, collection = '') {
	const token = catalogValue(value);
	if (['new', 'новый', 'новые', 'новая'].includes(token)) return 'new';
	if (
		['used', 'с пробегом', 'подержанный', 'подержанные', 'б/у'].includes(
			token
		)
	)
		return 'used';
	return collection === 'used_cars'
		? 'used'
		: collection === 'cars'
			? 'new'
			: '';
}

export function createCatalogState() {
	return {
		filters: Object.fromEntries(CATALOG_FACETS.map(({ key }) => [key, []])),
		ranges: Object.fromEntries(
			CATALOG_RANGES.flatMap((r) => [
				[r.min, ''],
				[r.max, ''],
			])
		),
		sort: 'actual',
	};
}

/** The same data-* contract is used for SSR facets and client-side filtering. */
export function catalogRecord(data, index = 0) {
	const labels = Object.fromEntries(
		CATALOG_FACETS.map(({ key }) => [key, catalogText(data[key])])
	);
	labels.condition =
		data.condition === 'used'
			? 'С пробегом'
			: data.condition === 'new'
				? 'Новые'
				: '';
	const facets = Object.fromEntries(
		CATALOG_FACETS.map(({ key }) => [
			key,
			catalogFilterValue(key, data[key]),
		])
	);
	for (const key of ['drive', 'gearbox', 'fuel']) {
		if (facets[key])
			labels[key] =
				facets[key][0].toLocaleUpperCase('ru') + facets[key].slice(1);
	}
	const price = catalogNumber(data.price),
		year = catalogNumber(data.year);
	const volume = catalogNumber(data.volume),
		power = catalogNumber(data.power);
	if (!year) facets.year = '';
	if (facets.seats === '0') facets.seats = '';
	return {
		index,
		facets,
		labels,
		modelKey: `${facets.brand}::${facets.model}`,
		numbers: {
			price: price > 0 ? price : null,
			year: year > 0 ? year : null,
			run: catalogNumber(data.run),
			volume: volume > 0 && volume <= 25 ? volume : null,
			power: power > 0 ? power : null,
		},
		discount: catalogNumber(data.maxDiscount) ?? 0,
		order: catalogNumber(data.order) ?? index,
		total: catalogNumber(data.total) || 1,
		name: `${facets.brand} ${facets.model} ${facets.complectation}`,
	};
}

function modelMatches(record, value) {
	return value.includes('::')
		? record.modelKey === value
		: record.facets.model === value;
}

export function matchesCatalog(record, state, omit = '') {
	for (const { key } of CATALOG_FACETS) {
		const selected = state.filters[key] || [];
		if (key === omit || !selected.length) continue;
		if (
			!selected.some((value) =>
				key === 'model'
					? modelMatches(record, value)
					: record.facets[key] === value
			)
		)
			return false;
	}
	for (const range of CATALOG_RANGES) {
		if (range.key === omit) continue;
		const min = catalogNumber(state.ranges[range.min]);
		const max = catalogNumber(state.ranges[range.max]);
		if (min === null && max === null) continue;
		const value = record.numbers[range.key];
		if (
			value === null ||
			(min !== null && value < min) ||
			(max !== null && value > max)
		)
			return false;
	}
	return true;
}

export function catalogFacetOptions(
	records,
	state,
	key,
	qualifiedModels = false
) {
	const options = new Map();
	for (const record of records) {
		const value =
			key === 'model' && qualifiedModels
				? record.modelKey
				: record.facets[key];
		if (!record.facets[key]) continue;
		if (!options.has(value))
			options.set(value, {
				value,
				label:
					key === 'model' && qualifiedModels
						? `${record.labels.brand} ${record.labels.model}`
						: record.labels[key],
				count: 0,
			});
		const scope =
			key === 'brand'
				? { ...state, filters: { ...state.filters, model: [] } }
				: state;
		if (matchesCatalog(record, scope, key))
			options.get(value).count += record.total;
	}
	return [...options.values()].sort((a, b) =>
		a.label.localeCompare(b.label, 'ru', { numeric: true })
	);
}

export function catalogBounds(records, state, key) {
	const values = records
		.filter((r) => matchesCatalog(r, state, key))
		.map((r) => r.numbers[key])
		.filter((v) => v !== null);
	return values.length
		? values.reduce(
				(bounds, value) => ({
					min: Math.min(bounds.min, value),
					max: Math.max(bounds.max, value),
				}),
				{ min: values[0], max: values[0] }
			)
		: { min: null, max: null };
}

/** Expand legacy model-only queries into the keys used by qualified controls. */
export function qualifyCatalogModels(records, state) {
	state.filters.model = [
		...new Set(
			state.filters.model.flatMap((value) => {
				if (value.includes('::')) return [value];
				const matches = records.filter(
					(record) =>
						modelMatches(record, value) &&
						(!state.filters.brand.length ||
							state.filters.brand.includes(record.facets.brand))
				);
				return matches.length
					? matches.map((record) => record.modelKey)
					: [value];
			})
		),
	];
	return state;
}

/** Brand changes remove only models which no longer belong to the selected brands. */
export function reconcileCatalogModels(records, state) {
	state.filters.model = state.filters.model.filter((model) =>
		records.some(
			(record) =>
				(!state.filters.brand.length ||
					state.filters.brand.includes(record.facets.brand)) &&
				modelMatches(record, model)
		)
	);
	return state;
}

export function sortCatalog(records, sort = 'actual') {
	const numeric = {
		price_up: ['price', 1],
		price_down: ['price', -1],
		year_up: ['year', 1],
		year_down: ['year', -1],
	};
	return [...records].sort((a, b) => {
		let delta = 0;
		if (numeric[sort]) {
			const [key, direction] = numeric[sort];
			const x = a.numbers[key],
				y = b.numbers[key];
			// Unknown values stay last in either direction, rather than becoming zero-price cars.
			if (x === null || y === null)
				return x === y ? a.index - b.index : x === null ? 1 : -1;
			delta = (x - y) * direction;
		} else if (sort === 'discount_min' || sort === 'discount_max') {
			delta =
				(a.discount - b.discount) * (sort === 'discount_max' ? -1 : 1);
		} else if (sort === 'name') {
			delta = a.name.localeCompare(b.name, 'ru', { numeric: true });
		} else if (sort !== 'default') {
			delta = a.order - b.order;
		}
		return delta || a.index - b.index;
	});
}

export function selectCatalog(records, state) {
	const results = sortCatalog(
		records.filter((record) => matchesCatalog(record, state)),
		state.sort
	);
	return {
		records: results,
		total: results.reduce((sum, record) => sum + record.total, 0),
	};
}

export function parseCatalogQuery(search, prefix = '') {
	const params = new URLSearchParams(search),
		state = createCatalogState();
	for (const { key } of CATALOG_FACETS) {
		state.filters[key] = [
			...new Set(
				(params.get(prefix + key) || '')
					.split(',')
					.map((value) => catalogFilterValue(key, value))
					.filter(Boolean)
			),
		];
	}
	for (const key of Object.keys(state.ranges)) {
		const number = catalogNumber(params.get(prefix + key));
		state.ranges[key] = number === null ? '' : String(number);
	}
	const sort = params.get(prefix + 'sort_by');
	if (
		CATALOG_SORTS.some((option) => option.id === sort) ||
		sort === 'default'
	)
		state.sort = sort;
	return state;
}

/** Preserve UTM/access parameters and update catalog keys in one history entry. */
export function catalogQuery(url, state, prefix = '') {
	const result = new URL(url);
	for (const { key } of CATALOG_FACETS) {
		result.searchParams.delete(prefix + key);
		if (state.filters[key]?.length)
			result.searchParams.set(prefix + key, state.filters[key].join(','));
	}
	for (const key of Object.keys(state.ranges)) {
		result.searchParams.delete(prefix + key);
		if (catalogNumber(state.ranges[key]) !== null)
			result.searchParams.set(prefix + key, state.ranges[key]);
	}
	result.searchParams.delete(prefix + 'sort_by');
	if (state.sort !== 'actual')
		result.searchParams.set(prefix + 'sort_by', state.sort);
	return result;
}
