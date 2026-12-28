// The planet in the hero. Drag to spin it, pick a power, tap the ground to use it.
import * as T from 'three';
import { loadModels, makeRenderer, makeEnv, gooMaterial, eyeMaterial, coreMaterial, makeSlime, runWhileVisible, reduce, small } from './kit.js';

const R = 2, UP = new T.Vector3(0, 1, 0), rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const GOO = ['#7be32b', '#7be32b', '#ff4056', '#2fb8ff', '#ff7bd5', '#ffb01f', '#8b3dff', '#36e0b0'];
const MAX = small ? 26 : 44, TREES = small ? 90 : 130, MORE = 40;

// ---- smooth noise for hills, seas and the patches of colour ----
const hash = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
function noise(x, y, z) {
	const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), m = (a, b, t) => a + (b - a) * t;
	return m(m(m(hash(i, j, k), hash(i + 1, j, k), u), m(hash(i, j + 1, k), hash(i + 1, j + 1, k), u), v), m(m(hash(i, j, k + 1), hash(i + 1, j, k + 1), u), m(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), u), v), w);
}
const fbm = (d, s, o) => noise(d.x * s + o, d.y * s + o, d.z * s + o) * .6 + noise(d.x * s * 2 + o, d.y * s * 2 + o, d.z * s * 2 + o) * .28 + noise(d.x * s * 4 + o, d.y * s * 4 + o, d.z * s * 4 + o) * .12;
const land = d => { const h = fbm(d, 1.7, 11.3) + Math.max(0, d.y - .8) * .6; return Math.min(.075, (h - .43) * .42); };
const ground = d => R * (1 + Math.max(-.03, land(d)));
const isLand = d => land(d) > .01;

