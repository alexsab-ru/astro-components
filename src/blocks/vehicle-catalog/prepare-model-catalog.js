import { isModelVisible } from '../../js/utils/modelVisibility.js';
import {
	getModelBrandDisplayName,
	getModelBrandUrlName,
	getModelColorImage,
	getModelTitle,
} from '../../js/utils/modelFields.js';

export async function getReadyCars(legal_city_where, models) {
	const cars = [];
	models.filter(isModelVisible).forEach((model) => {
		const id = model.id;
		const modelTitle = getModelTitle(model);
		const brandDisplayName = getModelBrandDisplayName(model);
		const brandUrlName = getModelBrandUrlName(model);
		const benefit = Number(model?.benefit) || 0;

		// Если у модели нет комплектаций, создаём базовую карточку
		if (!model.complectations || model.complectations.length === 0) {
			(model.colors || []).forEach((color) => {
				cars.push({
					id,
					slug: `${brandUrlName}-${id}-${color.name.toLowerCase().replace(' / ', '-').replace(/ \//g, '-').replace(/ /g, '-')}`,
					color: color.name,
					data: {
						mark_id: brandDisplayName,
						condition: 'new',
						folder_id: model.name,
						price: 0, // или другое значение по умолчанию
						priceWithDiscount: 0,
						max_discount: benefit,
						color: color.name,
						image: getModelColorImage(color),
						engine: 'Н/Д',
						enginePower: 'Н/Д',
						drive: 'Н/Д',
						fuel: 'Н/Д',
						modification_id: 'Н/Д',
						body_type: 'Н/Д',
						complectation_name: 'Н/Д',
						breadcrumb: `${brandDisplayName} ${modelTitle}`,
						h1: `${brandDisplayName} ${modelTitle}`,
						title: `Купить ${brandDisplayName} ${modelTitle} у официального дилера в ${legal_city_where}`,
						description: `Купить автомобиль ${brandDisplayName} ${modelTitle}, цвет - ${color.name} у официального дилера в ${legal_city_where}`,
						total: 1,
					},
				});
			});
		} else {
			// Стандартная обработка при наличии комплектаций
			(model.colors || []).forEach((color) => {
				model.complectations.forEach((compl) => {
					const enginePower = compl.enginePower ?? compl.engine_power;
					cars.push({
						id,
						slug: `${brandUrlName}-${id}-${color.name.toLowerCase().replace(' ', '-')}-${String(
							compl.engine || ''
						)
							.toLowerCase()
							.replace(' ', '-')}-${String(compl.name || '')
							.toLowerCase()
							.replace(' ', '-')}`,
						color: color.name,
						data: {
							mark_id: brandDisplayName,
							condition: 'new',
							folder_id: model.name,
							price: Number(compl.price),
							priceWithDiscount: Number(compl.price),
							max_discount: benefit,
							color: color.name,
							image: getModelColorImage(color),
							engine: compl.engine,
							enginePower,
							gearboxType:
								compl.gearboxType ||
								compl.gearbox ||
								compl.transmission,
							seats: compl.seats,
							drive: compl.drive,
							fuel: compl.fuel,
							modification_id: `${compl.engine} (${enginePower} л.с.)`,
							body_type: compl.bodytype,
							complectation_name: compl.name,
							breadcrumb: `${brandDisplayName} ${modelTitle} ${compl.name}`,
							h1: `${brandDisplayName} ${modelTitle} ${compl.engine} (${enginePower} л.с.)`,
							title: `Купить ${brandDisplayName} ${modelTitle} ${compl.engine} (${enginePower} л.с.) у официального дилера в ${legal_city_where}`,
							description: `Купить автомобиль ${brandDisplayName} ${modelTitle}, комплектация - ${compl.name}, цвет - ${color.name}, двигатель - ${compl.engine} (${enginePower} л.с.) у официального дилера в ${legal_city_where}. Стоимость данного автомобиля ${brandDisplayName} ${modelTitle} – ${Number(compl.price)}`,
							total: 1,
						},
					});
				});
			});
		}
	});
	return cars;
}

export const MODEL_CATALOG_BREADCRUMB = { name: 'Каталог', href: '/catalog/' };
