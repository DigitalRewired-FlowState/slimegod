// Shared 3D pieces: the game's own models (slime, hats, UFO, coin, crystal), their materials and the light they reflect.
import * as T from 'three';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt_decoder.module.js';

export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const small = matchMedia('(max-width: 820px), (pointer: coarse)').matches;

let modelsPromise;
export function loadModels() {
	return modelsPromise ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
		.loadAsync(new URL('../assets/models.glb', import.meta.url).href)
		.then(g => {
			const out = {};
			g.scene.updateMatrixWorld(true);
			for (const grp of [...g.scene.children[0].children.length > 5 ? g.scene.children[0].children : g.scene.children]) {
				out[grp.name] = [];
				grp.traverse(m => {
					if (!m.isMesh) return;
					const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
					// the packed file stores whole numbers; plain floats keep every later step simple
					for (const k of ['position', 'normal']) {
						const a = geo.attributes[k], f = new Float32Array(a.count * 3), v = new T.Vector3();
						for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(m.geometry.attributes[k], i); k === 'position' ? v.applyMatrix4(m.matrixWorld) : v.transformDirection(m.matrixWorld); v.toArray(f, i * 3); }
						geo.setAttribute(k, new T.BufferAttribute(f, 3));
					}
					out[grp.name].push({ geo, name: m.name, color: m.material.color });
				});
			}
			return out;
		});
}

export function makeRenderer(canvas, shadows) {
	const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
	r.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75));
	r.toneMapping = T.NeutralToneMapping;
	r.toneMappingExposure = 1;
	if (shadows) { r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
	return r;
}

// a small studio of coloured lamps, so goo and gold have something to reflect
export function makeEnv(renderer) {
	const s = new T.Scene();
	s.background = new T.Color('#1a0a3e');
	const lamp = (c, k, x, y, z, w, h) => {
		const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }));
		m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
	};
	lamp('#ffffff', 9, -3, 5, 4, 2.6, 1.6);
	lamp('#ff9ae6', 5, 6, 1, 1, 1.4, 5);
	lamp('#7fb4ff', 5, -6, 0, -1, 1.4, 5);
	lamp('#c58bff', 3, 0, -5, 2, 6, 3);
	lamp('#ffe2a0', 6, 2.5, 5, -4, 2, 1.2);
	const p = new T.PMREMGenerator(renderer);
	const t = p.fromScene(s, .03).texture;
	p.dispose();
	return t;
}

// glossy, see-through goo that glows at its edges
export function gooMaterial(color = '#ffffff') {
	const m = new T.MeshPhysicalMaterial({ color, roughness: .16, clearcoat: 1, clearcoatRoughness: .06, transparent: true, opacity: .86, envMapIntensity: .55 });
	m.onBeforeCompile = (s) => {
		s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
			float rim = pow(1. - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0., 1.), 2.2);
			totalEmissiveRadiance += diffuseColor.rgb * (.16 + rim * .8);
			diffuseColor.a = mix(diffuseColor.a, 1., rim);`);
	};
	return m;
}
export const eyeMaterial = () => new T.MeshPhysicalMaterial({ color: '#030106', roughness: .08, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.3 });
export const coreMaterial = (c = '#ffffff') => new T.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .55, roughness: .3, flatShading: true });

const HAT = {
	// pos / size only for the hats that aren't already placed on the slime in the original file
	fools: { s: .92, y: .94, z: -.06 }, skullcap: { s: 1.45, y: .5, z: -.06 }, cone: { s: .66, y: 1.0, z: -.06 },
	crown: {}, tophat: {},
};
export const HATS = Object.keys(HAT);
export function makeHat(models, name) {
	const g = new T.Group(), h = HAT[name];
	for (const p of models[name]) {
		const gold = name === 'crown';
		const c = gold ? new T.Color('#ffb62e') : p.color.clone().convertLinearToSRGB();
		g.add(new T.Mesh(p.geo, new T.MeshPhysicalMaterial({
			color: c, metalness: gold ? .95 : name === 'skullcap' ? .8 : 0,
			roughness: gold ? .22 : .42, clearcoat: gold ? 0 : .5, envMapIntensity: gold ? 1.5 : 1, side: T.DoubleSide,
		})));
	}
	if (h.s) { g.scale.setScalar(h.s); g.position.set(0, h.y, h.z); }
	return g;
}

// a single slime: body, eyes, the crystal inside, and a hat that can change
export function makeSlime(models, color, hat) {
	const g = new T.Group(), body = gooMaterial(color), core = coreMaterial(color);
	for (const p of models.slime) {
		const eye = /013/.test(p.name), c = /Core/.test(p.name);
		const m = new T.Mesh(p.geo, eye ? eyeMaterial() : c ? core : body);
		m.castShadow = !c; m.renderOrder = !eye && !c ? 2 : 1;
		g.add(m);
	}
	let worn = null;
	g.userData.wear = (name) => { if (worn) g.remove(worn); worn = name ? makeHat(models, name) : null; if (worn) { worn.traverse(o => { o.renderOrder = 3; o.castShadow = true; }); g.add(worn); } return worn; };
	g.userData.paint = (c) => { body.color.set(c); core.color.set(c); core.emissive.set(c); };
	if (hat) g.userData.wear(hat);
	return g;
}

// runs a drawing loop only while its canvas is on screen and the tab is visible
export function runWhileVisible(el, frame) {
	let on = false, id = 0, last = 0;
	const tick = (t) => { id = requestAnimationFrame(tick); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; frame(dt, t / 1000); };
	const set = () => { const go = on && !document.hidden; if (go && !id) { last = performance.now(); id = requestAnimationFrame(tick); } else if (!go && id) { cancelAnimationFrame(id); id = 0; } };
	new IntersectionObserver(([e]) => { on = e.isIntersecting; set(); }).observe(el);
	document.addEventListener('visibilitychange', set);
}
