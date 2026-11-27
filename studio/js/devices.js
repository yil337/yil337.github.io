// The devices in the room: things a real room does not have, each showing one kind of work.
//   holo      layered floating screens in front of the TV, playing real game footage
//   caption   the front layer: title, role and summary, in Z Squad's own interface language
//   countdown an LED sign under the TV counting down to Z Squad's launch
//   windows   project windows pulled out of the monitor, taking turns at the front
//   city      GitCity growing out of the desk mat (the keyboard folds away to make room)
//   courses   six course cards dealt out of the education print, with a cursor that moves from card to card
//   floaters  a levitating moon lamp and a levitating plant
// They are drawn live (nothing here is baked), and they only switch on once the room has been rendered.
import * as THREE from 'three';
import { FX_LAYER } from './room.js';
import { COURSES, COURSE_CARDS, EDU_SLOTS } from './tour.js';

const PIX = '"ZPixel", ui-monospace, Menlo, monospace', SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const INK = '#14110f', CREAM = '#f3ead2', GREEN = '#3df59b', ORANGE = '#f2a23a';
const sstep = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp;
const spring = (t, amp = 0.2, damp = 7, freq = 15) => (t <= 0 ? 0 : 1 - Math.exp(-damp * t) * (amp * Math.cos(freq * t) + (1 - amp)));

function canvasTex(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const api = { canvas: c, ctx: c.getContext('2d'), tex, w, h, redraw(fn) { api.ctx.clearRect(0, 0, w, h); fn(api.ctx, w, h); tex.needsUpdate = true; } };
  return api;
}
function lines(c, text, maxW) {
  const out = [];
  let line = '';
  for (const w of String(text).split(/\s+/)) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}
/** Title, role and summary without a panel: a chunky outlined title, a dark strip with a green bar, outlined body text. */
function drawCaption(c, w, h, p, beat) {
  c.lineJoin = 'round'; c.textBaseline = 'alphabetic';
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  let size = 104;
  c.font = `${size}px ${PIX}`;
  while (c.measureText(p.name).width > (w - 48) * 0.7 && size > 48) { size -= 4; c.font = `${size}px ${PIX}`; } // the title keeps to the left: the countdown sign shows beside it
  const ty = 108;
  c.lineWidth = Math.max(12, size * 0.2); c.strokeStyle = INK; c.strokeText(p.name, 22, ty + 7); c.strokeText(p.name, 22, ty); // a hard drop under the outline
  c.fillStyle = ORANGE; c.fillText(p.name, 22, ty);
  const strip = beat?.strip || [p.role, p.status].filter(Boolean).join('  ·  ');
  const count = beat?.n ? `${beat.k}/${beat.n}` : '';
  let fs = 30;
  c.font = `${fs}px ${PIX}`;
  while (c.measureText(strip).width + 150 > w - 30 && fs > 20) { fs -= 2; c.font = `${fs}px ${PIX}`; }
  const sw = c.measureText(strip).width + 52, sy = 140, sh = 56;
  c.fillStyle = INK; c.fillRect(22, sy, sw, sh);
  c.fillStyle = GREEN; c.fillRect(22, sy, 9, sh);
  c.fillStyle = CREAM; c.fillText(strip, 48, sy + sh / 2 + fs * 0.36);
  if (count) { c.fillStyle = INK; c.fillRect(22 + sw + 8, sy, 92, sh); c.fillStyle = GREEN; c.font = `30px ${PIX}`; c.textAlign = 'center'; c.fillText(count, 22 + sw + 54, sy + sh / 2 + 11); c.textAlign = 'left'; }
  let body = 38, ls;
  do { body -= 2; c.font = `600 ${body}px ${SANS}`; ls = lines(c, beat?.body || p.summary || '', w - 52); } while (ls.length * (body + 10) > h - 226 && body > 22);
  c.lineWidth = 7; c.strokeStyle = INK; c.fillStyle = CREAM;
  if ('letterSpacing' in c) c.letterSpacing = '0.6px';
  ls.forEach((t, i) => { const y = 250 + i * (body + 10); c.strokeText(t, 24, y); c.fillText(t, 24, y); });
}

const fitPix = (c, text, maxW, size) => { do { c.font = `${size}px ${PIX}`; size -= 1; } while (c.measureText(text).width > maxW && size > 16); };
/** The outline every card shares: cream edge, ink face, corners stepped like a sprite's. */
function cardBlank(c, w, h) {
  const n = 16;
  c.clearRect(0, 0, w, h);
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.fillStyle = CREAM; c.fillRect(n, 0, w - 2 * n, h); c.fillRect(0, n, w, h - 2 * n);
  c.fillStyle = INK; c.fillRect(n + 4, 10, w - 2 * n - 8, h - 20); c.fillRect(10, n + 4, w - 20, h - 2 * n - 8);
}
/** One course as a card: a picture, its number, the course's name, the course it was and what it used. */
function drawCourseCard(c, w, h, p, i, art, im) {
  cardBlank(c, w, h);
  const ax = 28, ay = 28, aw = w - 56, ah = Math.round(aw / 1.3); // the picture takes the top half (tools/course_art.py cuts them to this shape)
  c.fillStyle = '#1b211d'; c.fillRect(ax, ay, aw, ah);
  if (im) { const k = Math.max(aw / im.width, ah / im.height), sw = aw / k, sh = ah / k; c.drawImage(im, (im.width - sw) / 2, (im.height - sh) * (art.focus ?? 0.5), sw, sh, ax, ay, aw, ah); }
  c.fillStyle = ORANGE; c.fillRect(ax, ay, 96, 66);
  c.fillStyle = INK; c.font = `48px ${PIX}`; c.textAlign = 'center'; c.fillText(String(i + 1).padStart(2, '0'), ax + 48, ay + 50); c.textAlign = 'left';
  if (art.mine) { // a picture that is my own work says so
    c.font = `24px ${PIX}`;
    const t = art.mine === true ? 'MY WORK' : art.mine, tw = c.measureText(t).width + 36;
    c.fillStyle = INK; c.fillRect(ax + aw - tw, ay + ah - 44, tw, 44);
    c.fillStyle = GREEN; c.fillRect(ax + aw - tw, ay + ah - 44, 8, 44);
    c.fillStyle = CREAM; c.fillText(t, ax + aw - tw + 22, ay + ah - 13);
  }
  c.fillStyle = GREEN; c.fillRect(ax, ay + ah, aw, 6);
  const name = p.name.replace(/ — .*/, '');
  let size = 54, ls;
  c.font = `${size}px ${PIX}`;
  while (c.measureText(name).width > aw && size > 46) { size -= 2; c.font = `${size}px ${PIX}`; } // a name that nearly fits stays on one line
  if (c.measureText(name).width > aw) size = 54; // too long for one line even small: two lines at full size
  size += 2;
  do { size -= 2; c.font = `${size}px ${PIX}`; ls = lines(c, name, aw); } while (ls.length > 2 && size > 30);
  let y = ay + ah + 24 + size; // the text is set large: on screen a card is only some 260 pixels wide
  c.fillStyle = CREAM;
  for (const t of ls) { c.fillText(t, ax, y); y += size + 6; }
  y -= size + 6;
  if (art.code) { y += 46; c.fillStyle = GREEN; fitPix(c, art.code.toUpperCase(), aw, 30); c.fillText(art.code.toUpperCase(), ax, y); }
  if (art.note) { y += 40; c.fillStyle = CREAM; c.font = `600 25px ${SANS}`; c.fillText(art.note, ax, y); } // the one thing to know about it
  y += 64;
  let x = ax;
  c.font = `700 27px ${SANS}`; // small type: the pixel face breaks up at this size
  for (const t of String(p.stack || '').split(/\s*[\/·]\s*/).filter(Boolean)) { // what it used, as solid tags
    const tw = c.measureText(t).width + 26;
    if (x + tw > ax + aw && x > ax) { x = ax; y += 56; }
    c.fillStyle = CREAM; c.fillRect(x, y - 35, tw, 48);
    c.fillStyle = INK; c.fillText(t, x + 13, y - 2);
    x += tw + 10;
  }
  if (art.credit) { c.fillStyle = '#978d7c'; c.font = `17px ${SANS}`; c.fillText(art.credit, ax, h - 28); }
}
function drawCardBack(c, w, h) {
  cardBlank(c, w, h);
  c.fillStyle = '#20302a';
  for (let y = 46, r = 0; y < h - 50; y += 36, r++) for (let x = 46 + (r % 2) * 18; x < w - 50; x += 36) c.fillRect(x, y, 14, 14);
  c.fillStyle = INK; c.fillRect(w / 2 - 130, h / 2 - 92, 260, 184);
  c.fillStyle = ORANGE; c.fillRect(w / 2 - 130, h / 2 - 92, 260, 10); c.fillRect(w / 2 - 130, h / 2 + 82, 260, 10);
  c.fillStyle = CREAM; c.font = `112px ${PIX}`; c.textAlign = 'center'; c.fillText('YL', w / 2, h / 2 + 40); c.textAlign = 'left';
}

