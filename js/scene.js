/* Renderer, camera, controls, lights and sky objects. Throws if WebGL is unavailable. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function createWorld(container, reducedMotion) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, .01);

  const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 1200);
  camera.position.set(30, 15, 38);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = .06;
  controls.target.set(0, 3, 0);
  controls.minDistance = 6; controls.maxDistance = 90;
  controls.maxPolarAngle = Math.PI / 2 - .03;
  controls.autoRotate = !reducedMotion; controls.autoRotateSpeed = .35;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  const sunDir = new THREE.Vector3(-.6, .42, -.65).normalize();
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.copy(sunDir).multiplyScalar(60);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
  sun.shadow.bias = -.0006;
  scene.add(sun);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x120d18, .6);
  scene.add(hemi);

  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 16), new THREE.MeshBasicMaterial({ fog: false }));
  sunDisc.position.copy(sunDir).multiplyScalar(420);
  scene.add(sunDisc);

  // Faint star field (unaffected by fog)
  const pts = new Float32Array(900);
  for (let i = 0; i < 300; i++) {
    const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u) * 700;
    pts.set([r * Math.cos(a), Math.abs(u) * 700 + 20, r * Math.sin(a)], i * 3);
  }
  const starsGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3));
  scene.add(new THREE.Points(starsGeo,
    new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: .55 })));

  const resize = () => {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  };
  addEventListener('resize', resize);

  return { renderer, scene, camera, controls, sun, hemi, sunDisc };
}
