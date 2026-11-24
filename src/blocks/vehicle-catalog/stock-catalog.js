/** Preserve collection identity and links when new and used feeds share an ID. */
export function combineStockCatalog(
	cars = [],
	{
		collection = 'cars',
		path = '/cars/',
		includeUsed = false,
		usedCars = [],
	} = {}
) {
	const result = cars.map((car) => ({
		...car,
		collection: car.collection || collection,
	}));
	if (includeUsed) {
		const existing = new Set(
			result.map((car) => `${car.collection}:${car.id}`)
		);
		for (const car of usedCars) {
			const key = `used_cars:${car.id}`;
			if (!existing.has(key)) {
				result.push({ ...car, collection: 'used_cars' });
				existing.add(key);
			}
		}
	}
	return result.map((car) => ({
		...car,
		catalogPath:
			car.catalogPath ||
			(includeUsed && car.collection === 'used_cars'
				? '/used_cars/'
				: path),
	}));
}
