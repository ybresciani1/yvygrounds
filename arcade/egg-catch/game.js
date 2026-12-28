/*
 * 🥚 Egg Catch: a tiny YvyGrounds arcade game.
 * Riot and Beyonce strut along the coop roof and drop eggs. Slide the basket
 * to catch them! Golden eggs are worth extra and mend a crack; rotten eggs
 * are a stinky trap. Three cracked eggs and it's scrambled.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const MAX_CRACKS = 3;
  const BEST_KEY = "yvy-egg-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  const INK = "#2b1a52";
  // Wide-eyed, when an egg hits the grass
  const ouch = (r, x, y) => { r(x, y, 1, 1, INK); r(x + 4, y, 1, 1, INK); r(x + 1, y + 1, 1, 1, INK); r(x + 3, y + 1, 1, 1, INK); r(x + 2, y + 2, 1, 1, INK); r(x + 1, y + 3, 1, 1, INK); r(x + 3, y + 3, 1, 1, INK); r(x, y + 4, 1, 1, INK); r(x + 4, y + 4, 1, 1, INK); };
  const both = (paint) => [0, 1].map((hit) => pix(52, 46, (p) => paint(p, hit)));
  // Polish chickens from the front: the pom-pom covers their eyes (very accurate)
  const hen = (c, glare) => both(({ r, oval, line, tri }, hit) => {
    oval(26, 37, 18, 12, c.mid); oval(26, 37, 13, 11, c.base);
    tri([[9, 28], [5, 45], [19, 45]], c.mid); tri([[43, 28], [47, 45], [33, 45]], c.mid); line(9, 33, 9, 44, 1, c.lace); line(43, 33, 43, 44, 1, c.lace); line(13, 34, 13, 44, 1, c.lace); line(39, 34, 39, 44, 1, c.lace);
    [[20, 32], [26, 34], [32, 32], [17, 37], [23, 39], [29, 39], [35, 37], [20, 43], [26, 44], [32, 43]].forEach(([x, y]) => { r(x - 2, y, 2, 1, c.lace); r(x - 1, y + 1, 3, 1, c.lace); r(x + 1, y, 2, 1, c.lace); });
    oval(26, 25, 9, 8, c.light);
    // Wattles, beak
    oval(23.5, 31, 2.4, 3.4, "#e0263e"); oval(28.5, 31, 2.4, 3.4, "#ff4f5e");
    tri([[21, 24], [31, 24], [26, hit ? 29 : 31]], "#e0902a"); tri([[22, 23], [30, 23], [26, 27]], "#ffc247"); r(24, 24, 1, 1, "#fff0b8"); if (hit) { tri([[22, 28], [30, 28], [26, 33]], "#d9801a"); oval(26, 28, 2.6, 1.6, "#7a2238"); }
    // The hairdo
    [[14, 14, 6], [38, 14, 6], [18, 8, 7], [34, 8, 7], [26, 6, 7], [13, 19, 4], [39, 19, 4]].forEach(([x, y, n]) => oval(x, y, n, n, c.pomD));
    oval(26, 13, 13, 9, c.pom); [[15, 13, 5], [37, 13, 5], [19, 8, 5.6], [33, 8, 5.6], [26, 6, 5.6], [20, 18, 4.4], [32, 18, 4.4], [26, 18, 5]].forEach(([x, y, n]) => oval(x, y, n, n, c.pom));
    [[17, 8], [23, 4], [30, 4], [35, 9], [14, 14], [20, 13], [27, 10], [33, 15], [24, 17], [38, 16]].forEach(([x, y]) => { r(x, y, 3, 1, c.pomL); r(x + 1, y + 1, 1, 1, c.pomL); });
    [[18, 20], [22, 22], [26, 21], [30, 22], [34, 20]].forEach(([x, y]) => tri([[x - 2, y - 3], [x + 3, y - 3], [x, y + 2]], c.pom));
    if (hit) { oval(20, 18, 3.6, 3.6, "#fff6dc"); oval(32, 18, 3.6, 3.6, "#fff6dc"); ouch(r, 18, 16); ouch(r, 30, 16); }
    else if (glare) [[18], [30]].forEach(([x], i) => { r(x, 18, 5, 3, "#fff6dc"); r(x + (i ? 1 : 2), 18, 2, 3, "#1d1018"); r(x - 1, 17, 7, 1, "#1d1018"); r(i ? x - 1 : x + 5, 18, 1, 1, "#1d1018"); });
  });
  const RIOT = { base: "#f2dcb8", light: "#f9ead0", mid: "#e0bd8a", lace: "#c99a62", pom: "#fbeed6", pomD: "#e2c596", pomL: "#e8cfa4" };
  const BEYONCE = { base: "#a8662a", light: "#c98a3e", mid: "#7a4a1c", lace: "#33201a", pom: "#40281c", pomD: "#26150f", pomL: "#c9862e" };

  // Eggs: 14 x 18 (bigger for the golden ones' shine)
  const egg = (o) => pix(14, 18, ({ r, oval, line }) => {
    oval(7, 11, 6.6, 6.6, o.dark); oval(7, 8, 5.4, 7.6, o.dark); oval(6.8, 10.6, 5.8, 5.8, o.base); oval(6.8, 8, 4.7, 6.8, o.base); oval(5.4, 7, 2.6, 4.2, o.light); r(4, 4, 2, 2, "#ffffff"); r(4, 6, 1, 1, "#ffffff");
    (o.spots || []).forEach(([x, y, n]) => oval(x, y, n, n, o.spot));
    if (o.face) { r(4, 10, 1, 2, INK); r(9, 10, 1, 2, INK); r(6, 12, 2, 1, INK); r(2, 12, 2, 1, "#ffb3b8"); r(10, 12, 2, 1, "#ffb3b8"); }
    if (o.yuck) { line(3, 9, 5, 10, 1, "#3f4a1c"); line(9, 10, 11, 9, 1, "#3f4a1c"); r(6, 13, 3, 1, "#3f4a1c"); r(5, 14, 1, 1, "#3f4a1c"); r(9, 14, 1, 1, "#3f4a1c"); }
  });
  const IMG = {
    riot: hen(RIOT, false), beyonce: hen(BEYONCE, true),
    egg: egg({ base: "#fff4de", light: "#fffdf6", dark: "#e0c49a", face: true }),
    golden: egg({ base: "#ffd23f", light: "#fff0a0", dark: "#d99a0e", face: true }),
    rotten: egg({ base: "#b5c46a", light: "#dfe8a8", dark: "#7f8f3e", spot: "#5d6a2c", spots: [[10, 6, 1.4], [4, 15, 1.2], [11, 13, 1]], yuck: true }),
    basket: pix(46, 26, ({ r, oval, line }) => {
      r(2, 3, 42, 5, "#8f5f38"); r(3, 2, 40, 4, "#e0b27a"); r(3, 2, 40, 1, "#f6d6a4"); for (let x = 4; x < 43; x += 5) { r(x, 3, 3, 2, "#c98f5e"); }
      for (let y = 8; y < 24; y++) { const inset = 3 + Math.round((y - 8) * 0.32); r(inset, y, 46 - inset * 2, 1, "#b57f4e"); }
      for (let row = 0; row < 4; row++) for (let x = 5 + row + (row % 2) * 4; x < 40 - row; x += 8) { r(x, 8 + row * 4, 5, 3, "#d9a670"); r(x, 8 + row * 4, 5, 1, "#f0c890"); r(x + 5, 9 + row * 4, 3, 3, "#8f5f38"); }
      r(8, 23, 30, 2, "#7d5230");
      // Gingham cloth and a bow
      for (let x = 6; x < 40; x += 4) { r(x, 7, 4, 4, x % 8 < 4 ? "#ff8cc6" : "#fff0f8"); r(x + 1, 11, 2, 1, x % 8 < 4 ? "#ff8cc6" : "#fff0f8"); }
      oval(18, 14, 4, 3.2, "#ff5aa8"); oval(28, 14, 4, 3.2, "#ff5aa8"); oval(17, 13.4, 2.2, 1.6, "#ff9ccc"); oval(27, 13.4, 2.2, 1.6, "#ff9ccc"); oval(23, 14, 2.4, 2.4, "#ffd23f"); line(22, 16, 19, 21, 2, "#ff5aa8"); line(24, 16, 27, 21, 2, "#ff5aa8");
    }),
    handle: pix(38, 24, ({ oval, g }) => { for (let i = 0; i <= 60; i++) { const a = Math.PI + (i / 60) * Math.PI; oval(19 + Math.cos(a) * 16, 20 + Math.sin(a) * 17, 2, 2, i % 6 < 3 ? "#b57f4e" : "#d9a670"); } g.clearRect(0, 22, 38, 2); }),
    splat: pix(34, 14, ({ oval, r }) => { oval(17, 9, 14, 4, "#e6dcc4"); oval(17, 8.4, 13.4, 3.6, "#fffaf0"); oval(5, 10, 4, 2, "#fffaf0"); oval(29, 8, 3.4, 2, "#fffaf0"); oval(18, 7, 5.4, 3.6, "#e08a1a"); oval(17.6, 6.4, 4.8, 3, "#ffb62e"); r(15, 5, 2, 1, "#ffe27a"); r(16, 7, 1, 1, INK); r(20, 7, 1, 1, INK); }),
    yuck: pix(34, 14, ({ oval, r }) => { oval(17, 9, 14, 4, "#6f7f34"); oval(17, 8.4, 13, 3.4, "#a8b85c"); oval(5, 10, 4, 2, "#a8b85c"); oval(18, 7, 4.6, 3, "#7f8f3e"); r(12, 8, 2, 1, "#5d6a2c"); r(23, 9, 2, 1, "#5d6a2c"); }),
    shell: ["#fff4de", "#ffd23f", "#b5c46a"].map((c) => pix(10, 8, ({ oval, r, tri, g }) => { oval(5, 5, 4.4, 3.6, shadeOf(c)); oval(5, 5, 3.6, 2.8, c); g.clearRect(0, 0, 10, 2); tri([[1, 2], [3, 2], [2, 4]], c); g.clearRect(3, 2, 1, 2); g.clearRect(6, 2, 1, 2); })),
    cloud: pix(54, 22, ({ oval }) => { oval(27, 15, 26, 6, "#e6def8"); oval(17, 11, 10, 7, "#f6f2ff"); oval(31, 9, 12, 8, "#ffffff"); oval(42, 13, 8, 5, "#f6f2ff"); oval(27, 14, 22, 5, "#ffffff"); }),
    puff: pix(12, 10, ({ oval }) => { oval(5, 6, 4.6, 3.6, "#e6e0f2"); oval(7.6, 4.6, 3.8, 3.6, "#ffffff"); oval(4, 5, 3, 2.6, "#ffffff"); }),
  };
  function shadeOf(c) { return { "#fff4de": "#e0c49a", "#ffd23f": "#d99a0e", "#b5c46a": "#7f8f3e" }[c]; }

  /* ---------- Coop layout ---------- */
  const RIDGE_Y = 52;           // the hens' feet are on the roof ridge
  const BASKET_Y = 206;         // top of the basket rim
  const BASKET_HALF = 20;       // basket is 40px wide
  const GROUND_Y = 230;         // eggs crack when they reach this
  const EGG_HALF_H = 9;         // eggs are 14x18, drawn from their center
  const KEY_SPEED = 250;        // px/s with the arrow keys
  const DRAG_SPEED = 560;       // px/s max when following a finger or mouse

  // Each hen keeps mostly to her own end of the roof (the chimney stops them on the right)
  const hens = [
    { name: "Riot", img: IMG.riot, min: 26, max: 190, phase: 0 },
    { name: "Beyonce", img: IMG.beyonce, min: 100, max: 266, phase: 1 },
  ];

  /* ---------- Sound (tiny WebAudio bleeps) ---------- */
  let actx = null;
  let noiseBuf = null;      // one second of noise, reused by every crack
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
    src.start(t, Math.random() * (1 - dur), dur);
  }
  const SFX = {
    cluck: () => { tone(760, 560, 0.05, "square", 0.035); tone(640, 900, 0.07, "square", 0.035, 0.06); },
    plip: () => tone(300, 160, 0.06, "triangle", 0.06),
    catch: (n) => { const f = 520 + Math.min(n, 20) * 22; tone(f, f * 1.5, 0.08, "square", 0.05); },
    gold: () => [660, 880, 1320, 1760].forEach((f, i) => tone(f, 0, 0.1, "square", 0.05, i * 0.06)),
    crack: () => { noise(0.12, 0.3, 2400); tone(240, 90, 0.14, "square", 0.05); },
    splort: () => noise(0.18, 0.16, 600),
    yuck: () => { tone(160, 70, 0.35, "sawtooth", 0.06); noise(0.2, 0.12, 500); },
    go: () => tone(440, 880, 0.2, "square", 0.05),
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
    [0, "Scrambled Rookie"], [100, "Egg Fumbler"], [250, "Basket Case"], [500, "Omelet Ace"],
    [850, "Sunny-Side Star"], [1300, "Yolk Legend"], [2000, "Supreme Egg Whisperer"],
  ];
  const HEADLINES = ["Scrambled!", "Oh, crack!", "Egg-splosion!"];
  let state = "title";          // title, ready, play, paused, over
  let stateT = 0;               // ms spent in the current state
  let score = 0, cracks = 0, streak = 0, elapsed = 0, layT = 0, lastHen = 1;
  let stats, newBest = false, headline = "", quip = "";
  let best = parseInt(store.get(BEST_KEY), 10) || 0;
  let shakeT = 0, gaspT = 0, gaspHen = null;   // whoever just lost an egg
  const basket = { x: W / 2, target: null, bounce: 0, stink: 0 };
  const keys = { left: false, right: false };
  let dragging = false;
  const eggs = [];              // falling eggs
  const pile = [];              // the last few caught eggs, peeking out of the basket
  const bits = [];              // shell, yolk and sparkle particles
  const decals = [];            // splats on the grass
  const popups = [];            // floating "+10" text

  hens.forEach((h, i) => {
    h.x = i ? 220 : 90; h.tx = h.x; h.speed = 40; h.wait = rand(0, 600); h.lay = 0; h.kind = null;
  });

  function setState(s) { state = s; stateT = 0; }

  function startGame() {
    audio();
    score = 0; cracks = 0; streak = 0; elapsed = 0; layT = 700; newBest = false;
    stats = { caught: 0, golden: 0, stinky: 0, dodged: 0, bestStreak: 0 };
    basket.x = W / 2; basket.target = null; basket.bounce = 0; basket.stink = 0;
    eggs.length = pile.length = bits.length = decals.length = popups.length = 0;
    hens.forEach((h) => { h.lay = 0; h.kind = null; });
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("ready");
  }

  function endGame() {
    hens.forEach((h) => { h.lay = 0; h.kind = null; });
    eggs.forEach((e) => burst(e.x, e.y, 6, ["#fff8e4", "#ffffff"], 0.08));
    eggs.length = 0;
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    headline = pick(HEADLINES);
    if (stats.caught === 0) quip = "Riot is filing a complaint.";
    else if (stats.stinky >= 2) quip = "Your basket smells like regret.";
    else if (stats.golden >= 3) quip = "Beyonce says you're solid gold.";
    else if (stats.bestStreak >= 30) quip = "Riot did a happy little strut!";
    else quip = pick(["Beyonce demands a rematch.", "That's breakfast sorted!", "Riot: \"bawk.\" (She's impressed.)"]);
    SFX.end();
    dragging = false;
    setState("over");
    // High scores (arcade/scores.js): after the results panel has had a moment
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "egg-catch", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1400);
    }
  }

  const progress = () => Math.min(1, elapsed / 120000);
  const mult = () => Math.min(4, 1 + Math.floor(streak / 10));
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];

  function eggKind() {
    const goldenOut = eggs.some((e) => e.kind === "golden") || hens.some((h) => h.kind === "golden");
    if (elapsed > 8000 && !goldenOut && Math.random() < 0.07) return "golden";
    if (elapsed > 12000 && Math.random() < lerp(0.06, 0.2, progress())) return "rotten";
    return "egg";
  }

  // A hen squats and wiggles for a moment (so you can see it coming), then the egg drops
  function startLay(h) {
    h.lay = lerp(430, 260, progress());
    h.kind = eggKind();
    SFX.cluck();
  }

  function dropEgg(h) {
    eggs.push({ x: h.x, y: RIDGE_Y + 2, vy: lerp(45, 110, progress()), kind: h.kind, hen: h });
    h.kind = null;
    h.wait = rand(100, 400);
    SFX.plip();
  }

  function popup(text, x, y, color) {
    popups.push({ text, x, y, t: 0, color: color || "#fff" });
  }

  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 650), color: pick(colors), size: pick([1, 2, 2, 3]) });
    }
  }

  function addCrack() {
    cracks++;
    if (!reduceMotion) shakeT = 260;
    if (cracks >= MAX_CRACKS) endGame();
  }

  function catchEgg(e) {
    basket.bounce = 140;
    const y = BASKET_Y - 12;
    if (e.kind === "rotten") {
      stats.stinky++;
      streak = 0;
      basket.stink = 1800;
      SFX.yuck();
      burst(e.x, BASKET_Y, 14, ["#b5c46a", "#7f8f3e", "#5d6a2c"], 0.1);
      popup("EWW! ROTTEN!", e.x, y, "#d8e58a");
      addCrack();
      return;
    }
    streak++;
    stats.caught++;
    stats.bestStreak = Math.max(stats.bestStreak, streak);
    const m = mult();
    pile.push(e.kind);
    if (pile.length > 5) pile.shift();
    if (e.kind === "golden") {
      stats.golden++;
      score += 50 * m;
      SFX.gold();
      burst(e.x, BASKET_Y, 16, ["#ffd23f", "#fff6c2", "#ffffff"], 0.14);
      popup(m > 1 ? `+${50 * m} x${m}` : "+50", e.x, y, "#ffd23f");
      if (cracks > 0) { cracks--; popup("CRACK FIXED!", e.x, y - 12, "#ff8cc6"); }
    } else {
      score += 10 * m;
      SFX.catch(streak);
      burst(e.x, BASKET_Y, 6, ["#ffffff", "#fff8e4", "#ffd23f"], 0.07);
      popup(m > 1 ? `+${10 * m} x${m}` : "+10", e.x, y, m > 1 ? "#ff8cc6" : "#fff");
    }
    if (streak % 10 === 0 && m <= 4) popup(`STREAK x${m}!`, W / 2, 100, "#ff8cc6");
  }

  function landEgg(e) {
    decals.push({ x: e.x, y: GROUND_Y - 2, kind: e.kind, t: 0 });
    if (e.kind === "rotten") {
      stats.dodged++;
      SFX.splort();
      burst(e.x, GROUND_Y - 2, 10, ["#b5c46a", "#7f8f3e"], 0.07);
      popup("PHEW!", e.x, GROUND_Y - 18, "#d8e58a");
      return;
    }
    streak = 0;
    SFX.crack();
    burst(e.x, GROUND_Y - 3, 12, e.kind === "golden" ? ["#ffd23f", "#e09a12", "#ffb62e"] : ["#fff8e4", "#e6cfa6", "#ffb62e"], 0.1);
    popup("BAWK?!", e.hen.x, 84, "#ff8cc6");
    gaspT = 700; gaspHen = e.hen;
    addCrack();
  }

  /* ---------- Update ---------- */
  function updateHens(dt) {
    const p = progress();
    hens.forEach((h) => {
      if (h.lay > 0) {
        h.lay -= dt;
        if (h.lay <= 0) { h.lay = 0; if (state === "play") dropEgg(h); else h.kind = null; }
        return;
      }
      if (h.wait > 0) { h.wait -= dt; return; }
      const d = h.tx - h.x;
      const step = (h.speed * dt) / 1000;
      if (Math.abs(d) <= step) {
        h.x = h.tx;
        h.wait = rand(150, 900);
        h.tx = rand(h.min, h.max);
        h.speed = rand(28, 55) * lerp(1, 1.8, p);
      } else {
        h.x += Math.sign(d) * step;
      }
    });
  }

  function layEggs(dt) {
    layT -= dt;
    if (layT > 0) return;
    const free = hens.filter((h) => h.lay <= 0);
    if (!free.length || eggs.length >= 5) { layT = 200; return; }
    // Take turns, mostly
    let h = free.find((x) => x !== hens[lastHen]) || free[0];
    if (free.length > 1 && Math.random() < 0.25) h = pick(free);
    lastHen = hens.indexOf(h);
    startLay(h);
    // Later on, both hens sometimes lay at once
    const other = hens.find((x) => x !== h && x.lay <= 0);
    if (other && elapsed > 45000 && Math.random() < lerp(0, 0.3, (elapsed - 45000) / 90000)) startLay(other);
    layT = lerp(1500, 560, progress()) * rand(0.85, 1.15);
  }

  function updateBasket(dt) {
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) {
      basket.x += (dir * KEY_SPEED * dt) / 1000;
    } else if (basket.target !== null) {
      const d = basket.target - basket.x;
      const step = (DRAG_SPEED * dt) / 1000;
      basket.x = Math.abs(d) <= step ? basket.target : basket.x + Math.sign(d) * step;
    }
    basket.x = clamp(basket.x, BASKET_HALF + 2, W - BASKET_HALF - 2);
    if (basket.bounce > 0) basket.bounce -= dt;
    if (basket.stink > 0) basket.stink -= dt;
  }

  function updateEggs(dt) {
    const g = lerp(60, 150, progress());
    const rim = BASKET_Y + 3;
    for (let i = eggs.length - 1; i >= 0; i--) {
      const e = eggs[i];
      const before = e.y + EGG_HALF_H;
      e.vy += (g * dt) / 1000;
      e.y += (e.vy * dt) / 1000;
      const bottom = e.y + EGG_HALF_H;
      if (before <= rim && bottom > rim && Math.abs(e.x - basket.x) <= BASKET_HALF + 4) {
        eggs.splice(i, 1);
        catchEgg(e);
      } else if (bottom >= GROUND_Y) {
        eggs.splice(i, 1);
        landEgg(e);
      }
      if (state !== "play") break; // the last crack ended the game
    }
  }

  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT >= 1100) { setState("play"); SFX.go(); }
    if (state === "ready" || state === "play") updateBasket(dt);
    if (state === "play") {
      elapsed += dt;
      layEggs(dt);
      updateEggs(dt);
    }
    updateHens(dt);
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }

    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      b.vy += 0.0005 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = decals.length - 1; i >= 0; i--) if ((decals[i].t += dt) > 1400) decals.splice(i, 1);
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 850) popups.splice(i, 1);
    if (shakeT > 0) shakeT -= dt;
    if (gaspT > 0) gaspT -= dt;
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
      ctx.strokeStyle = o.outline || "#2b1a52";
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = o.color || "#fff";
    ctx.fillText(str, x, y);
  }

  function sprite(img, x, y, scale) {
    ctx.drawImage(img, Math.round(x), Math.round(y), img.width * scale, img.height * scale);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = "rgba(43, 26, 82, .35)";
    ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = "#fff8e4";
    ctx.strokeStyle = "#2b1a52";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, 12) : ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.stroke();
  }

  // The sky + yard and the coop roof never change, so they're painted once into
  // their own layers; each frame just stamps them down with the clouds in between.
  function layer(paint) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
    paint(R, O);
    return c;
  }
  const SKY = layer((R, O) => {
    ["#bfaef0", "#c9b8f2", "#d4c0f2", "#e0c8f0", "#ecceee", "#f6d2ec", "#ffd6ec"].forEach((c, i) => R(0, i * 28, W, 29, c));
    // Kawaii sun, with rays
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; for (let n = 18; n < (i % 2 ? 21 : 23); n++) R(42 + Math.cos(a) * n, 112 + Math.sin(a) * n, 2, 2, "#ffc247"); }
    O(42, 112, 16, 16, "#ffb62e"); O(42, 112, 14.4, 14.4, "#ffd23f"); O(37, 106, 5, 3, "#ffe98a"); R(36, 109, 2, 4, INK); R(47, 109, 2, 4, INK); R(36, 109, 1, 1, "#fff"); R(47, 109, 1, 1, "#fff"); R(40, 115, 5, 1, INK); R(39, 114, 1, 1, INK); R(45, 114, 1, 1, INK); R(32, 114, 3, 2, "#ff8cc6"); R(50, 114, 3, 2, "#ff8cc6");
    // Hills, trees and a red barn
    O(70, 196, 112, 34, "#b9e6a6"); O(260, 198, 124, 38, "#a4dc92"); O(160, 200, 80, 24, "#c6eeb4");
    [[14, 168, 14], [116, 172, 12], [140, 176, 9], [222, 168, 13], [306, 164, 15]].forEach(([x, y, s]) => { R(x - 1, y, 3, 14, "#8a5a38"); O(x, y - 4, s, s * 0.9, "#7fc08a"); O(x - 3, y - 7, s * 0.55, s * 0.45, "#9ad49a"); });
    R(258, 152, 30, 26, "#e8604f"); for (let y = 156; y < 178; y += 5) R(258, y, 30, 1, "#c9483a"); for (let i = 0; i < 12; i++) R(254 + i, 152 - i, 38 - i * 2, 1, i % 4 ? "#7a66c4" : "#9a86e0"); R(267, 162, 12, 16, "#fff0e0"); R(269, 164, 8, 14, "#8f3a30"); R(271, 144, 4, 4, "#fff6c2");
    // Picket fence, a pastel for every board
    R(0, 180, W, 4, "#f2e6d0"); R(0, 183, W, 1, "#c9b8a8"); R(0, 190, W, 4, "#f2e6d0"); R(0, 193, W, 1, "#c9b8a8");
    for (let x = -4, i = 0; x < W; x += 14, i++) { const c = ["#fff8e4", "#ffd6ec", "#fff8e4", "#e2d6ff", "#fff8e4", "#d6f0ff"][i % 6]; R(x, 174, 11, 28, c); R(x + 1, 172, 9, 2, c); R(x + 2, 170, 7, 2, c); R(x + 4, 168, 3, 2, c); R(x, 174, 2, 28, "rgba(255,255,255,.7)"); R(x + 9, 173, 2, 29, "rgba(125,90,212,.18)"); }
    // Lawn, tufts, flowers
    R(0, 197, W, H - 197, "#8fd16a"); R(0, 197, W, 2, "#6cb84a"); for (let y = 206; y < H; y += 14) R(0, y, W, 7, "#98d876");
    for (let i = 0; i < 90; i++) { const x = (i * 97) % W, y = 201 + ((i * 53) % (H - 206)); R(x, y, 1, 3, "#6cb84a"); R(x + 2, y - 1, 1, 4, "#6cb84a"); R(x + 4, y + 1, 1, 2, "#b4e890"); }
    [[22, 214, "#ff8cc6"], [78, 222, "#ffd23f"], [132, 210, "#ffffff"], [186, 220, "#ff8cc6"], [238, 212, "#c9b8f2"], [296, 220, "#ffd23f"]].forEach(([x, y, c]) => { R(x - 2, y, 5, 1, c); R(x, y - 2, 1, 5, c); R(x - 1, y - 1, 3, 3, c); R(x, y, 1, 1, "#ff8a1e"); R(x, y + 3, 1, 3, "#4fa64a"); });
  });
  const ROOF = layer((R, O) => {
    // Brick chimney at the right end (the hens turn around before it)
    R(282, 26, 22, 30, "#c8604a"); R(282, 26, 3, 30, "#e0806a"); R(300, 26, 4, 30, "#a84a38");
    for (let y = 30, row = 0; y < 56; y += 5, row++) { R(282, y, 22, 1, "#8f3d2e"); for (let x = 282 + (row % 2) * 4; x < 304; x += 8) R(x, y - 4, 1, 4, "#8f3d2e"); }
    R(278, 21, 30, 5, "#6f6592"); R(278, 21, 30, 1, "#a89ec4");
    [[289, 36], [294, 36]].forEach(([x, y]) => R(x, y, 3, 2, "#ff8cc6")); R(288, 38, 10, 2, "#ff8cc6"); R(289, 40, 8, 1, "#ff8cc6"); R(291, 41, 4, 1, "#ff8cc6"); R(292, 42, 2, 1, "#ff8cc6"); R(289, 37, 1, 1, "#ffe0f0");
    // A weather vane at the left end
    R(12, 24, 2, 28, "#6f6592"); R(4, 30, 18, 2, "#6f6592"); R(20, 28, 2, 6, "#6f6592"); O(12, 22, 5, 3.4, "#ffd23f"); R(16, 18, 3, 4, "#ffd23f"); R(19, 20, 2, 1, "#ff8a1e"); R(6, 18, 3, 4, "#e0a012"); R(16, 16, 2, 2, "#e8352e");
    // Ridge cap and scalloped shingles
    R(0, RIDGE_Y - 1, W, 4, "#a8324d"); R(0, RIDGE_Y - 1, W, 1, "#d9607a");
    for (let row = 0; row < 3; row++) {
      const y = RIDGE_Y + 3 + row * 6;
      R(0, y, W, 6, "#a8324d");
      for (let i = 0, x = -10 + (row % 2) * 6; x < W; i++, x += 12) { const c = (i + row) % 2 ? "#e85d75" : "#f07a8e"; R(x, y, 11, 4, c); O(x + 5.5, y + 3, 5.5, 2.6, c); R(x + 1, y, 9, 1, "#ff9aac"); }
    }
    // Gingerbread eave trim
    const ey = RIDGE_Y + 21;
    R(0, ey, W, 4, "#fff8e4"); R(0, ey, W, 1, "#ffffff");
    for (let x = 0; x < W; x += 10) { O(x + 5, ey + 4, 5, 4, "#fff8e4"); O(x + 5, ey + 4, 1.6, 1.6, ["#ff8cc6", "#c9b8f2", "#7cc6ff"][(x / 10) % 3]); }
    R(0, ey + 2, W, 1, "#d9c8f0");
  });

  function drawBackground(now) {
    ctx.drawImage(SKY, 0, 0, W, H);
    // Drifting pixel clouds
    const drift = reduceMotion ? 0 : now / 120;
    [[60, 104], [190, 96], [250, 138]].forEach(([cx, cy], i) => {
      const x = ((cx + drift * (0.6 + i * 0.2)) % (W + 60)) - 56;
      sprite(IMG.cloud, x, cy - 8, 1);
    });
    // Chimney smoke puffs
    for (let i = 0; i < 3; i++) {
      const t = reduceMotion ? i / 3 : ((now / 1600) + i / 3) % 1;
      ctx.globalAlpha = 0.85 * (1 - t);
      const s = 0.6 + t * 0.7;
      ctx.drawImage(IMG.puff, Math.round(293 + t * 12 - 6 * s), Math.round(20 - t * 18 - 5 * s), 12 * s, 10 * s);
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(ROOF, 0, 0, W, H);
  }

  // Twinkly plus-shaped sparkles around a point
  function sparkles(x, y, r, now, color) {
    const spin = reduceMotion ? 0 : now / 250;
    ctx.fillStyle = color || "#fff6c2";
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * r), sy = Math.round(y + Math.sin(a) * r * 0.8);
      ctx.fillRect(sx - 1, sy - 2, 2, 4); ctx.fillRect(sx - 2, sy - 1, 4, 2);
    }
  }

  function stinkLines(x, y, now) {
    ctx.fillStyle = "#7f8f3e";
    for (let i = 0; i < 3; i++) {
      const t = reduceMotion ? 0 : now / 160 + i * 2;
      for (let j = 0; j < 3; j++) ctx.fillRect(Math.round(x - 5 + i * 5 + Math.sin(t + j) * 1.5), y - j * 3, 1, 2);
    }
  }

  function drawHen(h, now) {
    const laying = h.lay > 0;
    const walking = !laying && h.wait <= 0 && h.x !== h.tx;
    const step = walking && !reduceMotion ? Math.floor(now / 140 + h.phase) % 2 : 0;
    const wiggle = laying && !reduceMotion ? (Math.floor(now / 50) % 2 ? 1 : -1) : 0;
    const gasp = gaspT > 0 && gaspHen === h ? 1 : 0;
    const top = RIDGE_Y - 32 + (laying ? 3 : 0) - step;
    const cx = Math.round(h.x);
    ctx.fillStyle = "#ffb62e";
    if (!laying) { [[-6 + step, 1], [4 - step, 1]].forEach(([dx]) => { ctx.fillRect(cx + dx, RIDGE_Y - 4, 2, 4); ctx.fillRect(cx + dx - 2, RIDGE_Y - 1, 6, 1); }); }
    const squash = laying ? 0.92 : 1, w = 52 * (2 / 3), hh = 46 * (2 / 3);
    ctx.drawImage(h.img[gasp], cx - w / 2 + wiggle, top + hh * (1 - squash), w, hh * squash);
    if (laying) {
      text("!", cx + 22, top + 14, { size: 8, color: "#ff5a3c" });
      if (h.kind === "golden") sparkles(cx, top + 16, 20, now);
      else if (h.kind === "rotten") stinkLines(cx, top + 2, now);
    }
  }

  function drawEgg(e, now) {
    const img = IMG[e.kind];
    const tilt = reduceMotion ? 0 : Math.sin(now / 160 + e.hen.phase * 2) * 0.16;
    ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y)); ctx.rotate(tilt); ctx.drawImage(img, -7, -EGG_HALF_H); ctx.restore();
    if (e.kind === "golden") sparkles(e.x, e.y, 13, now);
    else if (e.kind === "rotten") stinkLines(e.x, e.y - 12, now);
  }

  function drawBasket(now) {
    const bx = Math.round(basket.x);
    const top = BASKET_Y + (basket.bounce > 0 ? 2 : 0);
    ctx.fillStyle = "rgba(43, 26, 82, .25)"; ctx.beginPath(); ctx.ellipse(bx, GROUND_Y + 1, 20, 4, 0, 0, Math.PI * 2); ctx.fill();
    sprite(IMG.handle, bx - 19, top - 17, 1);
    // Caught eggs peeking over the rim
    [-11, 9, -2, 4, -7].forEach((dx, i) => { if (pile[i]) ctx.drawImage(IMG[pile[i]], bx + dx - 5, top - 9 + (i % 2), 9.333, 12); });
    sprite(IMG.basket, bx - 23, top - 1, 1);
    if (basket.stink > 0) stinkLines(bx, top - 4, now);
  }

  function drawDecal(d, now) {
    ctx.globalAlpha = Math.max(0, 1 - d.t / 1400);
    const x = Math.round(d.x), y = d.y;
    if (d.kind === "rotten") { sprite(IMG.yuck, x - 17, y - 8, 1); stinkLines(x, y - 8, now); }
    else { sprite(IMG.splat, x - 17, y - 8, 1); const sh = IMG.shell[d.kind === "golden" ? 1 : 0]; sprite(sh, x - 18, y - 8, 1); ctx.save(); ctx.translate(x + 14, y - 5); ctx.rotate(0.7); ctx.drawImage(sh, -5, -4); ctx.restore(); }
    ctx.globalAlpha = 1;
  }

  function drawHud() {
    ctx.fillStyle = "rgba(43, 26, 82, .88)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#ffa31a";
    ctx.fillRect(0, 18, W, 2);
    text(`SCORE ${String(score).padStart(4, "0")}`, 6, 10, { align: "left", outline: false });
    if (mult() > 1) text(`x${mult()} STREAK`, W / 2 + 14, 10, { size: 6, outline: false, color: "#ff8cc6" });
    // One egg per life; cracked ones go dim with a zigzag
    for (let i = 0; i < MAX_CRACKS; i++) {
      const x = W - 42 + i * 12, y = 5;
      const cracked = i >= MAX_CRACKS - cracks;
      ctx.globalAlpha = cracked ? 0.5 : 1;
      ctx.drawImage(IMG.egg, x, y - 1, 9.333, 12);
      ctx.globalAlpha = 1;
      if (cracked) {
        ctx.fillStyle = "#ff4d6d";
        [[4, 0], [3, 1], [4, 2], [5, 3], [4, 4], [3, 5], [4, 6], [5, 7]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 1, 1));
      }
    }
  }

  function drawTitle() {
    panel(26, 70, 268, 164);
    text("Egg Catch", W / 2, 95, { font: "logo", size: 30, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
    text("Riot & Beyonce are laying!", W / 2, 115, { size: 6, color: "#7d5ad4", outline: false });
    if (best) text(`BEST ${best}`, 284, 80, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const rows = [
      [IMG.egg, "EGG", "+10", "#2b1a52"],
      [IMG.golden, "GOLD EGG, FIXES A CRACK", "+50", "#c98a00"],
      [IMG.rotten, "ROTTEN EGG", "DODGE!", "#e8352e"],
    ];
    rows.forEach(([img, label, pts, color], i) => {
      const y = 121 + i * 21;
      sprite(img, 44, y, 1);
      text(label, 66, y + 10, { size: 6, align: "left", color: "#2b1a52", outline: false });
      text(pts, 278, y + 10, { size: 6, align: "right", color, outline: false });
    });
    text("Miss 3 eggs and it's scrambled!", W / 2, 191, { size: 6, color: "#e8352e", outline: false });
  }

  function drawOver(now) {
    panel(30, 70, 260, 164);
    text(headline, W / 2, 96, { font: "logo", size: 26, color: "#ffa31a", outline: "#2b1a52", ow: 5 });
    text(`SCORE ${score}`, W / 2, 116, { size: 10, color: "#2b1a52", outline: false });
    if (newBest) {
      if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 128, { size: 7, color: "#ff5a3c", outline: false });
    } else {
      text(`BEST ${best}`, W / 2, 128, { size: 7, color: "#7d5ad4", outline: false });
    }
    text(`CAUGHT ${stats.caught}  GOLD ${stats.golden}  STREAK ${stats.bestStreak}`, W / 2, 139, { size: 6, color: "#2b1a52", outline: false });
    text(`ROTTEN EGGS DODGED ${stats.dodged}  CAUGHT ${stats.stinky}`, W / 2, 151, { size: 5, color: stats.stinky ? "#e8352e" : "#2b1a52", outline: false });
    text(quip, W / 2, 164, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 180, { size: 7, color: "#ff5a3c", outline: false });
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (shakeT > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-2, 2)));

    drawBackground(now);
    hens.forEach((h) => drawHen(h, now));
    decals.forEach((d) => drawDecal(d, now));
    if (state !== "title") drawBasket(now);
    eggs.forEach((e) => drawEgg(e, now));
    bits.forEach((b) => {
      ctx.globalAlpha = 1 - b.life / b.max;
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 850) * 2);
      ctx.font = '7px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), p.y - (p.t / 850) * 16, { size: 7, color: p.color });
    });
    ctx.globalAlpha = 1;

    if (state === "title") { drawTitle(); return; }
    drawHud();
    if (state === "ready") {
      hens.forEach((h) => text(h.name.toUpperCase(), h.x, 86, { size: 5, color: "#fff8e4" }));
      text(stateT < 750 ? "READY?" : "GO!", W / 2, H / 2 + 6, { font: "logo", size: 44, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 20, W, H - 20);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      text("CLICK OR SPACE TO KEEP CATCHING", W / 2, H / 2 + 22, { size: 6 });
    } else if (state === "over") {
      drawOver(now);
    }
  }

  /* ---------- Input ---------- */
  function pause() {
    if (state === "play" || state === "ready") setState("paused");
    keys.left = keys.right = false;
    dragging = false;
  }
  function resume() { setState("play"); }

  const scoresOpen = () => Boolean(window.YvyScores && YvyScores.isOpen());
  function primary() {
    if (scoresOpen()) return;
    if (state === "title") startGame();
    else if (state === "over" && stateT > 900) startGame();
    else if (state === "paused") resume();
  }

  const steering = () => state === "play" || state === "ready";
  function aimAt(e) {
    const rect = canvas.getBoundingClientRect();
    basket.target = ((e.clientX - rect.left) / rect.width) * W;
  }

  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (!steering()) { primary(); return; }
    dragging = true;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    aimAt(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (steering() && (dragging || e.pointerType === "mouse")) aimAt(e);
  });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointercancel", () => { dragging = false; });

  window.addEventListener("keydown", (e) => {
    if (scoresOpen()) return; // typing initials
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (key === "arrowleft" || key === "a") { keys.left = true; basket.target = null; }
    else if (key === "arrowright" || key === "d") { keys.right = true; basket.target = null; }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (state === "play" || state === "ready") pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.left = false;
    else if (key === "arrowright" || key === "d") keys.right = false;
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  window.addEventListener("blur", pause);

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
