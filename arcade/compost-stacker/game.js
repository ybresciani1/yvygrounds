/*
 * 🪱 Compost Stacker: a tiny YvyGrounds arcade game for Earth Day.
 * Toss scraps into the bin and build layers: three greens touching three
 * browns, one layer on the other, and they cook into compost. Keep cooking and
 * the pile heats up. Plastic doesn't compost (cook right next to it and it gets
 * sorted out). When Wallace the worm is hungry, he eats the bottom two rows.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const BEST_KEY = "yvy-compost-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touch = window.matchMedia("(pointer: coarse)").matches;   // show the on-screen controls

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  if (document.fonts) {
    document.fonts.load('8px "Press Start 2P"');
    document.fonts.load('40px "Chewy"');
  }
  const INK = "#2b1a52";

  /* ---------- Pixel painter: crisp little sprites built from pixel ovals and lines ---------- */
  function pix(w, h, paint) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const r = (x, y, rw, rh, color) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); };
    const oval = (cx, cy, rx, ry, color) => {
      g.fillStyle = color;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1);
      }
    };
    const line = (x0, y0, x1, y1, size, color) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      g.fillStyle = color;
      for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n - size / 2), Math.round(y0 + ((y1 - y0) * i) / n - size / 2), size, size);
    };
    const tri = (pts, color) => {
      const [[ax, ay], [bx, by], [cx, cy]] = pts;
      const side = (px, py, qx, qy, x, y) => (x - qx) * (py - qy) - (px - qx) * (y - qy);
      g.fillStyle = color;
      for (let y = Math.floor(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.floor(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
        const s1 = side(ax, ay, bx, by, x + 0.5, y + 0.5), s2 = side(bx, by, cx, cy, x + 0.5, y + 0.5), s3 = side(cx, cy, ax, ay, x + 0.5, y + 0.5);
        if ((s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0)) g.fillRect(x, y, 1, 1);
      }
    };
    paint({ g, r, oval, line, tri });
    return c;
  }
  /* ---------- The neighbors, hoping for leftovers ---------- */
  function hen(c, o) {
    return pix(36, 36, ({ r, oval, line, tri }) => {
      // Facing left. Tail, body, wing
      [[27, 14, 30, 7], [28, 15, 33, 10], [28, 17, 34, 14]].forEach(([a, b, x, y]) => line(a, b, x, y, 3, c.dark));
      line(27, 15, 31, 9, 2, c.mid);
      const legY = o.fly ? 29 : 28;
      [[16], [21]].forEach(([x]) => { line(x, legY, o.fly ? x + 3 : x, o.fly ? 32 : 33, 2, "#f0a63a"); if (!o.fly) { r(x - 3, 33, 5, 1, "#f0a63a"); } });
      oval(19, 21, 11, 8.5, c.base);
      oval(14, 23, 6.5, 6.5, c.light);
      // Laced feathers
      [[12, 22], [16, 25], [20, 27], [13, 27], [24, 25], [17, 21]].forEach(([x, y]) => { r(x, y, 2, 1, c.lace); r(x + 2, y - 1, 1, 1, c.lace); });
      if (o.fly) { tri([[16, 21], [29, 21], [24, o.up ? 4 : 33]], c.mid); tri([[18, 21], [26, 21], [23, o.up ? 9 : 29]], c.light); }
      else { oval(22, 20, 6.5, 5, c.mid); [[18, 20], [21, 22], [24, 20], [21, 18]].forEach(([x, y]) => r(x, y, 2, 1, c.lace)); }
      // Neck, head, big fancy hairdo
      line(13, 19, 10, 13, 6, c.light);
      oval(9.5, 12, 4.6, 4.4, c.light);
      tri([[6, 12], [1, 14], [6, 15]], "#ffb62e");
      r(6, 16, 2, 3, "#e8423f");
      oval(11, 7.5, 7.2, 6, c.pom);
      [[5, 8], [7, 3], [12, 2], [16, 5], [17, 9], [6, 11]].forEach(([x, y]) => oval(x, y, 2.2, 2.2, c.pom));
      [[7, 5], [11, 4], [14, 7], [9, 8], [12, 9]].forEach(([x, y]) => r(x, y, 2, 1, c.pomL));
      if (c.eye) {
        r(7, 11, 3, 3, "#fff6dc"); r(7, 12, 2, 2, "#1d1018"); r(6, 10, 4, 1, c.dark);   // the Signature Glare
        if (o.wow) { r(6, 10, 4, 4, "#fff6dc"); r(7, 11, 2, 2, "#1d1018"); }
      } else if (o.wow) { r(7, 12, 3, 3, "#fff6dc"); r(7, 13, 2, 2, "#1d1018"); }        // ...so THAT'S where Riot's eyes are
    });
  }
  const RIOT = { base: "#f2dcb8", light: "#f9ead0", mid: "#e6c99c", dark: "#c99a62", lace: "#cda16a", pom: "#fbeed6", pomL: "#e8c998" };
  const BEYONCE = { base: "#7a4a1c", light: "#b97a2a", mid: "#8c5520", dark: "#33201a", lace: "#33201a", pom: "#33201a", pomL: "#c9862e", eye: true };
  const HEN = {};
  [["riot", RIOT], ["beyonce", BEYONCE]].forEach(([n, c]) => {
    HEN[n] = { sit: hen(c, {}), wow: hen(c, { wow: true }), up: hen(c, { fly: true, up: true }), down: hen(c, { fly: true }) };
  });
  /* ---------- Scraps: greens are round and leafy, browns are square and dry ---------- */
  const CELL = 17;
  const tile = (bg, light, dark, round, paint) => pix(CELL, CELL, (p) => {
    const { r } = p;
    r(1, 1, 15, 15, bg); r(1, 1, 15, 1, light); r(1, 1, 1, 15, light); r(1, 15, 15, 1, dark); r(15, 1, 1, 15, dark);
    if (round) { [[1, 1], [15, 1], [1, 15], [15, 15]].forEach(([x, y]) => p.g.clearRect(x, y, 1, 1)); [[2, 2], [14, 2], [2, 14], [14, 14]].forEach(([x, y]) => r(x, y, 1, 1, y < 8 ? light : dark)); }
    else { r(2, 5, 13, 1, dark); r(2, 11, 13, 1, dark); r(2, 6, 13, 1, light); r(2, 12, 13, 1, light); }
    paint(p);
  });
  const green = (paint) => tile("#8ad46a", "#c2f2a4", "#4f9a44", true, paint);
  const brown = (paint) => tile("#c9955e", "#ecc596", "#8f5f38", false, paint);
  const TILES = {
    g: [
      // Apple core, lettuce, banana peel, carrot top
      green(({ r, oval, line }) => { oval(8.5, 5, 4, 2, "#e0263e"); oval(8.5, 12, 4, 2, "#e0263e"); r(7, 5, 3, 7, "#fff0c2"); r(6, 6, 1, 5, "#fff0c2"); r(8, 8, 1, 2, "#6b3d1e"); line(9, 4, 10, 2, 1, "#6b3d1e"); r(5, 4, 2, 1, "#ff8a9a"); }),
      green(({ oval, line, r }) => { oval(8.5, 9, 5.6, 5, "#2f8a3a"); oval(8.5, 8, 4.6, 4, "#4fb04a"); oval(7, 7, 2.4, 2, "#a8e07a"); line(8, 4, 8, 12, 1, "#d6f5b0"); r(5, 10, 2, 1, "#d6f5b0"); r(11, 9, 2, 1, "#d6f5b0"); }),
      green(({ r, line, oval }) => { line(8, 4, 4, 12, 3, "#e0b01a"); line(8, 4, 12, 12, 3, "#e0b01a"); line(8, 4, 8, 13, 3, "#ffdc4a"); line(8, 4, 4, 11, 1, "#fff0a0"); line(8, 4, 12, 11, 1, "#fff0a0"); r(7, 2, 3, 2, "#8a5a1e"); }),
      green(({ tri, line, r }) => { tri([[5, 8], [12, 8], [8, 15]], "#e0701a"); tri([[6, 8], [11, 8], [8, 13]], "#ff9a3c"); line(8, 8, 5, 3, 1, "#1f6a2a"); line(8, 8, 8, 2, 1, "#2f8a3a"); line(8, 8, 12, 3, 1, "#1f6a2a"); r(7, 10, 2, 1, "#c9580e"); }),
    ],
    b: [
      // Dry leaf, cardboard, twigs, newspaper
      brown(({ oval, line, r }) => { oval(8.5, 8, 5, 4.4, "#8a3f1a"); oval(8, 7.4, 4.2, 3.6, "#c9622a"); line(4, 13, 12, 5, 1, "#5a2a10"); r(6, 6, 1, 1, "#f2a05a"); r(9, 9, 2, 1, "#f2a05a"); line(8, 9, 11, 10, 1, "#5a2a10"); line(8, 9, 7, 5, 1, "#5a2a10"); }),
      brown(({ r }) => { r(3, 4, 11, 10, "#8a5a2e"); r(4, 5, 9, 8, "#e0b27a"); r(4, 5, 9, 2, "#f2d0a0"); r(8, 4, 2, 10, "#fff0d6"); r(5, 10, 2, 2, "#8a5a2e"); }),
      brown(({ line }) => { line(3, 13, 13, 4, 2, "#5a3418"); line(4, 4, 12, 13, 2, "#6f4422"); line(3, 12, 12, 4, 1, "#b07a48"); line(8, 9, 14, 9, 1, "#5a3418"); line(5, 5, 11, 12, 1, "#b07a48"); }),
      brown(({ r }) => { r(3, 3, 11, 11, "#6f6a60"); r(4, 3, 10, 10, "#f2ede0"); r(5, 4, 8, 2, "#4a4650"); [7, 9, 11].forEach((y) => { r(5, y, 4, 1, "#a09a90"); r(10, y, 3, 1, "#a09a90"); }); }),
    ],
    // Plastic: the bad guy. A drop of water goes with anything.
    t: [pix(CELL, CELL, ({ r, oval, line }) => { r(1, 1, 15, 15, "#a89ec4"); r(1, 1, 15, 1, "#d6cfea"); r(1, 1, 1, 15, "#d6cfea"); r(1, 15, 15, 1, "#6f6592"); r(15, 1, 1, 15, "#6f6592"); r(5, 3, 1, 5, "#ffffff"); r(8, 3, 1, 5, "#ffffff"); r(11, 3, 1, 5, "#ffffff"); r(5, 7, 7, 2, "#ffffff"); r(7, 9, 3, 6, "#ffffff"); r(9, 9, 1, 6, "#d6cfea"); line(2, 2, 14, 14, 1, "#e8352e"); line(14, 2, 2, 14, 1, "#e8352e"); })],
    w: [pix(CELL, CELL, ({ r, oval, tri }) => { r(1, 1, 15, 15, "#bfe6ff"); r(1, 1, 15, 1, "#ffffff"); r(1, 1, 1, 15, "#ffffff"); r(1, 15, 15, 1, "#6cb0d4"); r(15, 1, 1, 15, "#6cb0d4"); tri([[8, 2], [4, 10], [13, 10]], "#4a9cf0"); oval(8.5, 10, 4.6, 4, "#4a9cf0"); oval(7, 10, 2, 2, "#a8dcff"); r(6, 9, 1, 1, "#fff"); r(7, 11, 1, 1, INK); r(10, 11, 1, 1, INK); r(8, 12, 2, 1, INK); })],
  };
  // Wallace the worm: [waiting, happy/full] with his little garden hat
  const WALLACE = [0, 1].map((big) => pix(54, 50, ({ r, oval, line, tri }) => {
    const P = "#ff9eb5", D = "#e0718f", L = "#ffd0da";
    [[8, 44, 6], [15, 40, 6.4], [23, 42, 6.6], [31, 42, 7], [36, 36, 7.4], [37, 28, 7.8]].forEach(([x, y, n], i) => { oval(x, y, n + (big ? 1.4 : 0), n, D); oval(x, y - 1, n - 0.8 + (big ? 1.4 : 0), n - 1, P); if (i === 2) oval(x, y - 1, n + 0.4, n - 0.6, L); });
    oval(37, 20, 10, 9.6, D); oval(37, 19, 9.4, 9, P); oval(34, 15, 4, 2.4, L);
    if (big) { r(31, 18, 5, 1, INK); r(40, 18, 5, 1, INK); r(31, 19, 1, 1, INK); r(35, 19, 1, 1, INK); r(40, 19, 1, 1, INK); r(44, 19, 1, 1, INK); oval(38, 24, 4, 3, "#7a2238"); r(36, 25, 5, 2, "#ff8aa4"); }
    else { [[32], [41]].forEach(([x]) => { r(x, 16, 4, 6, "#ffffff"); r(x + 1, 17, 3, 4, INK); r(x + 2, 17, 1, 1, "#fff"); }); r(36, 24, 4, 1, "#b03a56"); r(35, 23, 1, 1, "#b03a56"); r(40, 23, 1, 1, "#b03a56"); }
    r(29, 22, 3, 2, "#ff6f96"); r(44, 22, 3, 2, "#ff6f96");
    // Straw hat
    oval(37, 11, 14, 3, "#d9b25a"); oval(37, 10, 13.4, 2.6, "#f2d489"); oval(37, 6.5, 7.6, 5, "#f2d489"); r(30, 8, 15, 2, "#4fa64a"); r(34, 3, 5, 1, "#fff0bd"); line(42, 6, 45, 2, 1, "#2f7a38"); oval(46, 2, 2, 1.4, "#4fa64a");
  }));
  const CRUMB = pix(9, 9, ({ r, oval }) => { oval(4.5, 5, 4, 3.6, "#4a2f22"); oval(4, 4, 3, 2.4, "#6b4632"); r(3, 3, 1, 1, "#8a6248"); r(6, 2, 1, 2, "#4fa64a"); r(7, 1, 1, 1, "#7fd06a"); });

  /* ---------- The bin ---------- */
  const COLS = 8, ROWS = 11;
  const BIN = { x: 92, y: 28 };
  const BH = ROWS * CELL, BW = COLS * CELL;
  const WORM_FULL = 20;         // cooked scraps until Wallace is hungry enough
  const NEED = 3;               // how wide a layer has to be

  /* ---------- Sound (tiny WebAudio bleeps) ---------- */
  let actx = null;
  let noiseBuf = null;
  let muted = store.get(MUTE_KEY) === "1";
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) actx = new AC({ latencyHint: "interactive" });
    }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  function tone(freq, freq2, dur, type, vol, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t);
    if (freq2) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, cutoff) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = a.currentTime;
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = noiseBuf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(a.destination);
    src.start(t, Math.random() * Math.max(0, 1 - dur), dur);
  }
  const SFX = {
    move: () => tone(300, 0, 0.03, "square", 0.02),
    turn: () => tone(420, 520, 0.05, "square", 0.028),
    plop: () => { noise(0.08, 0.1, 700); tone(170, 100, 0.08, "triangle", 0.06); },
    cook: (n) => { noise(0.35, 0.05, 2600); [392, 494, 587].forEach((f, i) => tone(f * (1 + Math.min(5, n) * 0.12), 0, 0.12, "triangle", 0.06, i * 0.07)); },
    hot: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.09, "square", 0.04, i * 0.06)),
    sorted: () => [880, 1175].forEach((f, i) => tone(f, 0, 0.07, "square", 0.035, i * 0.06)),
    nom: () => { for (let i = 0; i < 6; i++) { noise(0.04, 0.1, 1500); tone(260 - i * 12, 200, 0.06, "square", 0.04, i * 0.11); } },
    hungry: () => [330, 440, 330].forEach((f, i) => tone(f, f * 1.1, 0.12, "sine", 0.07, i * 0.12)),
    no: () => tone(180, 140, 0.1, "square", 0.03),
    level: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.1, "square", 0.045, i * 0.08)),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    end: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.08, i * 0.2)),
  };
  function setMuted(on) {
    muted = on;
    store.set(MUTE_KEY, on ? "1" : "0");
    muteBtn.textContent = on ? "🔇" : "🔊";
    muteBtn.setAttribute("aria-pressed", String(on));
    muteBtn.setAttribute("aria-label", on ? "Turn sound on" : "Mute sound");
  }
  setMuted(muted);
  muteBtn.addEventListener("click", () => { setMuted(!muted); canvas.focus({ preventScroll: true }); });
  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "Banana Slinger"], [600, "Bucket Carrier"], [1800, "Layer Learner"], [4000, "Pile Turner"],
    [8000, "Steam Boss"], [15000, "Humus Hero"], [26000, "Supreme Soil Chef"],
  ];
  let state = "title";          // title, ready, play, cook, worm, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let grid = [], piece = null, queue = [], fallT = 0, lockT = 0;
  let score = 0, level = 1, loads = 0, chain = 0, temp = 70, worm = 0, cooking = [], sorting = [], shakeT = 0, peepT = 0, hintT = 0, happyT = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { cooked: 0, sorted: 0, worms: 0, chain: 0, hot: 70 };
  const bits = [], popups = [], steam = [];
  const held = { l: 0, r: 0, d: 0 };            // ms held, for repeats

  const playing = () => state === "play" || state === "ready" || state === "cook" || state === "worm";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const mult = () => (temp >= 150 ? 4 : temp >= 130 ? 3 : temp >= 105 ? 2 : 1);
  const fallMs = () => Math.max(110, 820 - (level - 1) * 62);
  const cell = (kind) => ({ k: kind, n: Math.floor(Math.random() * TILES[kind].length), dy: 0 });
  const at = (c, r) => (c < 0 || c >= COLS || r >= ROWS ? { k: "wall" } : r < 0 ? null : grid[r][c]);

  /* ---------- Loads: two or three scraps, held together until they land ---------- */
  const SHAPES = [
    { w: 4, at: [[0, 0], [1, 0]] },
    { w: 3, at: [[0, 0], [1, 0], [0, 1]] },
    { w: 2.4, at: [[0, 0], [1, 0], [2, 0]] },
  ];
  function makePiece() {
    let t = Math.random() * SHAPES.reduce((a, s) => a + s.w, 0), shape = SHAPES[0];
    for (const s of SHAPES) { if ((t -= s.w) <= 0) { shape = s; break; } }
    const a = Math.random() < 0.5 ? "g" : "b", b = a === "g" ? "b" : "g";
    const mixed = Math.random() < (shape.at.length === 2 ? 0.4 : 0.45);
    const odd = Math.floor(Math.random() * shape.at.length);
    const kinds = shape.at.map((_, i) => (mixed && i === odd ? b : a));
    const trash = level >= 2 && Math.random() < Math.min(0.14, 0.03 + level * 0.01), water = !trash && Math.random() < 0.12;
    if (trash) kinds[Math.floor(Math.random() * kinds.length)] = "t";
    else if (water) kinds[Math.floor(Math.random() * kinds.length)] = "w";
    return { cells: shape.at.map(([x, y], i) => ({ x, y, c: cell(kinds[i]) })), cx: 0, cy: 0 };
  }
  const fits = (cells, cx, cy) => cells.every((q) => { const v = at(cx + q.x, cy + q.y); return v === null; });
  function spawn() {
    piece = queue.shift();
    if (!queue.length) queue.push(makePiece());
    const wide = Math.max(...piece.cells.map((q) => q.x)) + 1;
    piece.cx = Math.floor((COLS - wide) / 2);
    piece.cy = 0;
    fallT = lockT = 0;
    if (!fits(piece.cells, piece.cx, piece.cy)) { endGame(); return; }
    setState("play");
  }
  function shift(d) {
    if (state !== "play" || !piece) return;
    if (fits(piece.cells, piece.cx + d, piece.cy)) { piece.cx += d; lockT = Math.max(0, lockT - 180); SFX.move(); }
  }
  function turn() {
    if (state !== "play" || !piece) return;
    const spun = piece.cells.map((q) => ({ x: -q.y, y: q.x, c: q.c }));
    const mx = Math.min(...spun.map((q) => q.x)), my = Math.min(...spun.map((q) => q.y));
    spun.forEach((q) => { q.x -= mx; q.y -= my; });
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [-2, 0], [0, -1]]) {
      if (fits(spun, piece.cx + dx, piece.cy + dy)) { piece.cells = spun; piece.cx += dx; piece.cy += dy; lockT = Math.max(0, lockT - 180); SFX.turn(); return; }
    }
    SFX.no();
  }
  function drop() {
    if (state !== "play" || !piece) return;
    let n = 0;
    while (fits(piece.cells, piece.cx, piece.cy + 1)) { piece.cy++; n++; }
    score += n;
    land();
  }
  // Where each scrap will end up: they come apart and settle
  function settled(p) {
    const depth = {};
    return p.cells.slice().sort((a, b) => b.y - a.y).map((q) => {
      const c = p.cx + q.x;
      if (depth[c] === undefined) { let r = ROWS - 1; while (r >= 0 && grid[r][c]) r--; depth[c] = r; }
      return { c, r: depth[c]--, cell: q.c, from: p.cy + q.y };
    });
  }
  function land() {
    settled(piece).forEach((s) => {
      if (s.r < 0) return;
      grid[s.r][s.c] = s.cell;
      s.cell.dy = (s.from - s.r) * CELL;              // slides down the rest of the way
      if (bits.length < 120) burst(BIN.x + (s.c + 0.5) * CELL, BIN.y + (s.r + 1) * CELL, 2, ["#8a6248", "#c9955e", "#8ad46a"], 0.06);
    });
    piece = null;
    loads++;
    SFX.plop();
    chain = 0;
    if (loads % 14 === 0) { level++; SFX.level(); popup(`LEVEL ${level}`, W / 2, 80, "#ffd23f"); }
    setState("cook");
    resolve();
  }

  /* ---------- Cooking ---------- */
  const isG = (v) => v && (v.k === "g" || v.k === "w"), isB = (v) => v && (v.k === "b" || v.k === "w");
  function findLayers(g) {
    const hot = new Set();
    for (let r = 0; r < ROWS - 1; r++) {
      [[isG, isB], [isB, isG]].forEach(([top, under]) => {
        let run = [];
        for (let c = 0; c <= COLS; c++) {
          const a = c < COLS && g[r][c], b = c < COLS && g[r + 1][c];
          if (c < COLS && top(a) && under(b) && !(a.k === "w" && b.k === "w")) run.push(c);
          else {
            if (run.length >= NEED) run.forEach((x) => { hot.add(r * COLS + x); hot.add((r + 1) * COLS + x); });
            run = [];
          }
        }
      });
    }
    return [...hot].map((i) => ({ r: Math.floor(i / COLS), c: i % COLS }));
  }
  function nearTrash(list) {
    const out = new Map();
    list.forEach(({ r, c }) => [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(([a, b]) => { const y = r + a, x = c + b; if (y >= 0 && y < ROWS && x >= 0 && x < COLS && grid[y][x] && grid[y][x].k === "t") out.set(y * COLS + x, { r: y, c: x }); }));
    return [...out.values()];
  }
  function resolve() {
    cooking = findLayers(grid);
    sorting = nearTrash(cooking);
    if (!cooking.length) {
      if (!chain) temp = Math.max(70, temp - 5);      // nothing cooked: the pile cools off
      spawn();
      return;
    }
    chain++;
    const before = mult();
    temp = Math.min(160, temp + 9 + chain * 5);
    stats.hot = Math.max(stats.hot, Math.round(temp));
    const pts = (cooking.length * 10 + sorting.length * 30) * chain * mult();
    score += pts;
    stats.cooked += cooking.length;
    stats.sorted += sorting.length;
    stats.chain = Math.max(stats.chain, chain);
    SFX.cook(chain);
    if (mult() > before) { SFX.hot(); popup(`HOT PILE x${mult()}!`, W / 2, 60, "#ff8a5c"); }
    const mx = cooking.reduce((a, q) => a + q.c, 0) / cooking.length, my = cooking.reduce((a, q) => a + q.r, 0) / cooking.length;
    popup(chain > 1 ? `CHAIN x${chain}! +${pts}` : `+${pts}`, BIN.x + (mx + 0.5) * CELL, BIN.y + my * CELL, chain > 1 ? "#ffd23f" : "#7dff9d");
    if (sorting.length) { SFX.sorted(); popup("SORTED OUT!", BIN.x + BW / 2, BIN.y + my * CELL + 18, "#d6cfea"); }
    const was = worm;
    worm = Math.min(WORM_FULL, worm + cooking.length);
    if (worm >= WORM_FULL && was < WORM_FULL) { SFX.hungry(); popup("WALLACE IS HUNGRY!", 262, 92, "#ff9eb5"); }
    if (!reduceMotion && chain > 1) shakeT = 120;
    peepT = 900;
  }
  function finishCook() {
    cooking.concat(sorting).forEach(({ r, c }) => {
      const x = BIN.x + (c + 0.5) * CELL, y = BIN.y + (r + 0.5) * CELL;
      burst(x, y, 3, grid[r][c] && grid[r][c].k === "t" ? ["#ffffff", "#a89ec4"] : ["#4a2f22", "#6b4632", "#8ad46a"], 0.09);
      if (!reduceMotion) steam.push({ x, y, t: 0 });
      grid[r][c] = null;
    });
    cooking = []; sorting = [];
    tumble();
    setState("cook");
    resolve();
  }
  function tumble() {
    for (let c = 0; c < COLS; c++) {
      let to = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        const v = grid[r][c];
        if (!v) continue;
        if (r !== to) { grid[to][c] = v; grid[r][c] = null; v.dy -= (to - r) * CELL; }
        to--;
      }
    }
  }
  function sendWallace() {
    if (state !== "play") return;
    if (worm < WORM_FULL) { SFX.no(); hintT = 900; return; }
    if (!grid[ROWS - 1].some(Boolean)) { SFX.no(); return; }
    worm = 0;
    stats.worms++;
    chain = 0;
    SFX.nom();
    popup("NOM NOM NOM!", W / 2, BIN.y + BH - 44, "#ff9eb5");
    setState("worm");
  }
  function wormBite(col) {
    for (let r = ROWS - 2; r < ROWS; r++) {
      const v = grid[r][col];
      if (!v) continue;
      score += 10;
      if (v.k === "t") stats.sorted++;
      burst(BIN.x + (col + 0.5) * CELL, BIN.y + (r + 0.5) * CELL, 3, ["#4a2f22", "#ff9eb5", "#6b4632"], 0.08);
      grid[r][col] = null;
    }
  }

  function startGame() {
    audio();
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    score = 0; level = 1; loads = 0; chain = 0; temp = 70; worm = 0; newBest = false;
    stats = { cooked: 0, sorted: 0, worms: 0, chain: 0, hot: 70 };
    cooking = []; sorting = [];
    bits.length = popups.length = steam.length = 0;
    piece = null;
    queue = [makePiece()];
    happyT = hintT = peepT = 0;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("ready");
  }
  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.hot >= 150) quip = "The pile is hotter than the chickens' gossip.";
    else if (stats.worms === 0) quip = "Wallace never got one bite. He's fine. He's fine!";
    else if (stats.sorted >= 10) quip = "Whoever keeps tossing forks in here: we see you.";
    else quip = pick(["It's not a mess, it's a habitat.", "Riot would like the lettuce back.", "Nature says: needs more browns.", "Smells like... progress?"]);
    SFX.end();
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "compost-stacker", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1500);
    }
  }

  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color: color || "#fff" }); }
  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 700), color: pick(colors), size: pick([1, 2, 2, 3]), g: 0.0005 });
    }
  }
  function updateFx(dt) {
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 1100) popups.splice(i, 1);
    if (shakeT > 0) shakeT -= dt;
  }
  function repeat(k, dt, fn) {
    if (!held[k]) return;
    const was = held[k];
    held[k] += dt;
    if (held[k] > 190 && Math.floor((held[k] - 190) / 55) !== Math.floor((was - 190) / 55)) fn();
  }
  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT > 1100) { SFX.go(); spawn(); }
    if (state === "play") {
      repeat("l", dt, () => shift(-1));
      repeat("r", dt, () => shift(1));
      if (state === "play" && piece) {
        fallT += dt * (held.d ? Math.max(1, fallMs() / 45) : 1);
        const free = fits(piece.cells, piece.cx, piece.cy + 1);
        if (!free) {
          lockT += dt * (held.d ? 2.5 : 1);
          if (lockT > 420) land();
        } else if (fallT > fallMs()) { fallT = 0; piece.cy++; lockT = 0; if (held.d) score++; }
      }
    } else if (state === "cook") {
      if (cooking.length && stateT > 460) finishCook();
    } else if (state === "worm") {
      const was = Math.floor((stateT - dt) / 95), is = Math.floor(stateT / 95);
      for (let c = was + 1; c <= is; c++) if (c >= 0 && c < COLS) wormBite(c);
      if (stateT > 95 * (COLS + 2)) {
        happyT = 1800;
        tumble();
        // Anything that lands in layers cooks, then the load in hand starts over
        if (piece) queue.unshift(piece);
        piece = null;
        setState("cook");
        resolve();
      }
    }
    grid.forEach((row) => row.forEach((v) => { if (v && v.dy < 0) v.dy = Math.min(0, v.dy + dt * 0.36); }));
    for (let i = steam.length - 1; i >= 0; i--) if ((steam[i].t += dt) > 800) steam.splice(i, 1);
    if (peepT > 0) peepT -= dt;
    if (hintT > 0) hintT -= dt;
    if (happyT > 0) happyT -= dt;
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    updateFx(dt);
  }

  /* ---------- Drawing ---------- */
  function text(str, x, y, o) {
    o = o || {};
    const size = o.size || 8;
    ctx.font = o.font === "logo" ? `${size}px "Chewy", "Comic Sans MS", cursive` : `${size}px "Press Start 2P", monospace`;
    ctx.textAlign = o.align || "center";
    ctx.textBaseline = "middle";
    if (o.outline !== false) {
      ctx.lineJoin = "round";
      ctx.lineWidth = o.ow || 2;
      ctx.strokeStyle = o.outline || INK;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff";
    ctx.fillText(str, x, y);
  }
  function sprite(img, x, y, scale, flipX) {
    const s = scale || 1;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flipX) { ctx.translate(img.width * s, 0); ctx.scale(-1, 1); }
    ctx.drawImage(img, 0, 0, img.width * s, img.height * s);
    ctx.restore();
  }
  const centered = (img, x, y, scale) => sprite(img, x - (img.width * (scale || 1)) / 2, y - (img.height * (scale || 1)) / 2, scale);
  function panel(x, y, w, h) {
    ctx.fillStyle = "rgba(43, 26, 82, .35)";
    ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = "#fff8e4";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, 12) : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }
  function shadow(x, y, rx, alpha) {
    ctx.fillStyle = `rgba(43, 26, 82, ${alpha})`;
    ctx.beginPath(); ctx.ellipse(Math.round(x), y, rx, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
  function sparkles(x, y, rad, now, color) {
    const spin = reduceMotion ? 0 : now / 250;
    ctx.fillStyle = color || "#fff6c2";
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * rad), sy = Math.round(y + Math.sin(a) * rad * 0.8);
      ctx.fillRect(sx - 1, sy - 2, 2, 4); ctx.fillRect(sx - 2, sy - 1, 4, 2);
    }
  }
  function bar(x, y, w, h, k, color, back) {
    ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = back; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color; ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h);
  }
  // The garden corner and the bin never change, so they're painted once and stamped each frame
  const YARD = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const oval = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx; g.fillRect(Math.round(cx - half), y, Math.round(cx + half) - Math.round(cx - half), 1); } };
    let seed = 13;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ["#8fd0f5", "#a2d9f7", "#b7e3f9", "#cdeefb", "#e2f6fb"].forEach((col, i) => r(0, i * 28, W, 29, col));
    // Clouds, hills and a rainbow for Earth Day
    ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"].forEach((col, i) => { for (let a = 0; a <= 300; a++) { const t = (a / 300) * Math.PI; r(Math.round(160 - Math.cos(t) * (150 - i * 5)), Math.round(150 - Math.sin(t) * (118 - i * 5)), 5, 5, col); } });
    [[18, 40], [250, 34], [290, 60], [50, 66]].forEach(([x, y]) => { oval(x + 14, y + 5, 16, 5, "#e6f2fa"); oval(x + 8, y + 2, 8, 6, "#f8fcff"); oval(x + 18, y, 9, 7, "#ffffff"); });
    oval(50, 168, 110, 44, "#a4dc92"); oval(270, 170, 120, 50, "#94d284"); oval(150, 176, 120, 34, "#b4e6a0");
    // Picket fence
    for (let x = -4, i = 0; x < W; x += 14, i++) { const col = ["#fff8e4", "#ffd6ec", "#e2d6ff", "#d6f5e0"][i % 4]; r(x, 142, 11, 34, col); r(x + 1, 140, 9, 2, col); r(x + 3, 138, 5, 2, col); r(x + 9, 141, 2, 35, "rgba(43,26,82,.1)"); }
    r(0, 150, W, 3, "#f0e2d0"); r(0, 166, W, 3, "#f0e2d0");
    r(0, 174, W, 66, "#8ccf6a"); for (let y = 178; y < H; y += 18) r(0, y, W, 9, "#98d876");
    for (let i = 0; i < 150; i++) { const x = Math.floor(rnd() * W), y = 176 + Math.floor(rnd() * 62); r(x, y, 1, 3, i % 2 ? "#6cb84a" : "#b4e890"); r(x + 2, y + 1, 1, 2, "#6cb84a"); }
    // Sunflowers on the left, a "yes please / no thanks" sign on the right
    [[12, 120], [30, 132], [76, 126]].forEach(([x, y]) => { r(x, y, 2, 60, "#4fa64a"); oval(x - 4, y + 30, 5, 3, "#5fb85a"); oval(x + 6, y + 40, 5, 3, "#5fb85a"); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; oval(x + 1 + Math.cos(a) * 7, y + Math.sin(a) * 7, 2.6, 2.6, i % 2 ? "#ffd23f" : "#ffa31a"); } oval(x + 1, y, 5, 5, "#6b3d1e"); r(x - 1, y - 1, 1, 2, "#26150f"); r(x + 3, y - 1, 1, 2, "#26150f"); r(x, y + 2, 3, 1, "#26150f"); });
    // The bin: pallet boards behind and around a dark pile
    const bx = BIN.x, by = BIN.y;
    r(bx - 8, by + BH + 4, BW + 22, 6, "rgba(43,26,82,.25)");
    r(bx - 10, by - 4, BW + 20, BH + 14, "#7d5230"); r(bx - 10, by - 4, BW + 20, 3, "#c98f5e");
    for (let y = by - 1; y < by + BH + 8; y += 21) { r(bx - 10, y, BW + 20, 18, "#b57f4e"); r(bx - 10, y, BW + 20, 2, "#d9a670"); r(bx - 10, y + 16, BW + 20, 2, "#8f5f38"); }
    r(bx - 10, by - 6, 8, BH + 18, "#a06c3e"); r(bx - 10, by - 6, 2, BH + 18, "#d9a670"); r(bx + BW + 2, by - 6, 8, BH + 18, "#a06c3e"); r(bx + BW + 2, by - 6, 2, BH + 18, "#d9a670");
    [by, by + BH / 2, by + BH + 2].forEach((y) => [bx - 7, bx + BW + 5].forEach((x) => { r(x, y, 2, 2, "#e6d6c0"); }));
    r(bx - 2, by - 2, BW + 4, BH + 4, "#2e1c26");
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) r(bx + col * CELL, by + row * CELL, CELL, CELL, (row + col) % 2 ? "#3a2531" : "#422a37");
    r(bx - 10, by + BH + 2, BW + 20, 8, "#b57f4e"); r(bx - 10, by + BH + 2, BW + 20, 2, "#d9a670"); r(bx - 10, by + BH + 9, BW + 20, 1, "#6f452a");
    // Flowers round the bottom
    [[82, 226], [96, 232], [130, 230], [180, 232], [222, 230], [238, 226]].forEach(([x, y], i) => { const col = ["#ff8cc6", "#ffd23f", "#ffffff", "#c9b8f2"][i % 4]; r(x - 2, y, 5, 1, col); r(x, y - 2, 1, 5, col); r(x - 1, y - 1, 3, 3, col); r(x, y, 1, 1, "#ff8a1e"); r(x, y + 3, 1, 4, "#4fa64a"); });
    return c;
  })();

  function drawCell(v, x, y, flash) {
    ctx.drawImage(TILES[v.k][v.n], Math.round(x), Math.round(y));
    if (flash) { ctx.globalAlpha = flash; ctx.fillStyle = "#fff6c2"; ctx.fillRect(Math.round(x) + 1, Math.round(y) + 1, 15, 15); ctx.globalAlpha = 1; }
  }
  function box(x, y, w, h, label) {
    ctx.fillStyle = "rgba(43, 26, 82, .82)";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y + h - 1, w, 1); ctx.fillRect(x, y, 1, h); ctx.fillRect(x + w - 1, y, 1, h);
    if (label) text(label, x + w / 2, y + 8, { size: 6, outline: false, color: "#ffd23f" });
  }
  function drawScene(now) {
    ctx.drawImage(YARD, 0, 0, W, H);
    // Riot and Beyonce watch the bin from the grass
    const hop = (i) => (peepT > 0 && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 80 + i) * 3)) : 0);
    sprite(peepT > 0 ? HEN.riot.wow : HEN.riot.sit, 44, 176 - hop(0), 1, true);
    sprite(peepT > 0 ? HEN.beyonce.wow : HEN.beyonce.sit, 250, 182 - hop(1));
    ctx.save();
    ctx.beginPath(); ctx.rect(BIN.x, BIN.y, BW, BH); ctx.clip();
    const hot = new Set(cooking.concat(sorting).map((q) => q.r * COLS + q.c));
    grid.forEach((row, r) => row.forEach((v, c) => {
      if (!v) return;
      const cooks = hot.has(r * COLS + c), wob = cooks && !reduceMotion ? Math.round(Math.sin(stateT / 30 + c) * 1) : 0;
      drawCell(v, BIN.x + c * CELL + wob, BIN.y + r * CELL + v.dy, cooks ? Math.min(0.85, stateT / 460) : 0);
    }));
    if (piece && (state === "play" || state === "paused" || state === "worm")) {
      // Where it'll land
      settled(piece).forEach((s) => {
        if (s.r < 0) return;
        const x = BIN.x + s.c * CELL, y = BIN.y + s.r * CELL, col = { g: "#8ad46a", b: "#c9955e", t: "#a89ec4", w: "#bfe6ff" }[s.cell.k];
        ctx.globalAlpha = 0.28; ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, 15, 15); ctx.globalAlpha = 0.9;
        ctx.fillStyle = col; [[1, 1, 4, 1], [1, 1, 1, 4], [12, 1, 4, 1], [15, 1, 1, 4], [1, 15, 4, 1], [1, 12, 1, 4], [12, 15, 4, 1], [15, 12, 1, 4]].forEach(([a, b, w, h]) => ctx.fillRect(x + a, y + b, w, h));
        ctx.globalAlpha = 1;
      });
      const slide = state === "play" && fits(piece.cells, piece.cx, piece.cy + 1) && !reduceMotion ? Math.min(CELL - 1, (fallT / fallMs()) * CELL) : 0;
      piece.cells.forEach((q) => drawCell(q.c, BIN.x + (piece.cx + q.x) * CELL, BIN.y + (piece.cy + q.y) * CELL + Math.round(slide * 0.5)));
    }
    if (state === "worm") {
      // Wallace tunnels along the bottom
      const x = BIN.x - 30 + (stateT / 95) * CELL, y = BIN.y + BH - CELL * 2 - 14;
      for (let i = 5; i > 0; i--) { const wx = x - i * 11 + 6, wy = BIN.y + BH - 17 + Math.round(Math.sin(stateT / 60 + i) * 3); ctx.fillStyle = "#e0718f"; ctx.beginPath(); ctx.ellipse(wx, wy, 10, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = i === 3 ? "#ffd0da" : "#ff9eb5"; ctx.beginPath(); ctx.ellipse(wx, wy - 2, 8, 9, 0, 0, Math.PI * 2); ctx.fill(); }
      sprite(WALLACE[Math.floor(stateT / 95) % 2], x - 36, y - 4);
    }
    ctx.restore();
    steam.forEach((p) => { const k = p.t / 800; ctx.globalAlpha = (1 - k) * 0.6; ctx.fillStyle = "#ffffff"; const s = Math.round(4 + k * 7); ctx.fillRect(Math.round(p.x - s / 2 + Math.sin(p.t / 120 + p.x) * 4), Math.round(p.y - k * 34), s, s); ctx.globalAlpha = 1; });
    // Steam over a hot pile
    if (mult() > 1 && !reduceMotion) for (let i = 0; i < mult() * 2; i++) { const t = ((now / 1400 + i * 0.37) % 1), x = BIN.x + ((i * 53) % BW) + Math.sin(now / 300 + i) * 5; ctx.globalAlpha = (1 - t) * 0.45; ctx.fillStyle = "#ffffff"; ctx.fillRect(Math.round(x), Math.round(BIN.y + 10 - t * 26), 5, 5); ctx.globalAlpha = 1; }
    drawSides(now);
  }
  function drawSides(now) {
    // Next load
    box(8, 28, 72, 58, "NEXT");
    const next = queue[queue.length - 1];
    if (next && (playing() || state === "paused")) {
      const w = (Math.max(...next.cells.map((q) => q.x)) + 1) * CELL, h = (Math.max(...next.cells.map((q) => q.y)) + 1) * CELL;
      next.cells.forEach((q) => drawCell(q.c, 44 - w / 2 + q.x * CELL, 62 - h / 2 + q.y * CELL));
    }
    // Thermometer
    box(8, 92, 72, 46, "PILE TEMP");
    const k = (temp - 70) / 90, col = temp >= 150 ? "#ff5a3c" : temp >= 130 ? "#ff8a1e" : temp >= 105 ? "#ffd23f" : "#7cc6ff";
    bar(16, 109, 56, 6, k, col, "#4a3a72");
    [35, 60, 80].forEach((m) => { ctx.fillStyle = "#fff8e4"; ctx.fillRect(16 + Math.round(((m) / 90) * 56), 107, 1, 10); });
    text(`${Math.round(temp)}°F`, 16, 126, { size: 7, align: "left", outline: false });
    text(`x${mult()}`, 72, 126, { size: 8, align: "right", outline: false, color: col });
    // Score box
    box(240, 28, 72, 58, "SCORE");
    text(String(score), 276, 50, { size: score > 99999 ? 8 : 9, outline: false });
    text(`LEVEL ${level}`, 276, 66, { size: 6, outline: false, color: "#7dff9d" });
    text(`COOKED ${stats.cooked}`, 276, 77, { size: 5, outline: false, color: "#ffc2df" });
    // Wallace and his appetite
    const ready = worm >= WORM_FULL;
    box(240, 92, 72, 84, ready ? "HUNGRY!" : "WALLACE");
    if (state !== "worm") sprite(WALLACE[ready || happyT > 0 ? 1 : 0], 248, 106 - (ready && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 130) * 4)) : 0));
    bar(248, 160, 56, 4, worm / WORM_FULL, ready ? (reduceMotion || Math.floor(now / 160) % 2 ? "#ffd23f" : "#ff9eb5") : "#ff9eb5", "#4a3a72");
    text(ready ? (touch ? "TAP ME!" : "SHIFT or click") : hintT > 0 ? "NOT YET!" : "COOK TO FEED", 276, 170, { size: 4, outline: false, color: ready ? "#ffd23f" : "#ffc2df" });
  }

  function drawFx() {
    bits.forEach((p) => {
      ctx.globalAlpha = 1 - p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 1100) * 2);
      ctx.font = '8px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), Math.max(30, p.y - (p.t / 1100) * 16), { size: 8, color: p.color });
    });
    ctx.globalAlpha = 1;
  }
  function drawPaused() {
    ctx.fillStyle = "rgba(43, 26, 82, .55)";
    ctx.fillRect(0, 20, W, H - 20);
    text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: INK, ow: 6 });
    text(touch ? "TAP TO KEEP GOING" : "CLICK OR SPACE TO KEEP GOING", W / 2, H / 2 + 22, { size: 6 });
  }
  function drawHud() {
    ctx.fillStyle = "rgba(43, 26, 82, .94)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 18, W, 2);
    ctx.drawImage(TILES.g[1], 60, 1); ctx.drawImage(TILES.g[0], 77, 1); ctx.drawImage(TILES.g[2], 94, 1);
    text("ON", 121, 10, { size: 5, outline: false });
    ctx.drawImage(TILES.b[0], 130, 1); ctx.drawImage(TILES.b[1], 147, 1); ctx.drawImage(TILES.b[2], 164, 1);
    text("= COMPOST!", 188, 10, { size: 7, align: "left", outline: false, color: "#ffd23f" });
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Compost Stacker", W / 2, 52, { font: "logo", size: 36, color: "#7fd06a", outline: INK, ow: 5 });
    text("Happy Earth Day! Feed the pile.", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    // The rule, drawn out
    const x = 40, y = 90;
    [0, 1, 2].forEach((i) => { ctx.drawImage(TILES.g[i], x + i * CELL, y); ctx.drawImage(TILES.b[i], x + i * CELL, y + CELL); });
    const pop = reduceMotion ? 0.4 : (Math.sin(now / 300) + 1) / 3;
    ctx.globalAlpha = pop; ctx.fillStyle = "#fff6c2"; ctx.fillRect(x, y, CELL * 3, CELL * 2); ctx.globalAlpha = 1;
    text("3 GREENS ON 3 BROWNS", 102, 100, { size: 7, align: "left", color: INK, outline: false });
    text("(or 3 browns on 3 greens)", 102, 113, { size: 6, align: "left", color: "#7d5ad4", outline: false });
    ctx.drawImage(TILES.w[0], 50, 130); text("WATER GOES WITH EITHER", 78, 139, { size: 6, align: "left", color: INK, outline: false });
    ctx.drawImage(TILES.t[0], 50, 149); text("NO PLASTIC! COOK BESIDE IT", 78, 158, { size: 6, align: "left", color: INK, outline: false });
    centered(WALLACE[0], 58, 180, 0.5); text("WALLACE EATS 2 ROWS", 78, 180, { size: 6, align: "left", color: INK, outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    sprite(WALLACE[reduceMotion ? 0 : Math.floor(now / 500) % 2], 246, 178 - (reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 250) * 2))));
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("Bin's full!", W / 2, 58, { font: "logo", size: 32, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`COOKED ${stats.cooked}   SORTED ${stats.sorted}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`HOTTEST ${stats.hot}°F   CHAIN x${Math.max(1, stats.chain)}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(WALLACE[1], 36, 172); sprite(HEN.riot.wow, 240, 182);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(YARD, 0, 0, W, H); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 750 ? "Ready?" : "GO!", W / 2, 106, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    held.l = held.r = held.d = 0;
    pad.querySelectorAll("button").forEach((b) => b.classList.remove("is-down"));
  }
  function pause() {
    if (!playing()) return;
    pausedFrom = state;
    pausedT = stateT;
    setState("paused");
  }
  function resume() { if (state === "paused") { setState(pausedFrom); stateT = pausedT; } }

  const scoresOpen = () => Boolean(window.YvyScores && YvyScores.isOpen());
  pauseBtn.addEventListener("click", () => { pause(); canvas.focus({ preventScroll: true }); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame();
  }
  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);
  const ACT = { l: () => { held.l = 1; held.r = 0; shift(-1); }, r: () => { held.r = 1; held.l = 0; shift(1); }, d: () => { held.d = 1; }, turn, drop, worm: sendWallace };
  pad.querySelectorAll("button").forEach((b) => {
    const a = b.dataset.act;
    b.addEventListener("pointerdown", (e) => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } b.classList.add("is-down"); ACT[a](); });
    ["pointerup", "pointercancel"].forEach((t) => b.addEventListener(t, () => { b.classList.remove("is-down"); if (a in held) held[a] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W, y = ((e.clientY - rect.top) / rect.height) * H;
    if (x > 238 && y > 90 && y < 178) sendWallace();
    else if (x > BIN.x && x < BIN.x + BW) turn();
  });

  const MOVES = { arrowleft: "l", a: "l", arrowright: "r", d: "r", arrowdown: "d", s: "d", arrowup: "turn", w: "turn", " ": "drop", shift: "worm", c: "worm" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) { if (!e.repeat) ACT[MOVES[key]](); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const m = MOVES[e.key.toLowerCase()]; if (m in held) held[m] = 0; });

  /* ---------- Go! ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(50, now - last);
    last = now;
    if (state !== "paused") update(dt);
    draw(now);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  if (!embedded) document.getElementById("start").focus({ preventScroll: true });
})();
