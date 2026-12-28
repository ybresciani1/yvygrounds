// Suny's Garden Swap: walking round the garden, talking, swapping things and looking after the plant.
// The words and who wants what are in story.js (story2.js and story3.js for chapters 2 and 3), the sounds in sound.js, and the pictures come from tools/make-art.mjs.
(() => {
  const W = 384, H = 216, ASKED = +new URLSearchParams(location.search).get('chapter'), SAVE = 'garden-swap-progress' + (ASKED > 1 ? '-try' : ''); // (?chapter=3 tries a chapter without touching anybody's own game)
  const $ = (id) => document.getElementById(id);
  const cv = $('screen');
  let g = cv.getContext('2d'); // (the map borrows this to paint its little pictures)
  const embedded = window.top !== window.self;
  document.body.classList.toggle('embedded', embedded);

  /* ---------- progress ---------- */

  const fresh = () => ({ at: '1,1', x: 160, y: 150, bag: [], met: [], swaps: {}, plant: 0, bed: 0, found: [], lessons: [], hearts: 0, bridge: false, party: false, begun: false, part: 1, hero: 'suny', water: 0, land: {}, web: false, fair: false, log: 0, feast: false, crown: false, visited: [], target: null });
  let S = fresh(), lang = 0;
  try { lang = +(localStorage.getItem('garden-swap-lang') ?? (navigator.language.startsWith('es') ? 1 : 0)); } catch { /* private mode */ }
  const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };
  const NAMES = { suny: ['Suny', 'Suny'], plant: ['The seed', 'La semilla'], flower: ['The Big Flower', 'La Gran Flor'], sprout: ['The new sprout', 'El brote nuevo'] };
  // (the parties at the end of each chapter, when everybody comes to Suny's house)
  const together = () => S.party || S.fair || S.feast;
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { /* private mode */ } };
  const nameOf = (id) => (NAMES[id] ?? PEOPLE[id].name)[lang];
  const T = (pair) => pair[lang].replaceAll('{me}', nameOf(S.hero));
  const has = (id) => S.bag.includes(id);
  const take = (id) => { S.bag = S.bag.filter((b) => b !== id); };
  const learn = (id) => { if (!id || S.lessons.includes(id)) return; S.lessons.push(id); if (S.target?.fact === id) S.target = null; };
  const facts = () => Object.keys(LESSONS).filter((id) => (id in FACTS3 ? 3 : id in FACTS2 ? 2 : 1) <= S.part);
  const unknown = () => facts().filter((id) => !S.lessons.includes(id));

  /* ---------- pictures ---------- */

  const img = {};
  const loading = ['world', ...Object.keys(SHEETS)].map((n) => new Promise((ok) => { img[n] = new Image(); img[n].onload = ok; img[n].onerror = ok; img[n].src = `art/${n}.png?v=${ART_VERSION}`; }));
  /** Draw a picture with the middle of its bottom at x, y. */
  function pic(name, x, y, frame = 0, c = g) {
    const a = ATLAS[name];
    c.drawImage(img.world, a.x + frame * a.w, a.y, a.w, a.h, Math.round(x - a.w / 2), Math.round(y - a.h), a.w, a.h);
  }
  function actor(name, anim, t, x, y, flip = false, c = g) {
    const { size, anims } = SHEETS[name], a = anims[anim], f = Math.floor(t * a.fps) % a.frames;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    if (flip) c.scale(-1, 1);
    c.drawImage(img[name], f * size, a.row * size, size, size, -size / 2, -size + 1, size, size);
    c.restore();
  }
  const CREATURES = { worm: 'worm', snail: 'snail', toad: 'toad', bee: 'bee', crow: 'crow', lola: 'lola', nico: 'nico', monty: 'monty', fluff: 'fluff', burt: 'burt', skipper: 'skipper', merry: 'merry', pop: 'pop', gramps: 'gramps', gus: 'gus', hilda: 'hilda', amanda: 'amandabare', doug: 'dougbare', lou: 'loubare' };
  // (these look different once they have what they wanted: dots, a teacup, a pebble to live on)
  const looks = (id) => (['amanda', 'doug', 'lou'].includes(id) && swapped(id) ? id : CREATURES[id]);
  const swapped = (id, n = 1) => (S.swaps[id] ?? 0) >= n;
  /** Widow, in all eight socks and the silver hat once she has them; the hat bobs along with her head. */
  function widow(anim, t, x, y, flip = false, c = g) {
    const { frames, fps } = SHEETS.spider.anims[anim], bob = { hang: [0, 0, 1, 1, 0, 0], walk: [0, -1, 0, -1] }[anim][Math.floor(t * fps) % frames];
    actor(swapped('spider') ? 'spidersocks' : 'spider', anim, t, x, y, flip, c);
    if (swapped('spider', 2)) pic('thimble', x, y - (anim === 'hang' ? 31 : 40) + bob, 0, c);
  }
  function person(id, x, y, t, c = g, still = false) {
    if (id === 'spider') return widow(still || !together() ? 'hang' : 'walk', still || !together() ? t : 0.15, x, y, false, c);
    if (!CREATURES[id]) actor(id, 'idle', t, x, y, false, c);
    else pic(looks(id), x, y, [0, 1, 0, 1, 0, 1, 0, 3][Math.floor(t * 3 + x) % 8], c);
    // (what they got from Suny, worn proudly)
    if (id === 'fresita' && swapped(id)) pic('cap', x, y - 25, 0, c);
    if (id === 'toad') pic(swapped(id) ? 'duck' : 'can', x, y - 31, 0, c);
    if (id === 'crow' && swapped(id)) pic(swapped(id, 3) ? 'glowcap' : swapped(id, 2) ? 'marble' : 'spoon', x + 18, y - 18, 0, c);
    if (id === 'snail' && swapped(id, 2)) pic('skate', x, y + 4, 0, c);
    if (id === 'snail' && swapped(id, 3)) pic('medal', x + 13, y - 1, 0, c);
    if (id === 'bee' && swapped(id, 2)) pic('whistle', x + 17, y - 9, 0, c);
    if (id === 'monty' && swapped(id)) pic('glasses', x, y - 22, 0, c);
    if (id === 'lola' && swapped(id)) { c.fillStyle = '#2b211f'; c.beginPath(); c.arc(Math.round(x - 6), Math.round(y - 16), 3.4, 0, 7); c.fill(); }
  }
  /** A small canvas for buttons and lists. */
  function picture(name, scale = 2, w = 16, h = 16) {
    const c = document.createElement('canvas');
    c.className = 'pic';
    c.width = w; c.height = h;
    c.style.width = w * scale + 'px';
    pic(name, w / 2, h, 0, c.getContext('2d'));
    return c;
  }

  /* ---------- a screen of the garden ---------- */

  // each picture's footprint, which nobody can walk through: half its width, and how deep it is
  const FOOT = { tree: [9, 8], appletree: [9, 8], bigtree: [0, 0], bush: [15, 9], berrybush: [15, 9], pothouse: [36, 22], shed: [37, 24], heap: [40, 18], clothesline: [42, 6], pumpkin: [15, 10], smallpumpkin: [9, 7], sign: [9, 6], rock: [11, 8], stump: [13, 10], boulder: [21, 14], giant: [29, 18], oak: [16, 12], rotlog: [27, 12], glasshouse: [50, 20], molehill: [13, 8], tomato: [12, 8], nest: [27, 14], crumbs: [27, 14], fence: [20, 6], scarecrow: [6, 6], lettucebed: [28, 10], strawberry: [12, 7], sunflower: [5, 5], beehive: [15, 9], barrel: [13, 9], barrow: [18, 9], peas: [18, 8], matchbed: [30, 26], rootjar: [16, 9], chest: [18, 14], potplant: [9, 8], bench: [48, 16], pots: [23, 12], sacks: [26, 14], rowred: [31, 14], rowblue: [31, 14], rowgold: [31, 14], rowwhite: [31, 14], mushroom: [5, 4], reeds: [8, 4],
    fir: [9, 8], shroomred: [9, 7], shroomgold: [9, 7], shroomblue: [9, 7], mossrock: [15, 9], leafpile: [40, 20], ring: [42, 34], giantshroom: [17, 10], shelftree: [20, 9], hollowlog: [38, 20], beantent: [26, 10], flatstone: [21, 11], glowlet: [5, 4], glowpatch: [34, 12], housebrown: [25, 13], housestar: [25, 13] };
  const [GAP_X, GAP_Y] = [[164, 220], [98, 146]];
  let scene = null;
  // (some hedges only open in chapter 2 or 3)
  const exitsOf = (key) => MAP[key].exits + (S.part > 1 ? MAP[key].later ?? '' : '') + (S.part > 2 ? MAP[key].later3 ?? '' : '');
  function build(key) {
    const m = MAP[key], room = !!m.room, ways = exitsOf(key), pads = (m.pads ?? []).map(([x, y, kind]) => ({ x, y, y0: y, kind })), solid = [], draw = [], act = [];
    const wall = (x, y, w, h) => solid.push([x, y, x + w, y + h]);
    const wet = (x, y, w, h) => solid.push(Object.assign([x, y, x + w, y + h], { water: true }));
    const block = (name, x, y) => { const f = FOOT[name]; if (f && f[0]) wall(x - f[0], y - f[1], f[0] * 2, f[1]); };
    const put = (y, fn) => draw.push({ y, fn });
    // (in the woods the edge is little firs instead of hedges)
    const leafy = (n) => (!m.forest ? 'hedge' : n % 5 === 0 ? 'thicket2' : 'thicket');
    // the hedge round the edge, with gaps where you can walk out
    const open = (side) => ways.includes(side);
    const [gx0, gx1] = GAP_X, [gy0, gy1] = GAP_Y;
    const edge = (side, len, [a, b], rect) => { if (open(side)) { rect(0, a); rect(b, len - b); } else rect(0, len); };
    if (room) { wall(0, -20, W, 98); wall(0, 0, 22, H); wall(362, 0, 22, H); edge('S', W, GAP_X, (x, w) => wall(x, 200, w, 40)); }
    else {
    if (!m.stream) edge('N', W, GAP_X, (x, w) => wall(x, -20, w, 46));
    edge('S', W, GAP_X, (x, w) => wall(x, 198, w, 40));
    edge('W', H, GAP_Y, (y, h) => wall(-20, y, 40, h));
    edge('E', H, GAP_Y, (y, h) => wall(364, y, 40, h));
    for (let x = 12; x < W + 12; x += 24) {
      const inGap = x > gx0 - 11 && x < gx1 + 11;
      if (m.creek && x > m.creek[0] - 14 && x < m.creek[1] + 14) continue;
      if (!m.stream && !(open('N') && inGap)) put(0, () => pic(leafy(x), x, 24));
      if (!(open('S') && inGap)) put(218, () => pic(leafy(x), x, 222));
    }
    for (let y = m.stream ? 66 : 42; y < 204; y += 18) for (const [x, side] of [[6, 'W'], [378, 'E']]) if (!(open(side) && y > gy0 - 2 && y < gy1 + 24)) put(y, () => pic(leafy(y), x, y));
    }
    m.props.forEach(([name, x, y]) => {
      block(name, x, y);
      if (name === 'bigtree') wall(x + 18, y - 14, 40, 14);
      put(['blanket', 'lily', 'rug', 'window'].includes(name) ? 1 : y, () => pic(name, x, y));
    });
    if (m.creek) {
      const [a, b] = m.creek;
      if (S.web) { wet(a, -20, b - a, 124); wet(a, 134, b - a, 120); } else { wet(a, -20, b - a, H + 40); act.push({ id: 'creek', x: 50, y: 124, top: 96, w: 14, h: 48, near: [41, 124], run: creek }); }
    }
    pads.forEach((p) => put(0, () => pic(p.kind === 'turtle' ? 'turtle' : 'pad', p.x, p.y + 10)));
    if (m.creek && S.web) put(0.5, () => pic('webwide', 105, 138));
    (m.spots ?? []).forEach(([id, x, y, w, h]) => act.push({ id, x, y, top: y - h, w, h, reach: m.pads ? 12 : 26, pri: !!m.pads, run: () => look(id) }));
    if (key === '3,1') put(1, () => pic('dragonfly', 88 + Math.sin(clock * 2) * 2, 82 + Math.sin(clock * 7)));
    m.look.filter(([id]) => !(id === 'giant' && S.found.includes('acorn'))).forEach(([id, name, x, y]) => {
      block(name, x, y);
      put(y, () => pic(name, x, y));
      act.push({ id, door: DOORS[id], x: x + (id === 'shed' ? 1 : 0), y: room && y < 78 ? 80 : y - 2, top: y - ATLAS[name].h, w: ATLAS[name].w / 2, h: ATLAS[name].h, run: () => look(id) });
    });
    if (m.stream) {
      if (S.bridge) { wet(0, -20, 172, 72); wet(212, -20, W, 72); } else wet(0, -20, W, 72);
      act.push({ id: 'stream', x: 146, y: 50, top: 14, w: 16, h: 34, near: [146, 62], run: fill });
      put(0, () => pic(S.bridge ? 'bridgeweb' : 'bridgebroken', 192, 56));
      if (!S.bridge) act.push({ id: 'bridge', x: 192, y: 52, top: 4, w: 30, h: 52, run: () => look('bridge') });
    }
    if (m.pond) { solid.push({ oval: m.pond, water: true }); act.push({ id: 'pond', x: m.pond[0], y: m.pond[1] + 20, top: 70, w: m.pond[2], h: m.pond[3] * 2, near: m.water, run: fill }); }
    if (m.bed) { const [x, y] = m.bed; wall(x - 30, y - 16, 60, 16); put(y, () => pic('bed' + S.bed, x, y)); act.push({ id: 'bed', x, y, top: y - 36, w: 32, h: 38, run: bed }); }
    if (m.plant) { const [x, y] = m.plant; wall(x - 20, y - 11, 40, 9); put(y - 2, () => plantPic(x, y)); act.push({ id: 'plant', x, y: y - 2, top: y - 60, w: 24, h: 62, run: plant }); }
    if (m.log) { const [x, y] = m.log; wall(x - 34, y - 16, 68, 14); put(y, () => pic('log' + S.log, x, y)); act.push({ id: 'log', x, y: y - 6, top: y - 58, w: 36, h: 60, pri: true, run: logwork }); }
    (m.find ?? []).filter(([id, , , part = 1]) => part <= S.part && !S.found.includes(id)).forEach(([id, x, y]) => {
      const it = { id, x, y, top: y - 16, w: 10, h: 18, reach: 26, find: true, run: () => { S.found.push(id); say([['suny', LOOK[id]]], () => { get([id]); enter(key); }); } };
      put(y, () => { pic(id, x, y + Math.sin(clock * 3) * 1.4); sparkle(x, y); });
      act.push(it);
    });
    const all = together();
    const people = (all ? (key === '1,1' ? (S.feast ? FEAST : S.fair ? FAIR : PARTY) : []) : [...m.people, ...(key === '1,1' ? [['suny', 226, 174]] : [])])
      .filter(([id, , , part = 1]) => part <= S.part && id !== S.hero && !(PEOPLE[id]?.gone && swapped(id)) && !(id === 'lola' && S.part === 1 && !all && swapped('lola')));
    people.forEach(([id, x, y]) => {
      if (!['spider', 'bee'].includes(id) || all) wall(x - 13, y - 7, 26, 7);
      put(y, () => person(id, x, y, clock));
      act.push({ id, who: id, x, y: id === 'spider' && !all ? y + 10 : y, top: y - (id === 'spider' ? 50 : 44), w: id === 'spider' ? 34 : 18, h: id === 'spider' ? 54 : 46, reach: id === 'spider' ? 46 : 0, run: () => talk(id) });
    });
    // (the empty spot of the friend you're playing as, if somebody has to meet them there)
    if (needed()) m.people.filter(([id]) => id === S.hero).forEach(([id, x, y]) => {
      put(y, () => { if (id === 'spider') { g.fillStyle = '#4a4650'; g.fillRect(x, y - 78, 1, 48); } pic('i_what', x, y - 16 + Math.sin(clock * 3) * 2); });
      act.push({ id, x, y: y + 10, top: y - 50, w: 24, h: 54, reach: 46, run: () => say([[id, TEXT.myspot]], () => heroButton(true)) });
    });
    // the travelers' sprouts, where they landed
    Object.entries(TRIPS).filter(([id, t]) => t.land === key && S.land[id]).forEach(([id, { at: [x, y] }]) => {
      const name = S.land[id] === 2 ? 'g_' + id : 'sprig';
      put(y, () => { pic(name, x, y); if (S.land[id] === 1) sparkle(x, y); });
      if (id !== 'skipper') wall(x - 13, y - 9, 26, 7);
      act.push({ id: 'new_' + id, x, y, top: y - 36, w: 16, h: 38, pri: true, near: id === 'skipper' ? [142, 142] : null, run: () => sprout(id) });
    });
    if ((S.party || S.feast) && key === '1,1') [40, 100, 160, 224, 288, 344].forEach((x, i) => put(300, () => pic('lantern', x, 64 + (i % 2) * 6 + Math.sin(clock * 1.3 + i) * 1.5)));
    return { key, m, solid, draw, act, pads, ground: ground(m) };
  }
  const PARTY = [['spider', 56, 156], ['toad', 126, 154], ['worm', 208, 114], ['bee', 288, 84], ['crow', 316, 132], ['lola', 344, 164], ['snail', 304, 194], ['pepita', 226, 194], ['fresita', 176, 196]];
  const FAIR = [['spider', 56, 156], ['toad', 124, 154], ['worm', 214, 108], ['bee', 288, 84], ['crow', 322, 132], ['lola', 342, 160], ['snail', 312, 194], ['pepita', 226, 192], ['fresita', 176, 196], ['nico', 30, 118], ['monty', 146, 116], ['suny', 206, 160]];

  const FEAST = [['spider', 56, 158], ['toad', 128, 156], ['lou', 150, 86], ['monty', 146, 118], ['worm', 214, 104], ['gramps', 252, 116], ['bee', 292, 84], ['amanda', 316, 134], ['gus', 350, 160], ['hilda', 306, 172], ['doug', 312, 206], ['snail', 252, 206], ['pepita', 212, 194], ['fresita', 172, 200], ['suny', 206, 160]];

  /* What's underfoot, painted once for each screen: grass (or a forest floor, a meadow full of tiny flowers...), dug-over
     soil for the crops, paths of stone, brick, sand, straw or dirt, and the stream or the pond. */
  const GROUND = { grass: [0x9ed07c, 0x91c56f, 0x7db55d], sunny: [0xc4e06e, 0xb6d65f, 0x93bd48], leaves: [0xb3c873, 0xa8bd66, 0x8ea352], woods: [0x7fb86c, 0x72ab61, 0x5b9450], meadow: [0xa9d982, 0x9bcf75, 0x7fb95f], moss: [0x7dbb8c, 0x6fae80, 0x55916a] };
  const PATH = { dirt: [0xe6cd98, 0xc9aa70], stone: [0xd9d6cb, 0xa5a297], brick: [0xdb8f68, 0xa95f40], sand: [0xf5e2ab, 0xd9bd7c], straw: [0xecd48a, 0xcdae5c] };
  const floors = new Map();
  function ground(m) {
    if (floors.has(m)) return floors.get(m);
    const c = document.createElement('canvas'), k = c.getContext('2d');
    c.width = W; c.height = H;
    let seed = 7 + m.name[0].length * 31;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const data = k.createImageData(W, H), put = (i, hex) => { data.data[i] = hex >> 16; data.data[i + 1] = (hex >> 8) & 255; data.data[i + 2] = hex & 255; data.data[i + 3] = 255; };
    const near = (x, y) => {
      let best = 1e9;
      [...m.paths, ...(S.part > 2 ? m.paths3 ?? [] : [])].forEach((p) => {
        for (let i = 0; i < p.length - 2; i += 2) {
          const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (y - p[i + 1]) * dy) / (dx * dx + dy * dy)));
          best = Math.min(best, Math.hypot(x - p[i] - dx * t, y - p[i + 1] - dy * t));
        }
      });
      return best;
    };
    const soil = (x, y) => (m.soil ?? []).find(([a, b, w, h]) => x >= a && y >= b && x < a + w && y < b + h);
    const wet = (x, y) => (m.stream && Math.abs(y - 28) < 22) || (m.creek && x > m.creek[0] - 6 && x < m.creek[1] + 6) || (m.pond && Math.hypot((x - m.pond[0]) / m.pond[2], (y - m.pond[1]) / m.pond[3]) < 1.15);
    const [g1, g2, blade] = GROUND[m.ground] ?? GROUND.grass, [p1, p2] = PATH[m.path] ?? PATH.dirt, neat = m.path === 'stone' || m.path === 'brick';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let hex;
      if (m.room) hex = indoors(m.room, x, y);
      else {
        const wave = neat ? 0 : Math.sin(x * 0.19) * 1.6 + Math.sin(y * 0.23 + x * 0.05) * 1.6, d = near(x, y) + wave;
        hex = Math.sin(x * 0.045 + Math.sin(y * 0.06) * 1.7) + Math.sin(y * 0.07) > 0.4 ? g2 : g1;
        if (d < 15) {
          hex = p1;
          if (m.path === 'stone') { const r = Math.floor(y / 10), u = (x + (r % 2) * 8) % 16; hex = y % 10 === 0 || u === 0 ? p2 : y % 10 === 1 || u === 1 ? 0xeceae2 : (Math.floor((x + (r % 2) * 8) / 16) * 7 + r * 3) % 5 === 0 ? 0xcbc8bc : p1; }
          if (m.path === 'brick') { const r = Math.floor(y / 6), u = (x + (r % 2) * 6) % 12; hex = y % 6 === 0 || u === 0 ? 0xefd0b4 : (Math.floor((x + (r % 2) * 6) / 12) * 5 + r * 3) % 4 === 0 ? 0xc97a55 : p1; }
        } else if (d < 17) hex = p2;
        const s = soil(x, y);
        if (s) { const e = Math.min(x - s[0], y - s[1], s[0] + s[2] - 1 - x, s[1] + s[3] - 1 - y), f = (y - s[1]) % 7; hex = e < 1 ? 0x66432b : f < 2 ? 0x7a5234 : f === 2 ? 0xa8764c : 0x8f633f; }
        if (m.stream) { const e = Math.abs(y - 28 + Math.sin(x * 0.06) * 2.5); if (e < 15) hex = Math.sin(x * 0.12 + y * 1.4) > 0.93 ? 0xc5ebf7 : e > 11 ? 0x5aa9d6 : 0x86cdea; else if (e < 18) hex = 0xb9925a; }
        if (m.creek) { const [a, b] = m.creek, e = Math.min(x - a, b - x) + Math.sin(y * 0.07) * 2.5; if (e > 0) hex = Math.sin(y * 0.12 + x * 1.4) > 0.93 ? 0xc5ebf7 : e < 4 ? 0x5aa9d6 : 0x86cdea; else if (e > -4) hex = 0xb9925a; }
        if (m.pond) {
          const [px, py, rx, ry] = m.pond, r = Math.hypot((x - px) / rx, (y - py) / ry) + wave * 0.006;
          if (r < 1) hex = r > 0.92 ? 0x5aa9d6 : Math.sin(x * 0.1 + Math.sin(y * 0.8) * 2) > 0.96 ? 0xc5ebf7 : 0x86cdea; else if (r < 1.03) hex = 0xb9925a; else if (r < 1.17) hex = p1; else if (r < 1.2) hex = p2;
        }
      }
      put((y * W + x) * 4, hex);
    }
    k.putImageData(data, 0, 0);
    const dot = (x, y, w, h, hex) => { k.fillStyle = '#' + hex.toString(16).padStart(6, '0'); k.fillRect(x | 0, y | 0, w, h); };
    if (!m.room) for (let i = 0; i < 230; i++) {
      const x = rnd() * W, y = rnd() * H, d = near(x, y);
      if (wet(x, y) || soil(x, y)) continue;
      if (d > 20) {
        if (m.ground === 'meadow' && i % 2) { const hue = [0xfffdf6, 0xf7afc2, 0xf6c935, 0xc9a4e6][i % 4 + (i % 3 ? 0 : -1)] ?? 0xfffdf6; dot(x - 1, y, 3, 1, hue); dot(x, y - 1, 1, 3, hue); dot(x, y, 1, 1, 0xd99b1c); }
        else if (['leaves', 'woods', 'moss'].includes(m.ground) && i % 2) dot(x, y, 3, 2, m.ground === 'leaves' ? [0xd99b1c, 0xcc6c22, 0xa06a3b][i % 3] : [0x5f8f4c, 0xa08a4a, 0x8f633f][i % 3]);
        else { dot(x, y, 1, 2, blade); dot((x | 0) + 2, (y | 0) - 1, 1, 3, blade); dot((x | 0) + 4, y, 1, 2, blade); }
      } else if (d < 11 && !neat) { if (m.path === 'straw') dot(x, y, 4, 1, i % 2 ? 0xfbeab0 : 0xc2a04f); else dot(x, y, 2, 1, p2); }
    }
    floors.set(m, c);
    return c;
  }
  // a room: the back wall, the floor, and the thick walls round it with a doorway at the front
  function indoors(kind, x, y) {
    const clay = kind === 'clay', dark = { clay: 0x8e4a1c, planks: 0x54361f, earth: 0x3d281b, leaves: 0x2f5a21, glass: 0x5f8f8a, cave: 0x1b1626 }[kind], rim = { clay: 0xcc6c22, planks: 0x8b5b36, earth: 0x66432b, leaves: 0x4d8a34, glass: 0xf3ead6, cave: 0x4a3447 }[kind];
    if (x < 14 || x >= W - 14 || y < 6 || (y >= 204 && (x < GAP_X[0] || x >= GAP_X[1]))) return dark;
    if (x < 18 || x >= W - 18 || y < 10 || (y >= 200 && (x < GAP_X[0] - 4 || x >= GAP_X[1] + 4))) return rim;
    if (y >= 200) return x < GAP_X[0] || x >= GAP_X[1] ? rim : y < 202 ? dark : clay ? 0xd8a36a : kind === 'earth' ? 0x9c6d46 : kind === 'leaves' ? 0xa06a3b : kind === 'glass' ? 0xd9d6cb : kind === 'cave' ? 0x5d4350 : 0xb98a58;
    const lump = Math.sin(x * 0.09 + Math.sin(y * 0.11) * 2) + Math.sin(y * 0.13 + x * 0.03);
    if (kind === 'cave') { // (inside a hollow log: dark, with the wood's grain running along it)
      const grain = Math.sin(y * 0.5 + Math.sin(x * 0.03) * 3 + lump);
      if (y < 78 + Math.sin(x * 0.08) * 4) return grain > 0.75 ? 0x4a3447 : grain < -0.8 ? 0x2b2036 : 0x382a40;
      return (x * 11 + y * 7) % 83 === 0 ? 0x7d9c84 : grain > 0.8 ? 0x6b4f5a : lump > 0.7 ? 0x523c4b : 0x5d4350;
    }
    if (kind === 'earth') {
      if (y < 74 + Math.sin(x * 0.12) * 3) return (x * 7 + y * 13) % 61 === 0 ? 0xb3b1a6 : (x * 5 + y * 11) % 43 === 0 ? 0x54361f : lump > 0.6 ? 0x7a5234 : 0x6f4a30;
      return (x * 11 + y * 7) % 71 === 0 ? 0xc9a06a : (x * 3 + y * 17) % 53 === 0 ? 0x8f633f : lump > 0.5 ? 0xa8764c : 0x9c6d46;
    }
    if (kind === 'leaves') {
      if (y < 60 + Math.sin(x * 0.1) * 5) return lump > 1.1 ? 0xa9dcef : lump > 0.2 ? 0x66a437 : lump < -0.8 ? 0x8ecb52 : 0x7cc05c; // (bits of sky between the leaves)
      if (y > 108 && y < 146 + Math.sin(x * 0.05) * 4) return y < 111 ? 0xd09a62 : (x + (y % 5) * 31) % 37 < 9 && y % 5 === 0 ? 0x6b4225 : 0xa06a3b; // (a wide branch)
      return lump > 1.2 ? 0x4d8a34 : lump > 0.3 ? 0x66a437 : lump > -0.6 ? 0x7cc05c : 0x8ecb52;
    }
    if (kind === 'glass') {
      if (y < 72) return y >= 66 ? 0xa06a3b : x % 48 < 2 || y % 30 === 8 ? 0xfffdf6 : (x + y) % 40 < 6 ? 0xe6f4ff : y > 48 + Math.sin(x * 0.06) * 6 ? 0x9bd158 : 0xa9dcef;
      const u = x % 20, v = y % 20; return !u || !v ? 0xb3b1a6 : (Math.floor(x / 20) + Math.floor(y / 20)) % 2 ? 0xe6e3d8 : 0xd9d6cb;
    }
    if (y < 72) {
      if (y >= 66) return y === 66 || y === 71 ? dark : rim;
      if (!clay) return x % 16 === 0 ? 0x7d5231 : x % 16 === 1 ? 0xc08a58 : (x * 7 + y * 3) % 97 === 0 ? 0x8b5b36 : 0xa9754a;
      const u = Math.abs((x % 24) - 12) + Math.abs((y % 24) - 12); // (wallpaper: little sprouts in diamonds)
      return u === 12 ? 0xf3b06a : u < 3 ? (y % 24 < 12 ? 0x7cc05c : 0xf6c935) : 0xf39a3f;
    }
    if (y < 76) return clay ? 0xb98450 : 0x6b4a2c;
    if (clay) { const a = Math.floor(x / 16), b = Math.floor(y / 16), u = x % 16, v = y % 16; return !u || !v ? 0xc9a06a : (a + b) % 2 ? (Math.abs(u - 8) + Math.abs(v - 8) < 3 ? 0xd99b1c : 0xf3e0b6) : 0xe6c98f; }
    const r = Math.floor(y / 10), u = (x + r * 37) % 64;
    return y % 10 === 0 || !u ? 0x7a5636 : (x + r * 13) % 29 < 7 && y % 10 === 5 ? 0xa67c50 : r % 2 ? 0xc29563 : 0xb98a58;
  }
  const sparkle = (x, y) => { g.fillStyle = '#fffdf6'; for (let i = 0; i < 3; i++) { const p = (clock * 1.2 + i / 3) % 1, a = i * 2.3; if (p < 0.6) g.fillRect(Math.round(x + Math.cos(a) * 11), Math.round(y - 8 + Math.sin(a) * 9 - p * 4), 2, 2); } };

  /* ---------- Suny ---------- */

  let clock = 0, walk = null, moving = false, left = false, hop = 0, bonkAt = 0, floats = [];
  let jump = null, facing = [0, 1], lastUsed = null, wetOnce = false;
  const padAt = (x, y) => scene.pads.find((p) => Math.abs(x - p.x) < 14 && Math.abs(y - p.y) < 9);
  const inside = (s, x, y) => (s.oval ? Math.hypot((x - s.oval[0]) / (s.oval[2] + 5), (y - 3 - s.oval[1]) / (s.oval[3] + 3)) < 1 : x + 7 > s[0] && x - 7 < s[2] && y > s[1] && y - 6 < s[3]);
  const hits = (x, y) => { const pad = padAt(x, y); return scene.solid.some((s) => !(pad && s.water) && inside(s, x, y)); };
  const blocked = (x, y) => scene.solid.some((s) => !s.water && inside(s, x, y));
  function enter(key, x = S.x, y = S.y) {
    if (!MAP[key]) { if (scene) { S.x = Math.max(12, Math.min(W - 12, S.x)); S.y = Math.max(16, Math.min(H - 10, S.y)); walk = null; return; } [key, x, y] = ['1,1', 196, 166]; } // (there's nothing out there)
    const arrived = key !== S.at;
    if (arrived) floats = [];
    S.at = key; S.x = x; S.y = y;
    scene = build(key);
    walk = jump = lastUsed = null;
    if (!S.visited.includes(key)) S.visited.push(key);
    if (S.target?.key === key && !S.target.id) S.target = null; // (the compass was pointing here)
    // (somebody may have come back to stand right where you are)
    for (let r = 4; r < 90 && hits(S.x, S.y); r += 4) for (let a = 0; a < 6.3; a += 0.4) { const u = S.x + Math.cos(a) * r, v = S.y + Math.sin(a) * r; if (u > 26 && u < W - 26 && v > 34 && v < H - 22 && !hits(u, v)) { S.x = u; S.y = v; r = 99; break; } }
    $('place').textContent = T(scene.m.name);
    save();
    if (arrived && !queue && needed() && homeOf(S.hero) === key) say([[S.hero, TEXT.myspot]], () => heroButton(true));
  }
  // (clear: following a route that's already known to be free, so there's nothing to bump into)
  function step(dx, dy, dt, clear = false) {
    const len = Math.hypot(dx, dy) || 1, go = TEAM[S.hero].speed * dt, v = walk ? Math.min(go, len) : go, nx = S.x + (dx / len) * v, ny = S.y + (dy / len) * v;
    let went = false;
    facing = [dx / len, dy / len];
    if (dx && (clear || !hits(nx, S.y))) { S.x = nx; went = true; }
    if (dy && (clear || !hits(S.x, ny))) { S.y = ny; went = true; }
    if (dx) left = dx < 0;
    if (!went) { if (clock - bonkAt > 0.7 && !walk) { bonkAt = clock; Sound.bonk(); floats.push({ x: S.x, y: S.y - 44, t: 0, star: true }); } walk = null; }
    // (off the edge, and onto the next screen)
    if (scene.m.room) { if (S.y > H - 6) enter(...scene.m.out); return went; }
    const [c, r] = S.at.split(',').map(Number);
    if (S.x < 4) enter(`${c - 1},${r}`, W - 12, S.y);
    else if (S.x > W - 4) enter(`${c + 1},${r}`, 12, S.y);
    else if (S.y < 8) enter(`${c},${r - 1}`, S.x, H - 8);
    else if (S.y > H - 2) enter(`${c},${r + 1}`, S.x, 14);
    return went;
  }
  // the way to a spot, round whatever is in between (over a grid of 4-pixel squares)
  function route(x, y, near = 0) {
    const C = 4, cols = W / C, rows = H / C, id = (a, b) => b * cols + a, from = new Map(), sx = Math.min(cols - 1, Math.max(0, Math.floor(S.x / C))), sy = Math.min(rows - 1, Math.max(0, Math.floor(S.y / C)));
    const seen = new Map(), mid = (n) => n * C + C / 2, far = (a, b) => Math.hypot(mid(a) - x, mid(b) - y);
    const free = (a, b) => { const k = id(a, b); if (!seen.has(k)) seen.set(k, !hits(mid(a), mid(b))); return seen.get(k); };
    const q = [[sx, sy]];
    from.set(id(sx, sy), null);
    let best = [sx, sy];
    for (let i = 0; i < q.length; i++) {
      const [a, b] = q[i];
      if (far(a, b) < far(...best)) best = [a, b];
      if (near && far(a, b) < near) { best = [a, b]; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const u = a + dx, v = b + dy;
        if (u < 0 || v < 0 || u >= cols || v >= rows || from.has(id(u, v)) || !free(u, v) || (dx && dy && (!free(a + dx, b) || !free(a, b + dy)))) continue;
        from.set(id(u, v), [a, b]);
        q.push([u, v]);
      }
    }
    const path = [];
    for (let at = best; at; at = from.get(id(...at))) path.unshift([mid(at[0]), mid(at[1])]);
    path.shift();
    return Object.assign(path, { short: far(...best) });
  }
  const spot = (a) => a.near ?? [a.x, a.y];
  const reach = (a) => Math.hypot(S.x - spot(a)[0], (S.y - spot(a)[1]) * 1.15) - Math.min(26, a.near ? 0 : a.w * 0.7);
  const nearby = () => scene.act.filter((a) => reach(a) < (a.reach || 26)).sort((a, b) => reach(a) - (a.who || a.pri ? 14 : 0) - reach(b) + (b.who || b.pri ? 14 : 0))[0];
  /** Hop toward a direction, or right onto a lily pad: across water, or just for fun. */
  function doHop([dx, dy], pad = null, then = null) {
    if (jump || open()) return;
    walk = null;
    const far = TEAM[S.hero].hop, here = padAt(S.x, S.y), reachable = (p) => Math.hypot(p.x - S.x, p.y - S.y), toward = (p) => ((p.x - S.x) * dx + (p.y - S.y) * dy) / (reachable(p) || 1);
    const near = (max) => scene.pads.filter((p) => p !== here && reachable(p) < max && toward(p) > 0.62).sort((a, b) => reachable(a) - reachable(b))[0];
    const go = (x, y, splash = false) => { jump = { x0: S.x, y0: S.y, x1: x, y1: y, t: 0, splash, then, to: pad }; if (dx) left = dx < 0; Sound.voice(S.hero, 'hop'); };
    pad ??= near(TEAM.suny.hop);
    if (pad && S.hero !== 'suny') feel('upset');
    if (pad && S.hero !== 'suny') return say([[S.hero, TEXT.nohop]]);
    if (pad && reachable(pad) <= far) return go(pad.x, pad.y);
    pad = null;
    for (const k of [1, 0.85, 0.7, 0.55, 0.4]) {
      const x = Math.max(10, Math.min(W - 10, S.x + dx * far * k)), y = Math.max(14, Math.min(H - 8, S.y + dy * far * k));
      if (!hits(x, y) && [0.25, 0.5, 0.75].every((q) => !blocked(S.x + (x - S.x) * q, S.y + (y - S.y) * q))) return go(x, y);
    }
    const x = S.x + dx * far * 0.7, y = S.y + dy * far * 0.7;
    if (hits(x, y) && !blocked(x, y)) go(x, y, true); else go(S.x, S.y);
  }
  function land() {
    const { x0, y0, splash, then, to } = jump;
    jump = null;
    if (to) { S.x = to.x; S.y = to.y; }
    if (!splash) { Sound.voice(S.hero, 'land'); return then?.(); }
    for (let i = 0; i < 7; i++) floats.push({ x: S.x + (Math.random() - 0.5) * 26, y: S.y - Math.random() * 14, t: -Math.random() * 0.15, drop: true });
    Sound.water();
    S.x = x0; S.y = y0;
    if (!wetOnce) { wetOnce = true; feel('upset'); say([[S.hero, TEXT.splash]]); } else Sound.voice(S.hero, 'upset', '', 0.3);
  }
  function use(a) { lastUsed = a; walk = null; left = spot(a)[0] < S.x; a.run(); }

  /* ---------- talking ---------- */

  let queue = null;
  const open = () => !$('talk').hidden || !$('notes').hidden || !$('menu').hidden || !$('title').hidden;
  function face(who) {
    const c = document.createElement('canvas'), k = c.getContext('2d');
    c.className = 'pic face';
    c.width = c.height = 40;
    if (who === 'plant') pic('plant' + S.plant, 20, S.plant === 7 ? 44 : S.plant > 7 ? 70 : S.plant >= 5 ? 67 : S.plant === 4 ? 56 : 44, 0, k);
    else if (who === 'spider') person(who, 20, 48, 0, k, true);
    else person(who, who === 'bee' ? 11 : who === 'crow' ? 18 : who === 'snail' ? 14 : who === 'lola' || who === 'doug' ? 12 : 20, ['nico', 'skipper', 'pop', 'merry', 'monty', 'fluff', 'burt', 'gramps', 'amanda', 'gus', 'hilda', 'lou'].includes(who) ? 45 : who === 'suny' || who === 'pepita' ? 44 : who === 'toad' ? 46 : who === 'crow' ? 46 : who === 'bee' ? 43 : 41, 0, k);
    return c;
  }
  function portrait(id, small = false) { const c = face(id); c.className = small ? 'pic' : 'pic face'; if (small) c.style.width = '30px'; return c; }
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const button = (text, run, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); run(); }; return b; };
  const speech = (text) => { if (!window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replaceAll('*', '')); u.lang = lang ? 'es-MX' : 'en-US'; u.rate = 0.95; speechSynthesis.speak(u); };
  /** Show lines one after another: [who, text] each. then runs after the last. */
  function say(lines, then) { queue = { lines: lines.map(([who, ...rest]) => [who === 'suny' && !SCENES.talking ? S.hero : who, ...rest]), i: 0, then }; line(); }
  /** A scene from the story, where Suny is always Suny. */
  function tell(lines, then) { SCENES.talking = true; say(lines, then); SCENES.talking = false; }
  // (how the next line is said: happy or upset, instead of just talking)
  let feeling = null;
  const feel = (mood) => { feeling = mood; };
  function line() {
    const { lines, i } = queue, [who, text, note] = lines[i], box = $('talk');
    walk = null;
    const card = el('div', 'card');
    card.append(face(who), el('div', 'who', nameOf(who !== 'plant' ? who : S.plant === 7 || S.plant === 8 ? 'sprout' : S.plant > 4 ? 'flower' : who)));
    box.classList.toggle('high', S.y > 128 && $('menu').hidden);
    const says = el('p', 'says', T(text));
    if (note === true) says.prepend(el('b', 'noted', `✎ ${T(TEXT.newfact)} `));
    else if (note) { learn(note); badge(); says.append(el('b', 'noted', `✎ ${T(TEXT.newfact)} `)); }
    box.replaceChildren(card, says);
    const acts = el('div', 'acts');
    if (window.speechSynthesis) { const b = button('', () => speech(T(text))); b.append(picture('i_sound', 2, 14, 14)); b.setAttribute('aria-label', T(TEXT.listen)); acts.append(b); }
    const next = button(T(TEXT.next) + ' ▶', advance, 'main');
    acts.append(next);
    box.append(acts);
    box.hidden = false;
    next.focus({ preventScroll: true });
    Sound.voice(who, feeling ?? 'talk', T(text));
    feeling = null;
  }
  function shut() { $('talk').hidden = true; queue = null; window.speechSynthesis?.cancel(); cv.focus?.(); }
  function advance() {
    if (!queue) return;
    if (queue.pick) return;
    if (++queue.i < queue.lines.length) return line();
    const { then } = queue;
    shut();
    then?.();
  }
  /** Say something and show what's in Suny's pockets to choose from. */
  function offer(who, text, give) {
    if (!S.bag.length) return say([[who, text]]);
    queue = { lines: [[who, text]], i: 0 };
    line();
    queue.pick = true;
    const box = $('talk'), row = el('div', 'offer');
    row.append(el('span', '', T(TEXT.offer)));
    S.bag.forEach((id) => { const b = button('', () => { shut(); give(id); }); b.append(picture(id, 2), T(ITEMS[id])); row.append(b); });
    const no = button(T(TEXT.nothing), shut);
    const acts = box.querySelector('.acts'), hear = acts.querySelector('[aria-label]');
    acts.replaceChildren(...(hear ? [hear] : []), no);
    box.insertBefore(row, acts);
    row.querySelector('button').focus({ preventScroll: true });
  }
  function get(ids) {
    if (ids.includes(S.target?.item)) S.target = null; // (the compass found it)
    ids.forEach((id, i) => { S.bag.push(id); floats.push({ x: S.x + (i - (ids.length - 1) / 2) * 20, y: S.y - 46, t: -i * 0.15, item: id }); });
    hop = 1;
    Sound.get(); Sound.voice(S.hero, 'happy', '', 0.3);
    pockets();
    save();
  }

  function talk(id) {
    if (id === 'suny') return tell([['suny', S.feast ? SCENES.feast.at(-1)[1] : S.fair ? SCENES.fair[0][1] : LOOK.home]]);
    const p = PEOPLE[id], n = S.swaps[id] ?? 0, swap = p.swaps[n]?.part > S.part ? null : p.swaps[n];
    const now = (S.part > 2 && p.later3) || (S.part > 1 && p.later) || p.after;
    if (S.fair || S.feast) return say([[id, now]]);
    if (S.party) return say([[id, { fresita: p.after, spider: SCENES.party[3][1], bee: SCENES.party[1][1], pepita: SCENES.party[4][1], lola: ['I ate forty aphids. FORTY. I need a nap.', 'Me comí cuarenta pulgones. CUARENTA. Necesito una siesta.'] }[id] ?? p.after]]);
    const first = !S.met.includes(id), hello = first ? [[id, p.hello]] : [];
    if (first) { S.met.push(id); save(); }
    if (!swap) return say([...hello, [id, id === 'gramps' && S.log < 5 ? p.after : now]]);
    const thanks = () => {
      S.swaps[id] = n + 1;
      learn(swap.lesson);
      if (swap.want !== 'flowers') take(swap.want);
      hop = 1;
      feel('happy');
      say([[id, swap.thanks]], () => {
        if (id === 'spider') { S.bridge = true; Sound.grow(); }
        if (TRIPS[id]) S.land[id] = 1;
        get(swap.give);
        enter(S.at);
        const pal = TEAM[id];
        if (pal && pal.joins === n + 1) say([[id, pal.hi], [id, [0, 1].map((l) => `${PEOPLE[id].name[l]} ${TEXT.joined[l]} ★ ${pal.power[l]}: ${pal.can[l]}`)]], () => { heroButton(true); save(); });
        else if (TRIPS[id]) say([['suny', LESSONS[swap.lesson], true], ['suny', TRIPS[id].clue]], () => { badge(); save(); });
      });
    };
    // (Zuzu doesn't want a thing to hold, but flowers in the bed)
    if (swap.want === 'flowers') return S.bed === 2 ? (hello.length ? say(hello, thanks) : thanks()) : say([...hello, [id, swap.ask]]);
    const ask = () => offer(id, swap.ask, (given) => {
      if (given === swap.want) return thanks();
      Sound.no(); feel('upset');
      say([[id, given === 'pebble' ? PEBBLE : WRONG[Math.floor(Math.random() * WRONG.length)]]]);
    });
    if (hello.length) say(hello, ask); else ask();
  }

  /* ---------- the garden's things ---------- */

  function look(id) {
    if (DOORS[id]) { const to = DOORS[id], { only } = MAP[to]; return only && only !== S.hero ? say([['suny', LOOK[id]]]) : enter(to, 192, 196); }
    if (id === 'sunflowers' && S.hero === 'suny') return fact('sunflowers_suny');
    if (id === 'boulder') return S.lessons.includes('roly') ? say([['suny', LOOK.boulder2]]) : S.hero === 'pepita' ? fact('boulder_pepita') : say([['suny', LOOK.boulder]]);
    if (id === 'giant' && S.hero === 'pepita') {
      if (S.part === 1) return fact('giant_pepita');
      const roll = () => finding('acorn', LOOK.acorn);
      if (S.lessons.includes('giant')) return roll();
      return fact('giant_pepita', roll);
    }
    if (id === 'chest' && S.part > 1) return S.found.includes('marble') ? say([['suny', LOOK.chest2]]) : finding('marble', LOOK.marble);
    if (id === 'barrel' && S.lessons.includes('rain') && (has('can') || has('canfull'))) return fill();
    if (id === 'lettucebed' && !S.found.includes('lettuce')) return finding('lettuce', LOOK.lettucebed);
    if (id === 'lettucebed') return fact('lettucebed2');
    if (id === 'stump') return S.found.includes('seeds') ? fact('stump2') : finding('seeds', LOOK.stump);
    if (id === 'rock') return S.found.includes('pebble') ? say([['suny', LOOK.rock2]]) : finding('pebble', LOOK.rock);
    if (id === 'ring' && S.hero === 'suny') { hop = 1; Sound.voice('suny', 'hop'); return fact('ring_suny'); }
    if (id === 'flatstone' && S.hero === 'pepita') return fact('flatstone_pepita');
    fact(id);
  }
  // look at something, and write down what it teaches the first time
  function fact(id, then) {
    const lesson = TEACHES[id], first = lesson && !S.lessons.includes(lesson);
    say([['suny', LOOK[id]], ...(first ? [['suny', LESSONS[lesson], true]] : [])], () => { if (first) { learn(lesson); noted(); } then?.(); });
  }
  function noted() { floats.push({ x: S.x, y: S.y - 46, t: 0, item: 'i_book' }); Sound.page(); badge(); save(); }
  function finding(id, text) { say([['suny', text]], () => { S.found.push(id); get([id]); enter(S.at); }); }
  function fill() {
    if (has('canfull') && S.water >= TEAM[S.hero].water) return say([['suny', LOOK.full]]);
    if (has('canfull')) take('canfull'), S.bag.push('can');
    if (!has('can')) return say([['suny', LOOK.pond]]);
    S.bag[S.bag.indexOf('can')] = 'canfull';
    S.water = TEAM[S.hero].water;
    Sound.water(); pockets(); save();
    say([['suny', LOOK.fill]]);
  }
  function creek() {
    if (S.hero !== 'spider') return say([['suny', LOOK.creek]]);
    say([['suny', LOOK.creek_spider]], () => { S.web = true; Sound.grow(); enter(S.at); });
  }
  // a traveler's sprout: it needs one drink to settle in
  function sprout(id) {
    const done = () => { S.land[id] = 2; Sound.grow(); burst(...TRIPS[id].at); enter(S.at); if (Object.keys(TRIPS).every((t) => S.land[t] === 2)) say([['suny', LOOK.allhome]], () => { S.target = { key: '1,1', id: 'plant' }; save(); }); };
    if (S.land[id] === 2) return say([['suny', LOOK.sprigdone], ...(has('canfull') ? [['suny', PLANT_SAYS.notthirsty, 'toomuch']] : [])]);
    if (id === 'skipper') return say([['suny', LOOK.sprigpond]], done);
    if (!has('canfull')) return say([['suny', LOOK.sprig], ['suny', PLANT_SAYS.empty]]);
    say([['suny', LOOK.sprig], ['suny', LOOK.sprigwet]], () => { pour(); done(); });
  }
  // (a full can holds a few drinks)
  const pour = () => { S.water = Math.max(0, S.water - 1); if (!S.water) S.bag[S.bag.indexOf('canfull')] = 'can'; Sound.water(); pockets(); };
  function bed() {
    if (S.bed === 2) return say([['suny', LOOK.bed2]]);
    if (S.bed === 0) return has('seeds') ? say([['suny', LOOK.bedplant]], () => { take('seeds'); S.bed = 1; Sound.get(); pockets(); save(); }) : say([['suny', LOOK.bed0]]);
    if (!has('canfull')) return say([['suny', LOOK.bed1], ...(has('can') ? [['suny', PLANT_SAYS.empty]] : [])]);
    pour();
    say([['suny', LOOK.bedgrow]], () => { S.bed = 2; Sound.grow(); burst(...MAP['2,2'].bed); save(); });
  }

  /* ---------- the plant ---------- */

  // (once it has leaves it gets thirsty now and then; it never dies, but a drink earns a heart)
  let dry = 0;
  const thirsty = () => S.plant >= 3 && S.plant < 5 && dry > 70;
  function plantPic(x, y) {
    pic('plant' + S.plant, x, y);
    if (thirsty()) pic('drop', x - 16, y - 46 + Math.sin(clock * 4) * 1.5);
  }
  function burst(x, y) { for (let i = 0; i < 9; i++) floats.push({ x: x + (Math.random() - 0.5) * 50, y: y - 20 - Math.random() * 30, t: -Math.random() * 0.4, heart: true }); }
  function drink() {
    if (!thirsty()) { learn('toomuch'); save(); return say([['plant', PLANT_SAYS.notthirsty]]); }
    pour(); dry = 0; S.hearts++;
    burst(...MAP['1,1'].plant); save();
    feel('happy');
    say([['plant', PLANT_SAYS.happydrink]]);
  }
  function plant() {
    if (S.part > 2) return seedling();
    const extra = has('canfull') && !S.lessons.includes('toomuch') ? [['plant', PLANT_SAYS.notthirsty, 'toomuch']] : [];
    if (S.plant === 5) { burst(...MAP['1,1'].plant); Sound.get(); feel('happy'); return say([['plant', PLANT_SAYS.bloom], ...extra], S.party ? ending : null); }
    if (S.plant === 6) {
      if (S.fair) return say([['plant', LOOK.bigflower2], ...extra], ending);
      if (Object.keys(TRIPS).every((t) => S.land[t] === 2)) return fair();
      return say([['plant', LOOK.bigflower], ...['ripe', 'travel'].filter((l) => !S.lessons.includes(l)).map((l) => ['plant', LESSONS[l], l]), ...extra]);
    }
    const now = PLANT[S.plant];
    const ask = () => offer('plant', now.clue, (id) => {
      if (id === now.need) return helped(now);
      if (id === 'canfull' && S.plant > 1) return drink();
      Sound.no(); feel('upset');
      say([['plant', id === 'can' ? PLANT_SAYS.empty : PLANT_SAYS.wrong]]);
    });
    if (thirsty()) feel('upset');
    if (thirsty()) return say([['plant', PLANT_SAYS.thirsty]], ask);
    ask();
  }
  function helped(now) {
    if (now.need === 'canfull') pour(); else take(now.need);
    pockets();
    learn(now.lesson);
    feel('happy');
    say([['plant', now.yes]], () => {
      S.plant++;
      dry = 0;
      Sound.grow();
      burst(...MAP['1,1'].plant);
      save();
      if (S.plant === 5) setTimeout(party, 1600);
      else say([['suny', LESSONS[now.lesson]]]);
    });
  }
  // chapter 3's new sprout: it has sugar to spare, and needs somebody to bring its roots water
  function seedling() {
    const extra = has('canfull') && !S.lessons.includes('toomuch') ? [['plant', PLANT_SAYS.notthirsty, 'toomuch']] : [];
    if (S.feast) { burst(...MAP['1,1'].plant); Sound.get(); feel('happy'); return say([['plant', SPROUT.bloom], ...extra], ending); }
    if (S.plant === 8) return say([['plant', SPROUT.wait], ...extra]);
    if (!S.found.includes('sugar')) return say([['plant', SPROUT.hello], ['plant', SPROUT.give]], () => { S.found.push('sugar'); get(['sugar']); });
    offer('plant', SPROUT.clue, (id) => {
      if (id === 'canfull') { learn('toomuch'); save(); return say([['plant', PLANT_SAYS.notthirsty]]); }
      if (id !== 'threads') { Sound.no(); feel('upset'); return say([['plant', PLANT_SAYS.wrong]]); }
      take('threads'); pockets(); learn('nodig'); feel('happy');
      say([['plant', SPROUT.yes]], () => { S.plant = 8; Sound.grow(); burst(...MAP['1,1'].plant); save(); say([['suny', LESSONS.nodig, true]], () => { badge(); if (S.log === 5) feast(); }); });
    });
  }
  // Grandpa Shiitake's log: like the plant in chapter 1, but it wants wood, shade and a loud noise
  function logwork() {
    const hello = S.met.includes('gramps') ? [] : [['gramps', PEOPLE.gramps.hello]];
    if (hello.length) { S.met.push('gramps'); save(); }
    if (S.log === 5) return say([['gramps', LOG_SAYS.done], ...(S.plant < 8 ? [['gramps', LOG_SAYS.next]] : [])]);
    const now = LOG[S.log];
    const ask = () => offer('gramps', now.clue, (id) => {
      if (id !== now.need) { Sound.no(); feel('upset'); return say([['gramps', id === 'can' && now.need === 'canfull' ? PLANT_SAYS.empty : id === 'canfull' ? (S.log > 3 ? LOG_SAYS.wetnow : LOG_SAYS.wet) : LOG_SAYS.wrong]]); }
      if (id === 'canfull') pour(); else take(id);
      pockets(); learn(now.lesson); feel('happy');
      say([['gramps', now.yes]], () => {
        S.log++;
        Sound.grow(); burst(...MAP['1,3'].log); save();
        say([['suny', LESSONS[now.lesson], true]], () => { badge(); if (S.log === 5) { if (S.plant === 8) feast(); else say([['gramps', LOG_SAYS.next]]); } });
      });
    });
    if (hello.length) say(hello, ask); else ask();
  }
  /** Turn the page: a new chapter starts in front of Suny's house, with its name on the screen, and then its first scene. */
  function chapter(part, changes, name, text, start, scene) {
    Object.assign(S, { part, party: false, fair: false, hero: 'suny', target: null, ...changes });
    floors.clear();
    enter('1,1', 196, 166);
    Sound.tune(part);
    heroButton(); pockets();
    const box = $('menu'), go = button(T(start), () => { box.hidden = true; tell(scene, () => { badge(); save(); }); }, 'main');
    box.replaceChildren(el('h2', '', T(name)), el('p', '', T(text)), go);
    box.hidden = false;
    go.focus({ preventScroll: true });
  }
  const chapter2 = () => chapter(2, { plant: 6 }, TEXT.chapter2, TEXT.chapter2text, TEXT.go2, SCENES.morning);
  // (Widow has finished her bridge over the creek by now, whoever crossed it first)
  const chapter3 = () => chapter(3, { plant: 7, web: true }, TEXT.chapter3, TEXT.chapter3text, TEXT.go3, SCENES.spring);
  function feast() {
    Object.assign(S, { feast: true, plant: 9, hero: 'suny', target: null });
    enter('1,1', 214, 160);
    heroButton();
    tell(SCENES.feast, () => { save(); burst(...MAP['1,1'].plant); ending(); });
  }
  /** A game where everything before a chapter is done, to try that chapter (see ?chapter= in README.md). */
  function upTo(part) {
    const before = (id) => (id in FACTS3 ? 3 : id in FACTS2 ? 2 : 1) < part, swaps = {};
    Object.entries(PEOPLE).forEach(([id, p]) => { const n = p.swaps.filter((s) => (s.part ?? (MAP[homeOf(id)].people.find(([q]) => q === id)[3] ?? MAP[homeOf(id)].part ?? 1)) < part).length; if (n) swaps[id] = n; });
    return { ...fresh(), begun: true, part: part - 1, swaps, met: Object.keys(swaps), lessons: Object.keys(LESSONS).filter(before), found: ['cap', 'lettuce', 'seeds', 'pebble', ...(part > 2 ? ['marble', 'acorn', 'glasses'] : [])], bag: ['can', 'pebble'], plant: part > 2 ? 6 : 5, bed: 2, bridge: true, party: part === 2, fair: part === 3, web: part > 2, crown: part > 2, land: part > 2 ? Object.fromEntries(Object.keys(TRIPS).map((t) => [t, 2])) : {}, visited: Object.keys(MAP).filter((k) => (MAP[k].part ?? 1) < part) };
  }
  function fair() {
    Object.assign(S, { fair: true, hero: 'suny', target: null });
    enter('1,1', 214, 160);
    heroButton();
    tell(SCENES.fair, () => { save(); burst(...MAP['1,1'].plant); ending(); });
  }
  function party() {
    if (S.party || S.part !== 1 || S.plant !== 5) return;
    S.party = true;
    S.hero = 'suny';
    heroButton();
    learn('bees');
    enter('1,1', 182, 158);
    tell(SCENES.party, () => { save(); burst(...MAP['1,1'].plant); ending(); });
  }

  /* ---------- the bars, the notebook and the menus ---------- */

  function pockets() {
    const box = $('pockets');
    box.replaceChildren();
    for (let i = 0; i < Math.max(8, S.bag.length); i++) {
      const id = S.bag[i];
      if (!id) { box.append(el('span', 'item')); continue; }
      const b = button('', () => { label.textContent = T(ITEMS[id]); }, 'item');
      b.title = T(ITEMS[id]);
      b.setAttribute('aria-label', T(ITEMS[id]));
      b.append(picture(id, 2));
      if (id === 'canfull') b.append(el('i', '', String(S.water || 1)));
      box.append(b);
    }
    const label = el('p', '', S.bag.length ? '' : T(TEXT.pockets));
    box.append(label);
    badge();
  }
  const badge = () => { count.textContent = `${S.lessons.length}/${facts().length}`; };
  // The notebook, the map and the friends all open in the same wooden frame.
  let panel = null;
  function show(kind) {
    const box = $('notes');
    if (!box.hidden) { box.hidden = true; if (panel === kind) return; } else if (open()) return;
    panel = kind;
    walk = null;
    const shutBtn = button(T(TEXT.close), () => { box.hidden = true; }, 'shut');
    box.replaceChildren(shutBtn);
    ({ notes, map, heroes })[kind](box);
    box.hidden = false;
    box.scrollTop = 0;
    shutBtn.focus({ preventScroll: true });
    Sound.page();
  }
  const track = (target) => { S.target = target; $('notes').hidden = true; save(); };
  const pointer = (target) => { const b = button('', () => track(target), 'point'); b.append(picture('i_compass', 2, 14, 14), el('span', '', T(TEXT.showme))); b.setAttribute('aria-label', T(TEXT.showme)); return b; };
  // (does the friend you're playing as still have a swap to make back home?)
  const needed = () => { const p = PEOPLE[S.hero], swap = p?.swaps[S.swaps[S.hero] ?? 0]; return !!swap && (swap.part ?? 1) <= S.part && !together(); };
  const homeOf = (id) => Object.keys(MAP).find((k) => MAP[k].people.some(([p]) => p === id));
  /** Where to look for what a neighbor wants: [compass target, hint]. */
  function lookFor(id) {
    const item = PEOPLE[id].swaps[S.swaps[id] ?? 0].want;
    const notme = (who) => [{ key: homeOf(who), id: who, item }, T(TEXT.notme).replaceAll('{who}', nameOf(who))];
    if (has(item)) return id === S.hero ? notme(id) : [{ key: homeOf(id), id }, T(TEXT.gotit)];
    if (item === 'flowers' && !S.found.includes('seeds')) return [{ key: '2,0', id: 'stump', item: 'seeds' }, T(WHERE.flowers[2])];
    return find(item);
  }
  /** Where a thing is: hiding somewhere, or waiting to be swapped. */
  function find(item) {
    if (WHERE[item]) { const [key, what, hint, who] = WHERE[item]; return [{ key, id: what, item, who }, T(hint)]; }
    const giver = Object.keys(PEOPLE).find((p) => PEOPLE[p].swaps.some((s) => s.give.includes(item)));
    if (giver === S.hero) return [{ key: homeOf(giver), id: giver, item }, T(TEXT.notme).replaceAll('{who}', nameOf(giver))];
    return [{ key: homeOf(giver), id: giver, item }, T(TEXT.mighthave).replace('{who}', nameOf(giver))];
  }
  function notes(box) {
    const list = (title, rows) => {
      const ul = el('ul');
      rows.forEach(([p, text, target, hint]) => { const li = el('li'), words = el('span', '', text); if (p) li.append(p); if (hint) words.append(el('em', '', hint)); li.append(words); if (target) li.append(pointer(target)); ul.append(li); });
      box.append(el('h3', '', title), ul);
    };
    const mark = (name) => picture(name, 2, name === 'heart' ? 9 : 14, name === 'heart' ? 8 : 14);
    box.append(el('h2', '', T(TEXT.notebook)));
    // what to do next
    if (S.part === 1 && S.plant < 5) list(T(TEXT.job), [[null, T(PLANT[S.plant].clue), { key: '1,1', id: 'plant' }]]);
    if (S.part === 3 && !S.feast) {
      // (what the log or the sprout needs next, and where to look for it)
      const need = (item, at) => (has(item) ? [at, T(TEXT.gotit)] : item === 'canfull' ? [{ key: '2,1', id: 'pond' }, T(PLANT_SAYS.empty)] : find(item)), log = { key: '1,3', id: 'log' }, home = { key: '1,1', id: 'plant' };
      list(T(TEXT.job), [
        S.plant === 8 ? [mark('heart'), `${T(NAMES.sprout)}: ${T(TEXT.done)}`] : [mark('i_what'), `${T(NAMES.sprout)}: ${T(S.found.includes('sugar') ? SPROUT.clue : SPROUT.hello)}`, ...(S.found.includes('sugar') ? need('threads', home) : [home])],
        S.log === 5 ? [mark('heart'), `${T(PEOPLE.gramps.name)}: ${T(TEXT.done)}`] : S.met.includes('gramps') ? [mark('i_what'), `${T(PEOPLE.gramps.name)}: ${T(LOG[S.log].clue)}`, ...need(LOG[S.log].need, log)] : [mark('i_what'), T(HINTS.fungi[2]), log],
      ]);
    }
    if (S.part === 2 && !S.fair) list(T(TEXT.job), Object.entries(TRIPS).map(([id, t]) => {
      const name = T(PEOPLE[id].name), at = S.land[id];
      return at === 2 ? [mark('heart'), `${name}: ${T(TEXT.done)} (${T(t.how)})`] : at ? [mark('i_what'), `${name}: ${T(t.clue)}`, { key: t.land, id: 'new_' + id }] : [mark('i_what'), S.met.includes(id) ? `${name}: ${T(PEOPLE[id].swaps[0].ask)}` : T(HINTS[PEOPLE[id].swaps[0].lesson][2]), ...(S.met.includes(id) ? lookFor(id) : [{ key: homeOf(id), id }])];
    }));
    const waiting = S.met.filter((id) => !TRIPS[id] && PEOPLE[id].swaps[S.swaps[id] ?? 0] && (PEOPLE[id].swaps[S.swaps[id] ?? 0].part ?? 1) <= S.part);
    if (!together()) list(T(TEXT.wants), waiting.length ? waiting.map((id) => [null, `${T(PEOPLE[id].name)}: ${T(PEOPLE[id].swaps[S.swaps[id] ?? 0].ask)}`, ...lookFor(id)]) : [[null, T(S.met.length ? TEXT.done : TEXT.nobody)]]);
    const lost = unknown();
    if (lost.length) list(`${T(TEXT.lost)} (${lost.length})`, lost.map((id) => [mark('i_what'), T(HINTS[id][2]), { key: HINTS[id][0], id: HINTS[id][1], fact: id }]));
    list(`${T(TEXT.learned)} (${S.lessons.length}/${facts().length})`, S.lessons.length ? S.lessons.map((id) => [mark('heart'), T(LESSONS[id])]) : [[null, T(TEXT.nolessons)]]);
  }

  /* The map: a little painting of every screen you've been to. Places you haven't explored are hidden by leaves. */
  const roomOf = (key) => (MAP[key].room ? MAP[key].out[0] : key);
  function painting(key) {
    const big = document.createElement('canvas'), c = document.createElement('canvas'), old = g;
    big.width = W; big.height = H; c.width = 128; c.height = 72;
    g = big.getContext('2d');
    try { const s = build(key); g.drawImage(s.ground, 0, 0); s.draw.sort((a, b) => a.y - b.y).forEach((d) => d.fn()); if (roomOf(S.at) === key) { const [x, y] = S.at === key ? [S.x, S.y] : MAP[S.at].out.slice(1); g.fillStyle = '#ec3f38'; g.beginPath(); g.arc(x, y - 20, 30, 0, 7); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(x, y - 20, 25, 0, 7); g.fill(); hero(x, y, 0); } } finally { g = old; }
    const k = c.getContext('2d');
    k.imageSmoothingQuality = 'high';
    k.drawImage(big, 0, 0, 128, 72);
    return c;
  }
  function map(box) {
    box.append(el('h2', '', T(TEXT.map)), el('p', '', T(TEXT.maphow)));
    const grid = el('div', 'grid'), cols = S.part > 1 ? 4 : 3, rows = S.part > 2 ? 4 : 3;
    grid.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    for (let r = 0; r < rows; r++) for (let col = 0; col < cols; col++) {
      const key = `${col},${r}`, been = S.visited.includes(key), n = unknown().filter((id) => roomOf(HINTS[id][0]) === key).length, b = button('', () => track({ key }), 'place' + (been ? '' : ' fog'));
      if (been) b.append(painting(key));
      b.append(el('b', '', been ? T(MAP[key].name) : '?'));
      if (n) b.append(el('i', '', `? ${n}`));
      b.setAttribute('aria-label', `${T(been ? MAP[key].name : TEXT.unknown)}${n ? `, ${n} ${T(n > 1 ? TEXT.left : TEXT.left1)}` : ''}${roomOf(S.at) === key ? `, ${T(TEXT.here)}` : ''}`);
      if (roomOf(S.at) === key) b.classList.add('here');
      grid.append(b);
    }
    const all = unknown().length;
    box.append(grid, el('p', '', `? = ${T(TEXT.left)} (${all})`));
  }

  /* Who's walking. Friends join once you've helped them, and each has a power of their own. */
  const team = () => Object.keys(TEAM).filter((id) => swapped(id, TEAM[id].joins));
  function heroes(box) {
    box.append(el('h2', '', T(TEXT.who)));
    const grid = el('div', 'team');
    Object.entries(TEAM).forEach(([id, t]) => {
      const mine = team().includes(id), b = button('', () => { box.hidden = true; become(id); }, 'pal' + (id === S.hero ? ' main' : ''));
      b.disabled = !mine;
      b.append(portrait(id), el('b', '', mine ? nameOf(id) : '???'), el('span', '', mine ? `★ ${T(t.power)}` : T(TEXT.locked)), el('small', '', mine ? T(t.can) : ''));
      grid.append(b);
    });
    box.append(grid);
  }
  function become(id) {
    if (id === S.hero || !team().includes(id)) return;
    if (scene.m.only) return say([['suny', TEXT.onlyin]]);
    if (jump || padAt(S.x, S.y)) return say([['suny', TEXT.notnow]]);
    S.hero = id;
    enter(S.at);
    for (let i = 0; i < 8; i++) floats.push({ x: S.x + Math.cos(i * 0.785) * 16, y: S.y - 20 + Math.sin(i * 0.785) * 16, t: 0, puff: true });
    Sound.voice(id, 'happy');
    heroButton();
  }
  function heroButton(shine = false) {
    const b = $('hero');
    b.replaceChildren(portrait(S.hero, true));
    b.hidden = team().length < 2;
    b.setAttribute('aria-label', `${T(TEXT.who)} ${nameOf(S.hero)}`);
    b.classList.toggle('shine', shine);
  }

  /* The compass: it always knows the next step to wherever you asked to go. */
  const STEP = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  function nextTo(from, to) {
    const ways = (key) => {
      if (MAP[key].room) return [['outside', MAP[key].out[0]]];
      const [a, b] = key.split(',').map(Number), list = [...exitsOf(key)].map((d) => [d, `${a + STEP[d][0]},${b + STEP[d][1]}`]);
      [...MAP[key].look, ...(MAP[key].spots ?? [])].forEach(([id]) => { if (DOORS[id]) list.push([id, DOORS[id]]); });
      return list.filter(([, k]) => MAP[k]);
    };
    const came = new Map([[from, null]]), q = [from];
    for (let i = 0; i < q.length; i++) { if (q[i] === to) break; ways(q[i]).forEach(([d, k]) => { if (!came.has(k)) { came.set(k, [q[i], d]); q.push(k); } }); }
    let step = null;
    for (let k = to; came.get(k); k = came.get(k)[0]) step = came.get(k)[1];
    return step;
  }
  // (who has to be walking to get to it: only one friend fits, climbs or is strong enough)
  const ONLY = { giant: 'pepita', boulder: 'pepita', lily: 'suny', sunflowers: 'suny', ring: 'suny', flatstone: 'pepita' };
  function pointing() {
    const p = toward();
    if (!p) return null;
    if (S.target.id === S.hero && S.target.key === S.at) return Object.assign(p, { words: TEXT.switchany, swap: true });
    const door = p.a && MAP[DOORS[p.a.id]]?.only, who = door ?? (p.a && S.target.key === S.at ? S.target.who ?? (S.target.fact && ONLY[p.a.id]) : null) ?? (p.hop ? 'suny' : null);
    if (who && who !== S.hero) Object.assign(p, team().includes(who) ? { words: TEXT.switchto.map((w) => w.replace('{who}', nameOf(who))), swap: true } : { words: TEXT.newfriend });
    return p;
  }
  function toward() {
    const t = S.target;
    if (!t || !scene) return null;
    if (S.at === '3,1' && !S.web && t.key !== S.at) { const d = nextTo(S.at, t.key); if (d === 'W' ? S.x > 150 : S.x < 60) return { dx: d === 'W' ? -1 : 1, dy: 0, words: TEXT.across, hop: true }; }
    if (t.key === S.at) { const a = scene.act.find((o) => o.id === t.id); return { a, dx: (a?.x ?? 192) - S.x, dy: (a ? a.y - a.h / 3 : 120) - S.y, words: TEXT.close2 }; }
    const d = nextTo(S.at, t.key);
    if (d === 'N' && S.at === '1,1' && !S.bridge) { const a = scene.act.find((o) => o.id === 'bridge'); return { a, dx: a.x - S.x, dy: a.y - S.y, words: TEXT.nopath }; }
    if (d === 'outside') return { dx: 192 - S.x, dy: 230 - S.y, words: TEXT.outside };
    if (DOORS[d]) { const a = scene.act.find((o) => o.id === d); return { a, dx: a.x - S.x, dy: a.y - S.y, words: TEXT.door }; }
    return { dx: STEP[d]?.[0] ?? 0, dy: STEP[d]?.[1] ?? -1, words: TEXT[d] ?? TEXT.close2 };
  }
  let needle = 0, compassSays = '', dialFace = null;
  // (the dial is painted once; only the needle moves)
  function dial() {
    if (dialFace) return dialFace;
    dialFace = document.createElement('canvas');
    dialFace.width = dialFace.height = 40;
    const k = dialFace.getContext('2d'), dot = (x, y, c) => { k.fillStyle = c; k.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const r = Math.hypot(x - 19.5, y - 19.5); if (r < 20) dot(x, y, r > 18.6 ? '#2b211f' : r > 15.6 ? '#d99b1c' : r > 14.8 ? '#2b211f' : '#fff8e3'); }
    [['N', 18, 5, '#b8262b', ['1.1', '111', '1.1', '1.1']], ['E', 31, 18, '#6b4225', ['11', '1.', '11', '1.', '11']], ['S', 18, 30, '#6b4225', ['11', '1.', '11', '.1', '11']], ['W', 6, 18, '#6b4225', ['1.1', '1.1', '111', '1.1']]].forEach(([, x, y, c, rows]) => rows.forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') dot(x + i, y + j, c); })));
    return dialFace;
  }
  function compass(dt) {
    const box = $('compass'), p = $('title').hidden && pointing();
    box.hidden = !p || !$('menu').hidden;
    if (!p) { $('hero').classList.remove('pick'); return; }
    const words = `${T(p.words)} · ${S.visited.includes(roomOf(S.target.key)) || S.part === 1 ? T(MAP[S.target.key].name) : '???'}`;
    $('hero').classList.toggle('pick', !!p.swap);
    if (words !== compassSays) { compassSays = words; $('way').textContent = words; }
    let turn = Math.atan2(p.dy, p.dx) - needle;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    needle += turn * Math.min(1, dt * 7) + Math.sin(clock * 9) * 0.006;
    const k = $('dial').getContext('2d'), dot = (x, y, c, s = 1) => { k.fillStyle = c; k.fillRect(Math.round(x), Math.round(y), s, s); };
    k.clearRect(0, 0, 40, 40);
    k.drawImage(dial(), 0, 0);
    for (let i = -9; i < 11; i += 0.5) { const w = Math.max(0, 3 - Math.abs(i) * 0.3); for (let s = -w; s <= w; s += 0.5) dot(19.5 + Math.cos(needle) * i - Math.sin(needle) * s, 19.5 + Math.sin(needle) * i + Math.cos(needle) * s, i > 0 ? '#ec3f38' : '#8c99a5'); }
    dot(19, 19, '#2b211f', 2);
  }
  function restart(btn) {
    if (btn && !btn.dataset.sure) { btn.dataset.sure = 1; btn.textContent = T(TEXT.sure); return; }
    S = fresh();
    begin();
  }
  function begin() {
    // (on a phone the arcade's pop-up is tiny, so ask it to fill the screen; the pause menu has the way out)
    if (embedded && (innerWidth < 560 || innerHeight < 400)) window.parent.postMessage({ yvyArcade: 'fill', on: true }, '*');
    $('title').hidden = $('menu').hidden = true;
    Sound.wake();
    dry = 0;
    floors.clear();
    Sound.tune(S.part);
    pockets();
    enter(S.at);
    heroButton();
    if (!S.begun) { S.begun = true; tell(SCENES.intro, save); }
    else if (S.plant === 5 && !S.party) party(); // (the game was closed just as the flower opened)
    else if ((S.party && S.part === 1) || (S.fair && S.part === 2)) ending(); // (there's a next chapter waiting)
  }
  function menu() {
    const box = $('menu');
    if (!box.hidden) { box.hidden = true; return; }
    walk = null;
    const go = button(T(TEXT.resume), menu, 'main'), again = button(T(TEXT.restart), () => restart(again)), row = el('div', 'row');
    row.append(go, again);
    if (embedded) row.append(button(T(TEXT.leave), leave));
    box.replaceChildren(el('h2', '', T(TEXT.paused)), el('p', '', T(TEXT.how)), row);
    box.hidden = false;
    go.focus({ preventScroll: true });
  }
  // (inside the website's pop-up player, this closes the pop-up)
  const leave = () => window.parent.postMessage({ yvyArcade: 'close' }, '*');
  function ending() {
    const box = $('menu'), again = button(T(TEXT.restart), () => restart(again)), row = el('div', 'row');
    if (S.part === 1) row.append(button(`${T(TEXT.chapter2)} ▶`, chapter2, 'main'), button(T(TEXT.roam), () => { box.hidden = true; }));
    else if (S.part === 2) row.append(button(`${T(TEXT.chapter3)} ▶`, chapter3, 'main'), button(T(TEXT.roam2), () => { box.hidden = true; }));
    else row.append(button(T(TEXT.roam2), () => { box.hidden = true; }, 'main'), again);
    const [end, words] = S.feast ? [TEXT.end3, TEXT.end3Text] : S.fair ? [TEXT.end2, TEXT.end2Text] : [TEXT.end, TEXT.endText];
    box.replaceChildren(el('h2', '', T(end)), el('p', '', T(words)), ...(S.hearts ? [el('p', '', `❤ ${S.hearts} ${T(TEXT.hearts)}`)] : []), el('p', '', `${T(TEXT.learned)}: ${S.lessons.length}/${facts().length}`), row);
    box.hidden = false;
  }
  function title() {
    const box = $('title'), old = load(), row = el('div', 'row');
    if (old?.begun) { const again = button(T(TEXT.restart), () => restart(again)); row.append(button(T(TEXT.resume), () => { S = { ...fresh(), ...old }; begin(); }, 'main'), again); } else row.append(button(T(TEXT.start), () => restart(), 'main'));
    row.append(button(lang ? 'English' : 'Español', flip));
    const top = el('div', 'top');
    top.append(el('h1', '', T(TEXT.title)), el('p', 'tag', T(TEXT.tag)));
    box.replaceChildren(top, row);
    box.hidden = false;
  }
  function flip() {
    lang = 1 - lang;
    try { localStorage.setItem('garden-swap-lang', lang); } catch { /* private mode */ }
    labels();
    if (!$('title').hidden) title();
    pockets();
    if (scene) $('place').textContent = T(scene.m.name);
    if (queue && !queue.pick) line(); else if (queue) shut();
    if (!$('notes').hidden) { $('notes').hidden = true; show(panel); }
    if (!$('menu').hidden && !together()) { menu(); menu(); }
  }
  const count = el('span'); count.id = 'count';
  function labels() {
    document.documentElement.lang = lang ? 'es' : 'en';
    document.title = T(TEXT.title);
    $('lang').textContent = lang ? 'EN' : 'ES';
    $('lang').setAttribute('aria-label', lang ? 'English' : 'Español');
    $('book').setAttribute('aria-label', T(TEXT.notebook));
    $('map').setAttribute('aria-label', T(TEXT.map));
    $('map').replaceChildren(picture('i_map', 2, 14, 14));
    $('hop').setAttribute('aria-label', T(TEXT.hop));
    $('hop').replaceChildren(picture('i_hop', 2, 14, 14), T(TEXT.hop));
    $('stopway').setAttribute('aria-label', T(TEXT.stop));
    if (scene) heroButton();
    $('pause').setAttribute('aria-label', T(TEXT.paused));
    $('mute').setAttribute('aria-label', lang ? 'Sonido' : 'Sound');
    $('mute').replaceChildren(picture(Sound.on ? 'i_sound' : 'i_mute', 2, 14, 14));
    $('pause').replaceChildren(picture('i_pause', 2, 14, 14));
    $('book').replaceChildren(picture('i_book', 2, 14, 14), count);
  }
  const playing = (run) => () => { if ($('title').hidden) run(); };
  $('book').onclick = playing(() => show('notes'));
  $('map').onclick = playing(() => show('map'));
  $('hero').onclick = playing(() => show('heroes'));
  $('hop').onclick = () => doHop(facing);
  $('stopway').onclick = () => { S.target = null; save(); };
  $('lang').onclick = flip;
  $('mute').onclick = () => { Sound.wake(); Sound.toggle(); labels(); };
  $('pause').onclick = () => { if ($('title').hidden && $('talk').hidden) { $('notes').hidden = true; menu(); } };

  /* ---------- keys and taps ---------- */

  const held = new Set(), WAY = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u', ArrowDown: 'd', s: 'd', S: 'd' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (WAY[e.key]) {
      if (!open()) { held.add(WAY[e.key]); walk = null; e.preventDefault(); return; }
      // (in a list of things to give, the arrows move along the buttons)
      const list = [...document.querySelectorAll('#talk:not([hidden]) .offer button, #talk:not([hidden]) .acts button, .cover:not([hidden]) button')], i = list.indexOf(document.activeElement);
      if (list.length) { list[(i + ('rd'.includes(WAY[e.key]) ? 1 : -1) + list.length) % list.length].focus(); e.preventDefault(); }
    } else if (e.key === 'Escape') {
      if (!$('talk').hidden) { if (queue?.pick) shut(); else advance(); } else if (!$('notes').hidden) $('notes').hidden = true; else if (!$('menu').hidden || !$('title').hidden) { if (embedded) leave(); else if ($('title').hidden) menu(); } else menu();
    } else if ((e.key === ' ' || e.key === 'Enter' || e.key === 'e') && !e.repeat && !open()) {
      e.preventDefault();
      if (document.activeElement !== document.body) document.activeElement?.blur();
      const a = nearby();
      if (a && a !== lastUsed) use(a); else doHop(facing);
    } else if (!open() && !e.repeat && 'xXjJ'.includes(e.key)) doHop(facing);
    else if (!e.repeat && $('title').hidden && 'mM'.includes(e.key)) show('map');
    else if (!e.repeat && $('title').hidden && 'nN'.includes(e.key)) show('notes');
    else if (e.key === 'Tab' && !open() && team().length > 1) { e.preventDefault(); const l = team(); become(l[(l.indexOf(S.hero) + 1) % l.length]); }
    else if (e.repeat && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
  });
  addEventListener('keyup', (e) => held.delete(WAY[e.key]));
  addEventListener('blur', () => held.clear());
  function walkTo(x, y, a) {
    // (a tap near an open edge walks right off it)
    const [ex, ey] = [x < 22 ? -8 : x > W - 22 ? W + 8 : x, y < 22 ? 0 : y > H - 20 ? H + 6 : y], goal = a ? spot(a) : [x, y], path = route(...goal);
    walk = { path, a, end: !a && (ex !== x || ey !== y) ? [ex, ey] : null };
    // (on a lily pad, with the place on dry land: hop off toward it, by way of other pads if need be)
    if (padAt(S.x, S.y) && path.short > 12) walk = { path: [], off: goal, again: () => walkTo(x, y, a) };
  }
  // the best next hop from a lily pad toward a place: whichever landing is closest to it (none, if the turtle's away)
  function hopOff([gx, gy], again) {
    const far = TEAM[S.hero].hop, here = padAt(S.x, S.y), left = (p) => Math.hypot(p.x - gx, p.y - gy), spots = scene.pads.filter((p) => p !== here && Math.hypot(p.x - S.x, p.y - S.y) <= far);
    for (let a = 0; a < 6.28; a += 0.26) for (const d of [far, far * 0.8, far * 0.6]) { const x = S.x + Math.cos(a) * d, y = S.y + Math.sin(a) * d; if (x > 14 && x < W - 14 && y > 16 && y < H - 8 && !padAt(x, y) && !hits(x, y) && !blocked((x + S.x) / 2, (y + S.y) / 2)) spots.push({ x, y, dry: true }); }
    const best = spots.filter((p) => p.dry || left(p) < left(S) - 6).sort((a, b) => left(a) - (a.dry ? 60 : 0) - left(b) + (b.dry ? 60 : 0))[0];
    if (!best) return false;
    jump = { x0: S.x, y0: S.y, x1: best.x, y1: best.y, t: 0, then: again, to: best.dry ? null : best };
    walk = null;
    Sound.voice(S.hero, 'hop');
    return true;
  }
  const over = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  cv.addEventListener('pointerdown', (e) => {
    if (open()) { if (queue && !queue.pick) advance(); return; }
    if (jump) return;
    const [x, y] = over(e), here = padAt(S.x, S.y), pad = scene.pads.find((p) => p !== here && Math.abs(x - p.x) < 18 && Math.abs(y - p.y) < 15);
    // (a tap on a lily pad, or the turtle: walk to the edge and hop on)
    if (pad) { const treat = scene.act.find((o) => o.find && Math.hypot(o.x - pad.x, o.y - pad.y) < 12); walk = { path: route(pad.x, pad.y), pad, then: treat ? () => use(treat) : null }; return; }
    const a = scene.act.filter((o) => x > o.x - o.w - 3 && x < o.x + o.w + 3 && y > o.top - 4 && y < o.top + o.h + 6).sort((p, q) => (q.who || q.pri ? 1 : 0) - (p.who || p.pri ? 1 : 0) || q.y - p.y)[0];
    if (a && reach(a) < (a.reach || 26)) return use(a);
    walkTo(x, y, a);
  });

  /* ---------- every frame ---------- */

  function update(dt) {
    clock += dt;
    floats = floats.filter((f) => (f.t += dt) < 1.5);
    hop = Math.max(0, hop - dt * 1.7);
    // (the turtle swims up and down, and carries whoever's riding)
    if (scene) scene.pads.forEach((p) => { if (p.kind !== 'turtle') return; const on = !jump && padAt(S.x, S.y) === p, was = p.y; p.y = p.y0 + Math.sin(clock * 0.8) * 26; if (on) S.y += p.y - was; });
    if (jump) {
      jump.t += dt / 0.42;
      const k = Math.min(1, jump.t), to = jump.to ?? { x: jump.x1, y: jump.y1 };
      S.x = jump.x0 + (to.x - jump.x0) * k; S.y = jump.y0 + (to.y - jump.y0) * k;
      if (k >= 1) land();
      moving = false;
      return;
    }
    if (lastUsed && reach(lastUsed) > 34) lastUsed = null;
    if (scene && !open() && S.part > 1 && (S.part > 2 ? S.crown !== 3 : !S.crown) && !unknown().length) { S.crown = S.part > 2 ? 3 : true; Sound.grow(); burst(S.x, S.y); save(); say([['suny', S.part > 2 ? TEXT.all3 : TEXT.all]]); }
    if (open()) { moving = false; return; }
    if (S.plant >= 3 && S.plant < 5) dry += dt;
    let dx = (held.has('r') ? 1 : 0) - (held.has('l') ? 1 : 0), dy = (held.has('d') ? 1 : 0) - (held.has('u') ? 1 : 0);
    if (dx || dy) walk = null; // (the arrow keys win over a tap)
    if (walk?.off) { hopOff(walk.off, walk.again); moving = false; return; }
    if (walk) {
      while (walk.path.length && Math.hypot(walk.path[0][0] - S.x, walk.path[0][1] - S.y) < 1) walk.path.shift();
      if (!walk.path.length && walk.end) { walk.path.push(walk.end); walk.end = null; walk.edge = true; }
      if (walk.path.length && !(walk.a && reach(walk.a) < 8)) { dx = walk.path[0][0] - S.x; dy = walk.path[0][1] - S.y; } else {
        const { a, pad, then } = walk;
        walk = null;
        if (pad) { const d = Math.hypot(pad.x - S.x, pad.y - S.y) || 1; if (d < 64 || S.hero !== 'suny') doHop([(pad.x - S.x) / d, (pad.y - S.y) / d], d <= TEAM.suny.hop || S.hero !== 'suny' ? pad : null, then); } else if (a && reach(a) < (a.reach || 26) + 8) use(a);
      }
    }
    moving = (dx || dy) && !open() ? step(dx, dy, dt, !!walk && !walk.edge) : false;
  }
  function hero(x, y, up) {
    const id = S.hero, wide = id === 'spider' ? 20 : 11;
    g.fillStyle = 'rgba(40, 60, 20, 0.25)'; g.beginPath(); g.ellipse(Math.round(x), Math.round(y - 1), wide, 3.4, 0, 0, 7); g.fill();
    if (id === 'spider') widow('walk', moving ? clock : 0.15, x, y - up, moving && left); else actor(id, up > 0 ? 'jump' : moving ? 'walk' : 'idle', up > 0 ? 0.3 : clock, x, y - up, moving && left);
    if (id === 'fresita') pic('cap', x, y - 25 - up);
    if (S.crown) pic(S.crown === 3 ? 'shroomcrown' : 'crown', x, y - (id === 'spider' ? 34 : id === 'fresita' ? 34 : 29) - up);
  }
  function draw() {
    g.imageSmoothingEnabled = false;
    if (!$('title').hidden) return drawTitle();
    if (!scene) return;
    g.drawImage(scene.ground, 0, 0);
    const list = [...scene.draw, { y: S.y, fn: () => hero(S.x, S.y, jump ? Math.sin(Math.min(1, jump.t) * Math.PI) * 18 : Math.sin(hop * Math.PI) * 12) }];
    list.sort((a, b) => a.y - b.y).forEach((d) => d.fn());
    if ((S.party || S.feast) && !scene.m.room) { g.fillStyle = 'rgba(38, 32, 92, 0.42)'; g.fillRect(0, 0, W, H); if (scene.key === '1,1') glow([...[40, 100, 160, 224, 288, 344].map((x) => [x, 56, 34]), [272, 120, 70]]); }
    if (scene.m.lights) { g.fillStyle = 'rgba(16, 14, 52, 0.4)'; g.fillRect(0, 0, W, H); glow(scene.m.lights.map(([x, y, r], i) => [x, y, r + Math.sin(clock * 1.6 + i * 1.9) * 4]), '110, 255, 190'); glow([[S.x, S.y - 18, 44]], '120, 110, 90'); }
    if (S.fair && !scene.m.room) { g.fillStyle = 'rgba(255, 176, 64, 0.16)'; g.fillRect(0, 0, W, H); g.fillStyle = '#fffdf6'; for (let i = 0; i < 26; i++) { const u = (i * 53 + clock * (9 + (i % 5) * 3)) % (W + 20) - 10, v = (i * 37) % 150 + 20 + Math.sin(clock + i) * 9; g.fillRect(u | 0, v | 0, 3, 1); g.fillRect((u | 0) + 1, (v | 0) - 1, 1, 3); } }
    // (spores drifting between the trees)
    if (scene.m.forest) for (let i = 0; i < 22; i++) { const u = (i * 61 + clock * (3 + (i % 4) * 1.5) + Math.sin(clock * 0.7 + i) * 6) % W, v = H - ((i * 47 + clock * (4 + (i % 3) * 2)) % H); g.fillStyle = i % 3 ? 'rgba(255, 253, 230, 0.75)' : 'rgba(255, 225, 130, 0.8)'; g.fillRect(u | 0, v | 0, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    // (the spider's sharp eyes: whatever still has a fact to tell sparkles)
    if (S.hero === 'spider') unknown().forEach((id) => { const [key, what] = HINTS[id], o = key === S.at && scene.act.find((q) => q.id === what); if (o) sparkle(o.x, o.top + o.h / 2); });
    const aim = !open() && pointing()?.a;
    if (aim) { const x = Math.round(aim.x), y = Math.round(Math.max(22, aim.top - 6) + Math.sin(clock * 6) * 2); [['#2b211f', 9, 0], ['#ec3f38', 6, 1]].forEach(([c, w, d]) => { g.fillStyle = c; for (let i = 0; i <= w; i++) g.fillRect(x - w + i, y - 12 + i + d, (w - i) * 2 + 1, 1); }); }
    const a = !open() && !aim && nearby();
    if (a) pic('bang', a.who || a.id === 'plant' || a.door || scene.m.room ? a.x : spot(a)[0], Math.max(16, (a.door ? a.y - 34 : a.top) - 2 + Math.round(Math.sin(clock * 5))));
    floats.forEach((f) => {
      if (f.t < 0) return;
      if (f.item) pic(f.item, f.x, f.y - Math.min(12, f.t * 40));
      else if (f.drop) pic('drop', f.x, f.y - Math.sin(Math.min(1, f.t * 1.6) * Math.PI) * 16);
      else if (f.puff) { if (f.t < 0.5) { g.fillStyle = '#fffdf6'; g.fillRect(Math.round(f.x) - 2, Math.round(f.y - f.t * 20) - 2, 5 - f.t * 6, 5 - f.t * 6); } } else if (f.heart) pic('heart', f.x, f.y - f.t * 22);
      else if (f.star && f.t < 0.5) { g.fillStyle = '#f6c935'; for (let i = 0; i < 5; i++) { const r = clock * 6 + i * 1.257; g.fillRect(Math.round(f.x + Math.cos(r) * 12), Math.round(f.y + Math.sin(r) * 4), 3, 3); } }
    });
  }
  // light in the dark, round each [x, y, how far it reaches]: warm for the lanterns and the flower, green for glowing mushrooms
  function glow(lights, color = '255, 195, 95') {
    g.globalCompositeOperation = 'lighter';
    lights.forEach(([x, y, r]) => { const k = g.createRadialGradient(x, y, 2, x, y, r); k.addColorStop(0, `rgba(${color}, 0.5)`); k.addColorStop(1, `rgba(${color}, 0)`); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); });
    g.globalCompositeOperation = 'source-over';
  }
  const HILL = { name: ['The title'], paths: [[0, 196, 384, 196]], ground: 'grass' };
  function drawTitle() {
    g.drawImage(ground(HILL), 0, 0);
    g.fillStyle = '#a9dcef'; g.fillRect(0, 0, W, 112);
    g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(330, 36, 18, 0, 7); g.fill();
    for (let x = 0; x < W; x++) { const y = Math.round(106 + Math.sin(x / 40) * 7); g.fillStyle = '#8cc66a'; g.fillRect(x, y, 1, 30); }
    pic('tree', 40, 158); pic('appletree', 352, 164); pic('bush', 72, 152); pic('pumpkin', 316, 158);
    pic('plant5', 192, 178);
    actor('suny', 'idle', clock, 136, 184); actor('pepita', 'idle', clock + 0.3, 248, 184); actor('fresita', 'idle', clock + 0.6, 288, 188);
    pic('snail', 84, 188, 0); pic('bee', 236, 142 + Math.sin(clock * 3) * 3, Math.floor(clock * 6) % 2);
    actor('spider', 'hang', clock, 46, 82);
  }
  let last = 0;
  function frame(ms) { const dt = Math.min(0.05, (ms - last) / 1000 || 0); last = ms; update(dt); compass(dt); draw(); requestAnimationFrame(frame); }

  Promise.all(loading).then(() => {
    if (ASKED > 1 && ASKED < 4 && load()?.part !== ASKED) { S = upTo(ASKED); save(); }
    labels(); pockets(); title();
    requestAnimationFrame(frame);
  });

  // For trying things out in the browser's console.
  window.__swap = { get S() { return S; }, get scene() { return scene; }, enter, use: (id) => { const a = scene.act.find((o) => o.id === id); if (!a) throw new Error(`no ${id} here`); use(a); }, advance, begin, restart, route, hits, reach, update, draw, save, open, dry: (v) => { dry = v; }, act: () => scene.act.map((a) => a.id), become, chapter2, chapter3, upTo, set: (s) => { S = s; }, show, team, facts, unknown, hop: doHop, pad: () => padAt(S.x, S.y), pointing, nextTo };
})();
