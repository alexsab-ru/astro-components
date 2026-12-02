import test from 'node:test';
import assert from 'node:assert/strict';
import {
	catalogRecord,
	createCatalogState,
	selectCatalog,
	catalogFacetOptions,
	parseCatalogQuery,
	catalogQuery,
	reconcileCatalogModels,
	catalogNumber,
	catalogFilterOrder,
} from './catalog.js';
import { getReadyCars } from './prepare-model-catalog.js';
import { combineStockCatalog } from './stock-catalog.js';

test('filter order mixes ranges and facets, keeps omitted fields, and rejects duplicates/unknown keys', () => {
	assert.deepEqual(catalogFilterOrder().slice(0, 8), [
		'city',
		'condition',
		'dealer',
		'price',
		'brand',
		'model',
		'complectation',
		'color',
	]);
	const custom = catalogFilterOrder([
		'brand',
		'model',
		'price',
		'brand',
		'unknown',
	]);
	assert.deepEqual(custom.slice(0, 6), [
		'brand',
		'model',
		'price',
		'city',
		'condition',
		'dealer',
	]);
	assert.equal(custom.length, catalogFilterOrder().length);
	assert.equal(new Set(custom).size, custom.length);
	assert.deepEqual(catalogFilterOrder(null), catalogFilterOrder());
	assert.deepEqual(
		catalogFilterOrder(['city', 'dealer', 'price']).slice(0, 4),
		['city', 'condition', 'dealer', 'price']
	);
	assert.deepEqual(
		catalogFilterOrder(['price', 'condition', 'city']).slice(0, 3),
		['price', 'condition', 'city']
	);
});

test('mixed stock keeps IDs scoped by collection and preserves new/used detail links', () => {
	const cars = [{ id: 'same', data: {} }],
		used = [{ id: 'same', data: {} }];
	const result = combineStockCatalog(cars, {
		includeUsed: true,
		usedCars: used,
	});
	assert.equal(result.length, 2);
	assert.equal(result[0].catalogPath, '/cars/');
	assert.equal(result[1].catalogPath, '/used_cars/');
	assert.equal(
		combineStockCatalog(result, { includeUsed: true, usedCars: used })
			.length,
		2
	);
	assert.equal(combineStockCatalog(cars, { usedCars: used }).length, 1);
});

const raw = [
	{
		brand: 'Альфа',
		model: 'X1',
		city: 'Самара',
		condition: 'new',
		price: '1 500 000',
		year: 2025,
		run: 0,
		drive: 'Полный (4WD)',
		fuel: 'Бензин',
		gearbox: 'CVT',
		body: 'Кроссовер',
		volume: 1.5,
		power: 150,
		total: 3,
		order: 2,
	},
	{
		brand: 'Бета',
		model: 'X1',
		city: 'Казань',
		condition: 'used',
		price: 900000,
		year: 2021,
		run: 50000,
		drive: 'FWD',
		fuel: 'Diesel',
		gearbox: '6AT',
		body: 'Седан',
		volume: 2,
		power: 180,
		total: 1,
		order: 1,
	},
	{
		brand: 'Альфа',
		model: 'Z2',
		city: 'Казань',
		condition: 'used',
		price: 1200000,
		year: 2023,
		run: 20000,
		drive: 'Передний',
		fuel: 'Бензин',
		gearbox: 'Робот',
		body: 'Кроссовер',
		volume: 1.6,
		power: 160,
		total: 2,
		order: 3,
	},
	{
		brand: 'Гамма',
		model: 'E1',
		city: 'Самара',
		condition: 'new',
		price: 0,
		year: 2026,
		drive: 'RWD',
		fuel: 'Электрический',
		gearbox: 'Автомат',
		power: 240,
		total: 1,
	},
];
const records = raw.map(catalogRecord);

test('OR within facets, AND between facets and weighted inventory totals', () => {
	const state = createCatalogState();
	assert.equal(selectCatalog(records, state).total, 7);
	state.filters.brand = ['альфа', 'бета'];
	state.filters.city = ['казань'];
	assert.deepEqual(
		selectCatalog(records, state).records.map((r) => r.index),
		[1, 2]
	);
	assert.equal(selectCatalog(records, state).total, 3);
});

test('qualified models distinguish identical names across brands and legacy model URLs still match', () => {
	const state = createCatalogState();
	state.filters.model = ['альфа::x1'];
	assert.deepEqual(
		selectCatalog(records, state).records.map((r) => r.index),
		[0]
	);
	state.filters.model = ['x1'];
	assert.equal(selectCatalog(records, state).records.length, 2);
	const options = catalogFacetOptions(
		records,
		createCatalogState(),
		'model',
		true
	);
	assert.equal(options.filter((o) => o.label.endsWith('X1')).length, 2);
});

