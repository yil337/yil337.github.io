// What the screens and prints in the room show. Every display is a canvas the tour repaints as it moves on:
// the monitor and the side monitor follow the current app, the TV the current game, the phone the current mobile app.
import * as THREE from 'three';
import { COURSES, BOARD, EDU_SLOTS } from './tour.js';

export const THUMB = {
  'z-squad': 'zsquad-play.jpg', 'escape-the-horde': 'escape.jpg', partybox: 'partybox.jpg', 'subscription-sentinel': 'sentinel.jpg',
  multitrace: 'multitrace.jpg', 'couple-test': 'couple.jpg', 'director-murphy': 'murphy.jpg', 'zombie-runner': 'runner.jpg',
  blowbox: 'blowbox.jpg', gitcity: 'gitcity.jpg', typography: 'typography.jpg', theatre: 'theatre.jpg', 'graphics-studies': 'graphics.jpg',
};
const PIX = '"ZPixel", ui-monospace, Menlo, monospace', SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif', MONO = 'ui-monospace, Menlo, Consolas, monospace';
const INK = '#0c1014', PANEL = '#12171d', LINE = '#243039', GREEN = '#3df59b', DIM = '#7f8d99', TEXT = '#e6edf2';
const images = new Map();
function img(file) {
  if (!file) return Promise.resolve(null);
  if (!images.has(file)) images.set(file, new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'assets/img/' + file; }));
  return images.get(file);
}
function cover(c, im, x, y, w, h, focus = 0.5) {
  if (!im) return;
  const s = Math.max(w / im.width, h / im.height), sw = w / s, sh = h / s;
  c.drawImage(im, (im.width - sw) / 2, (im.height - sh) * focus, sw, sh, x, y, w, h);
  c.fillStyle = 'rgba(8,12,16,0.2)'; c.fillRect(x, y, w, h); // a screen in a dark room is not a lamp: keep white pages from glaring
}
function wrap(c, text, x, y, maxW, lh, maxLines = 9) {
  const words = String(text).split(/\s+/);
  let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) {
      if (++n >= maxLines) { c.fillText(line.replace(/[\s.,;:]+$/, '') + '…', x, y); return y + lh; }
      c.fillText(line, x, y); y += lh; line = w;
    } else line = t;
  }
  if (line) { c.fillText(line, x, y); y += lh; }
  return y;
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function scanlines(c, w, h, a = 0.06) { c.fillStyle = `rgba(0,0,0,${a})`; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); }
function glyphTile(c, name, x, y, w, h, hue) {
  c.fillStyle = `hsl(${hue} 34% 22%)`; c.fillRect(x, y, w, h);
  c.fillStyle = `hsl(${hue} 60% 62%)`; c.font = `${Math.round(h * 0.5)}px ${PIX}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase(), x + w / 2, y + h / 2 + 2);
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
}
const hueOf = (s) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 360, 7);

export function createScreens(content, site, about = {}) {
  const surf = {}; // material name -> { canvas, ctx, tex, w, h }
  function surface(name, w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return (surf[name] = { canvas, c: canvas.getContext('2d'), tex, w, h, key: '' });
  }
  surface('SCR_main', 1392, 600); surface('SCR_side', 476, 840); surface('SCR_tv', 1072, 608); surface('SCR_phone', 330, 730);
  surface('SCR_handheld', 416, 244); surface('CITY', 1280, 792); surface('IMG_whiteboard', 1200, 760);
  surface('IMG_game1', 620, 360); surface('IMG_game2', 620, 360); surface('IMG_game3', 620, 360); surface('IMG_edu', 1008, 1392); surface('IMG_skills', 1008, 1392);
  // the favourites corner: five posters, three game covers, two small signs
  for (let i = 1; i <= 5; i++) surface('IMG_fav' + i, 380, 560);
  for (let i = 1; i <= 3; i++) surface('IMG_cart' + i, 340, 436);
  surface('IMG_favshows', 992, 136); surface('IMG_favgames', 800, 120);

  // ---------- the main monitor ----------
  async function main(state) {
    const { c, w, h } = surf.SCR_main;
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    c.fillStyle = PANEL; c.fillRect(0, 0, w, 44);
    c.fillStyle = '#e0685a'; c.beginPath(); c.arc(24, 22, 6, 0, 7); c.fill();
    c.fillStyle = '#e5b449'; c.beginPath(); c.arc(46, 22, 6, 0, 7); c.fill();
    c.fillStyle = '#58c26d'; c.beginPath(); c.arc(68, 22, 6, 0, 7); c.fill();
    c.fillStyle = DIM; c.font = `18px ${MONO}`; c.fillText('~/yidong/studio', 100, 28);
    if (state.kind === 'boot') {
      c.fillStyle = GREEN; c.font = `34px ${MONO}`;
      ['$ whoami', 'yidong li  ·  software engineer & game developer', '', '$ ls ./work', 'games/   internships/   projects/   coursework/', '', '$ ./tour --guided'].forEach((t, i) => {
        c.fillStyle = t.startsWith('$') ? GREEN : TEXT; c.fillText(t, 60, 120 + i * 54);
      });
      c.fillStyle = GREEN; c.fillRect(60 + c.measureText('$ ./tour --guided ').width, 120 + 6 * 54 - 30, 20, 36);
    } else if (state.kind === 'dock') { // the windows have been pulled out into the room: the monitor keeps the desktop they came from
      c.fillStyle = GREEN; c.font = `26px ${MONO}`; c.fillText('$ open ./projects --pull-out', 60, 112);
      const apps = ['subscription-sentinel', 'multitrace', 'director-murphy', 'gitcity'].filter((k) => content[k]);
      const gap = 28, tw = (w - 120 - (apps.length - 1) * gap) / apps.length; // the tiles share the width, however many there are
      apps.forEach((k, i) => {
        const x = 60 + i * (tw + gap), y = 170, on = k === state.slug;
        c.strokeStyle = on ? GREEN : LINE; c.lineWidth = on ? 6 : 3; c.setLineDash(on ? [] : [14, 10]); c.strokeRect(x, y, tw, 250); c.setLineDash([]);
        c.fillStyle = on ? GREEN : DIM; c.font = `${apps.length > 3 ? 30 : 34}px ${PIX}`; wrap(c, content[k].name, x + 20, y + 60, tw - 40, 40, 2);
        c.fillStyle = on ? TEXT : DIM; c.font = `22px ${MONO}`; c.fillText(on ? '▲ in front of you' : 'waiting', x + 20, y + 222);
      });
      c.fillStyle = DIM; c.font = `22px ${MONO}`; c.fillText(`${apps.indexOf(state.slug) + 1} / ${apps.length}`, 60, 500);
    } else if (state.kind === 'project') {
      const p = content[state.slug];
      const im = await img(THUMB[state.slug]);
      const iw = 800, ix = 36, iy = 68, ih = h - 104;
      rr(c, ix, iy, iw, ih, 10); c.save(); c.clip();
      if (im) cover(c, im, ix, iy, iw, ih, 0.3); else glyphTile(c, p.name, ix, iy, iw, ih, hueOf(p.slug));
      c.restore();
      c.strokeStyle = LINE; c.lineWidth = 2; rr(c, ix, iy, iw, ih, 10); c.stroke();
      const x = ix + iw + 40, mw = w - x - 36;
      c.fillStyle = GREEN; c.font = `20px ${MONO}`; c.fillText((state.tag || p.category || '').toUpperCase(), x, 104);
      c.fillStyle = TEXT; c.font = `54px ${PIX}`;
      let y = wrap(c, p.name, x, 168, mw, 60, 2);
      c.fillStyle = '#b8c4cf'; c.font = `600 22px ${SANS}`; y = wrap(c, p.role || '', x, y + 6, mw, 28, 2);
      c.fillStyle = DIM; c.font = `19px ${SANS}`; y = wrap(c, p.status || '', x, y + 2, mw, 26, 2);
      c.fillStyle = '#c9d3dc'; c.font = `21px ${SANS}`; wrap(c, p.summary || '', x, y + 22, mw, 30, 7);
      if (state.n) { c.fillStyle = DIM; c.font = `18px ${MONO}`; c.textAlign = 'right'; c.fillText(`${state.i} / ${state.n}`, w - 36, 28); c.textAlign = 'left'; }
    }
    scanlines(c, w, h, 0.05);
  }
  // ---------- the side monitor: a terminal that follows the main one ----------
  function side(state) {
    const { c, w, h } = surf.SCR_side;
    c.fillStyle = '#0a0e11'; c.fillRect(0, 0, w, h);
    c.font = `19px ${MONO}`;
    let y = 44;
    const out = (t, col = TEXT) => { c.fillStyle = col; y = wrap(c, t, 24, y, w - 48, 27, 4); };
    if (state.kind === 'project') {
      const p = content[state.slug];
      out('$ cat stack.txt', GREEN);
      for (const s of String(p.stack || '').split(/\s*[\/·]\s*/).filter(Boolean)) out('  ' + s);
      y += 16; out('$ git log --oneline', GREEN);
      for (const s of (p.sections || []).slice(0, 5)) out('  ' + (Array.isArray(s) ? s[0] : s.title || s.heading || ''), '#9fb0bd');
      y += 16; out('$ open', GREEN);
      for (const l of (p.links || []).slice(0, 3)) out('  ' + l[0], '#8fd0ff');
    } else {
      out('$ tail -f studio.log', GREEN);
      ['renderer: wireframe ok', 'renderer: albedo ok', 'renderer: lighting ok', 'renderer: post ok', 'guide: online', 'visitors: 1'].forEach((t) => out('  ' + t, '#9fb0bd'));
    }
    c.fillStyle = GREEN; c.fillRect(24, y - 14, 12, 22);
    scanlines(c, w, h, 0.07);
  }
  // ---------- the TV ----------
  async function tv(state) {
    const { c, w, h } = surf.SCR_tv;
    c.fillStyle = '#05070a'; c.fillRect(0, 0, w, h);
    if (state.kind === 'beam') { // the picture has left the set and hangs in the room: the TV is only its source
      const g = c.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * 0.6); g.addColorStop(0, '#1c5a3c'); g.addColorStop(1, '#05070a');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = GREEN; c.font = `40px ${PIX}`; c.textAlign = 'center'; c.fillText('▲ PROJECTING', w / 2, h - 56); c.textAlign = 'left'; // read under the picture hanging in front
    } else if (state.kind === 'project') {
      const p = content[state.slug];
      const im = await img(state.image || THUMB[state.slug]);
      if (im) cover(c, im, 0, 0, w, h, 0.35); else glyphTile(c, p.name, 0, 0, w, h, hueOf(p.slug));
      const g = c.createLinearGradient(0, h * 0.42, 0, h); g.addColorStop(0, 'rgba(5,7,10,0)'); g.addColorStop(1, 'rgba(5,7,10,0.94)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = GREEN; c.font = `20px ${MONO}`; c.fillText(`PLAYER 1  ·  ${state.i || 1} / ${state.n || 1}`, 44, 60);
      c.fillStyle = '#fff'; c.font = `72px ${PIX}`; c.fillText(p.name, 44, h - 104);
      c.fillStyle = '#d5dde4'; c.font = `600 24px ${SANS}`; c.fillText(p.role || '', 46, h - 62);
      c.fillStyle = '#9fb0bd'; c.font = `21px ${SANS}`; c.fillText(p.status || '', 46, h - 30);
    } else {
      c.fillStyle = GREEN; c.font = `64px ${PIX}`; c.textAlign = 'center'; c.fillText('PRESS START', w / 2, h / 2 + 10); c.textAlign = 'left';
      c.fillStyle = DIM; c.font = `22px ${MONO}`; c.textAlign = 'center'; c.fillText('games by yidong li', w / 2, h / 2 + 60); c.textAlign = 'left';
    }
    scanlines(c, w, h, 0.06);
  }
  // ---------- the phone ----------
  async function phone(state) {
    const { c, w, h } = surf.SCR_phone;
    c.fillStyle = '#0a0d12'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#dfe6ee'; c.font = `600 20px ${SANS}`; c.fillText('9:41', 22, 34);
    if (state.kind === 'project') {
      const p = content[state.slug];
      const im = await img(THUMB[state.slug]);
      rr(c, 16, 56, w - 32, 400, 22); c.save(); c.clip();
      if (im) cover(c, im, 16, 56, w - 32, 400, 0.2); else glyphTile(c, p.name, 16, 56, w - 32, 400, hueOf(p.slug));
      c.restore();
      c.fillStyle = '#fff'; c.font = `34px ${PIX}`; let y = wrap(c, p.name, 22, 510, w - 44, 38, 2);
      c.fillStyle = '#aab7c3'; c.font = `19px ${SANS}`; y = wrap(c, p.role || '', 22, y + 4, w - 44, 25, 2);
      c.fillStyle = GREEN; c.font = `17px ${SANS}`; wrap(c, p.status || '', 22, y + 6, w - 44, 23, 3);
    } else {
      const apps = ['z-squad', 'subscription-sentinel', 'partybox'];
      apps.forEach((s, i) => {
        const x = 34 + (i % 2) * 146, y = 96 + Math.floor(i / 2) * 176;
        rr(c, x, y, 116, 116, 26); c.save(); c.clip(); glyphTile(c, content[s]?.name || s, x, y, 116, 116, hueOf(s)); c.restore();
        c.fillStyle = '#cfd8e0'; c.font = `16px ${SANS}`; c.textAlign = 'center'; c.fillText((content[s]?.name || s).slice(0, 14), x + 58, y + 142); c.textAlign = 'left';
      });
    }
    rr(c, w / 2 - 54, h - 16, 108, 5, 3); c.fillStyle = '#dfe6ee'; c.fill();
  }
  function handheld() {
    const { c, w, h } = surf.SCR_handheld;
    c.fillStyle = '#10261c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3df59b';
    for (let i = 0; i < 9; i++) c.fillRect(20 + i * 44, h - 50 - ((i * 37) % 3) * 22, 40, 14);
    c.fillRect(196, h - 108, 20, 28); c.fillStyle = '#eafff3'; c.fillRect(200, h - 104, 5, 5); c.fillRect(208, h - 104, 5, 5);
    c.fillStyle = '#9dffcb'; c.font = `26px ${PIX}`; c.fillText('LV 3', 16, 34);
  }
  function city() {
    const { c, w, h } = surf.CITY;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04060d'); g.addColorStop(0.6, '#0b1326'); g.addColorStop(1, '#1b2340');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.fillStyle = 'rgba(255,255,255,0.7)'; for (let i = 0; i < 70; i++) c.fillRect(rnd() * w, rnd() * h * 0.5, 1.5, 1.5);
    for (let layer = 0; layer < 3; layer++) {
      let x = -20;
      while (x < w) {
        const bw = 40 + rnd() * 90, bh = 90 + rnd() * (200 + layer * 90), by = h - bh - (2 - layer) * 40;
        c.fillStyle = ['#0c1222', '#0a0f1c', '#070b15'][layer]; c.fillRect(x, by, bw, bh + 200);
        for (let wy = by + 12; wy < h; wy += 15) for (let wx = x + 8; wx < x + bw - 8; wx += 12) {
          if (rnd() < 0.2 + layer * 0.08) { c.fillStyle = rnd() < 0.72 ? 'rgba(255,205,140,0.85)' : 'rgba(150,200,255,0.8)'; c.fillRect(wx, wy, 5, 7); }
        }
        x += bw + 4 + rnd() * 18;
      }
    }
  }
  // ---------- the whiteboard: three internships, the one being talked about marked up ----------
  function whiteboard(state = {}) {
    const { c, w, h } = surf.IMG_whiteboard;
    c.fillStyle = '#eef0ee'; c.fillRect(0, 0, w, h);
    const ink = '#1c2a3a', red = '#c8402f', grn = '#1e8f5a', blu = '#2a5fb8', faint = '#9aa3ab';
    c.fillStyle = ink; c.font = `50px ${PIX}`; c.fillText('INTERNSHIPS', 44, 80);
    c.strokeStyle = grn; c.lineWidth = 6; c.beginPath(); c.moveTo(44, 98); c.lineTo(440, 102); c.stroke();
    const jobs = [['bauhinia-ai', blu, 'Summer 2026'], ['internal-operations', red, 'August 2025'], ['hospital-rollout', grn, 'August 2025']];
    jobs.forEach(([slug, col], i) => {
      const p = content[slug]; if (!p) return;
      const note = BOARD[slug] || {}, when = note.when || '';
      const x = 36 + i * 384, cw = 360, on = state.active === slug, quiet = state.active && !on;
      const text = quiet ? faint : ink, mark = quiet ? faint : col;
      if (on) { // a marker box drawn twice by hand, and an arrow
        c.strokeStyle = col; c.lineWidth = 7; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(x - 8, 140); c.lineTo(x + cw + 4, 134); c.lineTo(x + cw + 8, 646); c.lineTo(x - 4, 652); c.closePath(); c.stroke();
        c.lineWidth = 3; c.beginPath(); c.moveTo(x - 2, 132); c.lineTo(x + cw + 10, 142); c.lineTo(x + cw, 656); c.lineTo(x - 10, 644); c.closePath(); c.stroke();
        c.fillStyle = col; c.beginPath(); c.moveTo(x + cw / 2 - 22, 668); c.lineTo(x + cw / 2 + 22, 668); c.lineTo(x + cw / 2, 700); c.closePath(); c.fill();
      }
      c.fillStyle = mark; c.font = `30px ${PIX}`; c.fillText(when.toUpperCase(), x + 14, 186);
      c.font = `700 31px ${SANS}`; let y = wrap(c, p.role, x + 14, 236, cw - 28, 37, 2);
      c.fillStyle = text; c.font = `600 25px ${SANS}`; y = wrap(c, note.org || p.name.replace(/ — .*/, ''), x + 14, y + 8, cw - 28, 32, 2);
      c.strokeStyle = mark; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 14, y - 8); c.lineTo(x + 150, y - 6); c.stroke();
      c.fillStyle = text; c.font = `23px ${SANS}`; y = wrap(c, note.body || p.summary, x + 14, y + 30, cw - 28, 31, 11);
    });
    c.fillStyle = '#51606f'; c.font = `22px ${MONO}`; c.fillText('plan → edit → agent → review → ship', 44, 736);
  }
  // ---------- the two prints on the south wall: education and skills ----------
  const PAPER = '#ece6d8', PINK = '#14110f', PSUB = '#5a5248', PGREEN = '#1e8f5a';
  function printHead(c, w, title) {
    c.fillStyle = PAPER; c.fillRect(0, 0, w, 1392);
    c.fillStyle = PINK; c.font = `92px ${PIX}`; c.fillText(title, 60, 136);
    c.fillStyle = PGREEN; c.fillRect(60, 164, 888, 8);
  }
  const fit = (c, text, maxW, size, weight = 700) => { do { c.font = `${weight} ${size}px ${SANS}`; size -= 1; } while (c.measureText(text).width > maxW && size > 18); };
  // One line if the text fits at a readable size; otherwise two lines, at the largest size that lets it.
  function big(c, text, maxW, size = 64, min = 54) {
    const at = (px) => { c.font = `700 ${px}px ${SANS}`; return c.measureText(text).width; };
    let px = size;
    while (at(px) > maxW && px > min) px -= 1;
    if (at(px) <= maxW) return { px, lines: [text] };
    const words = text.split(' ');
    for (px = size; px > 30; px -= 1) {
      c.font = `700 ${px}px ${SANS}`;
      for (let k = Math.ceil(words.length / 2); k < words.length; k++) { // the break nearest the middle that fits, first line the longer
        const a = words.slice(0, k).join(' '), b = words.slice(k).join(' ');
        if (c.measureText(a).width <= maxW && c.measureText(b).width <= maxW) return { px, lines: [a, b] };
      }
    }
    return { px: 30, lines: [text] };
  }
  // Education: the school and the degree, large. The coursework is not listed here: it sits at the foot of the print
  // as a rack of six cards, and at the next beat the cards are dealt out into the room (state.out: the rack is empty).
  function education(state = {}) {
    const { c, w } = surf.IMG_edu, e = about.education || {};
    printHead(c, w, 'EDUCATION');
    c.fillStyle = PINK; fit(c, e.school || '', 888, 56); c.fillText(e.school || '', 60, 258);
    c.fillStyle = PGREEN; c.font = `600 34px ${SANS}`; c.fillText([e.when, e.gpa].filter(Boolean).join('   ·   '), 60, 314);
    if (e.honors) { c.fillStyle = PSUB; c.font = `600 28px ${SANS}`; c.fillText(e.honors, 60, 360); }
    let y = 468;
    const block = (label, items) => {
      c.fillStyle = PGREEN; c.font = `40px ${PIX}`; c.fillText(label, 60, y);
      y += 78;
      for (const t of items) {
        const b = big(c, t, 888);
        c.fillStyle = PINK; c.font = `700 ${b.px}px ${SANS}`;
        for (const ln of b.lines) { c.fillText(ln, 60, y); y += 76; }
      }
      y += 38;
    };
    block((e.majors || []).length > 1 ? 'MAJORS' : 'MAJOR', e.majors || []);
    if (e.minor) block('MINOR', [e.minor]);
    // the rack of course cards
    const S = EDU_SLOTS, n = COURSES.filter((k) => content[k]).length;
    c.fillStyle = PINK; c.fillRect(60, S.y - 86, 888, 4);
    c.fillStyle = PGREEN; c.font = `40px ${PIX}`; c.fillText('COURSEWORK', 60, S.y - 26);
    c.fillStyle = PSUB; c.textAlign = 'right'; c.font = `34px ${PIX}`; c.fillText(state.out ? 'DEALT' : `${n} CARDS`, 948, S.y - 26); c.textAlign = 'left';
    for (let i = 0; i < n; i++) {
      const x = S.x + i * (S.w + S.gap);
      if (state.out) { // an empty place, dashed
        c.strokeStyle = PSUB; c.lineWidth = 4; c.setLineDash([12, 10]); c.strokeRect(x + 2, S.y + 2, S.w - 4, S.h - 4); c.setLineDash([]);
        continue;
      }
      c.fillStyle = PINK; c.fillRect(x, S.y, S.w, S.h);
      c.fillStyle = '#f3ead2'; c.fillRect(x + 8, S.y + 8, S.w - 16, S.h - 16);
      c.fillStyle = PINK; c.fillRect(x + 14, S.y + 14, S.w - 28, S.h - 28);
      c.fillStyle = '#f2a23a'; c.font = `50px ${PIX}`; c.textAlign = 'center'; c.fillText(String(i + 1).padStart(2, '0'), x + S.w / 2, S.y + S.h / 2 + 16); c.textAlign = 'left';
      c.fillStyle = GREEN; c.fillRect(x + 14, S.y + S.h - 30, S.w - 28, 8);
    }
  }
  // Skills: every group from data/about.json as solid tags. The type is set as large as lets the whole list fit, and
  // the groups are spread down the sheet, so the print is full whether the list is short or long.
  function skills() {
    const { c, w } = surf.IMG_skills;
    printHead(c, w, 'SKILLS');
    const groups = about.skills || [], X0 = 60, X1 = 948, TOP = 256, BOTTOM = 1392 - 70;
    const plan = (fs) => { // where every tag goes at this type size
      c.font = `${fs}px ${PIX}`;
      const padX = Math.round(fs * 0.56), gap = Math.round(fs * 0.44), h = Math.round(fs * 1.72), pitch = h + Math.round(fs * 0.38), label = Math.round(fs * 1.95);
      const rows = groups.map((g) => {
        const out = [[]];
        let x = X0;
        for (const t of g.items || []) {
          const tw = c.measureText(t).width + padX * 2;
          if (x + tw > X1 && x > X0) { out.push([]); x = X0; }
          out[out.length - 1].push([t, x, tw]);
          x += tw + gap;
        }
        return out;
      });
      return { fs, padX, h, pitch, label, rows, total: rows.reduce((sum, r) => sum + label + r.length * pitch, 0) };
    };
    let p = plan(34);
    while (p.total + (groups.length - 1) * 34 > BOTTOM - TOP && p.fs > 22) p = plan(p.fs - 1);
    const between = Math.min(90, (BOTTOM - TOP - p.total) / Math.max(1, groups.length - 1));
    let y = TOP;
    groups.forEach((g, i) => {
      c.fillStyle = PGREEN; c.font = `${Math.round(p.fs * 1.14)}px ${PIX}`; c.fillText(g.group.toUpperCase(), X0, y + p.fs);
      y += p.label;
      c.font = `${p.fs}px ${PIX}`;
      for (const row of p.rows[i]) {
        for (const [t, x, tw] of row) { c.fillStyle = PINK; c.fillRect(x, y, tw, p.h); c.fillStyle = '#f3ead2'; c.fillText(t, x + p.padX, y + p.h * 0.7); }
        y += p.pitch;
      }
      y += between;
    });
  }
  async function poster(name, slug, file) {
    const { c, w, h } = surf[name];
    const im = await img(file);
    c.fillStyle = '#0b0e12'; c.fillRect(0, 0, w, h);
    if (im) cover(c, im, 0, 0, w, h, 0.3); else glyphTile(c, content[slug]?.name || slug, 0, 0, w, h, hueOf(slug));
    const g = c.createLinearGradient(0, h * 0.55, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = `${Math.round(h * 0.11)}px ${PIX}`; c.fillText(content[slug]?.name || '', 22, h - 24);
  }

  /** A picture as it is, filling its surface. */
  async function picture(name, file) {
    const { c, w, h } = surf[name];
    const im = await img(file);
    c.fillStyle = '#0b0e12'; c.fillRect(0, 0, w, h);
    if (im) { const k = Math.max(w / im.width, h / im.height); c.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) / 2, im.width * k, im.height * k); c.fillStyle = 'rgba(8,12,16,0.12)'; c.fillRect(0, 0, w, h); }
  }
  function sign(name, text) {
    const { c, w, h } = surf[name];
    c.fillStyle = '#0b0e12'; c.fillRect(0, 0, w, h);
    c.fillStyle = GREEN; c.fillRect(0, 0, Math.round(h * 0.16), h);
    c.font = `${Math.round(h * 0.56)}px ${PIX}`; c.textBaseline = 'middle'; c.textAlign = 'center';
    if ('letterSpacing' in c) c.letterSpacing = `${Math.round(h * 0.08)}px`;
    c.fillText(text, w / 2 + h * 0.08, h / 2 + 2);
    if ('letterSpacing' in c) c.letterSpacing = '0px';
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  }
  // What hangs and lies in the favourites corner (the user's own list, 2026-11-27; Marvel's Spider-Man from the fact library).
  const FAVS = [['IMG_fav1', 'fav-breaking-bad.jpg'], ['IMG_fav2', 'fav-rick-and-morty.jpg'], ['IMG_fav3', 'fav-walking-dead.jpg'], ['IMG_fav4', 'fav-iron-man.jpg'], ['IMG_fav5', 'fav-avengers.jpg'],
    ['IMG_cart1', 'fav-cyberpunk-2077.jpg'], ['IMG_cart2', 'fav-detroit.jpg'], ['IMG_cart3', 'fav-spider-man.jpg']];

  const painters = { SCR_main: main, SCR_side: side, SCR_tv: tv, SCR_phone: phone, IMG_whiteboard: whiteboard, IMG_edu: education };
  const api = {
    surf,
    /** Show a state on a screen; repaints only when it changes. */
    async set(name, state) {
      const s = surf[name], key = JSON.stringify(state);
      if (!s || s.key === key) return false;
      s.key = key;
      await painters[name](state);
      if (s.key === key) s.tex.needsUpdate = true;
      return true;
    },
    async init({ screens, pictures }) {
      handheld(); city(); whiteboard(); skills(); sign('IMG_favshows', 'FAVORITE SHOWS'); sign('IMG_favgames', 'FAVORITE GAMES');
      await Promise.all([
        poster('IMG_game1', 'z-squad', 'zsquad-poster.jpg'), poster('IMG_game2', 'escape-the-horde', 'escape.jpg'), poster('IMG_game3', 'zombie-runner', 'runner.jpg'),
        api.set('IMG_edu', { out: false }), ...FAVS.map(([n, f]) => picture(n, f)),
        api.set('SCR_main', { kind: 'boot' }), api.set('SCR_side', { kind: 'log' }), api.set('SCR_tv', { kind: 'idle' }), api.set('SCR_phone', { kind: 'home' }),
      ]);
      for (const [name, mats] of [...Object.entries(screens), ...Object.entries(pictures)]) {
        const s = surf[name];
        if (!s) continue;
        for (const m of mats) { m.map = s.tex; m.needsUpdate = true; }
        s.tex.needsUpdate = true;
      }
    },
  };
  return api;
}
