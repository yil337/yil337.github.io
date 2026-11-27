// The room: geometry and baked light from Blender (tools/blender), and the reveal that takes every piece from
// wireframe to flat colour to lit. Each piece carries one number, t: 0 is the unrendered hologram, 1 the finished
// frame. The passes sweep up through a piece from its base, so a piece is "rendered" in front of the visitor.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const FX_LAYER = 1;
const DIR = 'assets/room2/'; // the second, roomier room; the first one is still in assets/room/
// How bright each emitter is drawn (colour, multiplier). The light they throw on the room is in the bake.
const EMIT = {
  EM_led: [0x35e08a, 2.3], EM_ledWarm: [0xffb46b, 2.1], EM_ledCool: [0x8fc7ff, 2.0], EM_warm: [0xffd2a0, 3.0], EM_fan: [0x35e08a, 2.2],
  EM_neon: [0x52ffa6, 3.0], EM_key: [0xbfffe0, 0.5], EM_dot: [0x35e08a, 2.6], EM_dotAmber: [0xffb14a, 2.6], EM_dotRed: [0xff5a4a, 2.6],
  EM_cab: [0xfff1dc, 1.5], EM_ring: [0xfff6ea, 2.0], EM_panel: [0xdfe9ff, 1.0],
};
export const G = { uTime: { value: 0 }, uHolo: { value: new THREE.Color(0x35e08a) }, uAlbedo: { value: 0.42 } };

const PARS = /* glsl */ `
uniform float uT; uniform float uY0; uniform float uY1; uniform float uTime; uniform vec3 uHolo; uniform float uAlbedo;
varying vec3 vWPos;
// where this fragment is in the piece's reveal: the passes rise from the base of the piece
float rvFront() { float h = clamp((vWPos.y - uY0) / max(uY1 - uY0, 0.001), 0.0, 1.0); return uT * 2.3 - h * 0.8; }
float rvGauss(float x, float c, float w) { float d = (x - c) / w; return exp(-d * d); }
`;
const LIT = /* glsl */ `
{
  float f = rvFront();
  float flatK = smoothstep(0.02, 0.3, f), litK = smoothstep(0.75, 1.3, f);
  float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
  vec3 holo = uHolo * (0.010 + 0.035 * rim);                 // unrendered: a dark solid that only catches the edge light
  vec3 col = mix(holo, diffuseColor.rgb * uAlbedo, flatK);    // albedo pass: colour without light
  col = mix(col, gl_FragColor.rgb, litK);                     // lighting pass: the baked light arrives
  float live = step(0.0005, uT) * (1.0 - step(0.9995, uT));
  col += uHolo * (1.5 * rvGauss(f, 0.16, 0.07) + 0.5 * rvGauss(f, 1.02, 0.12)) * live;   // the scan lines that carry each pass
  gl_FragColor.rgb = col;
}`;
const EMITTED = /* glsl */ `
{
  float f = rvFront();
  float litK = smoothstep(0.75, 1.3, f);
  float n = fract(sin(floor(uTime * 22.0) * 12.9898 + uY0 * 37.0) * 43758.5453);
  float on = litK >= 0.999 ? 1.0 : litK * mix(0.25, 1.0, step(0.4, n));   // lamps and screens stutter as they come on
  gl_FragColor.rgb = mix(uHolo * 0.02, gl_FragColor.rgb, on);
}`;
const LM_CHUNK = THREE.ShaderChunk.lights_fragment_maps
  .replace('lightMapTexel.rgb * lightMapIntensity', 'lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity') // stored as sqrt(light / range)
  .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', ''); // the bake already holds the real ambient

function patch(mat, u, lit) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uT: u.uT, uY0: u.uY0, uY1: u.uY1, uTime: G.uTime, uHolo: G.uHolo, uAlbedo: G.uAlbedo });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <lights_fragment_maps>', LM_CHUNK)
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (lit ? LIT : EMITTED));
  };
  mat.customProgramCacheKey = () => (lit ? 'reveal-lit' : 'reveal-emit');
  mat.polygonOffset = true; mat.polygonOffsetFactor = 1; mat.polygonOffsetUnits = 1; // the hologram's lines sit on top of the solids
  return mat;
}

const lineVert = /* glsl */ `
uniform float uT; uniform float uY0; uniform float uY1;
varying float vF; varying float vDepth;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float h = clamp((wp.y - uY0) / max(uY1 - uY0, 0.001), 0.0, 1.0);
  vF = uT * 2.3 - h * 0.8;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const lineFrag = /* glsl */ `
