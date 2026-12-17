import Swiper from 'swiper';
import { Navigation, Parallax, Keyboard } from 'swiper/modules';

function initBanner(root) {
	const bars = [...root.querySelectorAll('.banner-bar')];
	const toggle = root.querySelector('.banner-toggle');
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const swiper = new Swiper(root, {
		modules: [Navigation, Parallax, Keyboard],
		loop: bars.length > 1,
		speed: reduced ? 0 : 350,
		keyboard: { enabled: !!toggle, onlyInViewport: true },
		parallax: true,
		navigation: {
			nextEl: root.querySelector('.banner-button-next'),
			prevEl: root.querySelector('.banner-button-prev'),
		},
	});

	let paused = reduced && !!toggle;
	let active;
	let video;
	let elapsed = 0;
	let frame;

	function update() {
		cancelAnimationFrame(frame);
		toggle?.classList.toggle('is-paused', paused);
		toggle?.setAttribute('aria-label', paused ? 'Продолжить показ' : 'Приостановить показ');
		if (paused || document.hidden) {
			video?.pause();
			return;
		}

		const media = video;
		if (media && !media.error) {
			media.play().catch((error) => {
				if (video === media && error.name === 'NotAllowedError' && toggle) {
					paused = true;
					update();
				}
			});
		}
		if (!toggle) return;

		// Время ролика останавливается при буферизации. Для постера используем таймер картинки.
		const start = performance.now() - elapsed;
		const delay = Number(active.dataset.swiperAutoplay) || 5000;
		const bar = bars[swiper.realIndex];
		function tick(now) {
			let progress;
			if (media && !media.error) {
				progress = media.ended ? 1 : media.currentTime / (media.duration || Infinity);
			} else {
				elapsed = Math.max(0, now - start);
				progress = elapsed / delay;
			}
			bar.style.setProperty('--progress', Math.min(1, progress));
			if (progress >= 1 && !swiper.animating && !swiper.touchEventsData.isTouched) {
				swiper.slideNext();
				return;
			}
			frame = requestAnimationFrame(tick);
		}
		frame = requestAnimationFrame(tick);
	}

	function activate() {
		const slide = swiper.slides[swiper.activeIndex];
		if (active === slide) return;
		video?.pause();
		active = slide;
		video = slide.querySelector('video');
		if (video) {
			video.loop = !toggle;
			video.currentTime = 0;
		}
		elapsed = 0;
		swiper.slides.forEach((item) => { item.inert = item !== slide; });
		bars.forEach((bar, index) => {
			bar.style.setProperty('--progress', index < swiper.realIndex ? 1 : 0);
			bar.setAttribute('aria-current', String(index === swiper.realIndex));
		});
		update();
	}

	bars.forEach((bar, index) => {
		bar.addEventListener('click', () => swiper.slideToLoop(index));
	});
	toggle?.addEventListener('click', () => {
		paused = !paused;
		update();
	});
	document.addEventListener('visibilitychange', update);
	swiper.on('slideChange', activate);
	activate();
}

const header = document.querySelector('.header-wrapper.header-transparent.fixed');
if (header) {
	const setPaddingTop = () => {
		const offset = header.clientHeight + 20;
		document.querySelectorAll('.banner-slider .banner-slide-container').forEach((container) => {
			container.style.paddingTop = `${offset}px`;
		});
	};
	setPaddingTop();
	new ResizeObserver(setPaddingTop).observe(header);
}

document.querySelectorAll('.banner-slider').forEach(initBanner);