test('brand changes remove incompatible child models while brand facets remain selectable', () => {
	const state = createCatalogState();
	state.filters.brand = ['альфа'];
	state.filters.model = ['альфа::x1'];
	assert.equal(
		catalogFacetOptions(records, state, 'brand').find(
			(o) => o.value === 'бета'
		).count,
		1
	);
	state.filters.brand = ['бета'];
	reconcileCatalogModels(records, state);
	assert.deepEqual(state.filters.model, []);
	assert.equal(selectCatalog(records, state).total, 1);
});

test('price/year/mileage/volume/power bounds include edges and exclude missing values', () => {
	const state = createCatalogState();
	state.ranges.price_min = '900000';
	state.ranges.price_max = '1500000';
	state.ranges.run_max = '20000';
	state.ranges.volume_min = '1,5';
	state.ranges.power_max = '160';
	assert.deepEqual(
		selectCatalog(records, state).records.map((r) => r.index),
		[0, 2]
	);
	state.ranges.year_min = '2024';
	assert.equal(selectCatalog(records, state).total, 3);
	state.ranges.price_min = '2000000';
	assert.equal(selectCatalog(records, state).total, 0);
});

test('new/used is explicit and never guessed from zero mileage', () => {
	const state = createCatalogState();
	state.filters.condition = ['used'];
	assert.equal(selectCatalog(records, state).total, 3);
	assert.equal(catalogRecord({ run: 0 }).facets.condition, '');
});

test('legacy query strings and technical synonyms share the normalized record contract', () => {
	const state = parseCatalogQuery(
		'?drive=4WD&gearbox=Вариатор&fuel=бензиновый&brand=Альфа'
	);
	assert.equal(selectCatalog(records, state).total, 3);
	assert.equal(parseCatalogQuery('?year=2025').filters.year[0], '2025');
});

test('URL writes preserve unrelated parameters and support independent prefixes', () => {
	const state = createCatalogState();
	state.filters.brand = ['альфа'];
	state.ranges.price_max = '2000000';
	state.sort = 'price_down';
	const url = catalogQuery(
		'https://example.test/cars/?utm_source=demo&guide_key=private&other_brand=бета',
		state,
		'stock_'
	);
	assert.equal(url.searchParams.get('utm_source'), 'demo');
	assert.equal(url.searchParams.get('guide_key'), 'private');
	assert.equal(url.searchParams.get('other_brand'), 'бета');
	assert.deepEqual(parseCatalogQuery(url.search, 'stock_'), state);
	const cleared = catalogQuery(url, createCatalogState(), 'stock_');
	assert.equal(cleared.searchParams.has('stock_brand'), false);
});

test('unknown prices sort last in both directions and ties preserve source order', () => {
	const state = createCatalogState();
	state.sort = 'price_up';
	assert.deepEqual(
		selectCatalog(records, state).records.map((r) => r.index),
		[1, 2, 0, 3]
	);
	state.sort = 'price_down';
	assert.deepEqual(
		selectCatalog(records, state).records.map((r) => r.index),
		[0, 2, 1, 3]
	);
	assert.deepEqual(raw[0].price, '1 500 000');
});

test('malformed numeric values, NaN, negative values and unknown technical values are not fabricated', () => {
	for (const input of [
		'',
		null,
		undefined,
		'Н/Д',
		NaN,
		Infinity,
		-1,
		'100abc',
	])
		assert.equal(catalogNumber(input), null);
	const record = catalogRecord({
		price: 0,
		volume: 1997,
		year: 0,
		power: 0,
		total: '2 000',
	});
	assert.equal(record.total, 2000);
	assert.equal(record.numbers.price, null);
	assert.equal(record.numbers.volume, null);
	assert.equal(record.numbers.year, null);
	assert.equal(record.numbers.power, null);
	assert.equal(record.facets.year, '');
});

test('synthetic catalog preserves configuration/color URL generation and base-model fallback', async () => {
	const brand = { id: 'demo', displayName: 'Демо', urlName: 'demo' };
	const models = [
		{
			id: 'a1',
			name: 'A1',
			brand,
			status: 'enable',
			colors: [{ name: 'Белый', image: '/a.webp' }],
			complectations: [
				{
					name: 'Comfort',
					engine: '1.5',
					enginePower: 150,
					price: 2000000,
					drive: 'Передний',
					fuel: 'Бензин',
					bodytype: 'Седан',
					gearbox: 'CVT',
				},
			],
		},
		{
			id: 'b2',
			name: 'B2',
			brand,
			status: 'enable',
			colors: [{ name: 'Серый металлик', image: '/b.webp' }],
			complectations: [],
		},
		{
			id: 'hidden',
			name: 'Hidden',
			brand,
			disabled: true,
			colors: [],
			complectations: [],
		},
	];
	const result = await getReadyCars('Городе', models);
	assert.equal(result.length, 2);
	assert.equal(result[0].slug, 'demo-a1-белый-1.5-comfort');
	assert.equal(result[1].slug, 'demo-b2-серый-металлик');
	assert.equal(result[1].data.price, 0);
	assert.equal(result[0].data.condition, 'new');
	assert.equal(result[0].data.gearboxType, 'CVT');
	assert.equal(result[0].data.total, 1);
});
