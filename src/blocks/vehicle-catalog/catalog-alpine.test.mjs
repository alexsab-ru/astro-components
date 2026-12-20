import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { createCatalogController } from './catalog-controller.js';

const require = createRequire(import.meta.url);
const alpine = readFileSync(require.resolve('alpinejs/dist/cdn.js'), 'utf8');
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('real Alpine scopes keep private list and lifecycle fields inside each catalog', async () => {
	const section = (
		id,
		brands
	) => `<section id="${id}" x-data="vehicleCatalog" data-vehicle-catalog>
      <button @click="toggle('brand','B')">Brand B</button><button @click="sortBy('price_down')">Sort</button>
      <output x-text="total"></output><div class="car-list">${brands.map((brand, index) => `<article class="car-item" data-brand="${brand}" data-model="${id}-${index}" data-price="${index + 100}" data-total="1"></article>`).join('')}</div>
    </section>`;
	const dom = new JSDOM(
		`<body x-data="{}">${section('first', ['A', 'B', 'B'])}${section('second', ['C', 'D'])}</body>`,
		{
			url: 'https://example.test/cars/',
			runScripts: 'outside-only',
			pretendToBeVisual: true,
		}
	);
	const { window } = dom;
	window.addEventListener('alpine:init', () =>
		window.Alpine.data('vehicleCatalog', () =>
			createCatalogController(
				{ autoLoad: false, syncUrl: false },
				(callback) => window.Alpine.mutateDom(callback)
			)
		)
	);
	window.eval(alpine);
	await tick();
	const first = window.document.getElementById('first'),
		second = window.document.getElementById('second');
	first.querySelector('button').click();
	await tick();
	const shown = (root) =>
		[...root.querySelectorAll('.car-item')].filter(
			(card) => card.style.display !== 'none'
		);
	assert.equal(shown(first).length, 2);
	assert.equal(shown(second).length, 2);
	assert.equal(first.querySelectorAll('.car-item').length, 3);
	assert.equal(second.querySelectorAll('.car-item').length, 2);
	assert.equal(first.querySelector('output').textContent, '2');
	assert.equal(second.querySelector('output').textContent, '2');
	second.querySelectorAll('button')[1].click();
	await tick();
	assert.equal(second.querySelector('.car-item').dataset.brand, 'D');
	assert.deepEqual(
		shown(first).map((card) => card.dataset.brand),
		['B', 'B']
	);
	assert.equal(
		window.Alpine.$data(window.document.body)._list,
		undefined,
		'catalog internals must not leak to the shared parent'
	);
	window.Alpine.destroyTree(window.document.body);
	window.close();
});
