/* Star colour, sunlight, fog and sky tint derived from temperature and atmospheric density. */
import * as THREE from 'three';
import { clamp, lerp, starColor } from './utils.js';

/** Applies lighting/fog to the world and returns the wind strength for the flora. */
export function applyAtmosphere(S, { scene, sun, hemi, sunDisc }) {
  const t = clamp((S.T - 2500) / 5000), sc = starColor(S.T);
  sun.color.copy(sc);
  sun.intensity = 1.5 + t * 1.8;

  // Fog hue: starlight scattered by the atmosphere (rust-brown for cool stars, blue haze for hot ones)
  const tint = new THREE.Color().setHSL(lerp(.03, .6, t), .55, .16);
  const fog = sc.clone().multiplyScalar(.16 + .1 * t).lerp(tint, clamp(S.P / 3) * .6);
  scene.fog.color.copy(fog);
  scene.fog.density = .011 + .01 * Math.pow(S.P, .9);
  scene.background = fog.clone();

  hemi.color.copy(fog).lerp(sc, .35).multiplyScalar(1.6);
  hemi.intensity = .55 + .2 * t;
  sunDisc.material.color.copy(sc).multiplyScalar(1.4);
  sunDisc.scale.setScalar(lerp(1.9, .7, t));            // cool stars sit closer, so look larger

  // Re-tint the interface from the star colour
  const acc = '#' + sc.clone().lerp(new THREE.Color(1, 1, 1), .18).getHexString(THREE.SRGBColorSpace);
  document.documentElement.style.setProperty('--acc', acc);
  return .5 + .3 * S.P;
}
