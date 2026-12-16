import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ───────────── 1. DATA: exoplanet presets (uv: 0–100 index) ───────────── */
const PRESETS = {
  "Earth (Baseline)":              { gravity: 1.0,  temp: 5778, atm: 1.0, uv: 40 },
  "TRAPPIST-1e":                   { gravity: 0.93, temp: 2566, atm: 1.2, uv: 75 },
  "Proxima Centauri b":            { gravity: 1.1,  temp: 3042, atm: 0.8, uv: 95 },
  "Kepler-452b (Super-Earth)":     { gravity: 1.6,  temp: 5757, atm: 2.0, uv: 40 },
  "Gliese 667 Cc":                 { gravity: 1.3,  temp: 3350, atm: 1.5, uv: 65 }
};
const state = { ...PRESETS["Earth (Baseline)"] };

/* ───────────── 2. UTILITIES: seeded RNG, noise, star colour ───────────── */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
function mulberry32(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y){ // smooth value noise (Simplex-style stand-in)
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(x - xi), v = smooth(y - yi);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
function fbm(x, y){ let s = 0, a = .5, f = 1; for (let i = 0; i < 4; i++){ s += a * vnoise(x * f, y * f); f *= 2.1; a *= .5; } return s; }
// Blackbody approximation: Kelvin -> sRGB colour
function kelvinToColor(k){
  const t = k / 100, c = v => clamp(v, 0, 255) / 255;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return new THREE.Color().setRGB(c(r), c(g), c(b), THREE.SRGBColorSpace);
}

/* ───────────── 3. DERIVED WORLD MODEL (single source of truth) ───────────── */
function deriveWorld(p){
  const k = clamp((p.gravity - 0.3) / 2.7);               // 0 = very low g, 1 = very high g
  const atmN = clamp((p.atm - 0.1) / 4.9), uvN = p.uv / 100;
  const glow = clamp((uvN - 0.35) / 0.4) * clamp((p.atm - 0.6) / 1.4); // UV + dense air -> bioluminescence
  const gClass = p.gravity > 1.5 ? 'high' : p.gravity < 0.8 ? 'low' : 'mid';
  const sClass = p.temp < 3800 ? 'ir' : p.temp < 5200 ? 'amber' : p.temp < 6500 ? 'verdant' : 'photic';
  return { k, atmN, uvN, glow, gClass, sClass, ...p };
}
// Leaf palette per star class (cool stars -> dark, IR-absorbing pigments)
const LEAF = {
  ir:      [0x120818, 0x3b0a5c, 0x8a0f2e],
  amber:   [0x4a1030, 0x7a3a12, 0x2f6b4a],
  verdant: [0x1f9e6b, 0x2fb36b, 0x67b83a],
  photic:  [0x25c7d9, 0x38e0b8, 0xe0b43a]
};

/* ───────────── 4. SCENE SETUP ───────────── */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x222222, 0.01);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 18, 35);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.06;
controls.target.set(0, 3, 0); controls.maxPolarAngle = Math.PI * 0.49; controls.maxDistance = 140; controls.minDistance = 8;

const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(-40, 50, 25); scene.add(sun);
const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 0.5); scene.add(hemi);

/* ───────────── 5. PROCEDURAL TERRAIN (100x100 grid, noise displaced) ───────────── */
const TERRAIN_SIZE = 140;                                   // >= 120 units wide
const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, 120, 120);
terrainGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(terrainGeo.attributes.position.count * 3), 3));
const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
terrain.rotation.x = -Math.PI / 2;                          // lie flat on the XZ plane
terrain.frustumCulled = false;
scene.add(terrain);
let reliefAmp = 5;
const getTerrainHeight = (x, z) => reliefAmp * (fbm(x * .035 + 9, z * .035 + 4) * 1.6 - .8 + Math.sin(x * .11) * Math.cos(z * .09) * .22);