export async function startPlanet(canvas, ui) {
	const renderer = makeRenderer(canvas, !small);
	const scene = new T.Scene();
	scene.environment = makeEnv(renderer);
	const cam = new T.PerspectiveCamera(30, 1, .1, 60);
	const sun = new T.DirectionalLight('#fff3e0', 2.6);
	sun.position.set(-3.5, 5, 4.5);
	if (!small) { sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3.2, right: 3.2, top: 3.4, bottom: -3, near: 1, far: 14 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .02; }
	const back = new T.DirectionalLight('#d05bff', 2.2); back.position.set(4, -1, -3);
	scene.add(sun, back, new T.HemisphereLight('#bfa8ff', '#3a1570', .75));

	const world = new T.Group(), spin = new T.Group();
	world.rotation.x = .3; world.add(spin); scene.add(world);

	// ---- ground ----
	{
		const g = new T.IcosahedronGeometry(1, small ? 30 : 44), p = g.attributes.position, col = new Float32Array(p.count * 3), d = new T.Vector3(), c = new T.Color(), n = new Float32Array(p.count * 3);
		const deep = new T.Color('#1d7a22'), grass = new T.Color('#5fd02c'), sunny = new T.Color('#c9e52f'), pink = new T.Color('#e84a9a'), sand = new T.Color('#f0d47a'), e = .015, a = new T.Vector3(), b = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3();
		for (let i = 0; i < p.count; i++) {
			d.fromBufferAttribute(p, i).normalize();
			const h = land(d), t = fbm(d, 2.6, 40.7), q = fbm(d, 1.9, 77.1), r = ground(d);
			c.copy(deep).lerp(grass, T.MathUtils.smoothstep(t, .3, .5)).lerp(sunny, T.MathUtils.smoothstep(t, .52, .66));
			c.lerp(pink, T.MathUtils.smoothstep(q, .57, .62)); c.lerp(sand, 1 - T.MathUtils.smoothstep(h, .004, .016));
			c.toArray(col, i * 3); p.setXYZ(i, d.x * r, d.y * r, d.z * r);
			a.set(d.y, d.z, d.x).cross(d).normalize(); b.crossVectors(d, a);
			A.copy(d).addScaledVector(a, e).normalize(); A.multiplyScalar(ground(A)); B.copy(d).addScaledVector(b, e).normalize(); B.multiplyScalar(ground(B));
			d.multiplyScalar(r); A.sub(d); B.sub(d); A.cross(B).normalize().toArray(n, i * 3);
		}
		g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('normal', new T.BufferAttribute(n, 3));
		const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: .78, envMapIntensity: .45 })); m.receiveShadow = true; spin.add(m);
		const sea = new T.Mesh(new T.SphereGeometry(R * 1.001, 72, 48), new T.MeshPhysicalMaterial({ color: '#12a6d8', roughness: .12, clearcoat: 1, transparent: true, opacity: .84, envMapIntensity: .8 })); sea.receiveShadow = true; spin.add(sea);
		// thin air: a glow that hugs the edge
		scene.add(new T.Mesh(new T.SphereGeometry(R * 1.17, 64, 48), new T.ShaderMaterial({
			transparent: true, depthWrite: false, side: T.BackSide, blending: T.AdditiveBlending,
			vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
			fragmentShader: 'varying vec3 n,v;void main(){float f=max(0.,-dot(normalize(n),normalize(v)));float a=pow(smoothstep(0.,.56,f),2.4);gl_FragColor=vec4(mix(vec3(.42,.2,1.),vec3(.95,.5,1.),a),a*.85);}',
		})));
	}

	// ---- instancing helpers ----
	const M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), S = new T.Vector3(), P = new T.Vector3(), C = new T.Color(), HIDE = new T.Matrix4().makeScale(0, 0, 0);
	const place = (d, r, yaw, sx, sy = sx) => { Q.setFromUnitVectors(UP, d).multiply(Q2.setFromAxisAngle(UP, yaw)); return M.compose(P.copy(d).multiplyScalar(r), Q, S.set(sx, sy, sx)); };
	const inst = (geo, mat, n, shadow) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = !!shadow; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); spin.add(m); return m; };
	const dirs = (minY = -.8) => { const d = new T.Vector3(); for (let k = 0; k < 60; k++) { d.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)); if (d.lengthSq() > 1 || d.lengthSq() < .05) continue; d.normalize(); if (d.y > .9 || d.y < minY || !isLand(d)) continue; return d; } return d.set(0, 0, 1); };

	// ---- plants ----
	const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const a = new Float32Array(g.attributes.position.count * 3); C.set(c); for (let i = 0; i < a.length; i += 3) C.toArray(a, i); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
	const join = (gs) => { const g = new T.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = gs.reduce((s, x) => s + x.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; for (const x of gs) { a.set(x.attributes[k].array, o); o += x.attributes[k].array.length; } g.setAttribute(k, new T.BufferAttribute(a, 3)); } return g; };
	const trunk = () => paint(new T.CylinderGeometry(.035, .06, .42, 6).translate(0, .16, 0), '#7a4a2c');
	const kinds = [
		join([trunk(), paint(new T.IcosahedronGeometry(.23, 1).translate(0, .5, 0), '#3fae2e'), paint(new T.IcosahedronGeometry(.17, 1).translate(.14, .4, .06), '#2f8f2a'), paint(new T.IcosahedronGeometry(.15, 1).translate(-.13, .42, -.05), '#58c63a')]),
		join([trunk(), paint(new T.ConeGeometry(.25, .36, 7).translate(0, .42, 0), '#1f8a46'), paint(new T.ConeGeometry(.19, .32, 7).translate(0, .62, 0), '#2aa655'), paint(new T.ConeGeometry(.12, .26, 7).translate(0, .82, 0), '#45c76b')]),
		join([trunk(), paint(new T.IcosahedronGeometry(.24, 1).translate(0, .52, 0), '#c05bff'), paint(new T.IcosahedronGeometry(.17, 1).translate(.13, .42, .08), '#9a3be8')]),
	];
	const trees = kinds.map(k => inst(k, new T.MeshStandardMaterial({ vertexColors: true, roughness: .7, flatShading: true, envMapIntensity: .5 }), TREES / 3 + MORE | 0, true));
	const plants = []; let nextPlant = 0;
	const counts = [0, 0, 0];
	function plant(d, now, grow) {
		const k = nextPlant++ % 3, m = trees[k], i = counts[k]++ % m.count, o = { m, i, d: d.clone(), yaw: rnd(6.3), s: rnd(.36, .6), t: grow ? now : -9 };
		const old = plants.findIndex(p => p.m === m && p.i === i); if (old >= 0) plants.splice(old, 1);
		plants.push(o); if (!grow) { m.setMatrixAt(i, place(o.d, ground(o.d) - .01, o.yaw, o.s)); }
		return o;
	}
	for (let i = 0; i < TREES; i++) plant(dirs(), 0, false);
	trees.forEach(t => t.instanceMatrix.needsUpdate = true);

	// ---- glows, sparks and shock rings ----
	const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
	const N = 420, pp = new Float32Array(N * 3), pc = new Float32Array(N * 3), pv = Array.from({ length: N }, () => ({ v: new T.Vector3(), life: 0, max: 1, c: new T.Color(), g: 0 })); let pi = 0;
	const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3));
	const sparks = new T.Points(pg, new T.PointsMaterial({ size: .15, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); sparks.frustumCulled = false; spin.add(sparks);
	const spark = (at, v, c, life, g = 0) => { const i = pi++ % N, p = pv[i]; at.toArray(pp, i * 3); p.v.copy(v); p.c.set(c); p.life = p.max = life; p.g = g; };
	const burst = (d, r, cols, n, sp) => { const at = d.clone().multiplyScalar(r), v = new T.Vector3(); for (let i = 0; i < n; i++) { v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().addScaledVector(d, .9).multiplyScalar(rnd(.3, 1) * sp); spark(at, v, cols[i % cols.length], rnd(.4, 1), 1.6); } };
	const rings = Array.from({ length: 5 }, () => { const m = new T.Mesh(new T.RingGeometry(.93, 1, 56), new T.MeshBasicMaterial({ transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending })); m.userData.t = 9; spin.add(m); return m; }); let ri = 0;
	const ring = (d, r, c, size, now) => { const m = rings[ri++ % rings.length]; m.material.color.set(c); m.position.copy(d).multiplyScalar(r + .04); m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d); m.userData = { t: now, size }; };

	// ---- stars, a belt of rocks, and the glowing orbits from the title art ----
	{
		const n = small ? 500 : 900, a = new Float32Array(n * 3), c = new Float32Array(n * 3), v = new T.Vector3();
		for (let i = 0; i < n; i++) { v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, .1)).normalize().multiplyScalar(rnd(14, 26)).toArray(a, i * 3); C.set(['#ffffff', '#e6c8ff', '#bcd4ff'][i % 3]).multiplyScalar(rnd(.3, 1)).toArray(c, i * 3); }
		const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
		scene.add(new T.Points(g, new T.PointsMaterial({ size: .13, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending })));
	}
	const orbits = [['#d28cff', 3.15, -.22, .16], ['#ffb35c', 3.6, .12, -.2]].map(([c, r, x, z], i) => {
		const g = new T.Group(); g.rotation.set(x + .1, 0, z);
		for (const [w, o] of [[.007, .95], [.035, .16]]) { const m = new T.Mesh(new T.TorusGeometry(r, w, 6, 180), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending })); m.rotation.x = Math.PI / 2; g.add(m); }
		const s = new T.Sprite(new T.SpriteMaterial({ map: dot, color: c, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(.42); g.add(s); g.userData = { r, s, w: i ? -.35 : .5 }; scene.add(g); return g;
	});
	const belt = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#8d74b8', roughness: .8, flatShading: true }), 34);
	const rocks = Array.from({ length: 34 }, () => ({ a: rnd(6.3), r: rnd(3, 3.9), y: rnd(-.18, .18), s: rnd(.025, .085), w: rnd(.05, .09), t: rnd(6) }));
	belt.frustumCulled = false; belt.rotation.set(-.12, 0, .16); scene.add(belt);

	resize(); new ResizeObserver(resize).observe(canvas);
	const models = await loadModels();

	// ---- crystals the slimes leave behind ----
	const cryst = inst(models.crystal[0].geo, new T.MeshPhysicalMaterial({ color: '#58ff8a', emissive: '#19d65a', emissiveIntensity: .7, roughness: .1, clearcoat: 1, flatShading: true }), 40, true); let ci = 0;
	const dropCrystal = d => cryst.setMatrixAt(ci++ % 40, place(d, ground(d) - .015, rnd(6), .13)) || (cryst.instanceMatrix.needsUpdate = true);
	for (let i = 0; i < 16; i++) dropCrystal(dirs());

	// ---- slimes: the original mesh, one draw call per material ----
	const parts = models.slime.map(p => { const eye = /013/.test(p.name), core = /Core/.test(p.name); const m = inst(p.geo, eye ? eyeMaterial() : core ? coreMaterial() : gooMaterial(), MAX, !core); if (core) m.material.emissiveIntensity = .15; m.renderOrder = !eye && !core ? 2 : 1; m.userData.tint = !eye; for (let i = 0; i < MAX; i++) m.setColorAt(i, C.set('#fff')); return m; });
	const slimes = []; let si = 0, made = 0;
	function addSlime(d, now, quiet) {
		const i = si++ % MAX, col = GOO[Math.random() * GOO.length | 0];
		const s = slimes[i] = { i, d: d.clone(), yaw: rnd(6.3), born: quiet ? -9 : now, s: rnd(.2, .28), next: now + rnd(.5, 4), hop: null, sq: 0, col, fly: 0 };
		C.set(col); parts.forEach(m => { if (m.userData.tint) { m.setColorAt(i, C); m.instanceColor.needsUpdate = true; } });
		if (!quiet) { made++; burst(d, ground(d) + .1, [col, '#ffffff'], 22, 1.1); ring(d, ground(d), col, .55, now); }
		return s;
	}
	for (let i = 0; i < (small ? 14 : 22); i++) addSlime(dirs(-.4), 0, true);
	const step = new T.Vector3(), axis = new T.Vector3();
	const walk = (d, yaw, ang, out) => { Q.setFromUnitVectors(UP, d).multiply(Q2.setFromAxisAngle(UP, yaw)); step.set(0, 0, 1).applyQuaternion(Q); axis.crossVectors(d, step).normalize(); return out.copy(d).applyAxisAngle(axis, ang); };
	const tmp = new T.Vector3();

	// ---- the Slime God, on top of it all ----
	const god = makeSlime(models, '#7a2cff', 'crown'); god.scale.setScalar(.92); const godY = ground(UP) - .02; god.position.y = godY; world.add(god);
	const halo = new T.Sprite(new T.SpriteMaterial({ map: dot, color: '#b45cff', transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.setScalar(3.4); halo.position.set(0, godY + .5, -.7); world.add(halo);
	let godHop = -9, look = 0, lookT = 0;

	// ---- UFO ----
	const ufo = new T.Group();
	for (const p of models.ufo) { const green = /Green/.test(p.name); ufo.add(new T.Mesh(p.geo, new T.MeshPhysicalMaterial({ color: p.color.clone().convertLinearToSRGB(), metalness: green ? 0 : .75, roughness: .25, emissive: green ? '#18e03a' : '#000', emissiveIntensity: .9, envMapIntensity: 1.3 }))); }
	ufo.scale.setScalar(.62); scene.add(ufo);
	const beam = new T.Mesh(new T.CylinderGeometry(.08, .5, 1.5, 28, 1, true).translate(0, -.75, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'varying float y;void main(){y=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float y;void main(){gl_FragColor=vec4(.35,1.,.5,y*y*.42);}' })); ufo.add(beam);

	// ---- meteors ----
	const meteors = [], metGeo = new T.IcosahedronGeometry(.13, 1), metMat = new T.MeshStandardMaterial({ color: '#5a2b1c', emissive: '#ff5a1a', emissiveIntensity: 1.3, flatShading: true });
	function meteor(d) { const m = new T.Mesh(metGeo, metMat), side = new T.Vector3(rnd(-1, 1), rnd(.4, 1), rnd(-1, 1)).normalize(), from = d.clone().multiplyScalar(6).addScaledVector(side, 2.4); m.position.copy(from); spin.add(m); const g = new T.Sprite(new T.SpriteMaterial({ map: dot, color: '#ff8a2a', transparent: true, depthWrite: false, blending: T.AdditiveBlending })); g.scale.setScalar(.95); m.add(g); meteors.push({ m, from, to: d.clone().multiplyScalar(ground(d)), d: d.clone(), t: 0 }); }
	let shake = 0;
	function hit(d, now) {
		burst(d, ground(d), ['#ffd24a', '#ff7a1a', '#ff3b1a'], 70, 2.3); ring(d, ground(d), '#ff9a3a', 1.1, now); shake = reduce ? 0 : .07;
		for (const s of slimes) if (s && s.d.angleTo(d) < .5) { Q.setFromUnitVectors(UP, s.d).invert(); step.copy(s.d).sub(d).applyQuaternion(Q); s.yaw = Math.atan2(step.x, step.z); s.hop = { t: 0, len: .9, ang: .5, h: 1.1, from: s.d.clone() }; }
		godHop = now;
	}

	// ---- input: drag spins, a tap uses the chosen power ----
	const ray = new T.Raycaster(), ptr = new T.Vector2(), ball = new T.Sphere(new T.Vector3(), R * 1.02), at = new T.Vector3();
	let vel = 0, down = null, power = 'slime', clock = 0, hint = false;
	const count = { slime: 0, plant: 0, meteor: 0 };
	function use(kind, d) {
		if (kind === 'slime') addSlime(d, clock); else if (kind === 'plant') { for (let i = 0; i < 3; i++) { const e = d.clone().add(tmp.set(rnd(-.12, .12), rnd(-.12, .12), rnd(-.12, .12))).normalize(); if (isLand(e)) plant(e, clock + i * .09, true); } burst(d, ground(d), ['#8dff5a', '#e6ff7a'], 18, .8); } else meteor(d);
		ui?.count?.(kind, ++count[kind]); hint = true;
	}
	const pick = (e) => { const b = canvas.getBoundingClientRect(); ptr.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); ray.setFromCamera(ptr, cam); return ray.ray.intersectSphere(ball, at) ? spin.worldToLocal(at).normalize().clone() : null; };
	canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, last: e.clientX, moved: false }; });
	addEventListener('pointermove', e => {
		lookT = (e.clientX / innerWidth - .5) * 1.5;
		if (!down) return; const dx = e.clientX - down.last; down.last = e.clientX;
		if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) down.moved = true;
		if (down.moved) { vel = dx * .006; spin.rotation.y += vel; vel *= 40; canvas.classList.add('drag'); }
	}, { passive: true });
	addEventListener('pointercancel', () => { down = null; canvas.classList.remove('drag'); });
	addEventListener('pointerup', e => {
		canvas.classList.remove('drag'); if (!down) return; const tap = !down.moved; down = null; if (!tap || e.target !== canvas) return;
		const g = canvas.getBoundingClientRect(); ptr.set((e.clientX - g.left) / g.width * 2 - 1, 1 - (e.clientY - g.top) / g.height * 2); ray.setFromCamera(ptr, cam);
		if (ray.intersectObject(god, true).length) { godHop = clock; tmp.set(0, 1, 0); burst(tmp, godY + .9, ['#c58bff', '#ffd24a', '#ffffff'], 40, 1.6); return; }
		const d = pick(e); if (d) use(power, d);
	});

	const front = () => { const d = new T.Vector3(); for (let i = 0; i < 40; i++) { ptr.set(rnd(-.75, .75), rnd(-.1, .6)); d.set(ptr.x, ptr.y, Math.sqrt(Math.max(0, 1 - ptr.lengthSq()))).multiplyScalar(R); world.updateMatrixWorld(true); spin.worldToLocal(d).normalize(); if (d.y < .86 && isLand(d)) break; } return d; };

	function resize() {
		const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
		renderer.setSize(w, h, false); cam.aspect = w / h;
		const wide = w > 900 && w / h > 1.1;
		// how large the planet is, and where its middle sits, as shares of the hero
		// (on phones the god's crown starts just under the download button)
		const top = ui?.top?.() ?? h * .5, dia = wide ? Math.min(h * .6, w * .4) : Math.min(w * .8, h * .46, (h - top) * 1.02), cx = wide ? .715 : .5, cy = wide ? .6 : (top + dia * .9) / h;
		const dist = R * 2 / dia * h / (2 * Math.tan(cam.fov * Math.PI / 360)); cam.position.set(0, .0, dist); cam.lookAt(0, 0, 0);
		cam.setViewOffset(w, h, (.5 - cx) * w, (.5 - cy) * h, w, h); cam.updateProjectionMatrix();
	}

	let frames = 0;
	function frame(dt, _t, draw = true) {
		clock += dt; const now = clock;
		if (!down) { vel += ((reduce ? 0 : .09) - vel) * Math.min(1, dt * 1.6); spin.rotation.y += vel * dt; }
		// slimes
		for (const s of slimes) {
			if (!s) continue; let lift = 0, sq = 0;
			if (s.hop) { const h = s.hop; h.t += dt / h.len; const k = Math.min(1, h.t); walk(h.from, s.yaw0 ?? s.yaw, h.ang * k, s.d); lift = Math.sin(k * Math.PI) * h.h * .28; sq = Math.sin(k * Math.PI) * .22; if (k >= 1) { s.hop = null; s.land = now; s.next = now + rnd(.6, 4.5); if (Math.random() < .07) { dropCrystal(s.d); } } }
			else if (now > s.next && !reduce) { const yaw = s.yaw + rnd(-1.1, 1.1); walk(s.d, yaw, .13, tmp); if (isLand(tmp) && tmp.y < .87 && tmp.y > -.75) { s.yaw = yaw; s.hop = { t: 0, len: .52, ang: .13, h: .75, from: s.d.clone() }; } else s.yaw += 1.4; if (!s.hop) s.next = now + .3; }
			const l = now - (s.land ?? -9); if (l < .5) sq -= Math.sin(l * 22) * .2 * (1 - l * 2);
			const b = now - s.born, pop = b < .7 ? Math.max(.01, 1 - Math.pow(1 - b / .7, 3) + Math.sin(b * 12) * .22 * (1 - b / .7)) : 1, idle = Math.sin(now * 2.4 + s.i) * .025;
			place(s.d, Math.max(R * 1.002, ground(s.d)) + lift, s.yaw, s.s * pop * (1 - sq * .5 - idle), s.s * pop * (1 + sq + idle)); for (const m of parts) m.setMatrixAt(s.i, M);
		}
		for (const m of parts) m.instanceMatrix.needsUpdate = true;
		// growing plants
		for (const p of plants) { const a = now - p.t; if (a < 1 && a >= 0) { const k = 1 - Math.pow(1 - a, 3) + Math.sin(a * 11) * .16 * (1 - a); p.m.setMatrixAt(p.i, place(p.d, ground(p.d) - .01, p.yaw, p.s * k)); p.m.instanceMatrix.needsUpdate = true; } else if (a >= 1 && p.t > -9) { p.t = -9; p.m.setMatrixAt(p.i, place(p.d, ground(p.d) - .01, p.yaw, p.s)); p.m.instanceMatrix.needsUpdate = true; } }
		// meteors
		for (let i = meteors.length; i--;) { const o = meteors[i]; o.t += dt * 1.25; const k = Math.min(1, o.t * o.t); o.m.position.lerpVectors(o.from, o.to, k); o.m.rotation.x += dt * 6; for (let j = 0; j < 2; j++) spark(o.m.position, tmp.copy(o.from).sub(o.to).multiplyScalar(.12).add(P.set(rnd(-.2, .2), rnd(-.2, .2), rnd(-.2, .2))), j ? '#ff6a1a' : '#ffd24a', .5); if (k >= 1) { spin.remove(o.m); meteors.splice(i, 1); hit(o.d, now); } }
		// sparks and rings
		for (let i = 0; i < N; i++) { const p = pv[i]; if (p.life <= 0) { pc[i * 3] = pc[i * 3 + 1] = pc[i * 3 + 2] = 0; continue; } p.life -= dt; const j = i * 3; if (p.g) { const l = Math.hypot(pp[j], pp[j + 1], pp[j + 2]) || 1; p.v.x -= pp[j] / l * p.g * dt; p.v.y -= pp[j + 1] / l * p.g * dt; p.v.z -= pp[j + 2] / l * p.g * dt; } pp[j] += p.v.x * dt; pp[j + 1] += p.v.y * dt; pp[j + 2] += p.v.z * dt; const f = Math.max(0, p.life / p.max); pc[j] = p.c.r * f; pc[j + 1] = p.c.g * f; pc[j + 2] = p.c.b * f; }
		pg.attributes.position.needsUpdate = pg.attributes.color.needsUpdate = true;
		for (const m of rings) { const a = (now - m.userData.t) / .7; m.visible = a >= 0 && a < 1; if (m.visible) { m.scale.setScalar(.05 + m.userData.size * (1 - Math.pow(1 - a, 3))); m.material.opacity = (1 - a) * .8; } }
		// the god breathes, follows your pointer and jumps when a meteor lands
		look += (lookT - look) * Math.min(1, dt * 4); const gh = now - godHop, hop = gh < .7 ? Math.sin(gh / .7 * Math.PI) : 0, wob = gh > .7 && gh < 1.5 ? Math.sin((gh - .7) * 20) * .1 * (1.5 - gh) : 0, br = Math.sin(now * 1.9) * .022;
		god.rotation.y = look - .06; god.position.y = godY + hop * .32; god.scale.set(.92 * (1 - br - hop * .08 - wob), .92 * (1 + br + hop * .14 + wob), .92 * (1 - br - hop * .08 - wob)); halo.material.opacity = .42 + Math.sin(now * 1.3) * .08;
		orbits.forEach(o => { const u = o.userData, a = now * u.w; u.s.position.set(Math.cos(a) * u.r, 0, Math.sin(a) * u.r); });
		const ua = now * .32 + 2.2; ufo.position.set(Math.cos(ua) * 3.1, 1.75 + Math.sin(now * 1.4) * .12, Math.sin(ua) * 2.4 - .5); ufo.rotation.set(.12, now * .8, Math.sin(now) * .12); beam.visible = Math.sin(now * .7) > 0;
		if (!reduce || !frames) { rocks.forEach((r, i) => { const a = r.a + now * r.w; Q.setFromEuler(new T.Euler(now * .3 + r.t, now * .2 + r.t, 0)); belt.setMatrixAt(i, M.compose(P.set(Math.cos(a) * r.r, r.y, Math.sin(a) * r.r), Q, S.setScalar(r.s))); }); belt.instanceMatrix.needsUpdate = true; }
		shake *= Math.pow(.02, dt); world.position.set(rnd(-shake, shake), rnd(-shake, shake), 0);
		if (!draw) return;
		renderer.render(scene, cam); if (!frames++) canvas.classList.add('on');
	}
	resize(); runWhileVisible(canvas, frame);
	// on its own the planet keeps showing what it can do, until you take over
	if (!reduce) setInterval(() => { if (!hint && !document.hidden) addSlime(front(), clock); }, 3600);
	return { set: k => { power = k; }, cast: k => { power = k; use(k, front()); }, step: (n, dt = .033) => { for (let i = 0; i < n; i++) frame(dt, 0, i === n - 1); } };
}
