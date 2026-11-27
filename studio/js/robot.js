// The guide: a small flying box with a pixel face, built like a terminal icon. It leads the tour, says the lines,
// and its scan is what "renders" each part of the room.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FX_LAYER } from './room.js';

const FACES = {
  // 12 x 9 pixel faces. '#': lit pixel.
  idle: ['............', '..##....##..', '..##....##..', '..##....##..', '............', '............', '....####....', '............', '............'],
  blink: ['............', '............', '..##....##..', '............', '............', '............', '....####....', '............', '............'],
  happy: ['............', '..#......#..', '.#.#....#.#.', '............', '............', '...#....#...', '....####....', '............', '............'],
  down: ['............', '............', '..##....##..', '..##....##..', '..##....##..', '............', '....####....', '............', '............'],
  scan: ['............', '.#........#.', '..#......#..', '...#....#...', '..#......#..', '.#........#.', '............', '...######...', '............'],
  talk: ['............', '..##....##..', '..##....##..', '..##....##..', '............', '............', '............', '............', '............'], // the mouth is a cursor: it blinks while the guide types
  prompt: ['............', '.#..........', '..#.........', '...#........', '..#.........', '.#....#####.', '............', '............', '............'],
  sleep: ['............', '............', '.###....###.', '............', '............', '............', '.....##.....', '............', '............'],
};

