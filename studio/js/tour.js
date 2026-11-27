// The tour: an ordered list of beats. One scroll gesture moves one beat. The first scroll renders the whole room,
// once; after that every beat is a stop with one piece of work on show. I speak in the first person: the guide is me.
// Order: games, internships, other projects, education, coursework and skills, then the whole room.

// The work that is shown, here and in the plain list. Everything else stays out.
export const GROUPS = [
  ['Games', ['z-squad', 'escape-the-horde', 'partybox', 'zombie-runner']],
  ['Internships', ['bauhinia-ai', 'internal-operations', 'hospital-rollout']],
  ['Projects', ['subscription-sentinel', 'multitrace', 'director-murphy', 'gitcity']],
  ['Coursework', ['graphics-studies', 'machine-learning', 'game-sales-proposal', 'programming-studies', 'quantitative-studies', 'computing-arts']],
];
export const COURSES = GROUPS[3][1];
// The course cards, as the user set them on 2026-11-26: six, all UC San Diego courses (some slugs are the old portfolio's).
// Each has its picture and the courses it stands for. The pictures are cover art from free image libraries, chosen
// to be striking and to say the subject at a glance; none of them is my own work, and each card credits its picture
// (sources and licences: assets_src/coursework/; cut to shape by tools/course_art.py).
export const COURSE_CARDS = {
  'graphics-studies': { img: 'assets/shots/course-graphics.jpg', code: 'CSE 167 · Fall 2026', credit: 'Render: Rohit Choudhari · Unsplash' },
  'machine-learning': { img: 'assets/shots/course-machine-learning.jpg', code: 'CSE 151A · Spring 2026', credit: 'Render: Ecliptic Graphic · Unsplash' },
  'game-sales-proposal': { img: 'assets/shots/course-game-sales.jpg', code: 'COGS 108 · Winter 2026', note: 'Final project: predicting hit games', credit: 'Render: BoliviaInteligente · Unsplash' }, // the finished final project, not a proposal
  'programming-studies': { img: 'assets/shots/course-programming.jpg', code: 'CSE 12 · CSE 100R · CSE 101', credit: 'Render: Hirzul Maulana · Unsplash' },
  'quantitative-studies': { img: 'assets/shots/course-optimization.jpg', code: 'MATH 173A · Fall 2025', credit: 'Render: Mahmoud Ramadan · Pexels' },
  'computing-arts': { img: 'assets/shots/course-computing-arts.jpg', code: 'VIS 142 · VIS 41 · VIS 159', credit: 'Image: Glitch Lab App · Unsplash' },
};
// Where the six cards sit at the foot of the education print, in the pixels of its 1008 x 1392 picture.
export const EDU_SLOTS = { x: 60, y: 1064, w: 128, h: 190, gap: 24, W: 1008, H: 1392 };

// Where the guide hovers at each stop, relative to the camera: d metres ahead, x and y as fractions of the half view.
const BOT = {
  intro: { d: 1.55, x: 0.0, y: 0.12, s: 1.2 }, intro2: { d: 1.45, x: -0.56, y: 0.2, s: 1.0, nx: 0, ny: 0.58 },
  games: { d: 1.1, x: 0.82, y: -0.66, s: 0.5 }, board: { d: 0.9, x: 0.82, y: -0.72, s: 0.45 },
  screen: { d: 0.9, x: 0.8, y: -0.54, s: 0.5 }, city: { d: 0.8, x: 0.8, y: -0.04, s: 0.45 },
  edu: { d: 0.8, x: 0.8, y: 0.5, s: 0.5 }, skills: { d: 0.8, x: -0.78, y: -0.1, s: 0.5 }, pano: { d: 1.25, x: -0.5, y: -0.26, s: 0.8 },
  // w: what I say keeps to this share of the view's width, clear of the cards. nx, ny: its place in an upright window.
  courses: { d: 0.85, x: -0.88, y: -0.72, s: 0.5, w: 0.3, nx: 0, ny: -0.3 },
};
// Where the caption layer (title, role, summary) floats at a stop: d metres ahead, centre x and y, width as a share of the view.
const CAP = {
  games: { d: 1.2, x: -0.56, y: -0.68, w: 0.37 }, screen: { d: 0.7, x: -0.56, y: -0.66, w: 0.37 }, city: { d: 0.72, x: -0.52, y: 0.4, w: 0.4 },
};

