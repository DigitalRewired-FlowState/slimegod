// One big slime in a card. It follows your pointer, jumps when it gets a new hat, and changes colour when tapped.
import * as T from 'three';
import { loadModels, makeRenderer, makeEnv, makeSlime, runWhileVisible, reduce } from './kit.js';

const GOO = ['#7be32b', '#8b3dff', '#2fb8ff', '#ff4f7d', '#ffb01f', '#36e0b0', '#ff7bd5'];
export async function startWardrobe(canvas) {
	const r = makeRenderer(canvas), s = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, .1, 40);
	s.environment = makeEnv(r);
	const l = new T.DirectionalLight('#fff', 2.2); l.position.set(-2, 4, 4); const b = new T.DirectionalLight('#ff8be0', 2); b.position.set(3, 1, -3);
	s.add(l, b, new T.HemisphereLight('#cdb8ff', '#401a70', 1));
	const models = await loadModels(), slime = makeSlime(models, GOO[0], 'crown'); s.add(slime);
	const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(10,0,30,.75)'); g.addColorStop(1, 'rgba(10,0,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
	const shade = new T.Mesh(new T.PlaneGeometry(2.7, 2.7), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = -.01; s.add(shade);
	cam.position.set(0, 1.35, 5.3); cam.lookAt(0, .72, 0);
	const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
	size(); new ResizeObserver(size).observe(canvas);
	let t = 0, jump = -9, look = 0, lookT = 0, drag = null, turn = 0, col = 0;
	addEventListener('pointermove', e => { const q = canvas.getBoundingClientRect(); lookT = Math.max(-.7, Math.min(.7, (e.clientX - q.left - q.width / 2) / innerWidth * 1.6)); if (drag) { turn += (e.clientX - drag.x) * .012; drag.x = e.clientX; drag.d += Math.abs(e.movementX || 1); } }, { passive: true });
	canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, d: 0 }; });
	addEventListener('pointerup', e => { if (drag && drag.d < 8 && e.target === canvas) { slime.userData.paint(GOO[++col % GOO.length]); jump = t; } drag = null; });
	addEventListener('pointercancel', () => { drag = null; });
	const frame = (dt) => {
		t += dt; look += (lookT - look) * Math.min(1, dt * 5); if (!drag) turn += (Math.round(turn / (Math.PI * 2)) * Math.PI * 2 - turn) * Math.min(1, dt * 1.5);
		const a = t - jump, hop = a < .62 ? Math.sin(a / .62 * Math.PI) : 0, wob = a > .62 && a < 1.5 ? Math.sin((a - .62) * 19) * .14 * (1.5 - a) : 0, br = reduce ? 0 : Math.sin(t * 2) * .02;
		slime.rotation.y = look + turn; slime.position.y = reduce ? 0 : hop * .5; const w = 1 - br - hop * .1 - wob, h = 1 + br + hop * .16 + wob; slime.scale.set(w, h, w);
		shade.scale.setScalar(1 - hop * .3); r.render(s, cam);
	};
	runWhileVisible(canvas, frame);
	return { wear: n => { slime.userData.wear(n); jump = t; }, jump: () => { jump = t; }, frame };
}
