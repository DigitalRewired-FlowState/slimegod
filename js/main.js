// Downloads that follow each new release, the visitor's own device first, and the scroll-linked parts of the page.
(() => {
	const $ = (s) => document.querySelector(s), root = document.documentElement;
	root.classList.add('js');
	$('#year').textContent = new Date().getFullYear();

	// ---- which device is this? ----
	const ua = navigator.userAgent || '';
	const os = /Android/i.test(ua) ? 'android' : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Windows/i.test(ua) ? 'windows' : 'other';
	if (os === 'android' || os === 'ios') root.classList.add('phone');
	const cards = $('#dlCards'), hero = $('#heroDl'), note = $('#heroNote'), apk = $('#apkBtn'), pc = $('#pcBtn');
	let pcReady = false, version = '0.27';

	function arrange() {
		const mine = os === 'windows' ? 'windows' : 'android';
		const card = cards.querySelector(`[data-os="${mine}"]`);
		if (cards.firstElementChild !== card) cards.prepend(card);
		cards.querySelectorAll('article').forEach(a => a.classList.toggle('main', a === card));
		cards.querySelector('[data-os="windows"]').classList.toggle('soon', !pcReady);
		$('#appleNote').hidden = os === 'android' || os === 'windows';
		if (os === 'android') { hero.textContent = 'Download for Android'; hero.href = apk.href; note.textContent = `Free to download. Version ${version}`; }
		else if (os === 'windows' && pcReady) { hero.textContent = 'Download for PC'; hero.href = pc.href; note.textContent = 'Free to download'; }
		else if (os === 'windows') { hero.textContent = 'Play it on Android'; hero.href = '#download'; note.textContent = 'The PC version is coming soon'; }
		else if (os === 'ios') { hero.textContent = 'See downloads'; hero.href = '#download'; note.textContent = 'On Android now. Not on iPhone yet'; }
		else { hero.textContent = 'See downloads'; hero.href = '#download'; note.textContent = pcReady ? 'For Android and PC' : 'On Android now, PC coming soon'; }
	}
	arrange();

	// ---- the newest release, straight from where the game is published ----
	const REPO = 'DigitalRewired-FlowState/slimegod-releases', KEY = 'slimegod-releases';
	const own = (u) => typeof u === 'string' && u.startsWith(`https://github.com/${REPO}/releases/download/`);
	const mb = (n) => Math.round(n / 1e6) + ' MB';
	function apply(list) {
		const live = list.filter(r => !r.draft && !r.prerelease);
		const find = (re) => { for (const r of live) { const a = r.assets.find(x => re.test(x.name) && own(x.browser_download_url)); if (a) return { r, a, v: a.name.match(re)[1] }; } };
		const android = find(/^SlimeGod-(\d[\w.]*)\.apk$/i), win = find(/^SlimeGod-PC-(\d[\w.]*?)\.(?:exe|zip)$/i);
		if (android) {
			version = android.v; apk.href = android.a.browser_download_url;
			$('#apkMeta').textContent = `Version ${android.v}, ${mb(android.a.size)}. Android 7.1 or newer.`;
			const items = (android.r.body || '').split('\n').map(l => l.match(/^\s*[-*•]\s+(.+)/)?.[1]?.replace(/[*_`]/g, '').trim()).filter(Boolean).slice(0, 12);
			if (items.length) { $('#newsList').replaceChildren(...items.map(t => Object.assign(document.createElement('li'), { textContent: t }))); $('#newsVer').textContent = android.v; }
			else if (android.v !== $('#newsVer').textContent) $('#news').hidden = true;
		}
		if (win) {
			pcReady = true; pc.href = win.a.browser_download_url; pc.hidden = false;
			$('#pcMeta').textContent = `Version ${win.v}, ${mb(win.a.size)}. For Windows.`;
		}
		arrange();
	}
	const slim = (l) => l.map(r => ({ draft: r.draft, prerelease: r.prerelease, body: r.body, assets: (r.assets || []).map(a => ({ name: a.name, size: a.size, browser_download_url: a.browser_download_url })) }));
	(async () => {
		try {
			const c = JSON.parse(sessionStorage.getItem(KEY) || 'null');
			if (c && Date.now() - c.t < 6e5) return apply(c.l);
		} catch { /* a full or blocked store only means we ask again */ }
		try {
			const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, { headers: { Accept: 'application/vnd.github+json' } });
			if (!r.ok) return; // the links already in the page still work
			const l = slim(await r.json());
			apply(l);
			try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), l })); } catch { /* same */ }
		} catch { /* offline or blocked: keep the links already in the page */ }
	})();

	// ---- scrolling: the bar at the top, and the God Tree filling up as you climb ----
	const nav = $('#nav'), tree = $('#treeList'), steps = [...tree.children];
	let queued = false;
	function onScroll() {
		queued = false;
		nav.classList.toggle('on', scrollY > innerHeight * .55);
		const b = tree.getBoundingClientRect(), line = innerHeight * .62;
		tree.style.setProperty('--p', Math.max(0, Math.min(1, (line - b.top - 20) / (b.height - 80))).toFixed(4));
		for (const s of steps) { const r = s.getBoundingClientRect(); s.classList.toggle('lit', r.top + r.height / 2 < line + 10); }
	}
	addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
	addEventListener('resize', onScroll);
	onScroll();

	new IntersectionObserver((l, o) => l.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.disconnect(); } }), { threshold: .25 }).observe($('#fan'));
})();