/** A flat screen that switches on like a tube: a bright line that opens into the picture. */
function makeScreen(map, w, h, { frame = 0x3df59b, backing = false } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat));
  let back = null;
  if (backing) { // a black screen behind the picture: a picture of another shape is shown whole, with bars, not cropped
    back = new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const bm = new THREE.Mesh(new THREE.PlaneGeometry(w, h), back);
    bm.position.z = -0.002; bm.userData.back = true;
    g.add(bm);
  }
  if (frame != null) {
    const x = w / 2, y = h / 2, lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute([-x, -y, 0, x, -y, 0, x, -y, 0, x, y, 0, x, y, 0, -x, y, 0, -x, y, 0, -x, -y, 0], 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(frame).multiplyScalar(1.3), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })));
  }
  g.traverse((o) => { o.layers.set(FX_LAYER); o.renderOrder = o.userData.back ? 19 : 20; });
  g.userData = { mat, back, on: 0, goal: 0, delay: 0, gain: 0.9, w, h };
  g.visible = false;
  return g;
}
function stepScreen(g, dt) {
  const u = g.userData;
  if (u.goal > u.on && u.delay > 0) { u.delay -= dt; return false; }
  const was = u.on;
  u.on = u.goal > u.on ? Math.min(u.goal, u.on + dt * 3.4) : Math.max(u.goal, u.on - dt * 7);
  g.visible = u.on > 0.001;
  if (!g.visible) return false;
  const open = sstep(u.on, 0.22, 1);
  g.scale.set(0.5 + 0.5 * sstep(u.on, 0, 0.28), Math.max(0.012, open), 1); // a line first, then it opens
  u.mat.opacity = Math.min(1, u.on * 4);
  if (u.back) u.back.opacity = u.mat.opacity;
  u.mat.color.setScalar(u.gain * (1 + (1 - open) * 2.4)); // over-bright while it strikes
  return was <= 0 && u.on > 0; // true on the frame it strikes
}