/** Where a piece of work lives on the web, for the plain list. */
export const homeOf = (p) => (p.slug === 'z-squad' ? ZS.site : (p.links || [])[0]?.[1]) || null;

// Z Squad's own links: the site, the channel, and the articles written about it.
const ZS = {
  testflight: 'https://testflight.apple.com/join/SgVKM8cQ', site: 'https://zsquad.app/', youtube: 'https://youtube.com/@ZSquadGame',
  fix: 'https://www.fixgamingchannel.com/z-squad-endless-runner-fix-stories/', // Fix Gaming Channel, 2026-11-16
  gnn: 'https://gnn.gamer.com.tw/detail.php?sn=315455',                         // Bahamut GNN
  gamebase: 'https://news.gamebase.com.tw/news/detail/99442046',                // Gamebase, 2026-11-24
};

// What I say and what the caption layer shows. The voice is mine, presenting my own work: lead with the strongest
// true thing about each piece, say what it is at full size, and leave caveats to the detail pages. Every claim here
// is taken from the résumé or the portfolio's own project pages.
export function buildTour(content) {
  const beats = [
    { stop: 'intro', label: 'Boot', say: ['Welcome to my world.'], cue: 'Scroll down to render', pan: 'sway', big: true },
    { stop: 'intro2', render: true, label: 'Render', title: true, mood: 'happy',
      say: ['I’m Yidong Li.', 'Keep scrolling to learn about me :)'] }, // the user's own wording (2026-11-26): the stops say what I do, the opening only invites

    { stop: 'games', kind: 'game', card: 'z-squad', part: 'game', label: 'Games', mood: 'happy',
      say: ['This is Z Squad, my zombie-survival roguelite for iPhone.', 'More than two years of work, and every part of it is mine: design, art, sound and code.', 'It launches worldwide on the App Store on December 3.'],
      strip: 'Solo designer & developer  ·  Worldwide launch Dec 3, 2026',
      body: 'An iOS zombie-survival roguelite: squad combat, companion AI, procedurally built cities, two-player co-op and a home camp you grow. Designed, drawn, scored and coded by one person, with my own editors for rooms, characters, animation and sound.',
      links: [['Play the TestFlight beta', ZS.testflight], ['Website', ZS.site], ['YouTube', ZS.youtube]] },
    { stop: 'games', kind: 'game', card: 'z-squad', part: 'launch', label: 'Games', mood: 'happy',
      say: ['I’m taking it to market myself, too.', 'Pre-orders are open, the TestFlight beta is live, and Fix Gaming Channel, Bahamut GNN and Gamebase have written about it.', 'The trailers, the store page and the community channels are all my work.'],
      strip: 'Launch and reach  ·  Pre-orders open',
      body: 'Launch: App Store Connect, TestFlight, store art, trailers cut for each platform, Apple featuring pitches. Reach: 100+ gaming creators and media contacted, press coverage, and the official X, YouTube, TikTok, Reddit and Discord channels.',
      links: [['Fix Gaming Channel', ZS.fix], ['Bahamut GNN', ZS.gnn], ['Gamebase', ZS.gamebase], ['Website', ZS.site], ['YouTube', ZS.youtube]] },
    { stop: 'games', kind: 'game', card: 'escape-the-horde', label: 'Games',
      say: ['Escape the Horde is asymmetric multiplayer horror that runs in a browser.', 'Survivors slip out of a manor while another player commands the infected.', 'I built the rules, the AI, server-authoritative multiplayer, and a renderer with custom shading, scene-aware lighting and instanced crowds.'],
      strip: 'Designer & developer  ·  TypeScript · Three.js · WebSockets',
      body: 'Asymmetric survival: survivors explore and escape while an opponent commands an infected force. Server-authoritative multiplayer, AI that holds a commander’s orders, custom shading with depth contours, lighting that follows rooms and flashlights, and crowds animated from baked pose textures.' },
    { stop: 'games', kind: 'game', card: 'partybox', label: 'Games', mood: 'happy',
      say: ['PartyBox turns one iPhone into a party.', 'Eight games of writing, drawing, improv and voting, in two languages.', 'I designed every hand-off so secrets stay secret as the phone goes around the room.'],
      strip: 'Game design & development  ·  SwiftUI',
      body: 'Eight party games for one shared iPhone: writing, drawing, improv and voting. Private hand-offs keep every answer hidden, scoring stays fair for any group size, and one leaderboard runs through the whole night.' },
    { stop: 'games', kind: 'game', card: 'zombie-runner', label: 'Games',
      say: ['Zombie Runner is a survival runner you can play in your browser right now.', 'Movement, combat and scavenging, built in Godot.', 'I wrote every line of GDScript by hand and published it on itch.io.'],
      strip: 'Independent developer  ·  Godot · Published on itch.io',
      body: 'A survival runner with combat and scavenging. Organised with Godot signals and state machines, hand-written in GDScript, exported for the web and published on itch.io.' },

    { stop: 'board', kind: 'job', card: 'bauhinia-ai', label: 'Internships',
      say: ['Summer 2026: AI engineering intern at Bauhinia AI.', 'I built the tooling behind an AI game-production platform: agent harnesses, versioned Workflow Packs, an MCP server and build validation.', 'I made playable HTML5 games on it as well.'] },
    { stop: 'board', kind: 'job', card: 'internal-operations', label: 'Internships',
      say: ['August 2025, at the Neijiang Tax Bureau.', 'I built and deployed a system for supplies, approvals and IT tickets.', 'It replaced a process that used to run on phone calls.'] },
    { stop: 'board', kind: 'job', card: 'hospital-rollout', label: 'Internships',
      say: ['The same summer, at Neijiang Haohan Software, I worked on a hospital system rollout.', 'I deployed patches, verified every update and resolved the issues users reported.'] },

    { stop: 'screen', kind: 'app', card: 'subscription-sentinel', label: 'Projects', mood: 'happy',
      say: ['Subscription Sentinel is live on the App Store.', 'It tracks every recurring charge, imports your receipts and warns you before each renewal.', 'I designed, built and shipped it.'],
      strip: 'Product design & development  ·  On the App Store',
      body: 'An iOS subscription manager, shipped to the App Store: import a receipt, review what it found, and get reminded before every renewal. Native SwiftUI with on-device processing.' },
    { stop: 'screen', kind: 'app', card: 'multitrace', label: 'Projects',
      say: ['MultiTrace was made for Deloitte.', 'I designed it for their AI Detective Solutions team and built it working closely with Deloitte mentors: seven AI specialists, one evidence graph, human sign-off at every stage.', 'When it ended, Deloitte called to offer me a role in Audit & Assurance.'],
      strip: 'Designed for Deloitte  ·  Ended with an offer',
      body: 'Designed for Deloitte’s AI Detective Solutions team at the 2026 Deloitte Digital Camp, in close collaboration with Deloitte mentors: seven AI specialists, twelve investigation steps and one evidence graph, with human sign-off built in. When the program ended, Deloitte called to offer me a role in Audit & Assurance.' },
    // Director Murphy: added 2026-11-27 at the user's word ("add it after MultiTrace; write it strong, confident, pick the good parts").
    // Facts from the project's own handoff notes and the public channel page (two episodes, 85 seconds each; the second is watched for 65.6% of its length on average).
    { stop: 'screen', kind: 'app', card: 'director-murphy', label: 'Projects', mood: 'happy',
      say: ['Director Murphy is my comedy series on YouTube Shorts.', 'A border collie in glasses directs an AI through soap operas, and the AI gets every instruction wrong. That is the joke.', 'I write, direct and edit every episode. Episode two holds its viewers for two thirds of its 85 seconds.'],
      strip: 'Writer, director & editor  ·  On YouTube Shorts',
      body: 'An original comedy series for YouTube Shorts. Murphy, a border collie in black-rimmed glasses, directs an AI through melodramas, and its misreadings are the punchline. I write every script, direct each generated shot and voice line, and cut the episodes in a Remotion pipeline I built, with my own production handbook and prompt library behind it.' },
    { stop: 'city', kind: 'app', card: 'gitcity', label: 'Projects', mood: 'happy',
      say: ['GitCity turns a repository and its Git history into a city.', 'Every file is a building with a fixed address, so you can compare commits and read the diff right on the map.', 'This one is growing on my desk.'],
      strip: 'Product direction & development  ·  Three.js · Git analysis',
      body: 'A spatial way to read code: plan and 3D views of a repository, commit-to-commit comparison, rename tracking and inline diffs, with every file keeping its place in the city.' },

    { stop: 'edu', kind: 'edu', label: 'Education', links: [['Résumé', 'assets/resume.pdf']],
      say: ['I study at UC San Diego: a double major in Mathematics–Computer Science and Economics, with a minor in Computing and the Arts.', 'GPA 3.89, with Provost Honors.'] },
    { stop: 'courses', kind: 'courses', label: 'Coursework', mood: 'happy',
      say: ['These are the courses behind the work.', 'Computer graphics, machine learning, and a data-science project that predicts which games become hits.', 'Algorithms and data structures, optimization, and computing in the arts, where the code is the medium.'] },
    { stop: 'skills', kind: 'skills', label: 'Skills',
      say: ['This is what I build with.', 'Swift, TypeScript and Python most days. Java, C and C++ when the job calls for them.', 'Game engines, app and web frameworks, and an AI and data stack on top.'] },
    { stop: 'pano', label: 'The whole room', contact: true, mood: 'happy', pan: 'spin', cue: 'Scroll on to start over',
      say: ['That’s my world.', 'I love imagining things and making them real.', 'Say hello.'] },
  ].filter((b) => !b.card || content[b.card]);
  for (const b of beats) if (!BOT[b.stop]) console.warn(`tour: no guide position for the stop "${b.stop}"; it falls back to the games corner`); // a stop silently lost its place once
  beats.forEach((b, i) => { b.i = i; b.bot = BOT[b.stop] || BOT.games; b.cap = b.card ? CAP[b.stop] : null; });
  const groups = {}; // the counter on the caption counts pieces of work, not beats
  for (const b of beats) if (b.card) { const g = (groups[b.label] ||= []); if (!g.includes(b.card)) g.push(b.card); }
  for (const b of beats) if (b.card) { b.k = groups[b.label].indexOf(b.card) + 1; b.n = groups[b.label].length; }
  return beats;
}