export function createRobot(scene) {
  const g = new THREE.Group();
  g.name = 'robot';
  const S = 0.17;
  const body = new THREE.Mesh(new RoundedBoxGeometry(S, S, S, 5, S * 0.2), new THREE.MeshStandardMaterial({ color: 0x1c1e23, roughness: 0.34, metalness: 0.25, envMapIntensity: 1.5 }));
  g.add(body);
  // the lighter rim of the icon, and a dark glass face inside it
  const rim = new THREE.Mesh(new RoundedBoxGeometry(S * 0.9, S * 0.9, 0.006, 4, S * 0.16), new THREE.MeshStandardMaterial({ color: 0x4a4e57, roughness: 0.4, metalness: 0.3, envMapIntensity: 1.2 }));
  rim.position.z = S / 2 + 0.0005;
  g.add(rim);
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 72;
  const c = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(S * 0.78, S * 0.78 * 0.75), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.9, 1.9, 1.9) }));
  face.position.z = S / 2 + 0.0062; // in front of the glass, whose own front is at +0.0054
  g.add(face);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(S * 0.82, S * 0.82, 0.004, 3, S * 0.13), new THREE.MeshBasicMaterial({ color: 0x06090b }));
  glass.position.z = S / 2 + 0.0034;
  g.add(glass);
  // the prompt mark on its back, as on the icon it is modelled on
  const mark = (() => {
    const k = document.createElement('canvas'); k.width = k.height = 128;
    const x = k.getContext('2d');
    x.strokeStyle = '#d2d6dc'; x.lineWidth = 11; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(30, 34); x.lineTo(58, 56); x.lineTo(30, 78); x.stroke();
    x.beginPath(); x.moveTo(66, 84); x.lineTo(100, 84); x.stroke();
    const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const back = new THREE.Mesh(new THREE.PlaneGeometry(S * 0.8, S * 0.8), new THREE.MeshBasicMaterial({ map: mark, transparent: true, depthWrite: false }));
  back.position.z = -S / 2 - 0.0008; back.rotation.y = Math.PI;
  g.add(back);
  // aerial with a status light
  const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.05, 6), new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.3, metalness: 1 }));
  aerial.position.set(S * 0.28, S / 2 + 0.025, -S * 0.2);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 4.2, 2.0) }));
  tip.position.set(S * 0.28, S / 2 + 0.053, -S * 0.2);
  g.add(aerial, tip);
  // side vents, like the grooves of an old machine
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.006, S * 0.42), new THREE.MeshBasicMaterial({ color: 0x08090b }));
    v.position.set(sx * (S / 2 + 0.0006), -S * 0.12 + i * 0.022, 0);
    g.add(v);
  }
  // the glow it hovers on
  const glowTex = (() => {
    const k = document.createElement('canvas'); k.width = k.height = 128;
    const x = k.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(80,255,170,0.9)'); gr.addColorStop(0.35, 'rgba(60,240,150,0.28)'); gr.addColorStop(1, 'rgba(60,240,150,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(k);
  })();
  // Two things say "hovering". A soft light under the body that always faces the viewer (a flat disc there turned
  // into a hard green line whenever the camera was level with it, which is most of the tour), and a pool of light on
  // whatever surface is close below: a desk, a cabinet, the floor.
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.6 }));
  glow.scale.set(S * 1.5, S * 0.62, 1); glow.position.y = -S / 2 - 0.006;
  glow.layers.set(FX_LAYER);
  g.add(glow);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  pool.rotation.x = -Math.PI / 2; pool.layers.set(FX_LAYER); pool.renderOrder = 5; pool.visible = false;
  scene.add(pool);
  const POOL_REACH = 0.5; // metres: further above a surface than this and it throws no light on it
  const ground = { fn: null, y: null, at: new THREE.Vector3(1e9, 0, 0), clock: 0, k: 0 };
  // the scan: a fan of light from the face towards what is being rendered
  const beamGeo = new THREE.ConeGeometry(0.5, 1, 20, 1, true);
  beamGeo.translate(0, -0.5, 0); beamGeo.rotateX(-Math.PI / 2); // apex at the origin, opening along +Z
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uK: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `uniform float uK; uniform float uTime; varying vec3 vP;
      void main(){ float along = vP.z; float a = (1.0 - along) * 0.16 * uK; a *= 0.7 + 0.3 * sin(along * 40.0 - uTime * 14.0); gl_FragColor = vec4(vec3(0.2, 1.0, 0.6) * a, 1.0); }`,
  }));
  beam.layers.set(FX_LAYER);
  beam.visible = false;
  g.add(beam);
  const light = new THREE.PointLight(0x54ffa8, 0, 2.6, 2);
  light.position.set(0, 0, S * 0.7);
  g.add(light);
  scene.add(g);

  let faceName = '', mood = 'idle', blinkAt = 2, talkT = 0, poked = 0;
  function draw(name) {
    if (name === faceName) return;
    faceName = name;
    c.fillStyle = '#06100b'; c.fillRect(0, 0, 96, 72);
    const rows = FACES[name] || FACES.idle;
    for (let y = 0; y < 9; y++) for (let x = 0; x < 12; x++) if (rows[y][x] === '#') { c.fillStyle = '#7dffbf'; c.fillRect(x * 8, y * 8, 7, 7); }
    c.fillStyle = 'rgba(0,0,0,0.28)'; for (let y = 0; y < 72; y += 4) c.fillRect(0, y, 96, 1); // scanlines
    tex.needsUpdate = true;
  }
  draw('idle');

  const pos = new THREE.Vector3(), vel = new THREE.Vector3(), goal = new THREE.Vector3(), look = new THREE.Vector3(), lookGoal = new THREE.Vector3();
  const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  const st = { scale: 1, scaleGoal: 1, scan: 0, scanGoal: 0, placed: false, lightK: 1 };
  const scanTarget = new THREE.Vector3();
  return {
    group: g, pos, state: st,
    goTo(p, scale = 1) { goal.copy(p); st.scaleGoal = scale; if (!st.placed) { pos.copy(p); look.copy(lookGoal); st.scale = scale; st.placed = true; } },
    lookAt(p) { lookGoal.copy(p); },
    mood(m) { mood = m; },
    talk(seconds) { talkT = seconds; },
    scan(on, target) { st.scanGoal = on ? 1 : 0; if (target) scanTarget.copy(target); },
    /** fn(x, y, z) gives the height of the surface under a point, or null where there is none close below. */
    setGround(fn) { ground.fn = fn; },
    /** A click on the guide: it hops and pulls a face. */
    poke() { vel.y += 0.9; vel.x += (Math.random() - 0.5) * 0.7; poked = 1.3; },
    update(dt, t) {
      // spring towards the goal: quick, with a little overshoot, then bob
      const k = 34, d = 9.5;
      _a.copy(goal).sub(pos).multiplyScalar(k).addScaledVector(vel, -d);
      vel.addScaledVector(_a, dt);
      pos.addScaledVector(vel, dt);
      st.scale += (st.scaleGoal - st.scale) * Math.min(1, dt * 6);
      st.scan += (st.scanGoal - st.scan) * Math.min(1, dt * 5);
      const bob = Math.sin(t * 2.1) * 0.012 * st.scale;
      g.position.set(pos.x, pos.y + bob, pos.z);
      g.scale.setScalar(st.scale);
      // face what it is talking about (or the scan target), leaning into its motion
      look.lerp(st.scan > 0.3 ? scanTarget : lookGoal, Math.min(1, dt * 5));
      _m.lookAt(look, g.position, UP);
      _q.setFromRotationMatrix(_m);
      g.quaternion.slerp(_q, Math.min(1, dt * 7));
      g.rotateZ(THREE.MathUtils.clamp(-vel.x * 0.25, -0.35, 0.35) * 0.5);
      g.rotateX(THREE.MathUtils.clamp(vel.length() * 0.12, 0, 0.3));
      // face
      blinkAt -= dt; talkT -= dt;
      let f = mood;
      if (st.scan > 0.4) f = 'scan';
      else if (talkT > 0) f = Math.floor(t * 9) % 2 ? 'talk' : mood === 'happy' ? 'happy' : 'idle';
      if (poked > 0) { poked -= dt; f = 'happy'; }
      if (blinkAt < 0.12 && f === 'idle') f = 'blink';
      if (blinkAt < 0) blinkAt = 2.2 + Math.random() * 3;
      draw(f);
      tip.material.color.setRGB(0.4, 4.2, 2.0).multiplyScalar(0.35 + 0.65 * (Math.sin(t * 5) > 0.6 ? 1 : 0.25));
      // scan beam
      beam.visible = st.scan > 0.02;
      if (beam.visible) {
        const len = Math.max(0.3, g.position.distanceTo(scanTarget));
        beam.scale.set(len * 0.55, len * 0.42, len).divideScalar(st.scale);
        beam.material.uniforms.uK.value = st.scan;
        beam.material.uniforms.uTime.value = t;
      }
      light.intensity = (0.16 + st.scan * 0.5) * st.lightK;
      const flick = 1 + 0.08 * Math.sin(t * 9);
      glow.material.opacity = (0.5 + st.scan * 0.3) * flick;
      // the pool of light: look for the surface below a few times a second, and only once it has settled over a spot
      ground.clock -= dt;
      const bottom = g.position.y - (S / 2) * st.scale, speed = vel.length();
      if (ground.fn && ground.clock <= 0 && speed < 0.5 && ground.at.distanceToSquared(pos) > 0.0004) {
        ground.clock = 0.2; ground.at.copy(pos);
        ground.y = ground.fn(pos.x, bottom, pos.z);
      }
      const gap = ground.y == null ? 9 : bottom - ground.y;
      const want = speed < 0.5 && gap > -0.02 && gap < POOL_REACH ? (1 - Math.max(0, gap) / POOL_REACH) ** 1.6 : 0;
      ground.k += (want - ground.k) * Math.min(1, dt * (want > ground.k ? 4 : 12));
      pool.visible = ground.k > 0.01;
      if (pool.visible) {
        pool.position.set(g.position.x, ground.y + 0.004, g.position.z);
        pool.scale.setScalar((0.2 + Math.max(0, gap) * 0.55) * st.scale * 2);
        pool.material.opacity = ground.k * 0.8 * flick * st.lightK;
      }
    },
  };
}