function generateTerrain(w){
  reliefAmp = 6 / Math.pow(w.gravity, 0.6);               // weak gravity lets relief stand taller
  const pos = terrainGeo.attributes.position, col = terrainGeo.attributes.color;
  // regolith tones: teal-slate (cool star) -> rust (mid) -> sulfur (hot), basalt on peaks
  const t = clamp((w.temp - 2500) / 5000);
  const lo = new THREE.Color(0x2b4048), mid = new THREE.Color(0x8a4328), hi = new THREE.Color(0xb3a23c), basalt = new THREE.Color(0x1d1f24);
  const base = t < .5 ? lo.clone().lerp(mid, t * 2) : mid.clone().lerp(hi, (t - .5) * 2), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++){
    const x = pos.getX(i), z = -pos.getY(i), h = getTerrainHeight(x, z); // after rotation.x = -PI/2, world z = -local y
    pos.setZ(i, h);                                                      // local z becomes world height (Y)
    const m = clamp(h / reliefAmp * .8 + .5 + (vnoise(x * .3, z * .3) - .5) * .5);
    c.copy(base).lerp(basalt, clamp((m - .55) * 2.2 + w.atmN * -.1)).multiplyScalar(.75 + vnoise(x * .8, z * .8) * .4);
    col.setXYZ(i, c.r, c.g, c.b);
  }
  pos.needsUpdate = col.needsUpdate = true; terrainGeo.computeVertexNormals(); terrainGeo.computeBoundingSphere(); terrainGeo.computeBoundingBox();
}

/* ───────────── 6. L-SYSTEM ALIEN FLORA ───────────── */
const cylGeo = new THREE.CylinderGeometry(.7, 1, 1, 6), orbGeo = new THREE.IcosahedronGeometry(1, 1);
let flora = [], pulseMats = [];

// Expand axiom 'X' with a rewrite rule
const expand = (rule, n) => { let s = 'X'; for (let i = 0; i < n; i++) s = s.replace(/X/g, rule); return s; };

// Interpret the L-system string with a 3D turtle, returning instance matrices for stems and tip orbs
function growPlant(w, rng){
  const tall = w.gClass === 'low', squat = w.gClass === 'high';
  const rule = tall ? 'FF[+X][-X]' : squat ? 'F[+X][-X][&X][^X]' : 'F[+X][-X][&X]';
  const str = expand(rule, tall ? 3 : squat ? 2 : 3);
  const segLen = lerp(1.7, .5, w.k) * (.85 + rng() * .3);       // gravity -> height
  const baseR = lerp(.09, .5, w.k);                              // gravity -> thickness
  const ang = lerp(.3, .95, w.k) + rng() * .15;                  // wide canopy under high g
  const twist = tall ? .55 : .2;                                 // spiral spires under low g
  const orbR = lerp(.16, .85, w.k);
  const stems = [], orbs = [], stack = []; let maxY = .01;
  let pos = new THREE.Vector3(), q = new THREE.Quaternion(), depth = 0;
  const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const rot = (axis, a) => q.multiply(new THREE.Quaternion().setFromAxisAngle(axis, a));
  for (const ch of str){
    if (ch === 'F'){
      const len = segLen * Math.pow(tall ? .86 : .78, depth), r = baseR * Math.pow(.7, depth);
      const dir = Y.clone().applyQuaternion(q), mid = pos.clone().addScaledVector(dir, len / 2);
      stems.push(new THREE.Matrix4().compose(mid, q.clone(), new THREE.Vector3(r, len, r)));
      pos.addScaledVector(dir, len); rot(Y, twist); maxY = Math.max(maxY, pos.y);
    } else if (ch === '+') rot(Z, ang); else if (ch === '-') rot(Z, -ang);
    else if (ch === '&') rot(X, ang); else if (ch === '^') rot(X, -ang);
    else if (ch === '[') { stack.push([pos.clone(), q.clone(), depth]); depth++; }
    else if (ch === ']') { [pos, q, depth] = stack.pop(); }
    else if (ch === 'X'){ // branch tip: canopy orb (flattened when gravity is heavy)
      const s = orbR * (.8 + rng() * .4); maxY = Math.max(maxY, pos.y + s);
      orbs.push(new THREE.Matrix4().compose(pos.clone(), new THREE.Quaternion(), new THREE.Vector3(s, s * (squat ? .7 : 1), s)));
    }
  }
  return { stems, orbs, height: maxY };
}

