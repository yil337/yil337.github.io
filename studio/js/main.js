// Bootstrap: renderer, post chain, the scroll-driven tour, input, and the frame loop.
// The page is a guided tour of one closed room. Scrolling is the only control: each gesture moves one beat on.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadRoom, stepReveal, createSparks, G, FX_LAYER } from './room.js';
import { createScreens } from './screens.js';
import { createRobot } from './robot.js';
import { buildTour, screensFor, linksFor } from './tour.js';
import { createDevices } from './devices.js';
import { initUI } from './ui.js';
import * as sfx from './sfx.js';

const el = document.getElementById('scene');
if (!document.createElement('canvas').getContext('webgl2')) {
  document.getElementById('ui').innerHTML = '<p class="nojs">This studio needs WebGL 2, which this browser does not have. <a href="assets/resume.pdf">Here is my résumé instead.</a></p>';
  throw new Error('WebGL 2 is not available');
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);
const mix = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;

const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance' });
const lite = Math.min(screen.width, screen.height) < 760 || (navigator.hardwareConcurrency || 8) <= 4;
// Resolution follows a pixel budget: every post pass costs in proportion to the pixels drawn.
const PIXELS = lite ? 1.4e6 : 2.6e6;
let quality = 1;
// A phone has few CSS pixels, so the budget already allows it two device pixels to each; capped lower than that it
// looked soft on its dense screen. If the frame rate cannot be held, watchPace() gives resolution back a step at a time.
const dprFor = (w, h) => Math.max(0.75, Math.min(window.devicePixelRatio || 1, lite ? 2 : 1.75, Math.sqrt(PIXELS / Math.max(1, w * h))) * quality);
renderer.setPixelRatio(1);
renderer.setSize(Math.max(1, innerWidth), Math.max(1, innerHeight));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.55;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030506);
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new RoomEnvironment();
  scene.environment = pmrem.fromScene(env, 0.04).texture;
  env.dispose(); pmrem.dispose();
  scene.environmentIntensity = 0.22;
}
const camera = new THREE.PerspectiveCamera(50, 1.6, 0.05, 60);
camera.layers.enable(FX_LAYER);
const aoCamera = camera.clone(); // the same view without the FX layer: wireframe lines, glass and glows stay out of the AO buffers