uniform vec3 uHolo; uniform float uTime; uniform float uGain;
varying float vF; varying float vDepth;
void main() {
  float a = 1.0 - smoothstep(0.55, 1.15, vF);                       // the wireframe is drawn over by the lighting pass
  float d = (vF - 0.16) / 0.07;
  float scan = exp(-d * d);
  float flick = 0.86 + 0.14 * sin(uTime * 6.0 + vDepth * 2.7);
  a *= mix(1.0, 0.4, smoothstep(2.5, 9.0, vDepth));                 // far lines recede
  gl_FragColor = vec4(uHolo * (0.5 + 2.0 * scan) * flick * a * uGain, 1.0);
}`;

const FIXED = new Set(['floor', 'skirting', 'wall_n', 'wall_e', 'wall_s', 'wall_w', 'ceiling', 'window', 'door', 'city', 'rug', 'rug_desk', 'track', 'tv_panel', 'tv_slats', 'slats']); // the room itself: it does not hover or throw sparks
export async function loadRoom(renderer, paint, opts = {}) {
  // opts.oneZone: every piece belongs to one reveal (the room renders once). opts.hide: piece names left out of the room.
  const info = await fetch(DIR + 'room.json').then((r) => r.json());
  const draco = new DRACOLoader().setDecoderPath('vendor/three/examples/jsm/libs/draco/gltf/');
  const [gltf, lm] = await Promise.all([
    new GLTFLoader().setDRACOLoader(draco).loadAsync(DIR + 'room.glb'),
    new THREE.TextureLoader().loadAsync(DIR + info.lightmap.file),
  ]);
  draco.dispose();
  lm.flipY = false; // lightmap UVs come through glTF, which counts V from the top
  lm.colorSpace = THREE.NoColorSpace;
  lm.generateMipmaps = false;
  lm.minFilter = lm.magFilter = THREE.LinearFilter;
  lm.channel = 1;
  const lmK = info.lightmap.range * Math.PI; // three.js treats a lightmap as irradiance, hence the factor of pi

  const root = new THREE.Group();
  root.name = 'room';
  gltf.scene.updateMatrixWorld(true);
  const byPiece = new Map();
  for (const node of [...gltf.scene.children]) {
    const key = node.userData.piece || node.name;
    if (opts.hide?.has(key)) continue;
    if (!byPiece.has(key)) byPiece.set(key, { name: key, zone: opts.oneZone ? 0 : node.userData.zone ?? 0, nodes: [] });
    byPiece.get(key).nodes.push(node);
  }
  const pieces = [], screens = {}, pictures = {}, emitters = [];
  const box = new THREE.Box3(), size = new THREE.Vector3();
  const lineMatBase = new THREE.ShaderMaterial({
    vertexShader: lineVert, fragmentShader: lineFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: null, uY0: null, uY1: null, uTime: G.uTime, uHolo: G.uHolo, uGain: { value: 1 } },
  });
  for (const p of byPiece.values()) {
    const pivot = new THREE.Group();
    pivot.name = p.name;
    box.makeEmpty();
    for (const n of p.nodes) box.expandByObject(n);
    box.getCenter(pivot.position);
    box.getSize(size);
    const u = { uT: { value: 0 }, uY0: { value: box.min.y }, uY1: { value: box.max.y } };
    const edges = [];
    root.add(pivot);
    for (const n of p.nodes) {
      pivot.attach(n);
      n.traverse((o) => {
        if (!o.isMesh) return;
        const src = o.material, name = src.name.split('.')[0];
        let m;
        if (name in EMIT) {
          const [hex, k] = EMIT[name];
          m = patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), name }), u, false);
          emitters.push(m);
        } else if (name.startsWith('SCR_') || name === 'CITY') {
          m = patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(name === 'CITY' ? 1 : 0.92), name }), u, false);
          (screens[name] ||= []).push(m);
        } else if (name === 'GLASS') {
          m = new THREE.MeshStandardMaterial({ color: 0xbfd8d2, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.045, depthWrite: false, name, envMapIntensity: 0.5 });
          o.layers.set(FX_LAYER); // clear glass stays out of the occlusion pass
          o.renderOrder = 5;
          o.userData.glass = true;
        } else {
          m = src.clone();
          m.name = name;
          m.lightMap = lm; m.lightMapIntensity = lmK;
          m.envMapIntensity = 0.55;
          if (m.emissive) { m.emissive.setScalar(0); m.emissiveMap = null; }
          patch(m, u, true);
          if (name.startsWith('IMG_')) { m.color.setScalar(1); (pictures[name] ||= []).push(m); }
        }
        o.material = m;
        o.frustumCulled = true;
        if (!o.userData.glass) {
          const e = new THREE.EdgesGeometry(o.geometry, 32);
          if (e.attributes.position.count) { e.applyMatrix4(o.matrixWorld); edges.push(e); } else e.dispose();
        }
      });
    }
    let lines = null;
    if (edges.length) {
      const geo = mergeGeometries(edges.map((e) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', e.attributes.position); return g; }));
      edges.forEach((e) => e.dispose());
      const mat = lineMatBase.clone();
      mat.uniforms = { uT: u.uT, uY0: u.uY0, uY1: u.uY1, uTime: G.uTime, uHolo: G.uHolo, uGain: { value: 1 } };
      lines = new THREE.LineSegments(geo, mat);
      lines.layers.set(FX_LAYER);
      lines.frustumCulled = false;
      root.add(lines);
      pivot.attach(lines);
    }
    pieces.push({ name: p.name, zone: p.zone, pivot, lines, u, center: pivot.position.clone(), size: Math.max(size.x, size.y, size.z), min: box.min.clone(), max: box.max.clone(), t: 0, goal: 0, pop: 9, order: 0, glass: [], k: 1, shell: FIXED.has(p.name) });
  }
  for (const p of pieces) p.pivot.traverse((o) => { if (o.userData.glass) p.glass.push(o); });
  // Within a zone the pieces arrive one after another, nearest the scan's starting point first.
  const zones = {};
  for (const p of pieces) (zones[p.zone] ||= { id: p.zone, pieces: [], z: 0, goal: 0 }).pieces.push(p);
  const SHELL_FIRST = ['floor', 'skirting', 'wall_n', 'wall_e', 'wall_s', 'wall_w', 'ceiling'];
  for (const z of Object.values(zones)) {
    const o = opts.origin?.clone() || (info.zones[z.id] ? new THREE.Vector3(...info.zones[z.id]) : new THREE.Vector3());
    const rank = (p) => { const i = SHELL_FIRST.indexOf(p.name); return i >= 0 ? -10 + i : p.center.distanceTo(o) - p.size * 0.25; }; // big things lead
    z.pieces.sort((a, b) => rank(a) - rank(b));
    z.pieces.forEach((p, i) => { p.order = z.pieces.length > 1 ? i / (z.pieces.length - 1) : 0; });
    z.origin = o;
  }
  if (paint) await paint({ screens, pictures, renderer });
  return { info, root, pieces, zones, screens, pictures, emitters, lightmap: lm };
}

const SPREAD = 1.6; // how far apart in a zone's progress the first and last piece start
export function stepReveal(room, dt, juice, onPop) {
  for (const z of Object.values(room.zones)) {
    // the zone's own progress follows its goal at a bounded speed, so a fast scroll cannot skip the performance
    const rate = dt / (z.goal > z.z ? z.up ?? 3.4 : 1.1);
    z.z = z.goal > z.z ? Math.min(z.goal, z.z + rate) : Math.max(z.goal, z.z - rate);
    for (const p of z.pieces) {
      const S = z.spread ?? SPREAD;
      const goal = THREE.MathUtils.clamp(z.z * (1 + S) - p.order * S, 0, 1);
      const was = p.t;
      p.t = goal;
      p.u.uT.value = p.t;
      if (was < 0.06 && p.t >= 0.06) { p.pop = 0; onPop?.(p); }
      const lit = p.t >= 0.999;
      if (p.lines) p.lines.visible = !lit;
      for (const g of p.glass) g.visible = p.t > 0.5;
      let k = 1;
      if (p.pop < 1.2) {
        p.pop += dt;
        if (juice) k = 1 + 0.13 * Math.exp(-6 * p.pop) * Math.cos(17 * p.pop); // a spring as the piece becomes solid
      }
      k = Math.max(1e-4, k * p.k); // p.k: a device may fold a piece away (the keyboard makes room for the city)
      if (p.pivot.scale.x !== k) p.pivot.scale.setScalar(k);
      // an unrendered piece hovers a few centimetres off its place and drops in as it turns solid
      const lift = juice && !p.shell ? 0.06 * (1 - THREE.MathUtils.smoothstep(p.t, 0.02, 0.2)) : 0;
      p.pivot.position.y = p.center.y + lift;
    }
  }
}

// Sparks: a handful of bright pixels thrown off a piece at the moment it turns solid.
export function createSparks(scene, count = 700) {
  const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), life = new Float32Array(count), col = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.022, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  pts.layers.set(FX_LAYER);
  pts.frustumCulled = false;
  scene.add(pts);
  let next = 0, alive = 0;
  return {
    burst(p, n = 14) {
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % count;
        const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 0.5;
        const hx = (p.max.x - p.min.x) / 2, hz = (p.max.z - p.min.z) / 2;
        pos[i * 3] = p.center.x + Math.cos(a) * hx * r; pos[i * 3 + 1] = p.min.y + Math.random() * (p.max.y - p.min.y) * 0.35; pos[i * 3 + 2] = p.center.z + Math.sin(a) * hz * r;
        const sp = 0.25 + Math.random() * 0.6;
        vel[i * 3] = Math.cos(a) * sp * 0.6; vel[i * 3 + 1] = 0.5 + Math.random() * 0.9; vel[i * 3 + 2] = Math.sin(a) * sp * 0.6;
        life[i] = 0.5 + Math.random() * 0.5;
      }
      alive = Math.max(alive, 1.2);
    },
    update(dt) {
      if (alive <= 0) { pts.visible = false; return; }
      pts.visible = true; alive -= dt;
      for (let i = 0; i < count; i++) {
        if (life[i] <= 0) { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
        life[i] -= dt;
        vel[i * 3 + 1] -= 1.6 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const k = Math.max(0, life[i]) * 2.2;
        col[i * 3] = 0.25 * k; col[i * 3 + 1] = 1.6 * k; col[i * 3 + 2] = 0.9 * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    },
  };
}
