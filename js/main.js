/* XenoBiome 3D entry point: wires state, world, UI and the render loop. */
import * as THREE from 'three';
import { createWorld } from './scene.js';
import { Terrain } from './terrain.js';
import { Flora } from './flora.js';
import { applyAtmosphere } from './atmosphere.js';
import { renderReport } from './report.js';
import { initUI } from './ui.js';

const state = { g: 1, T: 5778, P: 1, uv: 40 };        // single source of truth for planet parameters
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

let world;
try {
  world = createWorld(document.getElementById('stage'), reduced);
} catch (err) {
  console.error('WebGL initialisation failed:', err);
  document.getElementById('err').classList.add('show');
  throw err;
}
const { renderer, scene, camera, controls } = world;
const terrain = new Terrain(scene);
const flora = new Flora(scene, terrain.heightAt);

let dirty = true, wind = 1;
const requestUpdate = () => { dirty = true; };         // coalesced: at most one rebuild per frame

function rebuild() {
  wind = applyAtmosphere(state, world);
  terrain.build(state);
  flora.build(state);
  renderReport(state, flora.meta, flora.glow);
}

initUI(state, requestUpdate).setPreset('earth');

renderer.domElement.addEventListener('webglcontextlost', e => e.preventDefault());
renderer.domElement.addEventListener('webglcontextrestored', requestUpdate);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {                       // pauses automatically in background tabs
  if (dirty) { dirty = false; rebuild(); }
  flora.tick(clock.getElapsedTime(), wind, reduced ? 0 : 1);
  controls.update();
  renderer.render(scene, camera);
});

addEventListener('pagehide', () => { renderer.setAnimationLoop(null); flora.clear(); renderer.dispose(); });
