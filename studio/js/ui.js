// Everything drawn over the canvas, and none of it in a box: what I say beside the guide (outlined pixel type, like
// a game's own interface), the plain links under it, the name on the second beat, the progress ticks, the header,
// and the plain list of the work for anyone who would rather not take the tour.
import { THUMB } from './screens.js';
import { GROUPS, homeOf } from './tour.js';

const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid) e.append(kid);
  return e;
};

export function initUI(api) {
  const { content, site, beats } = api;
  const ui = document.getElementById('ui');

  // ---------- header ----------
  const soundBtn = h('button', { type: 'button', class: 'link sound', 'aria-pressed': 'true', onclick: () => { const on = soundBtn.getAttribute('aria-pressed') !== 'true'; soundBtn.setAttribute('aria-pressed', String(on)); soundBtn.lastChild.textContent = on ? 'Sound on' : 'Sound off'; api.setSound(on); } },
    h('i', { 'aria-hidden': 'true' }), h('span', { text: 'Sound on' }));
  const bar = h('header', { class: 'bar' },
    h('div', { class: 'brand' }, h('h1', { text: site.name || 'Yidong Li', translate: 'no' }), h('span', { text: 'software engineer · game developer' })),
    h('nav', { class: 'tools', 'aria-label': 'Site' }, soundBtn,
      h('button', { type: 'button', class: 'link', text: 'All work', onclick: () => openIndex() }),
      h('a', { class: 'link', href: 'assets/resume.pdf', target: '_blank', rel: 'noopener', text: 'Résumé' })));

  // ---------- what I say, beside the guide ----------
  const typed = h('span', {}), rest = h('span', { class: 'rest', 'aria-hidden': 'true' });
  const text = h('p', { class: 'says' }, typed, rest);
  const cueEl = h('p', { class: 'cue', hidden: true });
  const linksEl = h('p', { class: 'links', hidden: true });
  const seat = h('i', { class: 'seat', 'aria-hidden': 'true' }), headEl = h('div', { class: 'head', hidden: true }); // docked in an upright window: room for the guide at the top right, and the work's title over the words
  const speech = h('div', { class: 'speech', role: 'status', 'aria-live': 'polite', hidden: true }, seat, headEl, text, linksEl, cueEl);
  let typing = null, bigHead = 1;
  function say(lines, cue, links = [], big = false, contact = false, width = 0, head = null) { // width: a narrower column for a stop with less room beside the guide; head: { name, strip, count } over the docked words
    headEl.hidden = !head; // a long name is set smaller, so it stays on one line beside the guide
    headEl.replaceChildren(...(head ? [h('b', { text: head.name, style: `font-size:${Math.max(20, Math.min(Math.round(30 * bigHead), Math.floor((innerWidth - 28 - 64 * bigHead) / (head.name.length * 0.53))))}px` }), h('div', { class: 'strips' }, head.count ? h('em', { text: head.count }) : null, head.strip.map((t) => h('span', { text: t })))] : []));
    if (width) speech.style.setProperty('--speech-w', width + 'px'); else speech.style.removeProperty('--speech-w');
    clearInterval(typing);
    speech.classList.toggle('big', big); speech.classList.toggle('contact', contact);
    const full = (lines || []).join('\n');
    speech.hidden = !full && !cue;
    cueEl.hidden = !cue; cueEl.replaceChildren(...(cue ? [h('span', { text: cue }), h('i', { 'aria-hidden': 'true', text: '▼' })] : []));
    linksEl.hidden = !links.length;
    linksEl.replaceChildren(...links.map(([t, u]) => h('a', { href: u, target: u.startsWith('mailto:') ? null : '_blank', rel: 'noopener', text: t, onpointerenter: () => api.tick(), onclick: (e) => { api.tock(); if (e.detail > 0) e.currentTarget.blur(); } }))); // a link opened with the pointer gives up focus: coming back to the tab, its focus ring otherwise stays on

    typed.textContent = ''; rest.textContent = full; // the untyped part keeps its room, so nothing jumps as the line fills in
    if (!full) return 0;
    const stepMs = api.reduceMotion ? 0 : full.length > 140 ? 15 : 22; // longer speeches are typed faster, so nobody waits
    if (!stepMs) { typed.textContent = full; rest.textContent = ''; return 0; }
    let n = 0;
    typing = setInterval(() => {
      n = Math.min(full.length, n + 1);
      typed.textContent = full.slice(0, n); rest.textContent = full.slice(n);
      if (n % 3 === 0 && /[A-Za-z0-9]/.test(full[n - 1])) api.blip(full[n - 1]); // my voice: a pip every few letters
      if (n >= full.length) clearInterval(typing);
    }, stepMs);
    return (full.length * stepMs) / 1000;
  }
  // ---------- my name, on the second beat ----------
  const title = h('div', { class: 'title', hidden: true }, h('p', { text: site.name || 'Yidong Li' }), h('span', { text: 'Software engineer · Game developer' }));

  // ---------- render read-out and progress ----------
  const passName = h('b', { text: 'WIREFRAME' }), passCount = h('span', { text: '' }), passBar = h('i', {});
  const pass = h('div', { class: 'pass', 'aria-hidden': 'true' }, h('em', { text: 'RENDER' }), passCount, passName, h('u', {}, passBar));
  const railDots = beats.map((b, i) => h('button', { type: 'button', class: 'dot' + (i === 0 || beats[i - 1].label !== b.label ? ' major' : ''), 'aria-label': `Go to ${b.card ? content[b.card].name : b.label}`, title: b.card ? content[b.card].name : b.label, onclick: () => api.goTo(i) }));
  const railLabel = h('span', { class: 'rail-label' });
  const rail = h('nav', { class: 'rail', 'aria-label': 'Tour progress' }, railLabel, h('div', { class: 'dots' }, railDots));
  const stats = h('span', { class: 'stats', 'aria-hidden': 'true', hidden: !api.showStats });
  const foot = h('footer', { class: 'foot' }, pass, h('span', { class: 'lookhint', text: 'Scroll to move on · drag to look around' }), stats);

  // ---------- the plain list ----------
  let lastFocus = null;
  const index = h('div', { class: 'index', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'All work' },
    h('div', { class: 'index-in' },
      h('button', { type: 'button', class: 'close', 'aria-label': 'Close the list', text: '×', onclick: () => closeIndex() }),
      h('h2', { text: 'All work' }),
      GROUPS.map(([name, slugs]) => {
        const items = slugs.map((s) => content[s]).filter(Boolean);
        return items.length ? h('section', {}, h('h3', { text: name }),
          h('ul', {}, items.map((p) => {
            const inner = [THUMB[p.slug] ? h('img', { src: 'assets/img/' + THUMB[p.slug], alt: '', loading: 'lazy', decoding: 'async', width: 160, height: 90 }) : h('span', { class: 'ph', text: p.name.slice(0, 2) }),
              h('span', {}, h('b', { text: p.name }), h('small', { text: [p.role, p.status].filter(Boolean).join(' · ') }))];
            const home = homeOf(p); // the work's own page on the web, where it has one
            return h('li', {}, home ? h('a', { class: 'row', href: home, target: '_blank', rel: 'noopener' }, inner) : h('div', { class: 'row' }, inner));
          }))) : null;
      })));
  function openIndex() { lastFocus = document.activeElement; index.hidden = false; api.setPaused(true); index.querySelector('.close').focus(); }
  function closeIndex() { index.hidden = true; api.setPaused(false); lastFocus?.focus?.(); }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !index.hidden) closeIndex(); });

  const loaderText = h('span', { text: 'Loading the studio' });
  const loader = h('div', { class: 'loader' }, h('div', {}, h('b', { text: '>_' }), loaderText));
  // PRESS START: the one press a browser needs before it lets a page play sound
  const muteBtn = h('button', { type: 'button', class: 'mute', text: 'start without sound' });
  const gate = h('div', { class: 'gate', hidden: true }, h('p', { class: 'press', text: 'PRESS START' }), h('span', { text: 'click, tap or press any key' }), muteBtn);
  for (const e of [soundBtn, ...bar.querySelectorAll('.link'), ...railDots]) e.addEventListener('pointerenter', () => api.tick());
  ui.append(bar, title, speech, rail, foot, gate, index, loader);

  return {
    say,
    /** The room is loaded: show PRESS START and call onStart(withSound) on the first press. */
    ready(onStart) {
      loader.classList.add('done'); setTimeout(() => loader.remove(), 900);
      if (gate.dataset.skip) return;
      gate.hidden = false;
      const press = (e) => {
        if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Escape', 'Tab'].includes(e.key)) return;
        for (const t of ['pointerdown', 'keydown', 'touchend']) removeEventListener(t, press, true);
        gate.classList.add('gone'); setTimeout(() => gate.remove(), 500);
        onStart(!(e.target instanceof Element && e.target.closest('.mute')));
      };
      for (const t of ['pointerdown', 'keydown', 'touchend']) addEventListener(t, press, true);
    },
    skipGate() { gate.dataset.skip = '1'; gate.remove(); },
    soundOff() { soundBtn.setAttribute('aria-pressed', 'false'); soundBtn.lastChild.textContent = 'Sound off'; },
    loading(t) { loaderText.textContent = t; },
    upright(on, k = 1) { ui.classList.toggle('upright', on); ui.style.setProperty('--k', k); bigHead = k; }, // k: how much larger than a phone the window is (a tablet held upright)
    title(on) { title.hidden = false; title.classList.toggle('on', on); },
    /** Put what I say beside the guide. x, y: the guide on screen in CSS pixels; r: its radius. */
    bubbleAt(x, y, r, where = 0, dock = null) { // where: the guide's place in the frame, -1 left to 1 right; the words go on the side with more room. dock: the top of the docked words in an upright window
      ui.classList.toggle('docked', dock != null);
      if (dock != null) {
        if (speech.dataset.side !== 'dock') speech.dataset.side = 'dock';
        const tf = `translate(14px, ${dock}px)`;
        if (speech.style.transform !== tf) { speech.style.transform = tf; ui.style.setProperty('--dock', dock + 'px'); }
        const tall = speech.offsetHeight; // the shade behind the words is as tall as they are, and the room shows again below
        if (tall !== speech._tall) { speech._tall = tall; ui.style.setProperty('--dock-h', tall + 'px'); }
        return;
      }
      const w = speech.offsetWidth || 260, hgt = speech.offsetHeight || 60, W = innerWidth, H = innerHeight, gap = 18;
      const side = (W < 760 && W < H * 1.2) || Math.abs(where) < 0.3 ? 'below' : where > 0 ? 'left' : 'right'; // a small phone held sideways is narrow but not upright: the words still go beside the guide
      let bx, by;
      if (side === 'below') { bx = x - w / 2; by = y + r + gap; if (by + hgt > H - 52) by = y - r - gap - hgt; } else { bx = side === 'left' ? x - r - gap - w : x + r + gap; by = y - hgt / 2; }
      bx = Math.max(14, Math.min(W - w - 14, bx)); by = Math.max(60, Math.min(H - hgt - 50, by));
      speech.style.transform = `translate(${Math.round(bx)}px, ${Math.round(by)}px)`;
      if (speech.dataset.side !== side) speech.dataset.side = side;
    },
    pass(count, name, k, show) {
      pass.classList.toggle('on', show);
      if (!show) return;
      passCount.textContent = count; passName.textContent = name; passBar.style.transform = `scaleX(${Math.max(0.02, Math.min(1, k))})`;
    },
    progress(i, frac, label) {
      railDots.forEach((d, k) => { d.classList.toggle('on', k === i); d.classList.toggle('done', k < i); });
      railLabel.textContent = label || '';
    },
    stats(fps, ms) { if (api.showStats) { stats.textContent = `${fps} fps · ${ms} ms`; stats.classList.toggle('slow', fps < 50); } },
    indexOpen: () => !index.hidden,
  };
}