function generateAlienFlora(w){
  flora.forEach(g => { scene.remove(g); g.children.forEach(m => { m.material.dispose(); m.dispose?.(); }); });
  flora = []; pulseMats = [];
  const rng = mulberry32(1337), count = 25 + Math.floor(rng() * 16);     // 25–40 plants, stable seed
  const palette = LEAF[w.sClass];
  const glowCol = w.temp < 4500 ? new THREE.Color(0xff3cc8) : new THREE.Color(0x40ffe0);
  for (let n = 0; n < count; n++){
    const x = (rng() - .5) * (TERRAIN_SIZE - 14), z = (rng() - .5) * (TERRAIN_SIZE - 14), h = getTerrainHeight(x, z);
    const leaf = new THREE.Color(palette[Math.floor(rng() * palette.length)]);
    if (w.sClass === 'amber' || w.sClass === 'verdant') leaf.lerp(new THREE.Color(0xe0b43a), rng() * .25);
    const { stems, orbs, height } = growPlant(w, rng);
    const bark = new THREE.MeshStandardMaterial({ color: leaf.clone().multiplyScalar(.45), roughness: .8, emissive: glowCol, emissiveIntensity: 0, side: THREE.DoubleSide });
    const tipM = new THREE.MeshStandardMaterial({ color: leaf, roughness: .55, emissive: glowCol, emissiveIntensity: 0, side: THREE.DoubleSide });
    if (w.glow > .02) pulseMats.push({ bark, tipM, ph: rng() * 6.28 });       // glowing veins + tips
    const g = new THREE.Group();
    for (const [geo, mat, mats] of [[cylGeo, bark, stems], [orbGeo, tipM, orbs]]){
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m)); im.frustumCulled = false; g.add(im);
    }
    const target = clamp(lerp(6, 2, w.k) * (.85 + rng() * .3), 2, 6); // tall under low g, short under high g
    const s = target / height;                                         // normalise every plant to 2–6 units
    g.position.set(x, h, z);       // same getTerrainHeight() as the terrain g.scale.setScalar(s); g.rotation.y = rng() * 6.28;
    g.userData = { phase: rng() * 6.28, amp: lerp(.045, .015, w.k) };           // tall spires sway more
    scene.add(g); flora.push(g);
  }
}

/* ───────────── 7. ATMOSPHERE, LIGHT & FOG ───────────── */
function applyLighting(w){
  const star = kelvinToColor(w.temp);
  sun.color.copy(star);
  sun.intensity = lerp(1.6, 3.2, clamp((w.temp - 2500) / 5000)) * lerp(1.1, .8, w.atmN);
  // Denser air -> thicker fog; fog hue = star colour tinted by scattering (Rayleigh-ish blue for hot stars)
  const fogCol = star.clone().multiplyScalar(.28).lerp(new THREE.Color(0x203a66), clamp((w.temp - 4500) / 3000) * .4);
  scene.fog.color.copy(fogCol); scene.fog.density = .0015 + w.atmN * .006;
  scene.background = fogCol.clone().multiplyScalar(.9);
  hemi.color.copy(star).lerp(new THREE.Color(0x8aa6ff), .35); hemi.groundColor.copy(fogCol); hemi.intensity = .55;
}

/* ───────────── 8. AI XENOBIOLOGIST FIELD REPORT ───────────── */
function writeReport(w){
  const G = { high: 'High-Gravity', mid: 'Mid-Gravity', low: 'Low-G' }[w.gClass];
  const S = { ir: 'Infrared', amber: 'Amber-Light', verdant: 'Verdant', photic: 'Photic' }[w.sClass];
  const N = { high: 'Basin', mid: 'Canopy Plain', low: 'Spire Forest' }[w.gClass];
  const glowing = w.glow > .25;
  document.getElementById('biome').textContent = `${G} ${glowing ? 'Bioluminescent' : S} ${N}`;
  document.getElementById('chips').innerHTML = [`${w.gravity.toFixed(2)} g`, `${w.temp} K`, `${w.atm.toFixed(2)} atm`, `UV ${w.uv}`, `Glow ${Math.round(w.glow * 100)}%`]
    .map(t => `<span>${t}</span>`).join('');
  const height = w.gClass === 'low' ? `Under ${w.gravity.toFixed(2)} g, structural loads are small, so stems grow tall, slim and multi-branching, with a spiral twist that spreads light capture up the column.`
    : w.gClass === 'high' ? `At ${w.gravity.toFixed(2)} g, tall columns would buckle and pumping sap upward costs too much, so selection favours short, wide-based bodies with canopies spread low and wide.`
    : `Near-Earth gravity leaves height and branching unconstrained, giving balanced, moderately tall forms.`;
  const thick = w.gClass === 'high' ? 'Trunks are thickened with dense, buttressed tissue and bulbous canopy organs hold water and pigment.'
    : w.gClass === 'low' ? 'Stems stay thin because compressive loads are light; the saved mass goes into reach and branching.' : 'Stem girth is moderate.';
  const pig = { ir: `A ${w.temp} K star emits mostly infrared and little visible light. Black, violet and crimson pigments absorb across the broadest band, so flora evolved to look nearly black.`,
    amber: `At ${w.temp} K, light is orange-weighted. Deep red-brown and violet pigments mix with green ones to capture the long wavelengths.`,
    verdant: `At ${w.temp} K, light peaks in the visible range, so Earth-like green chlorophyll analogues perform well.`,
    photic: `At ${w.temp} K, blue and ultraviolet-rich light favours cyan and golden screening pigments that absorb strongly while protecting tissue.` }[w.sClass];
  const glow = glowing ? `Strong UV (${w.uv}) under a dense ${w.atm.toFixed(1)} atm sky drives fluorescent veins and tips. Plants convert harmful UV into visible light, and the thick air shields the glow from being scattered away.`
    : w.glow > .02 ? 'UV and air density only partly meet the threshold, so only faint luminescence appears at the tips.'
    : 'Radiation or air density is too low to favour luminescence. Flora keeps its passive screening pigments.';
  const air = w.atm > 2.5 ? ' Dense air adds drag, which damps plant motion and thickens the fog.' : w.atm < .5 ? ' The thin air offers little UV shielding and little wind.' : '';
  document.getElementById('notes').innerHTML =
    `<p><b>Height and structure</b>${height}</p><p><b>Thickness</b>${thick}</p><p><b>Pigmentation</b>${pig}</p><p><b>Glow</b>${glow}${air}</p>`;
}

