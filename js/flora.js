/* L-system alien flora: gravity picks the morphology, star temperature the pigments, UV + air the glow. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smooth, mulberry32, sampleKeys } from './utils.js';
import { LEAF_KEYS } from './palettes.js';

const RULES={
  spire:{A:'FF[&B]/F[&B]/A',B:'F[&B]L'},                 // tall, thin, spiralling multi-branch
  tree: {A:'F[&B]/[&B]/FA', B:'F[&B]/[&B]'},              // balanced branching tree
  bulb: {A:'FF[&B][/&B][//&B]L',B:'F[&B]L'}               // short trunk, wide bulbous canopy
};
// Gravity decides morphology, then physical scale
export function floraParams(g){
  const morph=g>1.5?'bulb':g<.8?'spire':'tree';
  const m={
    spire:{iter:4,pitch:.5,roll:2.4,taper:.92,decay:.94,leaf:.3,lx:.7,ly:2.1,width:.5},
    tree: {iter:3,pitch:.62,roll:2.4,taper:.9,decay:.88,leaf:.55,lx:1,ly:.95,width:1},
    bulb: {iter:2,pitch:.85,roll:2.09,taper:.8,decay:.75,leaf:1.1,lx:1.4,ly:.6,width:1.5}}[morph];
  m.morph=morph;
  m.height=3.4*Math.pow(g,-.95);                                  // Earth tree ~3.4 units (~20 m)
  m.radRatio=(.05+.07*Math.pow(g,1.1))*(morph==='spire'?.6:1);    // girth grows with gravity load
  return m;
}
const UP=new THREE.Vector3(0,1,0),AX=new THREE.Vector3(1,0,0);
function buildPlant(P,rng){
  const rules=RULES[P.morph];let s='A';
  for(let i=0;i<P.iter;i++)s=[...s].map(c=>rules[c]??c).join('');
  s=s.replace(/[AB]/g,'L');
  let st={pos:new THREE.Vector3(),q:new THREE.Quaternion(),len:1,rad:P.radRatio};
  const stack=[],trunk=[],leaves=[],one=new THREE.Vector3(1,1,1),qt=new THREE.Quaternion(),m4=new THREE.Matrix4();
  for(const c of s){
    if(c==='F'){
      const h=st.len,r1=st.rad*P.taper,g=new THREE.CylinderGeometry(r1,st.rad,h,6,1,true);
      g.translate(0,h/2,0);g.applyMatrix4(m4.compose(st.pos,st.q,one));trunk.push(g);
      st.pos.addScaledVector(UP.clone().applyQuaternion(st.q),h);st.rad=r1;st.len*=P.decay;
    }else if(c==='&')st.q.multiply(qt.setFromAxisAngle(AX,P.pitch*(.8+rng()*.4)));
    else if(c==='^')st.q.multiply(qt.setFromAxisAngle(AX,-P.pitch*(.8+rng()*.4)));
    else if(c==='/')st.q.multiply(qt.setFromAxisAngle(UP,P.roll));
    else if(c==='[')stack.push({pos:st.pos.clone(),q:st.q.clone(),len:st.len,rad:st.rad});
    else if(c===']')st=stack.pop();
    else if(c==='L'){
      const g=new THREE.SphereGeometry(1,8,6);
      g.scale(P.leaf*P.lx,P.leaf*P.ly,P.leaf*P.lx);g.translate(0,P.leaf*P.ly*.5,0);
      g.applyMatrix4(m4.compose(st.pos,st.q,one));leaves.push(g);
    }
  }
  const tg=mergeGeometries(trunk),lg=mergeGeometries(leaves);
  trunk.forEach(g=>g.dispose());leaves.forEach(g=>g.dispose());
  // Normalise to the gravity-derived target height; width sets canopy spread
  tg.computeBoundingBox();lg.computeBoundingBox();
  const bb=tg.boundingBox.clone().union(lg.boundingBox);
  const sy=P.height/(bb.max.y-bb.min.y),sx=sy*P.width;
  tg.scale(sx,sy,sx);lg.scale(sx,sy,sx);
  const w=Math.max(bb.max.x-bb.min.x,bb.max.z-bb.min.z)*sx;
  return {tg,lg,meta:{h:P.height,w,r:P.radRatio*sx}};
}

// Vein texture: bright vertical streaks used as emissive map on trunks (glowing veins)
let _veinTex;
const getVeinTex=()=>_veinTex??=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  x.fillStyle='#000';x.fillRect(0,0,128,128);x.strokeStyle='#fff';x.lineWidth=3;x.shadowColor='#fff';x.shadowBlur=6;
  for(let i=0;i<6;i++){x.beginPath();let px=10+i*21;x.moveTo(px,0);
    for(let y=0;y<=128;y+=16){px+=(Math.random()-.5)*8;x.lineTo(px,y)}x.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;return t})();

/** Bioluminescence 0..1: needs both strong UV and a dense atmosphere (oxidant supply). */
export const bioGlow = (S) => clamp(S.uv / 100) * clamp((S.P - .5) / 1.5);