// The three internships as they are written on the whiteboard.
export const BOARD = {
  'bauhinia-ai': { when: 'Summer 2026', org: 'Bauhinia AI', body: 'Built tooling for an AI game-production platform: agent harnesses, versioned Workflow Packs, a local MCP server, build and artifact validation, human approval checkpoints. Made playable HTML5 games on it, and worked on AI training with 1,000+ game sources.' },
  'internal-operations': { when: 'August 2025', org: 'Neijiang Tax Bureau', body: 'Built and deployed a Flask and SQLAlchemy system for supply requests, approvals, inventory and IT tickets. Role-based workflows and dashboards replaced a phone-based process.' },
  'hospital-rollout': { when: 'August 2025', org: 'Neijiang Haohan Software', body: 'On site for a hospital system rollout: deployed patches, verified every upgrade and resolved the issues users reported.' },
};

/** Which baked screens show what at a beat. They keep their last picture until a later beat changes it. */
export function screensFor(beat, content) {
  const p = beat.card && content[beat.card];
  return {
    IMG_whiteboard: { active: beat.kind === 'job' ? beat.card : null },
    IMG_edu: { out: beat.kind === 'courses' }, // the cards have left the print while they are out in the room
    SCR_tv: beat.kind === 'game' && p ? { kind: 'beam', slug: p.slug } : { kind: 'idle' },
    SCR_main: beat.kind === 'app' && p ? { kind: 'dock', slug: p.slug } : { kind: 'boot' },
    SCR_side: beat.kind === 'app' && p ? { kind: 'project', slug: p.slug } : { kind: 'log' },
  };
}

