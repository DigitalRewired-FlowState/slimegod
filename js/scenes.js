// Starts the two live 3D scenes. If a device can't run them, the page still works with its pictures and buttons.
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', String(b === on)));

(async () => {
	const buttons = $$('.powers button');
	try {
		const { startPlanet } = await import('./planet.js');
		const planet = await startPlanet($('#planet'), { top: () => { const c = $('.hero-copy'); return c.offsetTop + c.offsetHeight; }, count: (k, n) => { const b = $(`.powers [data-power=${k}] b`); b.textContent = n; } });
		buttons.forEach(b => b.addEventListener('click', () => { press(buttons, b); planet.cast(b.dataset.power); }));
		window.slimePlanet = planet;
	} catch (e) {
		console.warn('The 3D planet could not start:', e);
		$('.hero').classList.add('flat'); $('.powers').remove(); $('.hint').remove();
	}
})();

const NAMES = ['Common', 'Rare', 'Epic', 'Legendary', 'Mythic', 'Godly'];
const card = $('#card3d'), hats = $$('#hatPick button'), rare = $$('#rarePick button');
rare.forEach(b => b.addEventListener('click', () => {
	press(rare, b); const i = +b.dataset.r;
	card.style.setProperty('--r', b.style.getPropertyValue('--r')); $('#cardName').textContent = NAMES[i]; $('#cardStars').textContent = '★'.repeat(i + 1);
	card.dispatchEvent(new Event('jump'));
}));
// the wardrobe loads only when you get near it
new IntersectionObserver(async ([e], o) => {
	if (!e.isIntersecting) return; o.disconnect();
	try {
		const { startWardrobe } = await import('./wardrobe.js');
		const w = await startWardrobe($('#wardrobe'));
		hats.forEach(b => b.addEventListener('click', () => { press(hats, b); w.wear(b.dataset.hat); }));
		card.addEventListener('jump', w.jump);
		window.slimeWardrobe = w;
	} catch (err) { console.warn('The 3D slime could not start:', err); $('#wardrobe').outerHTML = '<img src="assets/s-godly.webp" alt="A slime wearing a crown">'; }
}, { rootMargin: '500px' }).observe(card);