/** Owns all flora meshes, materials and animation. Rebuilt whenever parameters change. */
export class Flora {
  constructor(scene, heightAt) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.heightAt = heightAt;
    this.plants = []; this.leafMats = []; this.trunkMats = []; this.geos = [];
    this.meta = null; this.glow = 0;
  }

  /** Free GPU resources from the previous generation (shared vein texture is kept). */
  clear() {
    this.group.clear();
    this.geos.forEach(g => g.dispose());
    [...this.leafMats, ...this.trunkMats].forEach(m => m.dispose());
    this.plants = []; this.leafMats = []; this.trunkMats = []; this.geos = [];
  }

  build(S) {
    this.clear();
    const P0 = floraParams(S.g), colors = sampleKeys(LEAF_KEYS, S.T);
    const glowCols = S.T < 3800 ? ['#ff3d8b', '#9d5cff'] : ['#5dffd0', '#c6ff6a'];
    this.glow = bioGlow(S);

    // Four species variants share geometry across all instances (cheap to render)
    const species = colors.map((col, i) => {
      const rng = mulberry32(900 + i * 97);
      const P = { ...P0, pitch: P0.pitch * (.9 + i * .07), roll: P0.roll + (i - 1.5) * .08 };
      const { tg, lg, meta } = buildPlant(P, rng);
      this.geos.push(tg, lg);
      const gc = new THREE.Color(glowCols[i % 2]);
      const lm = new THREE.MeshStandardMaterial({ color: col, roughness: .55, flatShading: true, emissive: gc });
      const tm = new THREE.MeshStandardMaterial({
        color: col.clone().multiplyScalar(.45).lerp(new THREE.Color('#2a2018'), .45),
        roughness: .8, flatShading: true, side: THREE.DoubleSide, emissive: gc, emissiveMap: getVeinTex() });
      this.leafMats.push(lm); this.trunkMats.push(tm);
      return { tg, lg, lm, tm, meta };
    });
    this.meta = species[0].meta;

    // Scatter 25-40 instances with a minimum spacing (fewer when plants are large)
    const count = Math.round(lerp(40, 26, smooth(clamp((S.g - .3) / 2.7))));
    const rng = mulberry32(1337), placed = [], minD = 2.4 + this.meta.w * .5;
    for (let n = 0, tries = 0; n < count && tries < 2000; tries++) {
      const a = rng() * 6.283, r = Math.sqrt(rng()) * 34, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (placed.some(p => (p[0] - x) ** 2 + (p[1] - z) ** 2 < minD * minD)) continue;
      placed.push([x, z]); n++;
      const sp = species[Math.floor(rng() * 4)], grp = new THREE.Group(), sc = .75 + rng() * .5;
      const t = new THREE.Mesh(sp.tg, sp.tm), l = new THREE.Mesh(sp.lg, sp.lm);
      t.castShadow = l.castShadow = true;
      grp.add(t, l);
      grp.position.set(x, this.heightAt(x, z) - .1, z);
      grp.rotation.y = rng() * 6.283;
      grp.scale.setScalar(sc);
      grp.userData = { ph: rng() * 6.283, sp: .7 + rng() * .4,
        amp: .05 * Math.sqrt(S.g < .8 ? 1.6 : S.g > 1.5 ? .5 : 1) / (1 + P0.radRatio * 2) };
      this.plants.push(grp); this.group.add(grp);
    }
  }

  /** Per-frame: wind sway and bioluminescent pulse. `sway` is 0 when reduced motion is requested. */
  tick(t, wind, sway) {
    for (const p of this.plants) {
      const u = p.userData, k = u.amp * wind * sway;
      p.rotation.z = Math.sin(t * u.sp + u.ph) * k;
      p.rotation.x = Math.cos(t * u.sp * .8 + u.ph * 1.7) * k * .7;
    }
    const pulse = sway ? .85 + .15 * Math.sin(t * 1.6) : 1, gi = this.glow > .12 ? this.glow * 1.6 : 0;
    this.leafMats.forEach(m => m.emissiveIntensity = gi * pulse);
    this.trunkMats.forEach(m => m.emissiveIntensity = gi * 1.4 * pulse);
  }
}