/** The title that heads the docked words in an upright window: the work's name, what I was on it, and its place in its group. */
export function headFor(beat, content) {
  const p = beat.card && content[beat.card];
  if (!p) return null;
  const count = beat.n ? `${beat.k}/${beat.n}` : '';
  if (beat.kind === 'job') { const n = BOARD[beat.card] || {}; return { name: n.org || p.name, strip: [p.role, n.when].filter(Boolean), count }; }
  return { name: p.name, strip: (beat.strip || [p.role, p.status].filter(Boolean).join('  ·  ')).split('  ·  '), count };
}

/** The plain links under what I say at a beat. */
export function linksFor(beat, content, site) {
  if (beat.links) return beat.links; // a beat can name its own links (Z Squad: site, channel, press)
  if (beat.contact) {
    return [site.email ? ['Email', 'mailto:' + site.email] : null, ...['GitHub', 'LinkedIn'].filter((k) => site.links?.[k]).map((k) => [k, site.links[k]]), ['Résumé', 'assets/resume.pdf']].filter(Boolean); // four ways to reach me, and no more
  }
  const p = beat.card && content[beat.card];
  if (!p) return [];
  return (p.links || []).slice(0, 1); // the work's own link (store, demo); this site is the portfolio now, so nothing points at the old one
}
