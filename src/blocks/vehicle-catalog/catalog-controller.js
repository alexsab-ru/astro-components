import { createFocusTrap } from 'focus-trap';
import { declOfNums } from '../../js/utils/numbers.format.js';
import {
	CATALOG_FACETS,
	CATALOG_CONDITIONS,
	CATALOG_RANGES,
	CATALOG_SORTS,
	catalogRecord,
	catalogValue,
	createCatalogState,
	parseCatalogQuery,
	catalogQuery,
	catalogFacetOptions,
	catalogBounds,
	catalogNumber,
	catalogFilterValue,
	reconcileCatalogModels,
	qualifyCatalogModels,
	selectCatalog,
} from './catalog.js';

/** One scope for cards, filters, history, pagination and the mobile drawer. */
export function createCatalogController(
	config = {},
	mutate = (callback) => callback()
) {
	const pageSize = Number(config.pageSize) > 0 ? Number(config.pageSize) : 8;
	const controller = {
		state: createCatalogState(),
		options: CATALOG_SORTS,
		filtersOpen: false,
		mobile: false,
		total: 0,
		loadedCount: 0,
		hasMore: false,
		loading: false,
		limit: pageSize,
		searches: {},
		revision: 0,
		// Alpine assigns undeclared keys to an outer scope; keep every instance field here.
		_root: null,
		_list: null,
		_window: null,
		_popstate: null,
		_resize: null,
		_keydown: null,
		_trigger: null,
		_nodes: [],
		_records: [],
		_results: [],
		_observer: null,
		_trap: null,
		_ownsLock: false,
		_frame: null,
		_destroyed: false,
		_revealPending: false,
		get current() {
			return this.state.sort;
		},
		get value() {
			return (
				this.options.find((o) => o.id === this.current)?.title ||
				'По актуальности'
			);
		},
		get activeCount() {
			return this.chips().length;
		},
		catalogNoun: declOfNums,
		declOfNums,
		init() {
			this._root = this.$el;
			this._root.setAttribute('data-vehicle-catalog', '');
			this._window = this._root.ownerDocument.defaultView;
			this._nodes = [
				...this._root.querySelectorAll('.car-list .car-item'),
			].filter(
				(node) => node.closest('[data-vehicle-catalog]') === this._root
			);
			this._records = this._nodes.map((node, index) =>
				catalogRecord(node.dataset, index)
			);
			this._list = this._root.querySelector('.car-list');
			this.mobile = this._window.innerWidth < 1024;
			if (config.syncUrl !== false)
				this.state = parseCatalogQuery(
					this._window.location.search,
					config.queryPrefix || ''
				);
			if (config.qualifiedModels === true)
				qualifyCatalogModels(this._records, this.state);
			this._popstate = () => {
				this.state = parseCatalogQuery(
					this._window.location.search,
					config.queryPrefix || ''
				);
				if (config.qualifiedModels === true)
					qualifyCatalogModels(this._records, this.state);
				this.limit = pageSize;
				this.refresh(false);
			};
			this._resize = () => {
				this.mobile = this._window.innerWidth < 1024;
				if (!this.mobile) this.closeFilters(false);
			};
			this._keydown = (event) => {
				if (event.key === 'Escape' && this.filtersOpen) {
					event.preventDefault();
					this.closeFilters();
				}
			};
			if (config.syncUrl !== false)
				this._window.addEventListener('popstate', this._popstate);
			this._window.addEventListener('resize', this._resize);
			this._root.addEventListener('keydown', this._keydown);
			this.refresh(false);
		},
		facet(key, qualified = config.qualifiedModels === true) {
			this.revision;
			const search = catalogValue(this.searches[key] || '');
			return catalogFacetOptions(
				this._records,
				this.state,
				key,
				qualified
			).filter(
				(option) =>
					!search || catalogValue(option.label).includes(search)
			);
		},
		selected(key, value) {
			return this.state.filters[key]?.includes(
				catalogFilterValue(key, value)
			);
		},
		fieldExists(key) {
			return this._records.some((r) => r.facets[key]);
		},
		rangeExists(key) {
			return this._records.some((r) => r.numbers[key] !== null);
		},
		bounds(key) {
			this.revision;
			return catalogBounds(this._records, this.state, key);
		},
		toggle(key, value) {
			value = catalogFilterValue(key, value);
			if (!value || !this.state.filters[key]) return;
			const selected = this.state.filters[key];
			this.state.filters[key] = selected.includes(value)
				? selected.filter((v) => v !== value)
				: [...selected, value];
			if (key === 'brand')
				reconcileCatalogModels(this._records, this.state);
			this.changed();
		},
		setSingle(key, value) {
			this.state.filters[key] = value
				? [catalogFilterValue(key, value)]
				: [];
			this.changed();
		},
		setRange(key, value) {
			if (!(key in this.state.ranges)) return;
			const number = catalogNumber(value);
			this.state.ranges[key] = number === null ? '' : String(number);
			this.changed();
		},
		changed(revealResults = true) {
			this.limit = pageSize;
			this.refresh(true);
			if (revealResults) this.scheduleAppliedReveal();
		},
		scheduleAppliedReveal() {
			const reveal = () => this.revealAppliedFilters();
			if (this.$nextTick) this.$nextTick(reveal);
			else queueMicrotask(reveal);
		},
		revealAppliedFilters() {
			if (
				this._destroyed ||
				!this.activeCount ||
				this._results.length > pageSize
			) {
				this._revealPending = false;
				return;
			}
			if (this.filtersOpen) {
				this._revealPending = true;
				return;
			}
			this._revealPending = false;
			const applied = this._root.querySelector('[data-catalog-applied]');
			if (!applied || !applied.getClientRects().length) return;
			const header =
				this._root.ownerDocument.querySelector('.header-wrapper');
			const offset =
				Math.max(0, header?.getBoundingClientRect().bottom || 0) + 16;
			const top = applied.getBoundingClientRect().top;
			if (top < offset)
				this._window.scrollTo({
					top: Math.max(0, this._window.scrollY + top - offset),
					behavior: 'auto',
				});
		},
		sortBy(value) {
			if (
				!this.options.some((o) => o.id === value) &&
				value !== 'default'
			)
				return;
			this.state.sort = value;
			this.changed(false);
		},
		clearFilters() {
			const sort = this.state.sort;
			this.state = createCatalogState();
			this.state.sort = sort;
			this.searches = {};
			this.changed();
		},
		removeChip(chip) {
			if (chip.range) this.state.ranges[chip.key] = '';
			else
				this.state.filters[chip.key] = this.state.filters[
					chip.key
				].filter((v) => v !== chip.value);
			if (chip.key === 'brand')
				reconcileCatalogModels(this._records, this.state);
			this.changed();
		},
		chips() {
			const chips = [];
			for (const { key, label } of CATALOG_FACETS)
				for (const value of this.state.filters[key]) {
					const option = catalogFacetOptions(
						this._records,
						this.state,
						key,
						value.includes('::')
					).find((o) => o.value === value);
					const fallbackLabel = key === 'condition'
						? CATALOG_CONDITIONS.find((item) => item.value === value)?.label
						: '';
					chips.push({
						id: `${key}:${value}`,
						key,
						value,
						label: `${label}: ${option?.label || fallbackLabel || value}`,
					});
				}
			for (const range of CATALOG_RANGES)
				for (const [key, caption] of [
					[range.min, 'от'],
					[range.max, 'до'],
				]) {
					if (this.state.ranges[key] !== '')
						chips.push({
							id: key,
							key,
							range: true,
							label: `${range.label}: ${caption} ${this.state.ranges[key]}`,
						});
				}
			return chips;
		},
		refresh(writeUrl = false) {
			if (this._destroyed) return;
			const result = selectCatalog(this._records, this.state);
			this._results = result.records;
			this.total = result.total;
			this.loadedCount = Math.min(this.limit, result.records.length);
			this.hasMore = this.loadedCount < result.records.length;
			const matched = new Set(result.records.map((r) => r.index));
			const shown = new Set(
				result.records.slice(0, this.limit).map((r) => r.index)
			);
			mutate(() => {
				this._nodes.forEach((node, index) => {
					node.dataset.filterHidden = matched.has(index)
						? 'false'
						: 'true';
					node.style.display = shown.has(index) ? '' : 'none';
					if (matched.has(index) && !shown.has(index))
						node.setAttribute('data-lazy-hidden', 'true');
					else node.removeAttribute('data-lazy-hidden');
				});
				if (this._list)
					[
						...result.records,
						...this._records.filter((r) => !matched.has(r.index)),
					].forEach((record, index) => {
						const node = this._nodes[record.index];
						if (this._list.children[index] !== node)
							this._list.insertBefore(
								node,
								this._list.children[index] || null
							);
					});
				this._root
					.querySelectorAll('[data-filter-type]')
					.forEach((element) => {
						const input = element.querySelector(
							'input[type="checkbox"]'
						);
						const key = element.dataset.filterType;
						if (input && this.state.filters[key])
							input.checked = this.selected(key, input.value);
					});
			});
			this.revision++;
			if (writeUrl && config.syncUrl !== false) {
				const url = catalogQuery(
					this._window.location.href,
					this.state,
					config.queryPrefix || ''
				);
				if (url.href !== this._window.location.href)
					this._window.history.pushState({}, '', url);
			}
			this.updateFilterVisibility();
			this.observeMore();
		},
		loadMore() {
			if (!this.hasMore || this._window.__isAnchorScrolling) return;
			this.limit += pageSize;
			this.refresh(false);
		},
		observeMore() {
			this._observer?.disconnect();
			if (this._frame !== null)
				this._window.cancelAnimationFrame(this._frame);
			if (
				!this.hasMore ||
				!this._window.IntersectionObserver ||
				config.autoLoad === false
			)
				return;
			this._frame = this._window.requestAnimationFrame(() => {
				if (this._destroyed || !this.hasMore) return;
				const last =
					this._nodes[this._results[this.loadedCount - 1]?.index];
				if (!last) return;
				this._observer = new this._window.IntersectionObserver(
					(entries) => {
						if (
							entries.some((e) => e.isIntersecting) &&
							!this._window.__isAnchorScrolling
						)
							this.loadMore();
					},
					{ rootMargin: '200px', threshold: 0.1 }
				);
				this._observer.observe(last);
			});
		},
		openFilters(trigger) {
			this._trigger = trigger || null;
			this.filtersOpen = true;
			const activate = () => {
				if (!this.mobile || !this.filtersOpen || this._destroyed)
					return;
				const panel = this._root.querySelector(
					'[data-catalog-filter-panel]'
				);
				if (!panel) return;
				this._ownsLock =
					!this._root.ownerDocument.body.classList.contains(
						'overflow-hidden'
					);
				this._root.ownerDocument.body.classList.add('overflow-hidden');
				this._trap = createFocusTrap(panel, {
					document: this._root.ownerDocument,
					escapeDeactivates: false,
					delayInitialFocus: false,
					allowOutsideClick: true,
					fallbackFocus: panel,
					initialFocus:
						panel.querySelector('[data-catalog-filter-close]') ||
						panel,
				});
				this._trap.activate();
			};
			if (this.$nextTick) this.$nextTick(activate);
			else queueMicrotask(activate);
		},
		closeFilters(returnFocus = true) {
			this.filtersOpen = false;
			this._trap?.deactivate({ returnFocus: false });
			this._trap = null;
			if (returnFocus) this._trigger?.focus({ preventScroll: true });
			this._trigger = null;
			if (this._ownsLock)
				this._root.ownerDocument.body.classList.remove(
					'overflow-hidden'
				);
			this._ownsLock = false;
			if (this._revealPending) this.scheduleAppliedReveal();
		},
		destroy() {
			this._destroyed = true;
			this._observer?.disconnect();
			if (this._frame !== null)
				this._window.cancelAnimationFrame(this._frame);
			this._window.removeEventListener('popstate', this._popstate);
			this._window.removeEventListener('resize', this._resize);
			this._root.removeEventListener('keydown', this._keydown);
			this.closeFilters(false);
		},
		toggleFilter(type, value) {
			const key = CATALOG_FACETS.find((f) => f.legacy === type)?.key;
			if (key) this.toggle(key, value);
		},
		filteredCars() {
			this.changed();
		},
		updateFilterVisibility() {
			this._root
				.querySelectorAll('[data-filter-type]')
				.forEach((element) => {
					const input = element.querySelector(
							'input[type="checkbox"]'
						),
						key = element.dataset.filterType;
					if (!input || !this.state.filters[key]) return;
					const option = this.facet(key, false).find(
						(item) =>
							item.value === catalogFilterValue(key, input.value)
					);
					element.style.display =
						key === 'brand' ||
						option?.count ||
						this.selected(key, input.value)
							? ''
							: 'none';
				});
		},
	};
	for (const { key, legacy } of CATALOG_FACETS)
		Object.defineProperty(controller, `selected${legacy}`, {
			get() {
				return this.state.filters[key];
			},
			set(value) {
				this.state.filters[key] = value.map((v) =>
					catalogFilterValue(key, v)
				);
			},
			enumerable: true,
		});
	return controller;
}