// ---------- post: one multisampled scene pass, AO and bloom at half size, grade inside the output pass ----------
const AO_SCALE = 0.5, BLOOM_SCALE = 0.4;
const gtao = new GTAOPass(scene, aoCamera, 16, 16);
gtao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.3, thickness: 1.2, scale: 1.15, samples: 8, screenSpaceRadius: false });
gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 8 });
gtao.blendIntensity = 0.75;
// Off by default: the lightmap already holds the room's occlusion (compared side by side, the pictures match), and
// leaving it out saves a second pass over the whole scene. ?ao=1 turns it back on.
gtao.enabled = query.has('ao');
class SceneAOPass extends Pass {
  constructor() {
    super();
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 }); // measured on an M4: 4 samples cost 2.8 ms more in the widest view
    this.copy = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms), vertexShader: CopyShader.vertexShader, fragmentShader: CopyShader.fragmentShader, depthTest: false, depthWrite: false }));
  }
  setSize(w, h) { this.target.setSize(w, h); gtao.setSize(Math.max(1, Math.round(w * AO_SCALE)), Math.max(1, Math.round(h * AO_SCALE))); }
  render(r, writeBuffer) {
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    if (gtao.enabled) gtao.render(r, writeBuffer, this.target);
    else { this.copy.material.uniforms.tDiffuse.value = this.target.texture; r.setRenderTarget(writeBuffer); this.copy.render(r); }
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
composer.addPass(new SceneAOPass());
const bloom = new UnrealBloomPass(new THREE.Vector2(16, 16), 0.26, 0.6, 1.5);
{ const size = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => size(w * BLOOM_SCALE, h * BLOOM_SCALE); }
composer.addPass(bloom);
const grade = new OutputPass();
grade.uniforms.uTime = { value: 0 }; grade.uniforms.uVignette = { value: 0.16 }; grade.uniforms.uPost = { value: 1 };
grade.material.fragmentShader = grade.material.fragmentShader
  .replace('uniform sampler2D tDiffuse;', 'uniform sampler2D tDiffuse; uniform float uTime; uniform float uVignette; uniform float uPost;')
  .replace('gl_FragColor = texture2D( tDiffuse, vUv );', `gl_FragColor = texture2D( tDiffuse, vUv );
			{
				vec2 p = ( vUv - 0.5 ) * vec2( 1.0, 1.1 );
				gl_FragColor.rgb *= mix( 1.0, mix( 1.0 - uVignette, 1.0, smoothstep( 0.95, 0.25, length( p ) ) ), uPost );
				float n = fract( sin( dot( vUv * vec2( 1733.0, 977.0 ) + fract( uTime ) * 61.0, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
				gl_FragColor.rgb += ( n - 0.5 ) * 0.006 * ( 0.4 + gl_FragColor.rgb );
			}`);
composer.addPass(grade);

// ---------- content and the room ----------
const ui0 = document.getElementById('ui');
const [contentList, site, extra, about] = await Promise.all(['content', 'site', 'extra', 'about'].map((n) => fetch(`data/${n}.json`).then((r) => r.json()))).catch(() => [[], {}, [], {}]);
contentList.push(...extra); // entries that have no page on the public site yet
const content = Object.fromEntries(contentList.map((p) => [p.slug, p]));
try { await Promise.race([document.fonts.load('20px "ZPixel"'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* system font */ }
const screens = createScreens(content, site, about);
// The room renders once, as one wave that starts where the visitor stands.
const room = await loadRoom(renderer, (parts) => screens.init(parts), { oneZone: true, origin: new THREE.Vector3(1.0, 1.0, -0.75) });
scene.add(room.root);
const devices = createDevices({ scene, content, room, renderer });
const robot = createRobot(scene);
{ // what is under the guide: the nearest upward face below it, looked for only in the pieces it is over
  const down = new THREE.Raycaster(), from = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
  robot.setGround((x, y, z) => {
    from.set(x, y + 0.02, z); down.set(from, DOWN); down.far = 0.6;
    let best = null;
    for (const p of room.pieces) {
      if (p.t < 0.999 || x < p.min.x - 0.02 || x > p.max.x + 0.02 || z < p.min.z - 0.02 || z > p.max.z + 0.02 || p.min.y > y || p.max.y < y - 0.6) continue;
      for (const hit of down.intersectObject(p.pivot, true)) {
        if (!hit.object.isMesh || !hit.face) continue;
        if (hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y < 0.6) continue; // tops only
        if (best == null || hit.point.y > best) best = hit.point.y;
        break;
      }
    }
    return best;
  });
}
const sparks = createSparks(scene);
const beats = buildTour(content);
const N = beats.length;

// stops: camera poses by key, in three.js space
const STOP = {};
for (const s of room.info.stops) STOP[s.key] = { pos: new THREE.Vector3(...s.pos), tgt: new THREE.Vector3(...s.tgt), fov: s.fov };
STOP.intro.fov = 72;
STOP.intro2 = { pos: STOP.intro.pos.clone().lerp(STOP.intro.tgt, 0.12), tgt: STOP.intro.tgt.clone(), fov: 68 };
// every other stop (games, board, screen, city, edu, skills, pano) is placed in tools/blender/build_scene.py, next to the furniture it looks at
const shell = room.zones[0]; // the one reveal: the whole room

// ---------- sound ----------
let soundOn = true, paused = false, started = false; // started: PRESS START has been pressed (that press is what lets the browser play sound)
const api = {
  content, contentList, site, beats, reduceMotion, showStats: query.has('fps'),
  setSound(on) { soundOn = on; sfx.sfx.enabled = on; if (on) sfx.unlock().then(() => { toneOn = shell.z > 0.6; sfx.roomTone(toneOn); }); else { toneOn = false; sfx.roomTone(false); } },
  setPaused(p) { paused = p; },
  blip(ch) { if (soundOn) sfx.voice(ch, beats[active]?.mood === 'happy' ? 1.12 : 1); },
  tick() { if (soundOn) sfx.tick(); },
  tock() { if (soundOn) sfx.tock(); },
};
const ui = initUI(api);

// ---------- the tour state: one number ----------
// sT is always a whole beat; s eases towards it. One gesture moves one beat: that keeps the pacing the author's.
let s = 0, sT = 0, active = -1, vw = 1, vh = 1, elapsed = 0;
const wrapN = (x) => ((x % N) + N) % N;
const nearest = (i) => { const base = Math.round(sT / N) * N; let best = base + i; for (const c of [base + i - N, base + i + N]) if (Math.abs(c - sT) < Math.abs(best - sT)) best = c; return best; };
function stepBeat(dir) { if (!started) return; sT = Math.round(sT) + dir; sfx.unlock(); if (soundOn) sfx.whoosh(dir > 0); }
api.goTo = (i) => { if (!started) return; sT = nearest(i); sfx.unlock(); if (soundOn) sfx.whoosh(true); };
const gesture = { acc: 0, last: -9, fired: -9, pull: 0, prev: 0 };
function scrollBy(px) { // wheel or touch travel in pixels; positive is onward
  const now = performance.now() / 1000;
  if (now - gesture.last > 0.2) { gesture.acc = 0; gesture.fired = -9; } // a new gesture
  gesture.last = now;
  const m = Math.abs(px), again = now - gesture.fired < 5; // again: still the gesture that already moved a beat
  if (again) { // a trackpad keeps gliding after the fingers lift: that fading tail must not skip a second beat
    const fresh = (m > gesture.prev * 1.5 && m > 30) || m >= 90; // a new push, or a mouse wheel still turning
    gesture.prev = m;
    if (!fresh) { gesture.acc = 0; return; }
  } else gesture.prev = m;
  gesture.acc += px;
  if (Math.abs(gesture.acc) > (again ? 260 : 50) && now - gesture.fired > 0.85) { stepBeat(Math.sign(gesture.acc)); gesture.fired = now; gesture.acc = 0; }
}
addEventListener('wheel', (e) => {
  if (ui.indexOpen()) return;
  e.preventDefault();
  scrollBy(clamp(e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, -120, 120));
}, { passive: false });
let touchY = null;
let touchX = 0;
addEventListener('touchstart', (e) => { if (!ui.indexOpen() && e.target === el) { touchY = e.touches[0].clientY; touchX = e.touches[0].clientX; } }, { passive: true });
addEventListener('touchmove', (e) => {
  if (touchY == null) return;
  const y = e.touches[0].clientY, x = e.touches[0].clientX, dx = x - touchX, dy = y - touchY;
  if (Math.abs(dx) > Math.abs(dy) * 1.2) lookBy(dx, 0); else scrollBy(-dy * 1.6);
  touchY = y; touchX = x; e.preventDefault();
}, { passive: false });
addEventListener('touchend', () => { touchY = null; });
addEventListener('keydown', (e) => {
  if (ui.indexOpen() || e.target.closest?.('a, button, input')) return;
  if (['ArrowDown', 'PageDown', ' ', 'Enter', 'ArrowRight'].includes(e.key)) { e.preventDefault(); stepBeat(1); }
  if (['ArrowUp', 'PageUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); stepBeat(-1); }
  if (e.key === 'Home') { e.preventDefault(); api.goTo(0); }
});
// the guide can be poked
const QUIPS = ['beep.', 'hey!', 'exit code 0.', 'that tickles.', 'still rendering.', 'segfault… kidding.', 'sudo scroll down.'];
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let quipTimer = null;
function overGuide(e) { ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObject(robot.group, true).length > 0; }
el.addEventListener('click', (e) => {
  sfx.unlock();
  if (!overGuide(e)) return;
  robot.poke();
  if (soundOn) sfx.tock();
  const b = beats[active];
  ui.say([QUIPS[Math.floor(Math.random() * QUIPS.length)]], b?.cue, b ? linksFor(b, content, site) : []);
  clearTimeout(quipTimer);
  quipTimer = setTimeout(() => { if (beats[active] === b && b) ui.say(b.say, b.cue, linksFor(b, content, site), !!b.big, !!b.contact); }, 2200);
});
// Looking around: drag to turn the view at any stop. The tour still decides where you stand.
const look = { yaw: 0, pitch: 0, yawT: 0, pitchT: 0, drag: null, spin: 0, spinK: 0, held: -9 };
function lookBy(dx, dy) {
  const free = beats[active]?.pan === 'spin';
  look.yawT += dx * 0.0034; look.pitchT = clamp(look.pitchT + dy * 0.0024, -0.42, 0.42);
  if (!free) look.yawT = clamp(look.yawT, -1.3, 1.3);
  look.held = performance.now() / 1000;
}
el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch' && !overGuide(e)) { look.drag = { x: e.clientX, y: e.clientY }; el.setPointerCapture?.(e.pointerId); } });
el.addEventListener('pointermove', (e) => {
  if (look.drag) { lookBy(e.clientX - look.drag.x, e.clientY - look.drag.y); look.drag.x = e.clientX; look.drag.y = e.clientY; el.style.cursor = 'grabbing'; return; }
  el.style.cursor = overGuide(e) ? 'pointer' : 'grab';
});
addEventListener('pointerup', () => { look.drag = null; });
const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
addEventListener('pointermove', (e) => { pointer.tx = (e.clientX / innerWidth) * 2 - 1; pointer.ty = (e.clientY / innerHeight) * 2 - 1; });

// ---------- camera ----------
const ease = (t) => t * t * t * (t * (6 * t - 15) + 10);
const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();
const fovFor = (fov) => { const a = vw / vh; return a >= 1.45 ? fov : THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * Math.min(2.4, 1.45 / a))); };
function poseAt(x, pos, tgt) {
  const i = Math.floor(x), f = ease(x - i), A = STOP[beats[wrapN(i)].stop], B = STOP[beats[wrapN(i + 1)].stop];
  pos.lerpVectors(A.pos, B.pos, f); tgt.lerpVectors(A.tgt, B.tgt, f);
  // a long move rises a little on the way, so the camera clears the furniture between stops
  const far = A.pos.distanceTo(B.pos);
  pos.y += Math.sin(Math.PI * f) * Math.min(0.28, far * 0.07);
  return mix(A.fov, B.fov, f);
}
/** A point in front of a stop's camera: d metres ahead, x and y as fractions of the half view. */
function spotAt(st, d, x, y, out) {
  _f.subVectors(st.tgt, st.pos).normalize();
  _r.crossVectors(_f, camera.up).normalize();
  _u.crossVectors(_r, _f);
  const hh = Math.tan(THREE.MathUtils.degToRad(fovFor(st.fov)) / 2) * d;
  return out.copy(st.pos).addScaledVector(_f, d).addScaledVector(_r, x * hh * (vw / vh)).addScaledVector(_u, y * hh);
}
/** Where the guide hovers for a beat: a point in front of that beat's camera. */
function botSpot(beat, out) {
  const st = STOP[beat.stop], b = beat.bot;
  if (beat.pan === 'spin' && beats[active] === beat) { // keep its place in the frame while the view turns
    camera.getWorldDirection(_f); _r.crossVectors(_f, camera.up).normalize(); _u.crossVectors(_r, _f);
    const hh2 = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * b.d;
    return out.copy(camera.position).addScaledVector(_f, b.d).addScaledVector(_r, b.x * hh2 * (vw / vh)).addScaledVector(_u, b.y * hh2);
  }
  _f.subVectors(st.tgt, st.pos).normalize();
  _r.crossVectors(_f, camera.up).normalize();
  _u.crossVectors(_r, _f);
  const hh = Math.tan(THREE.MathUtils.degToRad(fovFor(st.fov)) / 2) * b.d, hw = hh * (vw / vh);
  const narrow = vw / vh < 1;
  return out.copy(st.pos).addScaledVector(_f, b.d).addScaledVector(_r, (narrow ? b.nx ?? b.x * 0.7 : b.x) * hw).addScaledVector(_u, (narrow ? b.ny ?? Math.max(b.y, 0.3) : b.y) * hh); // nx, ny: its own place in an upright window
}

// ---------- frame ----------
const RENDER_SECONDS = 6, RENDER_SPREAD = 5.5; // the one performance: a wave of pieces, each taking about a second
function zoneGoals(c) {
  // The first scroll renders the room; the wrap back to the start clears it. A small dead band keeps a hesitant gesture from starting either.
  shell.goal = c > N - 1 ? 1 - clamp((c - (N - 1) - 0.1) / 0.6, 0, 1) : clamp((c - 0.1) / 0.5, 0, 1);
  shell.up = RENDER_SECONDS; shell.spread = RENDER_SPREAD;
}
function arrive(i) {
  const b = beats[i];
  look.yawT = 0; look.pitchT = 0; if (b.pan !== 'spin') { look.yaw %= Math.PI * 2; }
  const secs = ui.say(b.say, b.cue, linksFor(b, content, site), !!b.big, !!b.contact, b.bot.w ? Math.round(Math.min(440, b.bot.w * vw)) : 0);
  robot.talk(secs + 0.2);
  robot.mood(b.mood || 'idle');
  ui.title(!!b.title);
  for (const [name, st] of Object.entries(screensFor(b, content))) screens.set(name, st).then((changed) => { if (changed && active >= 0 && room.screens[name]) flash[name] = 1; });
  devices.show(b);
  if (b.kind === 'courses') { // the course cards are laid out for this stop's view, whatever the window's shape
    const st = STOP[b.stop];
    _f.subVectors(st.tgt, st.pos).normalize(); _r.crossVectors(_f, camera.up).normalize(); _u.crossVectors(_r, _f);
    devices.courses.show({ pos: st.pos, f: _f.clone(), r: _r.clone(), u: _u.clone(), fov: fovFor(st.fov), aspect: vw / vh });
  } else devices.courses.show(null);
  if (soundOn && active >= 0) { if (b.kind === 'job') sfx.scribble(); if (b.kind === 'edu' || b.kind === 'skills') sfx.paper(); }
  if (b.cap) { // the caption layer hangs in front of this stop's camera, facing it
    const st = STOP[b.stop], narrow = vw / vh < 1, w = narrow ? 0.92 : b.cap.w;
    spotAt(st, b.cap.d, narrow ? 0 : b.cap.x, narrow ? -0.5 : b.cap.y, spot);
    _c.subVectors(st.pos, st.tgt).normalize().add(spot); // flat to this stop's view, so the type sits square on screen
    devices.caption(content[b.card], b, spot, _c, w * 2 * Math.tan(THREE.MathUtils.degToRad(fovFor(st.fov)) / 2) * b.cap.d * (vw / vh));
  } else devices.caption(null);
  if (active >= 0 && soundOn) sfx.note(i % 8);
  active = i;
}
const flash = {}; // a screen brightens for a moment when its picture changes
const spot = new THREE.Vector3(), proj = new THREE.Vector3();
let scanning = null, toneOn = false, popped = 0;
const scanAt = new THREE.Vector3(4, 1.0, -2.5);
function step(dt, t) {
  elapsed = t;
  // a gesture that has not yet committed leans the view a little towards where it would go
  const live = performance.now() / 1000 - gesture.last < 0.2 && performance.now() / 1000 - gesture.fired > 0.85;
  gesture.pull += ((live ? clamp(gesture.acc / 50, -1, 1) * 0.05 : 0) - gesture.pull) * Math.min(1, dt * 10);
  s += (sT + gesture.pull - s) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 3.6));
  const c = wrapN(s), i = wrapN(Math.round(s));
  if (started && i !== active && Math.abs(s - Math.round(s)) < 0.42) arrive(i);
  zoneGoals(c);
  stepReveal(room, reduceMotion ? 99 : dt, !reduceMotion, (p) => { popped++; scanAt.copy(p.center); if (soundOn) sfx.pop(p.size); if (!reduceMotion && !p.shell) sparks.burst(p, p.size > 0.6 ? 20 : 10); });
  sparks.update(dt);
  // camera
  const fov = poseAt(s, camPos, camTgt);
  pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3); pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
  _f.subVectors(camTgt, camPos); const dist = _f.length(); _f.normalize();
  _r.crossVectors(_f, camera.up).normalize(); _u.crossVectors(_r, _f);
  const sway = reduceMotion ? 0 : 1;
  camera.position.copy(camPos).addScaledVector(_r, (pointer.x * 0.03 + Math.sin(t * 0.31) * 0.008 * sway) * dist).addScaledVector(_u, (-pointer.y * 0.02 + Math.sin(t * 0.23) * 0.006 * sway) * dist);
  // turning the view: the visitor's drag, plus the slow pan some stops have of their own
  const pan = beats[i].pan, nowS = performance.now() / 1000, idle = nowS - look.held > 2.2 && !look.drag;
  look.spinK += ((pan === 'spin' ? 1 : 0) - look.spinK) * Math.min(1, dt * 1.5);
  if (pan === 'spin' && idle && !reduceMotion) look.spin += dt * 0.2; // a full turn in about half a minute
  if (look.spinK < 0.002) look.spin = 0;
  const swayYaw = pan === 'sway' && !reduceMotion ? Math.sin(t * 0.22) * 0.3 : 0;
  look.sway = (look.sway || 0) + (swayYaw - (look.sway || 0)) * Math.min(1, dt * 2);
  look.yaw += (look.yawT - look.yaw) * Math.min(1, dt * 9); look.pitch += (look.pitchT - look.pitch) * Math.min(1, dt * 9);
  const yaw = look.yaw + look.sway + look.spin * look.spinK;
  _c.subVectors(camTgt, camera.position);
  _c.applyAxisAngle(camera.up, yaw); // grab convention: dragging right pulls the room to the right
  _a.crossVectors(_c, camera.up).normalize();
  _c.applyAxisAngle(_a, look.pitch);
  camera.lookAt(_b.copy(camera.position).add(_c));
  const f2 = fovFor(fov);
  if (Math.abs(camera.fov - f2) > 1e-3) { camera.fov = f2; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  aoCamera.copy(camera); aoCamera.layers.set(0);
  // which zone is being rendered right now, with a sound for the start and the end of each
  scanning = null;
  for (const z of Object.values(room.zones)) {
    if (z.goal > z.z + 1e-4 && z.z < 0.995 && !scanning) scanning = z;
    if (z.prev !== undefined && soundOn) {
      if (z.prev <= 0 && z.z > 0) sfx.thunk();
      if (z.prev < 1 && z.z >= 1) sfx.done();
      if (z.id === 0 && z.prev >= 1 && z.z < 1) sfx.down();
    }
    z.prev = z.z;
  }
  sfx.scanHum(!!scanning && soundOn, shell.z);
  // the guide flies ahead to the beat being approached
  const lead = beats[wrapN(Math.round(s + (sT > s + 0.02 ? 0.22 : sT < s - 0.02 ? -0.22 : 0)))];
  robot.goTo(botSpot(lead, spot), lead.bot.s ?? 1);
  robot.lookAt(camera.position);
  robot.scan(!!scanning, scanning ? scanAt : undefined); // its beam follows the piece that just arrived
  robot.update(dt, t);
  // the devices switch on once the room is there
  const lit = shell.z;
  for (const ev of devices.update(dt, t, reduceMotion ? Math.round(lit) : lit)) {
    if (!soundOn) continue;
    if (ev === 'strike') sfx.zap(); else if (ev === 'grow') sfx.pop(0.2 + Math.random() * 0.5);
    else if (ev.startsWith('deal')) sfx.deal(+ev.slice(4)); else if (ev.startsWith('land')) sfx.land(+ev.slice(4));
    else if (ev === 'step') sfx.tick(); else sfx.tock();
  }
  // read-outs
  if (shell.z <= 0) popped = 0;
  if (scanning) ui.pass(`${Math.min(popped, room.pieces.length)} / ${room.pieces.length}`, lit < 0.3 ? 'WIREFRAME' : lit < 0.7 ? 'ALBEDO' : 'LIGHTING', lit, true);
  else ui.pass('', '', 1, false);
  grade.uniforms.uPost.value = lit;
  grade.uniforms.uTime.value = t;
  bloom.strength = mix(0.8, 0.26, lit);
  bloom.threshold = mix(0.9, 1.5, lit); // the hologram glows; the finished room only blooms at its lamps
  gtao.blendIntensity = mix(0.3, 0.75, lit);
  const wantTone = lit > 0.6 && soundOn;
  if (wantTone !== toneOn) { toneOn = wantTone; sfx.roomTone(toneOn); }
  G.uTime.value = t;
  if (!reduceMotion) for (let k = 0; k < room.emitters.length; k++) { // the strips breathe, the neon sign stutters now and then
    const m = room.emitters[k];
    m.userData.base ||= m.color.clone();
    let lv = 1 + 0.05 * Math.sin(t * 1.3 + k * 1.7);
    if (m.name === 'EM_neon') lv *= Math.sin(t * 0.7) > 0.985 ? 0.55 + 0.45 * Math.round(Math.sin(t * 60) * 0.5 + 0.5) : 1;
    m.color.copy(m.userData.base).multiplyScalar(lv);
  }
  for (const name in flash) {
    flash[name] = Math.max(0, flash[name] - dt * 3.2);
    for (const m of room.screens[name] || []) m.color.setScalar(0.92 + flash[name] * flash[name] * 1.5);
    if (flash[name] <= 0) delete flash[name];
  }
  ui.progress(i, 0, beats[i].label);
  // what I say stays beside the guide
  proj.copy(robot.group.position).project(camera);
  const r = (0.12 * robot.state.scale / Math.max(0.2, robot.group.position.distanceTo(camera.position))) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * (vh / 2);
  ui.bubbleAt((proj.x * 0.5 + 0.5) * vw, (-proj.y * 0.5 + 0.5) * vh, r, beats[i].bot.x);
}
function draw() { composer.render(0.016); }
const timer = new THREE.Timer();
timer.connect(document);
const pace = { n: 0, sum: 0, cool: 150, before: 0, was: 1, done: false }, meter = { n: 0, sum: 0 };
function watchPace(dt) { // give up resolution a step at a time if the frame rate cannot be held; undo a step that buys nothing
  if (pace.done || document.hidden || !(dt > 0) || dt > 0.2) return;
  if (pace.cool > 0) { pace.cool--; return; }
  pace.sum += dt;
  if (++pace.n < 75) return;
  const avg = pace.sum / pace.n;
  pace.n = 0; pace.sum = 0;
  if (pace.before && avg > pace.before * 0.9) { quality = pace.was; pace.done = true; resize(); return; }
  pace.before = 0;
  if (avg > 0.021 && quality > 0.62) { pace.before = avg; pace.was = quality; quality *= 0.84; pace.cool = 45; resize(); }
}
function frame() {
  if (!(innerWidth > 0 && innerHeight > 0)) return;
  timer.update();
  const dt = timer.getDelta();
  watchPace(dt);
  if (dt > 0 && dt < 0.5) { meter.sum += dt; if (++meter.n >= 30) { ui.stats(Math.round(meter.n / meter.sum), ((meter.sum / meter.n) * 1000).toFixed(1)); meter.n = 0; meter.sum = 0; } }
  if (!paused) step(Math.min(dt, 0.05), timer.getElapsed());
  draw();
}
function resize(w = innerWidth, h = innerHeight, dpr = dprFor(w, h)) {
  if (!(w > 0 && h > 0)) return;
  vw = w; vh = h;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  aoCamera.copy(camera); aoCamera.layers.set(0);
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, w === innerWidth && h === innerHeight);
  composer.setPixelRatio(dpr); composer.setSize(w, h);
}
addEventListener('resize', () => resize());

// ---------- start ----------
resize();
const jump = (i) => { s = sT = i; zoneGoals(wrapN(i)); for (const z of Object.values(room.zones)) z.z = z.goal; };
const startAt = Math.max(0, beats.findIndex((b) => b.stop === (location.hash.slice(1) || '~')));
jump(query.has('beat') ? clamp(+query.get('beat') | 0, 0, N - 1) : startAt);
step(0, 0);
{ // warm up behind the loader: one frame with every piece mid-reveal compiles every program and uploads every buffer
  for (const p of room.pieces) { p.u.uT.value = 0.5; if (p.lines) p.lines.visible = true; }
  devices.warm(() => composer.render(0.016));
  step(0, 0);
}
renderer.setAnimationLoop(frame);
// PRESS START. A press (click, tap or key) is the only thing a browser accepts before it will play sound.
function start(withSound = true) {
  if (started) return;
  started = true;
  if (!withSound) { soundOn = false; sfx.sfx.enabled = false; ui.soundOff(); } else sfx.unlock().then(() => sfx.boot());
  devices.holo.unlock(); // this press is also what lets a phone play the game footage later
}
ui.ready(start);
addEventListener('pointerdown', () => devices.holo.unlock()); // and any later press, if the gate was skipped
if (query.has('beat') || query.has('nogate')) { ui.skipGate(); started = true; } // development: straight in; sound unlocks on the first click

// ---------- development hooks ----------
window.__tour = { beats, room, robot, screens, devices, STOP, sfx, start, state: () => ({ s, sT, active, beat: beats[active]?.stop, zones: Object.fromEntries(Object.values(room.zones).map((z) => [z.id, +z.z.toFixed(2)])) }), go: (i, instant) => { if (instant) { jump(i); active = -1; } else api.goTo(i); } };
window.__dbg = { gtao, bloom, grade, composer, renderer, scene, camera, resize, pace };
window.__advance = (seconds = 1) => { const n = Math.max(1, Math.round(seconds * 30)); for (let k = 0; k < n; k++) step(1 / 30, elapsed + 1 / 30); draw(); return window.__tour.state(); };
window.__shot = async (name = 'shot', beat = null, w = 1440, h = 900, opts = {}) => {
  // opts.z holds the reveal at a given progress (all zones, or only opts.zone) so a half-rendered state can be looked at
  resize(w, h, opts.dpr || 1);
  if (!started) { ui.skipGate(); started = true; }
  if (beat != null) { jump(beat); active = -1; }
  const held = Object.values(room.zones).filter((z) => opts.z != null && (opts.zone == null || z.id === opts.zone));
  const hold = () => { for (const z of held) { z.z = opts.z; z.goal = opts.z; } };
  hold();
  for (let k = 0; k < (opts.settle ?? 40); k++) { step(1 / 30, elapsed + 1 / 30); hold(); }
  await new Promise((r) => setTimeout(r, opts.wait ?? 350)); // let screens finish loading their pictures
  step(1 / 30, elapsed + 1 / 30); hold();
  for (const p of room.pieces) { const z = room.zones[p.zone], S = z.spread ?? 1.6; p.u.uT.value = THREE.MathUtils.clamp(z.z * (1 + S) - p.order * S, 0, 1); if (p.lines) p.lines.visible = p.u.uT.value < 0.999; }
  draw();
  const res = await fetch('/__shot?name=' + encodeURIComponent(name), { method: 'POST', body: renderer.domElement.toDataURL('image/jpeg', 0.92) });
  resize();
  return `${name}: ${res.status}`;
};
window.__bench = (n = 40, { trace = false } = {}) => {
  const gl = renderer.getContext(), px = new Uint8Array(4);
  renderer.info.autoReset = false;
  const run = () => { renderer.info.reset(); step(1 / 60, elapsed + 1 / 60); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  if (!trace) for (let k = 0; k < 5; k++) run();
  const t0 = performance.now(), each = [];
  for (let k = 0; k < n; k++) { const a = performance.now(); run(); each.push(performance.now() - a); }
  const ms = (performance.now() - t0) / n, r = renderer.info.render;
  const out = trace ? { avg: +ms.toFixed(2), over16: each.filter((v) => v > 16.6).length, worst: each.map((v, k) => [k, +v.toFixed(1)]).sort((a, b) => b[1] - a[1]).slice(0, 5) }
    : { ms: +ms.toFixed(2), calls: r.calls, tris: r.triangles, w: renderer.domElement.width, h: renderer.domElement.height };
  renderer.info.autoReset = true;
  return out;
};
