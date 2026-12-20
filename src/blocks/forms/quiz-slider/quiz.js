import Swiper from 'swiper';

function updateSelection(form) {
	const model = form.querySelector('.quiz-card input[name=model]:checked');
	if (!model) return;
	const palette = form.querySelector('[data-colors]');
	if (palette) {
		const index = [...form.querySelectorAll('.quiz-card input[name=model]')].indexOf(model);
		if (palette.dataset.modelIndex !== String(index)) {
			const template = palette.querySelectorAll('template[data-palette]')[index];
			palette.querySelector('.fields').replaceChildren(template.content.cloneNode(true));
			palette.querySelector('.quiz-color-model').textContent = model.value;
			palette.querySelector('.slide-next').disabled = true;
			palette.dataset.modelIndex = String(index);
		}
	}
	const color = palette?.querySelector('input:checked');
	const photo = color?.closest('.quiz-card').querySelector('img') ?? model.closest('.quiz-card').querySelector('img');
	form.querySelectorAll('.quiz-selection').forEach((figure) => {
		const image = figure.querySelector('img');
		image.hidden = !photo;
		if (photo) image.src = photo.src;
		figure.querySelector('figcaption').textContent = [model.value, color?.value].filter(Boolean).join(' · ');
	});
}

document.querySelectorAll('.quiz-slider').forEach((form) => {
	const direct = form.hasAttribute('data-direct');
	if (direct) {
		// Приёмщик ожидает одно значение для каждого имени поля.
		form.addEventListener('formdata', ({ formData }) => {
			for (const input of form.querySelectorAll('.fields input[type=checkbox]:checked')) {
				const values = formData.getAll(input.name);
				if (values.length > 1) formData.set(input.name, values.join(', '));
			}
		});
	}
	const slider = new Swiper(form, {
		speed: direct ? 320 : 1400,
		allowTouchMove: false,
		autoHeight: true,
		on: {
			slideChange(swiper) {
				swiper.slides.forEach((slide, i) => {
					slide.inert = i !== swiper.activeIndex;
				});
				if (direct && form.getBoundingClientRect().top < 0) {
					form.scrollIntoView({ block: 'start', behavior: 'instant' });
				}
			},
		},
	});
	form.style.opacity = 1;
	form.parentElement.querySelector('.spinner')?.remove();
	form.querySelector('.start-quiz')?.addEventListener('click', () => slider.slideNext());
	slider.slides.forEach((slide, i) => {
		slide.inert = i !== slider.activeIndex;
		slide.querySelector('.slide-prev')?.addEventListener('click', () => slider.slidePrev());
		const next = slide.querySelector('.slide-next');
		if (!next) return;
		const sync = () => {
			next.disabled = !slide.querySelector('.fields input:checked');
		};
		sync();
		next.addEventListener('click', () => slider.slideNext());
		slide.addEventListener('change', sync);
		// Повторный выбор после «Назад» не вызывает change у radio.
		slide.addEventListener('click', ({ target }) => {
			if (target.type !== 'radio' || !target.checked) return;
			if (direct && ['model', 'color'].includes(target.name)) updateSelection(form);
			slider.slideNext();
		});
	});
});
