/* Procedural alien terrain: 100x100 subdivided plane, layered noise, vertex-colour regolith. */
import * as THREE from 'three';
import { smooth, lerp, vnoise, fbm, sampleKeys } from './utils.js';
import { SOIL_KEYS } from './palettes.js';

const SIZE = 120, SEGMENTS = 100;

export class Terrain {
  constructor(scene) {
    this.amp = 2;
    this.geometry = new THREE.PlaneGeometry(SIZE, SIZE, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2);
    this.geometry.setAttribute('color',
      new THREE.BufferAttribute(new Float32Array(this.geometry.attributes.position.count * 3), 3));
    this.mesh = new THREE.Mesh(this.geometry,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 }));
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
    // Arrow function so it can be handed to other modules without losing `this`
    this.heightAt = (x, z) => {
      const n = fbm(x * .05 + 10, z * .05), ridge = 1 - Math.abs(2 * vnoise(x * .035, z * .035 + 7) - 1);
      return ((n * .7 + ridge * .3) - .5) * this.amp * 3.2 + Math.sin(x * .09) * Math.cos(z * .07) * this.amp * .4;
    };
  }

  build(S) {
    this.amp = 2 * Math.pow(S.g, -.6);                    // lower gravity allows steeper relief
    const pos = this.geometry.attributes.position, col = this.geometry.attributes.color;
    const hs = new Float32Array(pos.count);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const h = this.heightAt(pos.getX(i), pos.getZ(i));
      pos.setY(i, h); hs[i] = h; lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    const [A, B] = sampleKeys(SOIL_KEYS, S.T), c = new THREE.Color(), grey = new THREE.Color(.45, .45, .45);
    for (let i = 0; i < pos.count; i++) {
      c.copy(A).lerp(B, smooth(vnoise(pos.getX(i) * .12 + 40, pos.getZ(i) * .12)));  // regolith blend
      c.multiplyScalar(.65 + .7 * (hs[i] - lo) / (hi - lo + 1e-6));                  // height shading
      c.lerp(grey, S.uv / 100 * .15);                                                // UV bleaching
      col.setXYZ(i, c.r, c.g, c.b);
    }
    pos.needsUpdate = col.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}