export function createDevices({ scene, content, room, renderer }) {
  const root = new THREE.Group();
  root.name = 'devices';
  scene.add(root);
  const tick = [], events = [];
  const loader = new THREE.TextureLoader(), texCache = new Map();
  function shot(name, pixel = false) {
    if (!texCache.has(name)) {
      const t = loader.load(`assets/shots/${name}.jpg`, (tx) => renderer.initTexture(tx)); // upload now, not on the frame it first shows
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      if (pixel) t.magFilter = THREE.NearestFilter;
      texCache.set(name, t);
    }
    return texCache.get(name);
  }

  // ---------------------------------------------------------------- holo: floating screens in front of the TV
  // Where things hang comes from the room itself (anchors written by tools/blender/build_scene.py).
  const A = (k) => new THREE.Vector3(...room.info.anchors[k]);
  const TV = A('tv'), [TVW, TVH] = room.info.tv || [1.34, 0.76], N = new THREE.Vector3(-1, 0, 0), R = new THREE.Vector3(0, 0, 1), U = new THREE.Vector3(0, 1, 0);
  const at = (d, a, b) => TV.clone().addScaledVector(N, d).addScaledVector(R, a).addScaledVector(U, b);
  const facing = (yaw = 0) => -Math.PI / 2 + yaw;
  // The TV throws its picture into the room: a larger screen hanging in front of the set and a little above it, in
  // the picture's own shape, with smaller screens either side. (For a while the main screen was made the TV's exact
  // shape and hung dead centre; from the sofa it covered the set and stopped reading as a projection. Restored 2026-11-26.)
  const MAIN_UP = 0.1, MAIN_D = 0.6; // the screens hang close to the wall: from the sofa there is air around them
  const GAMES = {
    'z-squad': { main: { video: 'assets/video/zsquad.mp4', still: 'zsquad-hero', ar: 16 / 9, w: 1.7 }, left: ['zsquad-1', 'zsquad-3', 'zsquad-hero'], right: ['zsquad-2', 'zsquad-5', 'zsquad-4'] },
    'escape-the-horde': { main: { img: 'escape-1', ar: 1280 / 678, w: 1.7 }, left: ['escape-2'], right: ['escape-3'] },
    partybox: { portrait: ['party-1', 'party-2', 'party-3', 'party-4'] },
    'zombie-runner': { main: { img: 'runner-1', ar: 16 / 9, w: 1.6, pixel: true } },
  };
  const holo = { groups: {}, active: null, video: null };
  const media = []; // every film in the room: a phone lets them start only from inside a press (see holo.unlock)
  function beamTo(w, h, d, up) { // faint light from the TV's four edges to the edges of the screen it throws
    const tw = TVW / 2, th = TVH / 2, pos = [], col = [];
    const P = (x, y, far) => TV.clone().addScaledVector(N, far ? d : 0.03).addScaledVector(R, x).addScaledVector(U, y + (far ? up : 0));
    const quad = (a, b2, A, B2) => { for (const [v, c] of [[P(...a, 0), 1], [P(...b2, 0), 1], [P(...B2, 1), 0], [P(...a, 0), 1], [P(...B2, 1), 0], [P(...A, 1), 0]]) { pos.push(v.x, v.y, v.z); col.push(0.07 * c, 0.3 * c, 0.19 * c); } };
    const x = w / 2, y = h / 2;
    quad([-tw, th], [tw, th], [-x, y], [x, y]); quad([-tw, -th], [tw, -th], [-x, -y], [x, -y]); quad([-tw, -th], [-tw, th], [-x, -y], [-x, y]); quad([tw, -th], [tw, th], [x, -y], [x, y]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
    m.layers.set(FX_LAYER); m.renderOrder = 10; m.visible = false; m.frustumCulled = false;
    root.add(m);
    return m;
  }
  for (const [slug, cfg] of Object.entries(GAMES)) {
    if (!content[slug]) continue;
    const grp = { screens: [], beam: null, video: null };
    if (cfg.main) {
      let map;
      const w = cfg.main.w, h = w / cfg.main.ar;
      if (cfg.main.video) {
        const v = document.createElement('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
        for (const a of ['muted', 'playsinline', 'webkit-playsinline']) v.setAttribute(a, ''); // phones read the attributes, and will not play a video inline without them
        v.src = cfg.main.video;
        const film = new THREE.VideoTexture(v);
        film.colorSpace = THREE.SRGBColorSpace;
        map = cfg.main.still ? shot(cfg.main.still) : film; // a still holds the screen until the film is really running (a phone may refuse to start it)
        const live = () => { // the film is running: the frame takes its shape and shows it
          const sc = grp.screens[0];
          if (!v.videoWidth || v.readyState < 2 || !sc || sc.userData.mat.map === film) return;
          for (const o of sc.children) o.scale.y = (w / (v.videoWidth / v.videoHeight)) / h;
          sc.userData.mat.map = film; sc.userData.mat.needsUpdate = true;
        };
        v.addEventListener('playing', live); v.addEventListener('timeupdate', live);
        holo.video = v; grp.video = v;
      } else map = shot(cfg.main.img, cfg.main.pixel);
      const s = makeScreen(map, w, h);
      s.position.copy(at(MAIN_D, 0, MAIN_UP)); s.rotation.y = facing();
      grp.screens.push(s);
      grp.beam = beamTo(w, h, MAIN_D, MAIN_UP);
      for (const [side, names] of [[-1, cfg.left], [1, cfg.right]]) { // smaller screens either side, a little nearer, flipping through more stills
        if (!names?.length) continue;
        const sw = 0.5, sd = makeScreen(shot(names[0]), sw, sw / (16 / 9));
        sd.position.copy(at(MAIN_D + 0.4, side * 0.94, MAIN_UP + 0.2 - (side > 0 ? 0.26 : 0))); sd.rotation.y = facing(-side * 0.34);
        Object.assign(sd.userData, { lag: side < 0 ? 0.14 : 0.26, cycle: names.map((n) => shot(n)), at: 0, every: 4.2, clock: side < 0 ? 0 : 2.1, side: true }); // side: left out of an upright window, which has no room either side
        grp.screens.push(sd);
      }
    } else if (cfg.portrait) { // a phone game: its screens stand side by side in an arc
      cfg.portrait.forEach((name, i) => {
        const a = (i - 1.5) * 0.5, edge = Math.abs(i - 1.5) > 1;
        const sd = makeScreen(shot(name), 0.42, 0.42 * (1280 / 589));
        sd.position.copy(at(edge ? MAIN_D + 0.24 : MAIN_D, a * (edge ? 0.98 : 1), MAIN_UP + (i % 2 ? 0.03 : -0.03))); sd.rotation.y = facing(-Math.sign(a) * (edge ? 0.34 : 0.1));
        sd.userData.lag = i * 0.1;
        // an upright window shows two of them, larger and square on, each flipping between two of the four pictures
        if (i < 2) Object.assign(sd.userData, { land: { pos: sd.position.clone(), ry: sd.rotation.y }, up: { pos: at(MAIN_D, (i - 0.5) * 0.47, MAIN_UP), ry: facing(), cycle: [shot(name), shot(cfg.portrait[i + 2] || name)] }, every: 3.6, at: 0, clock: i * 1.8 });
        else sd.userData.side = true;
        grp.screens.push(sd);
      });
      grp.beam = beamTo(1.7, 0.82, MAIN_D, MAIN_UP);
    }
    for (const s of grp.screens) { s.userData.home = s.position.clone(); root.add(s); }
    holo.groups[slug] = grp;
  }
  /** Call from inside a press or tap: a phone only lets a video start from one, and after that it may be started freely. */
  holo.unlock = () => {
    const v = holo.video;
    if (!v || holo.unlocked) return;
    holo.unlocked = true;
    const p = v.play();
    if (p && p.then) p.then(() => { if (holo.active !== 'z-squad') v.pause(); }).catch(() => { holo.unlocked = false; });
    for (const m of media) { const q = m.play(); if (q && q.then) q.then(() => { if (wins.list.find((g) => g.userData.film === m)?.userData.slug !== wins.active) m.pause(); }).catch(() => {}); }
  };
  /** An upright window: only the screens that fit across it, set out for it. */
  holo.setUpright = (v) => {
    if (!!v === !!holo.upright) return;
    holo.upright = !!v;
    for (const grp of Object.values(holo.groups)) for (const s of grp.screens) {
      const u = s.userData, pl = v ? u.up : u.land;
      if (!pl) continue;
      s.position.copy(pl.pos); s.rotation.y = pl.ry; u.home = pl.pos.clone();
      u.cycle = pl.cycle || null; u.at = 0;
      if (u.up.cycle) { u.mat.map = u.up.cycle[0]; u.mat.needsUpdate = true; }
    }
    const a = holo.active; holo.active = undefined; holo.show(a);
  };
  holo.show = (slug) => {
    if (slug === holo.active) return false;
    holo.active = slug;
    for (const [k, grp] of Object.entries(holo.groups)) {
      const on = k === slug;
      for (const s of grp.screens) { s.userData.goal = on && !(holo.upright && s.userData.side) ? 1 : 0; s.userData.delay = on ? 0.28 + (s.userData.lag || 0) : 0; }
      if (grp.video) { if (on) grp.video.play().catch(() => {}); else grp.video.pause(); }
    }
    return true;
  };
  tick.push((dt, t) => {
    for (const grp of Object.values(holo.groups)) {
      for (const s of grp.screens) {
        const u = s.userData;
        if (stepScreen(s, dt)) events.push('strike');
        if (!s.visible) continue;
        s.position.y = u.home.y + Math.sin(t * 0.8 + u.home.z * 2.3) * 0.006; // they hang in the air
        if (u.cycle?.length > 1 && u.on >= 1) { // the side screens flip through more stills
          u.clock += dt;
          if (u.clock > u.every) { u.clock = 0; u.at = (u.at + 1) % u.cycle.length; u.mat.map = u.cycle[u.at]; u.on = 0.3; }
        }
      }
      if (grp.beam) { const k = grp.screens[0].userData.on; grp.beam.visible = k > 0.02; grp.beam.material.opacity = k * (0.85 + 0.15 * Math.sin(t * 7)); }
    }
  });

  // ---------------------------------------------------------------- caption: the front layer of text, shared by every stop
  const capTex = canvasTex(1024, 440);
  const cap = makeScreen(capTex.tex, 1, 440 / 1024, { frame: null });
  cap.userData.gain = 1;
  root.add(cap);
  const capState = { key: '', next: null };
  function caption(p, beat, pos, face, width) {
    const key = p ? p.slug + '/' + (beat?.part || '') : ''; // a new part of the same work strikes the caption again
    if (key === capState.key) return;
    capState.key = key;
    capState.next = p ? { p, beat, pos: pos.clone(), face: face.clone(), width } : null;
    cap.userData.goal = 0; // switch off first; the new text strikes when the old is gone
  }
  tick.push((dt) => {
    const u = cap.userData;
    if (capState.next && u.on <= 0.001) {
      const n = capState.next; capState.next = null;
      capTex.redraw((c, w, h) => drawCaption(c, w, h, n.p, n.beat));
      cap.position.copy(n.pos); cap.lookAt(n.face);
      cap.children[0].scale.setScalar(n.width);
      u.goal = 1; u.delay = 0.45;
    }
    stepScreen(cap, dt);
  });

  // ---------------------------------------------------------------- countdown to the Z Squad launch, under the TV
  const LAUNCH = new Date(2026, 11, 3); // December 3, 2026, at the visitor's local midnight
  const cd = new THREE.Group();
  cd.position.copy(A('countdown')); cd.rotation.y = -Math.PI / 2;
  const cdBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.2, 0.04), new THREE.MeshStandardMaterial({ color: 0x101214, roughness: 0.5, metalness: 0.2, envMapIntensity: 2.5 }));
  const cdTex = canvasTex(1376, 288);
  const drawCountdown = (c, w, h) => {
    c.fillStyle = '#090705'; c.fillRect(0, 0, w, h);
    let left = Math.max(0, LAUNCH.getTime() - Date.now());
    const d = Math.floor(left / 86400000); left -= d * 86400000;
    const hr = Math.floor(left / 3600000); left -= hr * 3600000;
    const mn = Math.floor(left / 60000), sc = Math.floor((left - mn * 60000) / 1000);
    const two = (n) => String(n).padStart(2, '0');
    c.textBaseline = 'alphabetic'; c.fillStyle = '#ffb14a';
    c.font = `84px ${PIX}`; c.fillText('Z SQUAD', 40, 132);
    c.font = `48px ${PIX}`; c.fillStyle = '#c97f2c'; c.fillText('LAUNCHES DEC 3', 40, 212);
    if (d + hr + mn + sc <= 0) { c.fillStyle = '#ffb14a'; c.font = `150px ${PIX}`; c.textAlign = 'right'; c.fillText('OUT NOW', w - 44, 196); c.textAlign = 'left'; } else {
      [[two(d), 'DAYS'], [two(hr), 'HRS'], [two(mn), 'MIN'], [two(sc), 'SEC']].forEach(([v, lab], i) => {
        const x = 580 + i * 200;
        c.fillStyle = '#ffb14a'; c.font = `136px ${PIX}`; c.textAlign = 'center'; c.fillText(v, x + 70, 170);
        c.fillStyle = '#c97f2c'; c.font = `34px ${PIX}`; c.fillText(lab, x + 70, 236);
        if (i < 3 && sc % 2 === 0) { c.fillStyle = '#ffb14a'; c.fillRect(x + 162, 92, 14, 14); c.fillRect(x + 162, 136, 14, 14); }
        c.textAlign = 'left';
      });
    }
    c.fillStyle = 'rgba(9,7,5,0.55)'; // the dot matrix: dark lines between the lamps
    for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 3, h);
    for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 3);
  };
  cdTex.redraw(drawCountdown);
  const cdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.18), new THREE.MeshBasicMaterial({ map: cdTex.tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
  cdFace.position.z = 0.0206;
  cd.add(cdBody, cdFace);
  root.add(cd);
  let cdSecond = -1;
  tick.push(() => { const sNow = Math.floor(Date.now() / 1000); if (sNow !== cdSecond) { cdSecond = sNow; cdTex.redraw(drawCountdown); } });

  // ---------------------------------------------------------------- windows pulled out of the monitor
  const MON = A('monitor');
  // Director Murphy's window is upright, like the shorts themselves, and the second episode plays in it (silent; the captions carry it).
  const APPS = [['subscription-sentinel', 'sentinel-1', 1, 0.56], ['multitrace', 'multitrace-1', 16 / 9, 1.0], ['director-murphy', 'murphy-1', 9 / 16, 0.42, { video: 'assets/video/murphy.mp4', mini: 0.3 }], ['gitcity', 'gitcity-1', 16 / 9, 1.0]].filter(([s]) => content[s]);
  const wins = { list: [], active: null, tilt: 0 }; // tilt: how far the front window leans back, for a view from above
  for (const [slug, img, ar, w, opt = {}] of APPS) {
    const bar = 0.05, h = w / ar + bar;
    const g = new THREE.Group();
    const mk = (geo, opt) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...opt }));
    const frame = mk(new THREE.PlaneGeometry(w + 0.014, h + 0.014), {});
    frame.position.z = -0.002;
    const tt = canvasTex(1024, Math.round((1024 * bar) / w));
    tt.redraw((c, cw, ch) => { c.fillStyle = INK; c.fillRect(0, 0, cw, ch); c.fillStyle = GREEN; c.fillRect(0, 0, 14, ch); c.fillStyle = CREAM; c.font = `${Math.round(ch * 0.6)}px ${PIX}`; c.textBaseline = 'middle'; c.fillText(content[slug].name, 34, ch / 2 + 2); });
    const title = mk(new THREE.PlaneGeometry(w, bar), { map: tt.tex });
    title.position.y = h / 2 - bar / 2;
    const pic = mk(new THREE.PlaneGeometry(w, w / ar), { map: shot(img) });
    pic.position.y = -bar / 2;
    g.add(frame, title, pic);
    g.traverse((o) => { o.layers.set(FX_LAYER); o.renderOrder = o === frame ? 20 : 21; }); // the backing first, whatever the angle
    g.visible = false;
    let film = null;
    if (opt.video) { // fetched only when its turn comes; a still stands in until the film is really running
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      for (const a of ['muted', 'playsinline', 'webkit-playsinline']) v.setAttribute(a, '');
      v.src = opt.video;
      const tex = new THREE.VideoTexture(v);
      tex.colorSpace = THREE.SRGBColorSpace;
      const live = () => { if (v.videoWidth && v.readyState >= 2 && pic.material.map !== tex) { pic.material.map = tex; pic.material.needsUpdate = true; } };
      v.addEventListener('playing', live); v.addEventListener('timeupdate', live);
      film = v; media.push(v);
    }
    g.userData = { slug, w, h, film, mini: opt.mini || 0.38, mats: [frame.material, title.material, pic.material], base: [new THREE.Color(0xf3ead2), new THREE.Color(1, 1, 1), new THREE.Color(0.82, 0.82, 0.82)], pos: MON.clone(), posT: MON.clone(), scale: 0.2, scaleT: 0.2, op: 0, opT: 0, yaw: 0, yawT: 0, dim: 1, dimT: 1 };
    root.add(g);
    wins.list.push(g);
  }
  // light from the monitor to the window at the front
  const wb = new THREE.BufferGeometry();
  wb.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(18), 3));
  wb.setAttribute('color', new THREE.Float32BufferAttribute([0.06, 0.26, 0.17, 0.06, 0.26, 0.17, 0, 0, 0, 0.06, 0.26, 0.17, 0, 0, 0, 0, 0, 0], 3));
  const winBeam = new THREE.Mesh(wb, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  winBeam.layers.set(FX_LAYER); winBeam.renderOrder = 10; winBeam.frustumCulled = false; winBeam.visible = false;
  root.add(winBeam);
  wins.show = (slug) => {
    if (slug === wins.active) return false;
    wins.active = slug;
    const k = wins.list.findIndex((g) => g.userData.slug === slug), city = slug === 'gitcity';
    let slot = 0;
    wins.list.forEach((g, i) => {
      const u = g.userData;
      if (k < 0) { u.posT.copy(MON); u.scaleT = 0.2; u.opT = 0; u.yawT = 0; u.dimT = 1; return; } // back into the monitor
      if (i === k) { u.posT.copy(MON).add(new THREE.Vector3(city ? 0.04 : -0.14, city ? 0.285 : 0.38, city ? 0.12 : 0.5)); u.scaleT = city ? 0.54 : 1; u.opT = 1; u.yawT = 0; u.dimT = 1; return; }
      u.posT.copy(MON).add(new THREE.Vector3(0.7, 0.62 - slot * 0.25, 0.16)); slot++; // the others wait in a column on the right
      u.scaleT = u.mini; u.opT = city ? 0 : 1; u.yawT = -0.4; u.dimT = 0.45;
    });
    for (const g of wins.list) { const v = g.userData.film; if (!v) continue; if (g.userData.slug === slug) v.play().catch(() => {}); else v.pause(); }
    return true;
  };
  tick.push((dt, t) => {
    const k = Math.min(1, dt * 6);
    let front = null;
    for (const g of wins.list) {
      const u = g.userData;
      u.pos.lerp(u.posT, k); u.scale += (u.scaleT - u.scale) * k; u.op += (u.opT - u.op) * Math.min(1, dt * 9); u.yaw += (u.yawT - u.yaw) * k; u.dim += (u.dimT - u.dim) * k;
      g.visible = u.op > 0.01;
      if (!g.visible) continue;
      g.position.copy(u.pos); g.position.y += Math.sin(t * 0.8 + u.w * 5) * 0.004;
      g.scale.setScalar(u.scale); g.rotation.y = u.yaw;
      u.lean = (u.lean || 0) + ((u.slug === wins.active ? wins.tilt : 0) - (u.lean || 0)) * k; g.rotation.x = u.lean;
      u.mats.forEach((m, i) => { m.opacity = u.op; m.color.copy(u.base[i]).multiplyScalar(u.dim); });
      if (u.slug === wins.active) front = g;
    }
    winBeam.visible = !!front;
    if (front) {
      const u = front.userData, p = wb.attributes.position, hw = (u.w / 2) * u.scale, y = front.position.y - (u.h / 2) * u.scale, z = front.position.z;
      const a = [MON.x - 0.43, MON.y + 0.185, MON.z + 0.02], b2 = [MON.x + 0.43, MON.y + 0.185, MON.z + 0.02], A = [front.position.x - hw, y, z], B2 = [front.position.x + hw, y, z];
      [a, b2, B2, a, B2, A].forEach((v, i) => p.setXYZ(i, v[0], v[1], v[2]));
      p.needsUpdate = true;
      winBeam.material.opacity = u.op * (0.85 + 0.15 * Math.sin(t * 7));
    }
  });

  // ---------------------------------------------------------------- GitCity on the desk mat
  const city = new THREE.Group();
  city.position.copy(A('mat'));
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.008, 0.32), new THREE.MeshBasicMaterial({ color: 0x1d1838 }));
  slab.position.y = 0.004;
  const grid = canvasTex(512, 256);
  grid.redraw((c, w, h) => { c.fillStyle = '#1d1838'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a2f6e'; c.lineWidth = 2; for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.strokeStyle = '#7a5cff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.32), new THREE.MeshBasicMaterial({ map: grid.tex }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0.0085;
  const winTex = canvasTex(32, 64);
  winTex.redraw((c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) if ((x * 7 + y * 13) % 5) c.fillRect(x, y, 4, 4); });
  winTex.tex.magFilter = THREE.NearestFilter;
  const bgeo = new THREE.BoxGeometry(1, 1, 1);
  bgeo.translate(0, 0.5, 0);
  { // the roof is the brightest face
    const cols = [], nrm = bgeo.attributes.normal;
    for (let i = 0; i < nrm.count; i++) { const k = nrm.getY(i) > 0.5 ? 1.2 : nrm.getX(i) > 0.5 || nrm.getZ(i) > 0.5 ? 0.86 : 0.56; cols.push(k, k, k); }
    bgeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  }
  const cells = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const DISTRICT = [0x3fb9bd, 0xe89a52, 0x8f72ea];
  for (let ix = 0; ix < 15; ix++) for (let iz = 0; iz < 6; iz++) {
    if (ix % 5 === 4 || rnd() < 0.1) continue; // streets and gaps
    const x = (ix - 7) * 0.046, z = (iz - 2.5) * 0.046;
    cells.push({ x, z, h: 0.03 + rnd() * rnd() * 0.2, delay: Math.hypot(x, z * 1.4) * 3.4 + rnd() * 0.3, color: new THREE.Color(DISTRICT[(Math.floor(ix / 5) + (rnd() < 0.85 ? 0 : 1)) % 3]), s: 0 });
  }
  const towers = new THREE.InstancedMesh(bgeo, new THREE.MeshBasicMaterial({ map: winTex.tex, vertexColors: true }), cells.length);
  cells.forEach((cl, i) => towers.setColorAt(i, cl.color));
  towers.frustumCulled = false;
  city.add(slab, ground, towers);
  city.visible = false;
  root.add(city);
  const cityState = { on: false, t: 0, k: 0 };
  const folded = ['keyboard', 'mouse'].map((n) => room.pieces.find((p) => p.name === n)).filter(Boolean);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
  tick.push((dt) => {
    cityState.t = cityState.on ? cityState.t + dt : 0;
    cityState.k += ((cityState.on ? 1 : 0) - cityState.k) * Math.min(1, dt * (cityState.on ? 7 : 9));
    for (const p of folded) p.k = 1 - sstep(cityState.k, 0, 0.7);
    city.visible = cityState.k > 0.01;
    if (!city.visible) return;
    slab.scale.set(cityState.k, 1, cityState.k); ground.scale.set(cityState.k, cityState.k, 1);
    cells.forEach((cl, i) => {
      const g = cityState.on ? spring(cityState.t - 0.3 - cl.delay) : 0, was = cl.s;
      cl.s += (g - cl.s) * Math.min(1, dt * 16);
      if (i % 3 === 0 && was < 0.3 && cl.s >= 0.3 && cityState.on) events.push('grow'); // some of the towers are heard coming up
      _m.compose(_p.set(cl.x, 0.009, cl.z), _q, _s.set(0.034, Math.max(1e-4, cl.h * cl.s), 0.034));
      towers.setMatrixAt(i, _m);
    });
    towers.instanceMatrix.needsUpdate = true;
  });

  // ---------------------------------------------------------------- course cards, dealt out of the education print
  // The print carries six small cards at its foot. At the coursework beat they fly out one after another, turn over
  // and land in a grid beside the print, laid out flat to that stop's view. A cursor then steps from card to card.
  const courses = { cards: [], on: false, sel: -1, clock: 0, cw: 0.26, ch: 0.34 };
  const CARD_W = 612, CARD_H = 792;
  const EDU = room.info.anchors.edu ? A('edu') : null, [PW, PH] = room.info.print || [0.5, 0.69];
  const shineMat = new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uX: { value: -1 }, uA: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uX; uniform float uA; varying vec2 vUv;
      void main(){ float d = abs(vUv.x + (vUv.y - 0.5) * 0.45 - uX); gl_FragColor = vec4(vec3(1.0, 0.97, 0.86) * smoothstep(0.11, 0.0, d) * uA, 1.0); }`,
  });
  const cursor = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3df59b).multiplyScalar(1.5), side: THREE.DoubleSide }));
  cursor.layers.set(FX_LAYER); cursor.visible = false; cursor.frustumCulled = false;
  root.add(cursor);
  const cardView = new THREE.Quaternion(), toView = new THREE.Vector3();
  const behind = ['print_skills'].map((n) => room.pieces.find((p) => p.name === n)).filter(Boolean); // the other print is where the cards land: it folds away while they are out (the rackets stay: folded, their baked shadows were left on the wall)
  let clearK = 0;
  if (EDU) {
    const backTex = canvasTex(CARD_W, CARD_H);
    backTex.redraw(drawCardBack);
    const unit = new THREE.PlaneGeometry(1, 1);
    COURSES.map((k) => content[k]).filter(Boolean).forEach((p, i) => {
      const art = COURSE_CARDS[p.slug] || {}, tex = canvasTex(CARD_W, CARD_H);
      const paint = (im) => tex.redraw((c, w, h) => drawCourseCard(c, w, h, p, i, art, im));
      paint(null);
      if (art.img) { const im = new Image(); im.onload = () => { paint(im); renderer.initTexture(tex.tex); }; im.src = art.img; }
      const g = new THREE.Group();
      const front = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ map: tex.tex, alphaTest: 0.5 }));
      const back = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ map: backTex.tex, alphaTest: 0.5 }));
      back.rotation.y = Math.PI;
      const shine = new THREE.Mesh(unit, shineMat.clone());
      shine.position.z = 0.0015;
      g.add(front, back, shine);
      g.traverse((o) => o.layers.set(FX_LAYER));
      g.visible = false;
      // where it sits on the print: the print faces -Z, so its picture's left edge is at the higher X
      const S = EDU_SLOTS, cx = S.x + i * (S.w + S.gap) + S.w / 2, cy = S.y + S.h / 2;
      const from = new THREE.Vector3(EDU.x + (0.5 - cx / S.W) * PW, EDU.y + (0.5 - cy / S.H) * PH, EDU.z - 0.006);
      g.userData = { i, k: 0, goal: 0, delay: 0, from, mid: from.clone(), to: from.clone(), tilt: ((i * 37) % 7 - 3) * 0.009, lift: 0, landed: false, since: 9, shine: 9, uni: shine.material.uniforms, small: (S.w / S.W) * PW };
      root.add(g);
      courses.cards.push(g);
    });
  }
  /** Lay the cards out for a view. fr: { pos, f, r, u } the stop's camera and its axes, fov in degrees, aspect. */
  function dealTo(fr) {
    const d = 1.12, hh = Math.tan(THREE.MathUtils.degToRad(fr.fov) / 2) * d, hw = hh * fr.aspect, sg = fr.stage, narrow = fr.aspect < 1, n = courses.cards.length; // stage: an upright window's top half, where the cards go
    const cols = narrow && !sg ? 2 : 3, rows = Math.ceil(n / cols), gap = hh * (sg ? 0.022 : 0.05), AR_C = CARD_W / CARD_H;
    const availW = (sg ? sg.w : narrow ? 0.92 : 0.54) * 2 * hw, availH = (sg ? sg.h : narrow ? 0.54 : 0.78) * 2 * hh;
    let cw = (availW - (cols - 1) * gap) / cols, ch = cw / AR_C;
    if (rows * ch + (rows - 1) * gap > availH) { ch = (availH - (rows - 1) * gap) / rows; cw = ch * AR_C; }
    const gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap;
    const cx = narrow ? 0 : hw * 0.955 - gw / 2, cy = sg ? hh * sg.y : narrow ? hh * 0.9 - gh / 2 : hh * 0.05; // in an upright window: the top half, with the guide and its words below // beside the print, towards the right of the view
    Object.assign(courses, { cw, ch });
    toView.copy(fr.f).negate();
    cardView.setFromRotationMatrix(new THREE.Matrix4().makeBasis(fr.r, fr.u, toView));
    courses.cards.forEach((g, i) => {
      const u = g.userData, x = cx - gw / 2 + cw / 2 + (i % cols) * (cw + gap), y = cy + gh / 2 - ch / 2 - Math.floor(i / cols) * (ch + gap);
      u.to.copy(fr.pos).addScaledVector(fr.f, d).addScaledVector(fr.r, x).addScaledVector(fr.u, y);
      u.mid.lerpVectors(u.from, u.to, 0.45).addScaledVector(toView, 0.3).addScaledVector(fr.u, 0.1); // out towards the viewer, then across
    });
    // the cursor: four corner brackets a little outside the card
    const m = 0.014, L = cw * 0.2, T = 0.007, X = cw / 2 + m, Y = ch / 2 + m, pos = [];
    const bar = (x0, y0, x1, y1) => pos.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { bar(sx * X, sy * Y, sx * (X - L), sy * (Y - T)); bar(sx * X, sy * Y, sx * (X - T), sy * (Y - L)); }
    cursor.geometry.dispose();
    cursor.geometry = new THREE.BufferGeometry();
    cursor.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  }
  courses.show = (fr) => {
    const on = !!fr && courses.cards.length > 0;
    if (on === courses.on) return false;
    courses.on = on;
    const n = courses.cards.length;
    if (on) { dealTo(fr); courses.sel = -1; courses.clock = 0; }
    courses.cards.forEach((g, i) => { const u = g.userData; u.goal = on ? 1 : 0; u.delay = on ? 0.5 + i * 0.13 : (n - 1 - i) * 0.035; });
    return true;
  };
  const _cq = new THREE.Quaternion(), _ce = new THREE.Euler(), _cp = new THREE.Vector3();
  tick.push((dt, t) => {
    let landed = 0;
    for (const g of courses.cards) {
      const u = g.userData;
      if (u.goal > u.k) {
        if (u.delay > 0) u.delay -= dt;
        else { if (u.k === 0) events.push('deal' + u.i); u.k = Math.min(1, u.k + dt / 0.62); if (u.k >= 1) { u.landed = true; u.since = 0; u.shine = 0; events.push('land' + u.i); } }
      } else if (u.goal < u.k) {
        if (u.delay > 0) u.delay -= dt; else { u.k = Math.max(0, u.k - dt / 0.28); u.landed = false; }
      }
      g.visible = u.k > 0.001;
      if (!g.visible) continue;
      if (u.landed) { u.since += dt; landed++; }
      u.shine += dt;
      u.lift += ((courses.sel === u.i && courses.on ? 1 : 0) - u.lift) * Math.min(1, dt * 10);
      const e = 1 - (1 - u.k) ** 3, a = (1 - e) * (1 - e), b = 2 * (1 - e) * e, c2 = e * e, rest = u.landed ? 1 : 0;
      g.position.set(a * u.from.x + b * u.mid.x + c2 * u.to.x, a * u.from.y + b * u.mid.y + c2 * u.to.y, a * u.from.z + b * u.mid.z + c2 * u.to.z);
      g.position.y += rest * Math.sin(t * 0.9 + u.i * 1.7) * 0.004; // it hangs in the air
      g.position.addScaledVector(toView, u.lift * 0.02);
      const s0 = u.small / courses.cw, bounce = u.landed ? 0.1 * Math.exp(-7 * u.since) * Math.cos(16 * u.since) : 0;
      const sc = (s0 + (1 - s0) * e) * (1 + bounce + u.lift * 0.035);
      g.scale.set(courses.cw * sc, courses.ch * sc, 1);
      g.quaternion.copy(cardView).multiply(_cq.setFromEuler(_ce.set(0, (1 - e) * Math.PI, u.tilt * e + rest * Math.sin(t * 0.7 + u.i) * 0.006))); // face down in the rack, turned over on the way
      u.uni.uX.value = -0.4 + (u.shine / 0.5) * 1.9; u.uni.uA.value = u.shine < 0.5 ? 0.3 : 0;
    }
    clearK += ((courses.on ? 1 : 0) - clearK) * Math.min(1, dt * (courses.on ? 9 : 5));
    for (const p of behind) p.k = 1 - sstep(clearK, 0.05, 0.9);
    // the cursor steps along the cards once they are all down
    const all = courses.on && landed === courses.cards.length && landed > 0;
    if (all) { courses.clock += dt; if (courses.sel < 0 ? courses.clock > 0.5 : courses.clock > 2.6) { courses.clock = 0; courses.sel = (courses.sel + 1) % landed; courses.cards[courses.sel].userData.shine = 0; events.push('step'); } } else courses.sel = -1;
    cursor.visible = courses.sel >= 0;
    if (cursor.visible) {
      const g = courses.cards[courses.sel];
      _cp.copy(g.position).addScaledVector(toView, 0.004);
      if (cursor.userData.fresh !== true) { cursor.position.copy(_cp); cursor.userData.fresh = true; } else cursor.position.lerp(_cp, Math.min(1, dt * 14));
      cursor.quaternion.copy(cardView);
      cursor.scale.setScalar(1.045 + 0.012 * Math.sin(t * 6));
    } else cursor.userData.fresh = false;
  });

  // ---------------------------------------------------------------- levitating things
  const std = (color, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 3 });
  const ringTex = canvasTex(128, 128);
  ringTex.redraw((c) => { const g = c.createRadialGradient(64, 64, 30, 64, 64, 62); g.addColorStop(0, 'rgba(61,245,155,0)'); g.addColorStop(0.55, 'rgba(61,245,155,0.9)'); g.addColorStop(1, 'rgba(61,245,155,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const ring = (r) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: ringTex.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.layers.set(FX_LAYER); return m; };
  const moon = new THREE.Group();
  moon.position.copy(A('pc_top'));
  const moonTex = canvasTex(256, 128);
  moonTex.redraw((c, w, h) => {
    c.fillStyle = '#d9d2c2'; c.fillRect(0, 0, w, h);
    let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rad = 2 + r() * 11; c.fillStyle = `rgba(120,112,100,${0.12 + r() * 0.22})`; c.beginPath(); c.arc(x, y, rad, 0, 7); c.fill(); }
  });
  const moonBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 20), new THREE.MeshBasicMaterial({ map: moonTex.tex, color: new THREE.Color(1.5, 1.38, 1.15) }));
  const moonBase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.076, 0.022, 32), std(0x2a1f18, 0.5));
  moonBase.position.y = 0.011;
  const moonRing = ring(0.075); moonRing.position.y = 0.0235;
  moon.add(moonBall, moonBase, moonRing);
  const plant = new THREE.Group();
  plant.position.copy(A('table'));
  const plantBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.108, 0.026, 32), std(0x15171b, 0.4, 0.3));
  plantBase.position.y = 0.013;
  const plantRing = ring(0.105); plantRing.position.y = 0.0275;
  const pot = new THREE.Group();
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.056, 0.1, 24), std(0xdad5cb, 0.7));
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.006, 24), std(0x2c211a, 0.9));
  soil.position.y = 0.05;
  pot.add(potBody, soil);
  for (let i = 0; i < 11; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), std(i % 2 ? 0x3f8f5e : 0x57a86f, 0.65));
    const a = (i / 11) * Math.PI * 2, tilt = 0.42 + (i % 3) * 0.2;
    leaf.scale.set(0.46, 2.4 + (i % 3) * 0.7, 0.14);
    leaf.position.set(Math.cos(a) * 0.03, 0.11 + (i % 3) * 0.014, Math.sin(a) * 0.03);
    leaf.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt);
    pot.add(leaf);
  }
  plant.add(plantBase, plantRing, pot);
  root.add(moon, plant);
  tick.push((dt, t) => {
    moonBall.position.y = 0.135 + Math.sin(t * 1.1) * 0.008; moonBall.rotation.y = t * 0.25;
    pot.position.y = 0.16 + Math.sin(t * 0.9 + 1.3) * 0.01; pot.rotation.y = t * 0.3;
    moonRing.material.opacity = 0.5 + 0.2 * Math.sin(t * 2.2); plantRing.material.opacity = 0.5 + 0.2 * Math.sin(t * 2 + 1);
  });

  // ---------------------------------------------------------------- the portal, where the room's door used to be
  // The green portal from Rick and Morty, asked for by name ("exactly like it, glowing green"): a lumpy rim that never
  // holds still, spiral arms in three flat greens, pale blobs carried round by the swirl. Its light on the room is baked.
  const portal = new THREE.Group();
  if (room.info.anchors.portal) {
    const [PW0, PH0] = room.info.portal || [1.0, 1.75], PW = PW0 * 1.5, PH = PH0 * 1.3;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: { uTime: { value: 0 }, uGain: { value: 1 }, uSize: { value: new THREE.Vector2(PW, PH) }, uRad: { value: new THREE.Vector2(PW0 / 2, PH0 / 2) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec2 vUv; uniform float uTime, uGain; uniform vec2 uSize, uRad;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
        void main() {
          vec2 q = (vUv - 0.5) * uSize / uRad;            // 1 at the portal's nominal edge
          float r = length(q), ang = atan(q.y, q.x);
          vec2 dir = vec2(cos(ang), sin(ang));
          float rim = 0.9 + 0.11 * (fbm(dir * 1.7 + uTime * 0.22) - 0.5) * 2.0 + 0.03 * sin(ang * 7.0 + uTime * 1.4); // the lumpy edge, always shifting
          float inside = smoothstep(rim, rim - 0.035, r);
          float k = r / rim;
          float sw = ang + 4.6 * pow(k, 0.65) - uTime * 1.25;                      // the spiral: turns faster towards the middle
          float arms = sin(sw * 2.0 + (fbm(q * 2.6 + vec2(0.0, uTime * 0.12)) - 0.5) * 4.2) * 0.5 + 0.5;
          float v = mix(arms, fbm(vec2(cos(sw), sin(sw)) * 1.8 + k * 2.4), 0.34) + (1.0 - k) * 0.06; // a little lighter towards the middle
          vec3 dark = vec3(0.015, 0.26, 0.03), mid = vec3(0.13, 0.62, 0.05), pale = vec3(0.42, 0.9, 0.14); // flat, saturated greens: it is a cartoon's portal
          vec3 col = mix(dark, mid, smoothstep(0.34, 0.38, v));
          col = mix(col, pale, smoothstep(0.77, 0.81, v));
          vec2 sp = vec2(sw * 1.9, k * 7.0), cell = floor(sp), f = fract(sp) - 0.5;   // pale blobs riding the swirl
          float h = hash(cell);
          float blob = smoothstep(0.1 + 0.2 * h, 0.04 + 0.16 * h, length(f + (vec2(hash(cell + 3.1), hash(cell + 7.7)) - 0.5) * 0.5)) * step(0.62, h) * step(0.18, k);
          col = mix(col, vec3(0.78, 1.0, 0.45), blob);
          col = mix(col, pale, smoothstep(0.9, 0.985, k) * 0.85);                      // a pale band just inside the edge
          float halo = exp(-max(r - rim, 0.0) * 7.5) * 0.42;                           // and a glow that spills past it
          vec3 outc = mix(vec3(0.16, 0.95, 0.2) * halo, col * 1.12, inside);
          gl_FragColor = vec4(outc * uGain, max(inside, halo * uGain));
        }`,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), mat);
    disc.layers.set(FX_LAYER); disc.renderOrder = 6;
    portal.add(disc);
    const at0 = A('portal'), out = at0.z > -0.5 ? new THREE.Vector3(0, 0, -1) : N; // on the south wall it faces north; anywhere else, the way the TV does
    portal.position.copy(at0).addScaledVector(out, 0.03); portal.lookAt(portal.position.clone().add(out));
    root.add(portal);
    tick.push((dt, t) => { mat.uniforms.uTime.value = t; disc.rotation.z = Math.sin(t * 0.5) * 0.03; });
  }

  // ---------------------------------------------------------------- power: everything comes on after the room is rendered
  const powered = [[cd, 0.1], [moon, 0.45], [plant, 0.7], [portal, 0.95]];
  for (const [g] of powered) { g.userData.k = 0; g.visible = false; }
  return {
    root, holo, wins, caption, courses,
    /** What the room is showing at this beat. True if something changed. */
    show(beat) {
      const slug = beat?.card || null, kind = beat?.kind;
      const a = holo.show(kind === 'game' ? slug : null);
      const b = wins.show(kind === 'app' ? slug : null);
      cityState.on = kind === 'app' && slug === 'gitcity';
      return a || b;
    },
    /** Draw everything once, so nothing compiles or uploads on the frame it first appears. */
    warm(draw) {
      const seen = [];
      root.traverse((o) => { seen.push([o, o.visible]); o.visible = true; });
      draw();
      for (const [o, v] of seen) o.visible = v;
    },
    /** power: 0 while the room is unrendered, 1 once it is. Returns the sounds this frame asks for. */
    update(dt, t, power) {
      events.length = 0;
      root.visible = power > 0.01;
      if (!root.visible) { if (holo.video && !holo.video.paused) holo.video.pause(); return events; }
      if (power < 0.97) { // nothing strikes until the room is there
        for (const g of Object.values(holo.groups)) for (const s of g.screens) if (s.userData.goal > s.userData.on) s.userData.delay = Math.max(s.userData.delay, 0.3);
        if (cap.userData.goal > cap.userData.on) cap.userData.delay = Math.max(cap.userData.delay, 0.5);
      }
      for (const [g, at0] of powered) {
        const goal = power > 0.55 + at0 * 0.45 ? 1 : 0, was = g.userData.k;
        g.userData.k += (goal - g.userData.k) * Math.min(1, dt * 7);
        if (was < 0.5 && g.userData.k >= 0.5) events.push('on');
        g.visible = g.userData.k > 0.01;
        g.scale.setScalar(Math.max(0.001, g.userData.k * (1 + 0.14 * Math.sin(clamp(g.userData.k, 0, 1) * Math.PI))));
      }
      for (const fn of tick) fn(dt, t);
      return events;
    },
  };
}
