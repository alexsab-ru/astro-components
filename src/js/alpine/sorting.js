import Alpine from 'alpinejs';
import { createCatalogController } from '@/blocks/vehicle-catalog/catalog-controller.js';

export function sorting() {
	const factory = (config) =>
		createCatalogController(config, Alpine.mutateDom);
	Alpine.data('vehicleCatalog', factory);
	Alpine.data('sorting', factory);
}