/* ───────────── 9. UI WIRING ───────────── */
const sel = document.getElementById('preset');
sel.innerHTML = Object.keys(PRESETS).map(n => `<option>${n}</option>`).join('') + '<option value="custom">Custom world</option>';
const ids = ['gravity', 'temp', 'atm', 'uv'];
const fmt = { gravity: v => `${(+v).toFixed(2)} g`, temp: v => `${v} K`, atm: v => `${(+v).toFixed(2)} atm`,
  uv: v => v < 25 ? 'Low' : v < 55 ? `Moderate (${v})` : v < 85 ? `High (${v})` : `Extreme (${v})` };
function syncInputs(){ ids.forEach(id => { document.getElementById(id).value = state[id]; document.getElementById('o-' + id).textContent = fmt[id](state[id]); }); }
let dirty = false;
ids.forEach(id => document.getElementById(id).addEventListener('input', e => {
  state[id] = +e.target.value; document.getElementById('o-' + id).textContent = fmt[id](state[id]);
  sel.value = 'custom'; dirty = true;
}));
sel.addEventListener('change', () => { if (PRESETS[sel.value]) { Object.assign(state, PRESETS[sel.value]); syncInputs(); dirty = true; } });

function showError(e){ // no silent failures: print to console and on screen
  console.error(e);
  let d = document.getElementById('err');
  if (!d){ d = document.createElement('pre'); d.id = 'err'; d.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:9;max-width:70vw;padding:10px;background:#400;color:#fcc;font:12px monospace;white-space:pre-wrap'; document.body.append(d); }
  d.textContent = 'XenoBiome error: ' + (e && e.stack || e);
}
addEventListener('error', e => showError(e.error || e.message));
function rebuild(){ // regenerate the world from current parameters (throttled to once per frame)
  const w = deriveWorld(state);
  try { applyLighting(w); generateTerrain(w); generateAlienFlora(w); writeReport(w); }
  catch (e) { showError(e); }
}

/* ───────────── 10. ANIMATION LOOP ───────────── */
const clock = new THREE.Clock();
function animate(){
  requestAnimationFrame(animate);
  if (dirty){ dirty = false; rebuild(); }
  const t = clock.getElapsedTime();
  for (const g of flora){ // wind sway: layered sines, per-plant phase
    const { phase, amp } = g.userData;
    g.rotation.x = Math.sin(t * .9 + phase) * amp + Math.sin(t * 2.3 + phase * 2) * amp * .3;
    g.rotation.z = Math.cos(t * .7 + phase) * amp;
  }
  for (const m of pulseMats){ // slow bioluminescent pulse
    const p = .75 + .25 * Math.sin(t * 1.6 + m.ph), gl = deriveWorld(state).glow;
    m.tipM.emissiveIntensity = gl * 1.8 * p; m.bark.emissiveIntensity = gl * .7 * p;
  }
  controls.update();
  renderer.render(scene, camera);
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
syncInputs();
rebuild();   // explicit first generation: applyLighting + generateTerrain + generateAlienFlora
animate();
