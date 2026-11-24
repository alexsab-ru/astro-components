import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { createCatalogController } from './catalog-controller.js';

function setup(config = {}) {
	const dom = new JSDOM(
		`<div id="first"><div class="car-list">${['A', 'B', 'A', 'C'].map((brand, i) => `<div class="car-item" data-brand="${brand}" data-model="M${i}" data-price="${100 + i}" data-total="1" data-order="${i}"></div>`).join('')}</div></div><div id="second"><div class="car-list"><div class="car-item" data-brand="B" data-model="Other" data-price="1" data-total="2"></div></div></div>`,
		{
			url: 'https://example.test/cars/?utm_source=fixture',
			pretendToBeVisual: true,
		}
	);
	const make = (id, options = {}) => {
		const vm = createCatalogController({
			autoLoad: false,
			syncUrl: false,
			...config,
			...options,
		});
		vm.$el = dom.window.document.getElementById(id);
		vm.init();
		return vm;
	};
	return { dom, make };
}

test('two instances isolate cards, controls, filtering, totals and pagination', () => {
	const { dom, make } = setup({ pageSize: 2 }),
		a = make('first'),
		b = make('second');
	assert.equal(a.total, 4);
	assert.equal(a.loadedCount, 2);
	assert.equal(a.hasMore, true);
	assert.equal(b.total, 2);
	a.toggle('brand', 'A');
	assert.equal(a.total, 2);
	assert.equal(b.total, 2);
	assert.equal(b._nodes[0].style.display, '');
	assert.equal(a._nodes[1].style.display, 'none');
	a.clearFilters();
	a.loadMore();
	assert.equal(a.loadedCount, 4);
	assert.equal(a.hasMore, false);
	a.sortBy('price_down');
	assert.equal(a._list.firstElementChild.dataset.brand, 'C');
	assert.equal(b._list.firstElementChild.dataset.model, 'Other');
	a.destroy();
	b.destroy();
	dom.window.close();
});

test('one action makes one history entry; browser Back restores filters and sorting without writing history', () => {
	const { dom, make } = setup(),
		vm = make('first', { syncUrl: true });
	const length = dom.window.history.length;
	vm.toggle('brand', 'a');
	assert.equal(dom.window.history.length, length + 1);
	assert.equal(
		new URL(dom.window.location.href).searchParams.get('utm_source'),
		'fixture'
	);
	dom.window.history.replaceState(
		{},
		'',
		'/cars/?utm_source=fixture&brand=b&sort_by=price_down'
	);
	const before = dom.window.history.length;
	dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
	assert.deepEqual(vm.state.filters.brand, ['b']);
	assert.equal(vm.current, 'price_down');
	assert.equal(vm.total, 1);
	assert.equal(dom.window.history.length, before);
	vm.destroy();
	dom.window.history.replaceState({}, '', '/cars/?brand=c');
	dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
	assert.deepEqual(vm.state.filters.brand, ['b']);
	dom.window.close();
});

test('legacy filter API delegates to shared state and keeps selected arrays usable', () => {
	const { dom, make } = setup(),
		vm = make('first');
	vm.toggleFilter('Brands', 'A');
	assert.deepEqual(vm.selectedBrands, ['a']);
	assert.equal(vm.total, 2);
	vm.selectedBrands = ['B'];
	vm.filteredCars();
	assert.equal(vm.total, 1);
	vm.clearFilters();
	assert.deepEqual(vm.selectedBrands, []);
	vm.destroy();
	dom.window.close();
});

test('expanded model controls reflect legacy model URLs and browser history', () => {
	const { dom, make } = setup();
	dom.window.history.replaceState({}, '', '/cars/?model=m1');
	const vm = make('first', { syncUrl: true, qualifiedModels: true });
	assert.equal(vm.selected('model', 'b::m1'), true);
	assert.equal(vm.total, 1);
	vm.toggle('model', 'b::m1');
	assert.equal(vm.total, 4);
	dom.window.history.replaceState({}, '', '/cars/?model=m2');
	dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
	assert.equal(vm.selected('model', 'a::m2'), true);
	assert.equal(vm.total, 1);
	vm.destroy();
	dom.window.close();
});
