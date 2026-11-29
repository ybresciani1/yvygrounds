/*
 * 🥞 Bojjii's Pancake Catch: a tiny YvyGrounds arcade game for the holidays.
 * Pancakes flip off the pan. Bojjii runs and jumps for the tiny ones: the
 * higher the catch, the more points. The big chocolate chip ones are people
 * food. Anything that lands on the floor is a race with Peaches, and once
 * she's eaten five, it's over.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const MAX_STOLEN = 5;
  const BEST_KEY = "yvy-pancake-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const padMove = document.getElementById("padMove");
  const padJump = document.getElementById("padJump");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touch = window.matchMedia("(pointer: coarse)").matches;   // show the on-screen buttons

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

  /* ---------- Bojjii: golden-ginger and fluffy, dark ear tips and muzzle, cream chest, holiday socks ---------- */
  const FUR = "#d9934a", FUR_D = "#b8763a", FUR_L = "#ecb873", DARK = "#5a3a26", CREAM = "#f6e6cc", INK = "#2b1a52";
  const FEET = { x: 27, y: 59 };   // where his paws are inside the 60x60 sprite

  function bojjii(o) {
    return pix(60, 60, ({ r, oval, line, tri }) => {
      // Fluffy brown tail
      const ty = o.wag ? -3 : 0;
      [[9, 40, 4], [6, 36 + ty / 2, 4.5], [5, 31 + ty, 4.5], [6, 27 + ty, 3.5], [8, 24 + ty, 2.2]].forEach(([x, y, s], i) => oval(x, y, s, s, i < 4 ? "#9a6234" : "#c98a52"));
      oval(5, 32 + ty, 2, 3, "#b87a44");
      // Legs: [hip x, hip y, paw x, paw y, far?]
      const poses = {
        stand: [[17, 46, 17, 57, 1], [29, 46, 29, 57, 1], [13, 46, 13, 57, 0], [34, 46, 34, 57, 0]],
        runA: [[17, 46, 22, 56, 1], [29, 46, 25, 56, 1], [13, 46, 7, 55, 0], [34, 46, 40, 55, 0]],
        runB: [[17, 46, 11, 55, 1], [29, 46, 36, 55, 1], [13, 46, 17, 57, 0], [34, 46, 30, 57, 0]],
        jump: [[17, 46, 9, 53, 1], [29, 45, 37, 49, 1], [13, 46, 5, 54, 0], [34, 45, 42, 47, 0]],
      };
      const leg = ([hx, hy, px, py, far]) => {
        line(hx, hy, px, py, 5, far ? FUR_D : FUR);
        // Plaid holiday sock: white cuff, red knit, a green stitch
        const sx = Math.round(px - 2.5), sy = py - 5;
        r(sx, sy, 5, 2, far ? "#e2d8e8" : "#ffffff");
        r(sx, sy + 2, 5, 3, far ? "#b02a34" : "#e8423f");
        r(sx + 1, sy + 2, 1, 3, "#2f8f4e"); r(sx + 3, sy + 2, 1, 3, "#ffd23f");
        r(sx, sy + 5, 6, 2, far ? "#e2d8e8" : "#ffffff");
      };
      const legs = poses[o.legs || "stand"];
      legs.filter((l) => l[4]).forEach(leg);
      // Body
      oval(23, 41, 15, 8.5, FUR);
      oval(23, 45, 12, 4, FUR_D);
      oval(23, 41, 14, 6, FUR);
      oval(19, 36, 9, 2.4, FUR_L);
      [[14, 41], [19, 43], [24, 40], [17, 39]].forEach(([x, y]) => r(x, y, 2, 1, FUR_D));
      legs.filter((l) => !l[4]).forEach(leg);
      // Cream chest fluff
      oval(36, 42, 6.5, 8, CREAM);
      [[31, 46], [35, 49], [39, 47]].forEach(([x, y]) => r(x, y, 2, 2, CREAM));
      r(34, 44, 1, 3, "#dcc6a2"); r(38, 43, 1, 3, "#dcc6a2");
      // Ears: big, pointy, dark at the tips
      const ear = o.legs === "jump" ? 2 : 0;
      tri([[24, 24], [21 - ear, 8 + ear], [36, 16]], DARK);
      tri([[25, 25], [25 - ear / 2, 15 + ear], [36, 18]], FUR);
      tri([[52, 24], [55 + ear, 8 + ear], [40, 16]], DARK);
      tri([[51, 25], [51 + ear / 2, 15 + ear], [40, 18]], FUR);
      r(25 - ear, 15 + ear, 3, 4, "#b87a5e"); r(48 + ear, 15 + ear, 3, 4, "#b87a5e");
      // Cheek fluff, head
      oval(26, 29, 4, 6, FUR_L); oval(50, 29, 4, 6, FUR_L);
      r(23, 33, 2, 3, CREAM); r(51, 33, 2, 3, CREAM);
      oval(38, 25, 13, 10.5, FUR);
      oval(38, 18.5, 8, 3, FUR_L);
      r(37, 16, 2, 5, FUR_D);
      oval(31, 33, 4, 3, CREAM); oval(45, 33, 4, 3, CREAM);
      // Black collar and his taco tag
      r(31, 36, 14, 2, "#2c2430"); r(37, 38, 3, 3, "#ffd23f"); r(38, 39, 1, 1, "#5fae4a");
      // Dark muzzle
      oval(38, 29.5, 7.5, 5.5, "#7a5038");
      oval(38, 27.5, 5, 4, "#69432f");
      // Eyes
      const eyes = o.eyes || "open";
      [[31], [43]].forEach(([x]) => {
        if (eyes === "happy") { r(x, 23, 1, 1, INK); r(x + 1, 22, 2, 1, INK); r(x + 3, 23, 1, 1, INK); return; }
        if (eyes === "shut") { r(x, 23, 4, 1, INK); return; }
        r(x, 21, 4, 4, "#3a2016"); r(x, 21, 4, 1, "#1d1018"); r(x + 1, 24, 2, 1, "#7a4a2a");
        r(x + 2, 21, 1, 1, "#ffffff"); r(x + 2, 22, 1, 1, "#ffffff"); r(x, 20, 4, 1, "#b8763a"); r(x + 1, 20, 2, 1, "#1d1018");
      });
      r(31, 17, 2, 1, DARK); r(44, 17, 2, 1, DARK);
      oval(29, 27, 2, 1.2, "#f0a07a"); oval(48, 27, 2, 1.2, "#f0a07a");
      // Mouth
      if (o.mouth === "open") {
        oval(38, 32.5, 5.5, 4.6, "#3a1a22");
        oval(38, 34.5, 3.4, 2.8, "#ff8aa4");
        r(35, 29, 1, 1, "#fff"); r(40, 29, 1, 1, "#fff");
      } else if (o.mouth === "yuck") {
        r(35, 32, 2, 1, "#2b1418"); r(37, 33, 3, 1, "#2b1418"); r(40, 32, 2, 1, "#2b1418");
        r(39, 34, 3, 4, "#8fc26a");
      } else {
        r(34, 32, 1, 1, "#2b1418"); r(35, 33, 3, 1, "#2b1418"); r(39, 33, 3, 1, "#2b1418"); r(42, 32, 1, 1, "#2b1418"); r(38, 31, 1, 2, "#2b1418");
        r(36, 34, 4, 3, "#ff8aa4"); r(38, 34, 1, 2, "#e0607e");
      }
      // Nose
      oval(38, 26, 3.5, 2.4, "#1d1418"); r(36, 25, 2, 1, "#6a5a66");
      // Reindeer antlers on a mustard headband (he wears them well)
      if (o.antlers) {
        [[30, -1], [46, 1]].forEach(([x, d]) => {
          line(x, 15, x + d * 4, 3, 2, "#6b3f24"); line(x + d * 2, 9, x + d * 7, 7, 2, "#6b3f24"); line(x + d * 3, 6, x - d, 3, 2, "#6b3f24");
        });
        for (let x = 27; x <= 49; x++) { const y = Math.round(15.5 - Math.sqrt(Math.max(0, 1 - ((x - 38) / 12) ** 2)) * 3); r(x, y, 1, 3, "#e0a526"); r(x, y + 2, 1, 1, "#fff8e4"); }
      }
    });
  }

  const BOJ = {};
  [false, true].forEach((antlers) => {
    const set = (name, o) => { BOJ[name + (antlers ? "+" : "")] = bojjii(Object.assign({ antlers }, o)); };
    set("stand", {}); set("wag", { wag: true }); set("blink", { eyes: "shut" });
    set("runA", { legs: "runA", wag: true }); set("runB", { legs: "runB" });
    set("jump", { legs: "jump", mouth: "open", wag: true });
    set("beg", { mouth: "open" });
    set("chomp", { eyes: "happy", wag: true }); set("chompJump", { eyes: "happy", legs: "jump", wag: true });
    set("yuck", { eyes: "shut", mouth: "yuck" });
  });

  /* ---------- Peaches: a little apricot Pomeranian with a holiday bow ---------- */
  function peaches(o) {
    return pix(36, 34, ({ r, oval, line, tri }) => {
      const O = "#f2a95e", L = "#ffd9a8", D = "#d8873c", C = "#fff0dc";
      // Big plume tail curled over her back
      oval(8, 14, 6, 6.5, L); oval(7, 12, 4, 4, C); oval(10, 18, 4, 4, O);
      // Legs
      const l = o.step ? [[10, -2], [15, 2], [20, -2], [24, 2]] : [[11, 0], [14, 0], [21, 0], [24, 0]];
      l.forEach(([x, d], i) => { line(x, 26, x + d, 31, 3, i % 2 ? D : O); r(x + d - 1, 31, 4, 2, C); });
      // Fluffy body
      oval(16, 22, 10.5, 7, O);
      oval(14, 18, 7, 2, L);
      oval(22, 23, 5.5, 6.5, C);
      [[8, 25], [13, 27], [18, 27]].forEach(([x, y]) => r(x, y, 2, 2, D));
      // Pointy ears and foxy face
      tri([[17, 10], [17, 2], [23, 7]], O); tri([[25, 7], [31, 2], [31, 10]], O);
      r(18, 5, 1, 3, "#ffb0a0"); r(29, 5, 1, 3, "#ffb0a0");
      oval(24, 13, 9, 8, O);
      oval(17, 16, 3, 4, L); oval(31, 16, 3, 4, L);
      oval(24, 17, 5, 4, C);
      oval(24, 8, 5, 2, L);
      if (o.eyes === "happy") [[19, 0], [26, 0]].forEach(([x]) => { r(x, 13, 1, 1, INK); r(x + 1, 12, 1, 1, INK); r(x + 2, 13, 1, 1, INK); });
      else [[19, 0], [26, 0]].forEach(([x]) => { r(x, 11, 3, 4, "#2b1418"); r(x + 1, 11, 1, 1, "#fff"); r(x + 2, 13, 1, 1, "#8a5a48"); });
      r(17, 15, 2, 1, "#ff9a8a"); r(29, 15, 2, 1, "#ff9a8a");
      r(23, 15, 3, 2, "#1d1418");
      if (o.mouth) { r(22, 18, 5, 3, "#3a1a22"); r(23, 19, 3, 2, "#ff8aa4"); }
      else { r(22, 18, 1, 1, "#2b1418"); r(23, 19, 1, 1, "#2b1418"); r(24, 18, 1, 1, "#2b1418"); r(25, 19, 1, 1, "#2b1418"); r(26, 18, 1, 1, "#2b1418"); }
      // Red holiday bow between her ears
      tri([[24, 5], [18, 2], [19, 8]], "#e8423f"); tri([[24, 5], [30, 2], [29, 8]], "#e8423f");
      r(23, 4, 3, 3, "#ffd23f");
    });
  }
  const PEA = {
    sit: peaches({}), step: peaches({ step: true }), stepO: peaches({ step: true, mouth: true }),
    open: peaches({ mouth: true }), happy: peaches({ eyes: "happy", mouth: true }),
  };

  /* ---------- Pancakes ---------- */
  // Six frames of a flip: the pancake squashes to its edge and back
  const flip = (size, paintTop) => [1, 0.75, 0.4, 0.14, 0.4, 0.75].map((f, n) => pix(size * 2 + 4, size * 2 + 4, (p) => {
    const c = size + 2, ry = Math.max(1.5, size * 0.62 * f);
    p.oval(c, c + 1.5, size, ry, "#a8642c");
    p.oval(c, c, size, ry, "#f3cf8a");
    p.oval(c, c, size - 1, Math.max(1, ry - 1), n > 2 ? "#e0a356" : "#d88f3e");
    if (f > 0.3) paintTop(p, c, f, n);
  }));
  const CAKE = {
    tiny: flip(6, (p, c, f) => { p.oval(c - 1, c - f, 2.5, Math.max(0.6, 1.2 * f), "#efb868"); }),
    choco: flip(13, (p, c, f) => {
      p.oval(c, c, 11, Math.max(1, 7 * f - 1), "#b87333");
      [[-7, -1], [-3, -4], [2, 0], [6, -3], [-2, 3], [7, 2], [-6, 4], [3, 4], [0, -6]].forEach(([x, y]) => p.r(Math.round(c + x), Math.round(c + y * f * 0.8), 2, f > 0.6 ? 2 : 1, "#3a1f14"));
    }),
    // A star-shaped holiday pancake
    star: [0, 1].map((n) => pix(24, 24, ({ g, r }) => {
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        const dx = x - 11.5, dy = y - 11.5, a = Math.atan2(dy, dx) + Math.PI / 2 + n * 0.3, d = Math.hypot(dx, dy);
        const k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2;      // 1 at a point, 0 in a notch
        const edge = 5.2 + 6 * k;
        if (d < edge) { g.fillStyle = d > edge - 1.4 ? "#e09a12" : "#ffd23f"; g.fillRect(x, y, 1, 1); }
      }
      [[9, 8, "#ff5a6e"], [14, 10, "#5fc26a"], [11, 14, "#ffffff"], [8, 12, "#7cc6ff"], [14, 15, "#ff8cc6"]].forEach(([x, y, c]) => r(x, y, 2, 1, c));
      r(8, 6, 2, 1, "#fff6c2");
    })),
  };
  const ANTLERS = pix(26, 20, ({ r, line }) => {
    [[8, -1], [18, 1]].forEach(([x, d]) => { line(x, 14, x + d * 4, 3, 2, "#6b3f24"); line(x + d * 2, 9, x + d * 6, 7, 2, "#6b3f24"); line(x + d * 3, 6, x - d, 3, 2, "#6b3f24"); });
    for (let x = 2; x < 24; x++) { const y = Math.round(16 - Math.sqrt(Math.max(0, 1 - ((x - 13) / 12) ** 2)) * 4); r(x, y, 1, 3, "#e0a526"); r(x, y + 2, 1, 1, "#fff8e4"); }
  });
  const ICON = pix(11, 9, ({ oval }) => { oval(5.5, 5, 5, 3.4, "#a8642c"); oval(5.5, 4.2, 5, 3.2, "#f3cf8a"); oval(5.5, 4.2, 4, 2.3, "#d88f3e"); oval(4.5, 3.5, 1.8, 0.8, "#efb868"); });
  const ICON_PEA = pix(12, 11, ({ r, oval, tri }) => { tri([[1, 5], [1, 0], [5, 3]], "#f2a95e"); tri([[7, 3], [11, 0], [11, 5]], "#f2a95e"); oval(6, 6.5, 5, 4.2, "#f2a95e"); oval(6, 8, 2.6, 2, "#fff0dc"); r(3, 5, 2, 2, "#2b1418"); r(7, 5, 2, 2, "#2b1418"); r(5, 7, 2, 1, "#1d1418"); });

  /* ---------- Kitchen layout ---------- */
  const GROUND = 194;                         // where paws go (the rug below is for the touch buttons)
  const MIN_X = 22, MAX_X = W - 22;
  const PAN = { x: 50, y: 112 };              // pancakes leave from here
  const PLATE = { x: 294, y: 124 };           // ...and the people pancakes land here
  const RUN = 172, ACCEL = 1150, FRICTION = 900;   // holiday socks are a little slidey
  const JUMP = 268, SUPER_JUMP = 338, GRAVITY = 640;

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
    src.start(t, Math.random() * (1 - dur), dur);
  }
  const SFX = {
    sizzle: () => noise(0.3, 0.035, 5000),
    fling: () => tone(260, 620, 0.14, "triangle", 0.06),
    jump: (big) => tone(big ? 300 : 240, big ? 760 : 520, big ? 0.24 : 0.16, "square", 0.035),
    chomp: (n) => { const f = 480 + Math.min(n, 20) * 20; noise(0.05, 0.12, 1800); tone(f, f * 1.5, 0.09, "square", 0.05, 0.02); },
    high: () => [660, 880, 1175].forEach((f, i) => tone(f, 0, 0.08, "square", 0.045, i * 0.05)),
    star: () => [660, 880, 1320, 1760].forEach((f, i) => tone(f, 0, 0.1, "square", 0.05, i * 0.06)),
    antlers: () => [0, 0.1, 0.2, 0.4, 0.5, 0.6].forEach((t) => tone(1568, 0, 0.09, "triangle", 0.06, t)),
    plop: () => { noise(0.1, 0.14, 700); tone(180, 90, 0.1, "triangle", 0.06); },
    yap: () => { tone(900, 1300, 0.06, "square", 0.04); tone(1000, 1400, 0.07, "square", 0.04, 0.1); },
    yuck: () => { tone(180, 70, 0.35, "sawtooth", 0.06); noise(0.2, 0.12, 500); },
    plate: () => tone(1200, 900, 0.07, "triangle", 0.05),
    go: () => { tone(330, 180, 0.12, "sawtooth", 0.06); tone(300, 160, 0.14, "sawtooth", 0.06, 0.16); },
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
    [0, "Crumb Sniffer"], [150, "Polite Beggar"], [400, "Pancake Pupil"], [800, "Flapjack Fetcher"],
    [1400, "Syrup Star"], [2200, "Griddle Legend"], [3500, "Supreme Pancake Boy"],
  ];
  let state = "title";          // title, ready, play, paused, over
  let pausedFrom = "play", pausedT = 0;
  let stateT = 0;               // ms spent in the current state
  let score = 0, stolen = 0, streak = 0, elapsed = 0, spawnT = 0, antlerT = 0;
  let stats = { caught: 0, high: 0, stars: 0, choco: 0, floor: 0, bestStreak: 0 };
  let newBest = false, quip = "", lastKinds = [];
  let best = parseInt(store.get(BEST_KEY), 10) || 0;
  let shakeT = 0;
  const dog = { x: 160, y: GROUND, vx: 0, vy: 0, face: 1, run: 0, chomp: 0, stun: 0, buffer: 0, coyote: 0, held: false, antlers: 0 };
  const pea = { x: 250, face: -1, walk: 0, munch: 0, target: null };
  const pan = { kind: null, t: 0, tilt: 0 };
  const keys = { left: false, right: false };
  const items = [];             // things in the air
  const floor = [];             // tiny and star pancakes waiting on the tiles
  const stack = [];             // people pancakes that made it to the plate
  const bits = [];
  const popups = [];
  let headband = null;          // the antlers, drifting down

  function setState(s) {
    state = s;
    stateT = 0;
    const playing = s === "play" || s === "ready";
    pad.hidden = !(playing && touch);
    pauseBtn.hidden = !playing;
    if (!playing) releaseAll();
  }

  function startGame() {
    audio();
    score = stolen = streak = elapsed = 0;
    spawnT = 300; antlerT = 22000; newBest = false; lastKinds = [];
    stats = { caught: 0, high: 0, stars: 0, choco: 0, floor: 0, bestStreak: 0 };
    Object.assign(dog, { x: 160, y: GROUND, vx: 0, vy: 0, face: 1, run: 0, chomp: 0, stun: 0, buffer: 0, coyote: 0, held: false, antlers: 0 });
    Object.assign(pea, { x: 250, face: -1, walk: 0, munch: 0, target: null });
    Object.assign(pan, { kind: null, t: 0, tilt: 0 });
    items.length = floor.length = stack.length = bits.length = popups.length = 0;
    headband = null;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("ready");
  }

  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.caught === 0) quip = "Bojjii would like a word with the chef.";
    else if (stats.choco >= 3) quip = "Bojjii: \"But it smelled so good...\"";
    else if (stats.floor >= 6) quip = "Five second rule? More like one second.";
    else if (stats.bestStreak >= 20) quip = "Bojjii did a whole zoomie about it!";
    else quip = pick(["Peaches is napping it off.", "Pancake Stare activated. More, please?", "Bojjii is still looking up, just in case."]);
    SFX.end();
    items.length = 0;
    headband = null;
    pan.kind = null;
    pea.munch = 1e9;
    setState("over");
    // High scores (arcade/scores.js): after the "Peaches is full!" panel has had a moment
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "pancake-catch", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
      }, 1400);
    }
  }

  const progress = () => Math.min(1, elapsed / 120000);
  const mult = () => Math.min(4, 1 + Math.floor(streak / 8));
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const grounded = () => dog.y >= GROUND;

  function popup(text, x, y, color) { popups.push({ text, x, y, t: 0, color: color || "#fff" }); }
  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(350, 650), color: pick(colors), size: pick([1, 2, 2, 3]) });
    }
  }

  /* ---------- The pan ---------- */
  function nextKind() {
    const r = Math.random();
    const starOut = items.some((i) => i.kind === "star") || floor.some((i) => i.kind === "star");
    if (elapsed > 9000 && !starOut && r < 0.07) return "star";
    // Never three chocolate chips in a row
    if (elapsed > 7000 && r > 1 - lerp(0.15, 0.32, progress()) && !(lastKinds[0] === "choco" && lastKinds[1] === "choco")) return "choco";
    return "tiny";
  }
  function loadPan() {
    pan.kind = nextKind();
    lastKinds = [pan.kind, lastKinds[0]];
    pan.t = lerp(560, 340, progress());
    SFX.sizzle();
  }
  // Throw it on an arc: up to `apex`, then down to (tx, ty)
  function throwItem(kind, tx, ty, apex) {
    const g = lerp(165, 290, progress()) * rand(0.94, 1.06);
    const up = PAN.y - apex, down = ty - apex;
    const time = Math.sqrt((2 * up) / g) + Math.sqrt((2 * down) / g);
    items.push({ kind, x: PAN.x, y: PAN.y - 4, vx: (tx - PAN.x) / time, vy: -Math.sqrt(2 * g * up), g, tx, t: 0 });
  }
  function flipPan() {
    const kind = pan.kind;
    pan.kind = null;
    pan.tilt = 240;
    SFX.fling();
    if (kind === "choco") { throwItem("choco", PLATE.x, PLATE.y - Math.min(stack.length, 7) * 3, rand(88, 104)); return; }
    throwItem(kind, rand(92, 286), GROUND, rand(44, 92));
    // Later on, a bonus tiny one sneaks off the pan too
    if (kind === "tiny" && elapsed > 40000 && Math.random() < lerp(0, 0.35, (elapsed - 40000) / 90000)) throwItem("tiny", rand(92, 286), GROUND, rand(40, 70));
  }

  /* ---------- Catching and dropping ---------- */
  const mouth = () => ({ x: dog.x + dog.face * 11, y: dog.y - 29 });

  function steal(n, x, why) {
    stolen = Math.min(MAX_STOLEN, stolen + n);
    streak = 0;
    if (!reduceMotion) shakeT = 200;
    popup(why, x, GROUND - 42, "#ff8cc6");
    if (stolen >= MAX_STOLEN) endGame();
  }

  function eat(it, onFloor) {
    const m = mouth();
    dog.chomp = 320;
    if (it.kind === "choco") {
      stats.choco++;
      dog.stun = 750;
      dog.vx *= 0.3;
      SFX.yuck();
      burst(m.x, m.y, 12, ["#3a1f14", "#b87333", "#8fc26a"], 0.12);
      popup("DROP IT! NO CHOCOLATE!", dog.x, dog.y - 56, "#ffb0a0");
      pea.munch = 700;
      SFX.yap();
      steal(1, pea.x, "PEACHES GETS ONE");
      return;
    }
    stats.caught++;
    if (onFloor) {
      stats.floor++;
      score += 5;
      SFX.chomp(0);
      popup("FLOOR SNACK +5", dog.x, dog.y - 52, "#d8e58a");
      burst(m.x, GROUND - 4, 6, ["#d88f3e", "#f3cf8a"], 0.08);
    } else {
      streak++;
      stats.bestStreak = Math.max(stats.bestStreak, streak);
      const air = GROUND - dog.y;
      const base = it.kind === "star" ? 50 : air > 40 ? 30 : air > 10 ? 20 : 10;
      const pts = base * mult() * (dog.antlers > 0 ? 2 : 1);
      score += pts;
      if (it.kind === "tiny" && base === 30) { stats.high++; SFX.high(); }
      else SFX.chomp(streak);
      popup(`${base === 30 ? "SKY SNACK " : ""}+${pts}`, m.x, m.y - 26, base === 30 ? "#ffd23f" : base === 20 ? "#ff8cc6" : "#fff");
      burst(m.x, m.y, base === 30 ? 14 : 7, ["#d88f3e", "#f3cf8a", "#ffd23f"], 0.1);
      if (streak % 8 === 0 && streak <= 24) popup(`STREAK x${mult()}!`, W / 2, 92, "#ff8cc6");
    }
    if (it.kind === "star") {
      stats.stars++;
      SFX.star();
      burst(m.x, m.y, 16, ["#ffd23f", "#fff6c2", "#ff8cc6", "#7cc6ff"], 0.15);
      if (stolen > 0) { stolen--; popup("ONE BACK FROM PEACHES!", W / 2, 106, "#7dff9d"); }
    }
  }

  function landItem(it) {
    if (it.kind === "choco") {
      stack.push(1);
      SFX.plate();
      burst(PLATE.x, PLATE.y - stack.length * 3, 5, ["#f3cf8a", "#b87333"], 0.06);
      return;
    }
    SFX.plop();
    burst(it.x, GROUND - 2, 6, ["#d88f3e", "#f3cf8a"], 0.07);
    floor.push({ kind: it.kind, x: clamp(it.x, MIN_X, MAX_X), t: 0 });
  }

  /* ---------- Update ---------- */
  function jump() {
    dog.vy = -(dog.antlers > 0 ? SUPER_JUMP : JUMP);
    dog.y -= 0.01;
    dog.buffer = dog.coyote = 0;
    SFX.jump(dog.antlers > 0);
    burst(dog.x, GROUND - 1, 4, ["#fff8e4", "#d8cce8"], 0.05);
  }

  function updateDog(dt) {
    const s = dt / 1000;
    const stunned = dog.stun > 0;
    const dir = stunned ? 0 : (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (dir) {
      dog.vx = clamp(dog.vx + dir * ACCEL * s, -RUN, RUN);
      dog.face = dir;
    } else {
      const slow = (grounded() ? FRICTION : 350) * s;
      dog.vx = Math.abs(dog.vx) <= slow ? 0 : dog.vx - Math.sign(dog.vx) * slow;
    }
    dog.x += dog.vx * s;
    if (dog.x < MIN_X || dog.x > MAX_X) { dog.x = clamp(dog.x, MIN_X, MAX_X); dog.vx = 0; }
    dog.run = Math.abs(dog.vx) > 12 ? dog.run + dt * Math.abs(dog.vx) / RUN : 0;

    if (grounded() && dog.vy >= 0) dog.coyote = 80; else dog.coyote -= dt;
    dog.buffer -= dt;
    if (dog.buffer > 0 && dog.coyote > 0 && !stunned) jump();
    if (dog.y < GROUND || dog.vy < 0) {
      // Let go early for a shorter hop
      const g = dog.vy < 0 && !dog.held ? GRAVITY * 2.2 : GRAVITY;
      dog.vy += g * s;
      dog.y += dog.vy * s;
      if (dog.y >= GROUND) { dog.y = GROUND; dog.vy = 0; }
    }
    ["chomp", "stun", "antlers"].forEach((k) => { if (dog[k] > 0) dog[k] -= dt; });
  }

  function updateItems(dt) {
    const s = dt / 1000;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t += dt;
      it.vy += it.g * s;
      it.x += it.vx * s;
      it.y += it.vy * s;
      const m = mouth();
      const reach = it.kind === "choco" ? 17 : it.kind === "star" ? 18 : 16;
      if (dog.stun <= 0 && it.t > 220 && Math.hypot(it.x - m.x, it.y - m.y) <= reach) {
        items.splice(i, 1);
        eat(it, false);
      } else if (it.kind === "choco" ? it.vy > 0 && it.x >= PLATE.x - 2 : it.y >= GROUND - 2) {
        items.splice(i, 1);
        landItem(it);
      }
      if (state !== "play") return;
    }
  }

  function updateFloor(dt) {
    for (let i = floor.length - 1; i >= 0; i--) {
      const f = floor[i];
      f.t += dt;
      if (dog.stun <= 0 && dog.y > GROUND - 6 && Math.abs(f.x - dog.x) < 17) { floor.splice(i, 1); eat(f, true); continue; }
      if (pea.munch <= 0 && f.t > 250 && Math.abs(f.x - pea.x) < 9) {
        floor.splice(i, 1);
        pea.munch = 520;
        SFX.yap();
        burst(pea.x, GROUND - 6, 6, ["#d88f3e", "#f3cf8a"], 0.07);
        steal(1, pea.x, f.kind === "star" ? "YOINK! A STAR!" : "YOINK!");
        if (state !== "play") return;
      }
    }
  }

  // Peaches zooms to anything on the floor; otherwise she trots under whatever is falling
  function updatePeaches(dt) {
    if (pea.munch > 0) { pea.munch -= dt; pea.walk = 0; return; }
    const near = (list, x) => list.reduce((a, b) => (!a || Math.abs(x(b) - pea.x) < Math.abs(x(a) - pea.x) ? b : a), null);
    const snack = near(floor, (f) => f.x);
    const falling = snack ? null : near(items.filter((i) => i.kind !== "choco" && i.vy > 0), (i) => i.tx);
    const tx = snack ? snack.x : falling ? falling.tx : 250;
    const speed = (snack ? lerp(110, 205, progress()) : lerp(38, 90, progress()));
    const d = tx - pea.x;
    const step = (speed * dt) / 1000;
    if (Math.abs(d) <= Math.max(step, snack ? 1 : 14)) { if (snack) pea.x = tx; pea.walk = 0; return; }
    pea.face = Math.sign(d);
    pea.x = clamp(pea.x + pea.face * step, MIN_X, MAX_X);
    pea.walk += dt;
  }

  function updateHeadband(dt) {
    antlerT -= dt;
    if (!headband && antlerT <= 0) { headband = { x: rand(96, 262), y: 24, t: 0, rest: 0 }; antlerT = 32000; }
    if (!headband) return;
    const h = headband;
    h.t += dt;
    if (h.y < GROUND - 10) { h.y += (34 * dt) / 1000; h.sx = h.x + Math.sin(h.t / 420) * 12; } else if ((h.rest += dt) > 3000) { headband = null; return; }
    const m = mouth();
    if (Math.hypot(h.sx - m.x, h.y - (m.y - 4)) < 24) {
      headband = null;
      dog.antlers = 9000;
      SFX.antlers();
      burst(m.x, m.y - 14, 18, ["#e0a526", "#ffffff", "#e8423f", "#5fc26a"], 0.15);
      popup("REINDEER BOJJII! SUPER JUMP x2", dog.x, dog.y - 62, "#ffd23f");
    }
  }

  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT >= 1100) { setState("play"); SFX.go(); }
    if (state === "ready" || state === "play") updateDog(dt);
    if (state === "play") {
      elapsed += dt;
      if (pan.kind) { if ((pan.t -= dt) <= 0) flipPan(); }
      else if ((spawnT -= dt) <= 0) { loadPan(); spawnT = lerp(1250, 420, progress()) * rand(0.85, 1.15); }
      updateItems(dt);
      if (state === "play") updateFloor(dt);
      if (state === "play") updatePeaches(dt);
      if (state === "play") updateHeadband(dt);
    }
    if (pan.tilt > 0) pan.tilt -= dt;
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
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 1000) popups.splice(i, 1);
    if (shakeT > 0) shakeT -= dt;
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
  function shadow(x, rx, alpha) {
    ctx.fillStyle = `rgba(43, 26, 82, ${alpha})`;
    ctx.beginPath(); ctx.ellipse(Math.round(x), GROUND + 1, rx, 3, 0, 0, Math.PI * 2); ctx.fill();
  }

  // The kitchen never changes, so it's painted once and stamped each frame
  const BULBS = [];
  for (let x = 6; x < W; x += 16) BULBS.push([x, Math.round(27 + Math.sin(((x % 80) / 80) * Math.PI) * 9)]);
  const KITCHEN = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const round = (x, y, w, h, rad, color) => { g.fillStyle = color; g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, rad) : g.rect(x, y, w, h); g.fill(); };

    // Cream wall with little pink hearts, and white wainscoting
    r(0, 0, W, GROUND, "#fdeeda");
    for (let y = 34, row = 0; y < 150; y += 16, row++) for (let x = (row % 2) * 12 + 4; x < W; x += 24) { r(x, y, 1, 1, "#f6cfd8"); r(x + 2, y, 1, 1, "#f6cfd8"); r(x, y + 1, 3, 1, "#f6cfd8"); r(x + 1, y + 2, 1, 1, "#f6cfd8"); }
    r(0, 154, W, GROUND - 154, "#f4e2f0"); r(0, 152, W, 3, "#ffffff");
    for (let x = 4; x < W; x += 22) r(x, 158, 1, GROUND - 164, "#e3cfe4");
    r(0, GROUND - 6, W, 6, "#ffffff"); r(0, GROUND - 7, W, 1, "#e3cfe4");

    // Window: a San Diego winter night, with lights on the palm tree
    round(92, 50, 84, 66, 4, "#ffffff");
    const sky = g.createLinearGradient(0, 54, 0, 112);
    sky.addColorStop(0, "#3b3478"); sky.addColorStop(1, "#c98ac8");
    g.fillStyle = sky; g.fillRect(96, 54, 76, 58);
    [[102, 60], [118, 66], [140, 58], [160, 64], [152, 74], [108, 80]].forEach(([x, y]) => r(x, y, 1, 1, "#ffffff"));
    g.fillStyle = "#fff6c2"; g.beginPath(); g.arc(160, 66, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#6e5aa8"; g.beginPath(); g.ellipse(110, 114, 34, 14, 0, Math.PI, 0); g.fill();
    g.fillStyle = "#544488"; g.beginPath(); g.ellipse(158, 114, 30, 10, 0, Math.PI, 0); g.fill();
    for (let i = 0; i < 34; i++) r(Math.round(122 + Math.sin(i / 12) * 3), 112 - i, 3, 1, "#4a2f3e");
    [[-14, 6], [-15, -1], [-9, -7], [0, -9], [9, -7], [15, -1], [14, 6]].forEach(([dx, dy]) => { for (let t = 0; t <= 14; t++) r(Math.round(124 + (dx * t) / 14), Math.round(79 + (dy * t) / 14 + (t * t) / 60), 2, 2, "#2f7a5a"); });
    [[124, 106, "#ff5a6e"], [122, 99, "#ffd23f"], [125, 92, "#7cc6ff"], [124, 85, "#7dff9d"]].forEach(([x, y, col]) => r(x, y, 2, 2, col));
    r(133, 54, 2, 58, "#ffffff"); r(96, 82, 76, 2, "#ffffff"); r(88, 115, 92, 4, "#e9d6ea");
    // Red curtains with white trim
    [[90, 1], [166, -1]].forEach(([x, d]) => { for (let y = 48; y < 104; y++) { const w2 = Math.round(16 - Math.sin(((y - 48) / 56) * Math.PI * 0.9) * 7); r(d > 0 ? x : x + 12 - w2 + 4, y, w2, 1, y % 6 < 3 ? "#d8383f" : "#e04a4f"); } });
    r(86, 44, 96, 5, "#8a5230");

    // Pink fridge with magnets and a paw-print drawing
    round(204, 62, 56, GROUND - 64, 5, "#ffc6de"); r(204, 112, 56, 2, "#e39ac0"); r(208, 66, 3, 42, "#ffe2ee"); r(208, 118, 3, 66, "#ffe2ee");
    r(252, 94, 3, 14, "#ffffff"); r(252, 118, 3, 22, "#ffffff");
    r(220, 76, 20, 22, "#ffffff"); r(227, 88, 6, 5, "#d9934a"); r(224, 84, 3, 3, "#d9934a"); r(229, 81, 3, 4, "#d9934a"); r(234, 84, 3, 3, "#d9934a"); r(229, 74, 3, 3, "#e8423f");
    r(222, 130, 6, 6, "#7cc85a"); r(234, 126, 5, 5, "#ffd23f"); r(230, 142, 6, 4, "#7cc6ff");

    // Wreath on the wall
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; r(Math.round(287 + Math.cos(a) * 12) - 2, Math.round(74 + Math.sin(a) * 12) - 2, 5, 5, i % 3 ? "#2f8f4e" : "#46ab66"); }
    [[279, 66], [296, 68], [298, 80], [277, 80]].forEach(([x, y]) => r(x, y, 3, 3, "#e8423f"));
    r(280, 84, 6, 5, "#e8423f"); r(288, 84, 6, 5, "#e8423f"); r(285, 85, 4, 4, "#ffd23f"); r(283, 89, 3, 6, "#e8423f"); r(288, 89, 3, 6, "#e8423f");

    // Stove on the left
    round(0, 122, 74, GROUND - 124, 3, "#ffffff"); r(0, 120, 78, 5, "#d8cce8"); r(0, 125, 74, 2, "#b9a8d8");
    [[10, "#ff8cc6"], [24, "#ffd23f"], [38, "#7cc6ff"], [52, "#7cc85a"]].forEach(([x, col]) => { r(x, 130, 6, 6, col); r(x + 2, 131, 2, 2, "#ffffff"); });
    round(8, 142, 56, 34, 4, "#3a2f52"); r(12, 146, 48, 26, "#5a4a7a"); r(14, 148, 10, 3, "#7a6a9a"); r(8, 139, 56, 2, "#b9a8d8");
    [[26, 160], [40, 164]].forEach(([x, y]) => { r(x, y, 8, 5, "#c98344"); r(x + 1, y - 1, 6, 1, "#c98344"); });   // gingerbread in the oven
    // Counter on the right with the people's plate
    round(264, 128, 60, GROUND - 130, 3, "#ffffff"); r(260, 126, 60, 5, "#e8c9a0"); r(260, 131, 60, 2, "#c9a274");
    r(270, 140, 22, 48, "#f4e8f6"); r(296, 140, 22, 48, "#f4e8f6"); r(288, 162, 2, 6, "#b9a8d8"); r(299, 162, 2, 6, "#b9a8d8");
    // A stocking for each pup hanging off the counter
    [[276, "#e8423f"], [306, "#2f8f4e"]].forEach(([x, col]) => { r(x, 138, 7, 10, col); r(x, 148, 10, 5, col); r(x - 1, 135, 9, 4, "#ffffff"); });

    // Gray-brown tile floor
    r(0, GROUND, W, H - GROUND, "#8a7a78");
    for (let y = GROUND, row = 0; y < H; y += 12, row++) {
      r(0, y, W, 1, "#73655f");
      for (let x = (row % 2) * 20; x < W; x += 40) { r(x, y, 1, 12, "#73655f"); r(x + 6, y + 3, 10, 1, "#978885"); }
    }
    // Holiday rug
    round(60, 208, 200, 26, 5, "#b02a34"); round(64, 211, 192, 20, 4, "#d8383f");
    for (let x = 70; x < 252; x += 18) { r(x + 4, 217, 2, 8, "#fff8e4"); r(x + 1, 220, 8, 2, "#fff8e4"); r(x + 2, 218, 1, 1, "#fff8e4"); r(x + 7, 218, 1, 1, "#fff8e4"); r(x + 2, 223, 1, 1, "#fff8e4"); r(x + 7, 223, 1, 1, "#fff8e4"); }
    for (let x = 60; x < 260; x += 4) { r(x, 206, 2, 2, "#fff8e4"); r(x, 234, 2, 2, "#fff8e4"); }
    // Wire for the string lights
    g.strokeStyle = "#2f6a4a"; g.lineWidth = 1; g.beginPath();
    BULBS.forEach(([x, y], i) => (i ? g.lineTo(x, y - 2) : g.moveTo(0, y - 2))); g.lineTo(W, 27); g.stroke();
    return c;
  })();

  function drawKitchen(now) {
    ctx.drawImage(KITCHEN, 0, 0, W, H);
    const colors = ["#ff5a6e", "#ffd23f", "#7cc6ff", "#7dde8d", "#ff8cc6"];
    BULBS.forEach(([x, y], i) => {
      const lit = reduceMotion || (Math.floor(now / 500) + i) % 3 !== 0;
      ctx.globalAlpha = lit ? 1 : 0.45;
      ctx.fillStyle = colors[i % 5]; ctx.fillRect(x - 2, y, 4, 4); ctx.fillRect(x - 1, y + 4, 2, 1);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 1, y + 1, 1, 1);
    });
    ctx.globalAlpha = 1;
    // Plate and the people's pancakes
    ctx.fillStyle = "#ffffff"; ctx.fillRect(PLATE.x - 18, PLATE.y, 36, 2);
    ctx.fillStyle = "#b9a8d8"; ctx.fillRect(PLATE.x - 12, PLATE.y + 2, 24, 1);
    stack.slice(-8).forEach((_, i) => {
      const y = PLATE.y - 3 - i * 3;
      ctx.fillStyle = "#a8642c"; ctx.fillRect(PLATE.x - 13 + (i % 2), y + 1, 26, 2);
      ctx.fillStyle = "#d88f3e"; ctx.fillRect(PLATE.x - 13 + (i % 2), y, 26, 2);
      ctx.fillStyle = "#3a1f14"; ctx.fillRect(PLATE.x - 8 + i, y, 2, 1); ctx.fillRect(PLATE.x + 2 - i, y + 1, 2, 1);
    });
    drawPan(now);
  }

  function drawPan(now) {
    const k = pan.tilt > 0 ? Math.sin((pan.tilt / 240) * Math.PI) : 0;
    const y = PAN.y - Math.round(k * 8);
    // Yvy's red sweater sleeve and snowflake oven mitt
    ctx.fillStyle = "#d8383f"; ctx.fillRect(0, y + 4, 10, 10);
    ctx.fillStyle = "#f07078"; ctx.fillRect(0, y + 5, 10, 2);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(8, y + 3, 4, 12);
    ctx.fillStyle = "#2f8f4e"; ctx.fillRect(12, y + 3, 12, 11); ctx.fillRect(14, y + 1, 7, 3); ctx.fillRect(24, y + 5, 3, 6);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(17, y + 6, 1, 5); ctx.fillRect(15, y + 8, 5, 1);
    // Handle and pan
    ctx.fillStyle = "#3a2f3e"; ctx.fillRect(24, y + 7, 12, 3);
    ctx.fillStyle = "#4a4058"; ctx.fillRect(34, y + 3, 32, 5);
    ctx.fillStyle = "#2c2438"; ctx.fillRect(36, y + 8, 28, 3);
    ctx.fillStyle = "#6a6080"; ctx.fillRect(34, y + 3, 32, 1);
    if (pan.kind) {
      const wob = reduceMotion ? 0 : Math.floor(now / 70) % 2;
      const img = pan.kind === "star" ? CAKE.star[0] : CAKE[pan.kind][1];
      centered(img, PAN.x, y - 1 - wob);
      ctx.fillStyle = "rgba(255,255,255,.8)";
      for (let i = 0; i < 3; i++) { const t = reduceMotion ? 0.4 : ((now / 500 + i / 3) % 1); ctx.fillRect(40 + i * 9, Math.round(y - 8 - t * 10), 2, 3); }
    }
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

  function drawItem(it, now) {
    if (it.kind !== "choco") {
      // A soft mark where it will come down
      const close = clamp((it.y - 40) / (GROUND - 40), 0, 1);
      shadow(it.tx, 4 + close * 5, 0.12 + close * 0.25);
    }
    if (it.kind === "star") { centered(CAKE.star[Math.floor(it.t / 160) % 2], it.x, it.y); sparkles(it.x, it.y, 15, now); return; }
    centered(CAKE[it.kind][Math.floor(it.t / (it.kind === "tiny" ? 70 : 90)) % 6], it.x, it.y);
  }

  function dogPose(now) {
    if (dog.stun > 0) return "yuck";
    if (!grounded()) return dog.chomp > 0 ? "chompJump" : "jump";
    if (dog.chomp > 0) return "chomp";
    if (dog.run > 0) return Math.floor(dog.run / 95) % 2 ? "runA" : "runB";
    if (items.some((i) => i.kind !== "choco" && Math.abs(i.x - dog.x) < 40)) return "beg";
    if (!reduceMotion && now % 3200 < 130) return "blink";
    return !reduceMotion && Math.floor(now / 180) % 2 ? "wag" : "stand";
  }
  function drawDog(now) {
    const air = GROUND - dog.y;
    shadow(dog.x, Math.max(8, 18 - air / 8), 0.3);
    const ending = dog.antlers > 0 && dog.antlers < 2000 && !reduceMotion && Math.floor(dog.antlers / 120) % 2;
    const img = BOJ[dogPose(now) + (dog.antlers > 0 && !ending ? "+" : "")];
    const bob = grounded() && dog.run > 0 && !reduceMotion ? Math.floor(dog.run / 95) % 2 : 0;
    const flipX = dog.face < 0;
    const fx = flipX ? img.width - FEET.x : FEET.x;
    sprite(img, dog.x - fx, dog.y - FEET.y - bob, 1, flipX);
    if (dog.antlers > 0) sparkles(dog.x, dog.y - 34, 30, now, "#fff6c2");
  }
  function drawPeaches(now) {
    shadow(pea.x, 12, 0.28);
    const happy = pea.munch > 0;
    const step = pea.walk > 0 && Math.floor(pea.walk / 80) % 2;
    const img = happy ? PEA.happy : step ? (floor.length ? PEA.stepO : PEA.step) : floor.length ? PEA.open : PEA.sit;
    const hop = happy && !reduceMotion ? Math.floor(now / 110) % 2 : 0;
    sprite(img, pea.x - 18, GROUND - 33 - hop, 1, pea.face < 0);
  }

  function drawHud() {
    ctx.fillStyle = "rgba(43, 26, 82, .92)";
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = "#e8423f";
    ctx.fillRect(0, 18, W, 2);
    text(`SCORE ${String(score).padStart(4, "0")}`, 6, 10, { align: "left", outline: false });
    if (dog.antlers > 0) {
      ctx.fillStyle = "#4a3a72"; ctx.fillRect(126, 6, 70, 7);
      ctx.fillStyle = "#e0a526"; ctx.fillRect(126, 6, Math.round(70 * (dog.antlers / 9000)), 7);
      text("ANTLERS", 161, 10, { size: 5, outline: false });
    } else if (mult() > 1) text(`x${mult()} STREAK`, 158, 10, { size: 6, outline: false, color: "#ff8cc6" });
    // How many pancakes Peaches has eaten
    sprite(ICON_PEA, W - 88, 4);
    for (let i = 0; i < MAX_STOLEN; i++) {
      ctx.globalAlpha = i < stolen ? 1 : 0.28;
      sprite(ICON, W - 72 + i * 14, 5);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(now) {
    panel(22, 40, 276, 192);
    text("Bojjii's", W / 2, 56, { font: "logo", size: 18, color: "#ff8cc6", outline: INK, ow: 4 });
    text("Pancake Catch", W / 2, 78, { font: "logo", size: 32, color: "#ffd23f", outline: INK, ow: 5 });
    if (best) text(`BEST ${best}`, 32, 52, { size: 6, align: "left", color: "#7d5ad4", outline: false });
    const rows = [
      [CAKE.tiny[0], "TINY ONES", "+10 TO +30", "#2f8f4e", 1.2],
      [CAKE.star[0], "STAR: ONE BACK FROM PEACHES", "+50", "#c98a00", 0.8],
      [ANTLERS, "ANTLERS: SUPER JUMP", "x2", "#b0562a", 0.85],
      [CAKE.choco[0], "CHOCOLATE: NOT FOR DOGS", "NO!", "#e8352e", 0.75],
    ];
    rows.forEach(([img, label, pts, color, s], i) => {
      const y = 102 + i * 17;
      centered(img, 46, y, s);
      text(label, 64, y, { size: 7, align: "left", color: INK, outline: false });
      text(pts, 290, y, { size: 7, align: "right", color, outline: false });
    });
    text("Jump higher for more points!", W / 2 + 18, 170, { size: 6, color: "#7d5ad4", outline: false });
    text("When Peaches eats 5, it's over.", W / 2 + 18, 181, { size: 6, color: "#e8352e", outline: false });
    const wag = !reduceMotion && Math.floor(now / 180) % 2;
    sprite(wag ? BOJ.wag : BOJ.stand, 26, 174);
    sprite(PEA.sit, 250, 196, 1, true);
  }

  function drawOver(now) {
    panel(30, 46, 260, 186);
    text("Peaches is full!", W / 2, 68, { font: "logo", size: 28, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 92, { size: 10, color: INK, outline: false });
    if (newBest) {
      if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 106, { size: 7, color: "#ff5a3c", outline: false });
    } else text(`BEST ${best}`, W / 2, 106, { size: 7, color: "#7d5ad4", outline: false });
    text(`CAUGHT ${stats.caught}  SKY SNACKS ${stats.high}`, W / 2, 124, { size: 7, color: INK, outline: false });
    text(`STARS ${stats.stars}  FLOOR ${stats.floor}  STREAK ${stats.bestStreak}`, W / 2, 137, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 152, { size: 6, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 168, { size: 7, color: "#ff5a3c", outline: false });
    sprite(BOJ.beg, 44, 170);
    sprite(PEA.happy, 244, 194, 1, true);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawKitchen(now);
    if (state === "title") { drawTitle(now); return; }
    floor.forEach((f) => centered(f.kind === "star" ? CAKE.star[0] : CAKE.tiny[2], f.x, GROUND - 2));
    drawPeaches(now);
    drawDog(now);
    if (headband) { centered(ANTLERS, headband.sx || headband.x, headband.y); sparkles(headband.sx || headband.x, headband.y, 17, now); }
    items.forEach((it) => drawItem(it, now));
    bits.forEach((b) => {
      ctx.globalAlpha = 1 - b.life / b.max;
      ctx.fillStyle = b.color;
      ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 1000) * 2);
      ctx.font = '8px "Press Start 2P", monospace';
      const half = ctx.measureText(p.text).width / 2 + 3; // keep text on screen near the edges
      text(p.text, Math.min(W - half, Math.max(half, p.x)), Math.max(30, p.y - (p.t / 1000) * 16), { size: 8, color: p.color });
    });
    ctx.globalAlpha = 1;
    drawHud();
    if (state === "ready") {
      text(stateT < 750 ? "READY?" : "GO!", W / 2, 96, { font: "logo", size: 44, color: "#ffd23f", outline: INK, ow: 6 });
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 20, W, H - 20);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: INK, ow: 6 });
      text(touch ? "TAP TO KEEP CATCHING" : "CLICK OR SPACE TO KEEP CATCHING", W / 2, H / 2 + 22, { size: 6 });
    } else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    keys.left = keys.right = false;
    dog.held = false;
    pad.querySelectorAll(".is-down").forEach((b) => b.classList.remove("is-down"));
  }
  function pause() {
    if (state !== "play" && state !== "ready") return;
    pausedFrom = state;
    pausedT = stateT;
    setState("paused");
  }
  function resume() { if (state === "paused") { setState(pausedFrom); stateT = pausedT; } }
  const steering = () => state === "play" || state === "ready";
  function pressJump() { dog.buffer = 120; dog.held = true; }

  const scoresOpen = () => Boolean(window.YvyScores && YvyScores.isOpen());
  function primary() {
    if (scoresOpen()) return;
    if (state === "title") startGame();
    else if (state === "over" && stateT > 900) startGame();
    else if (state === "paused") resume();
  }

  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);
  pauseBtn.addEventListener("click", () => { pause(); canvas.focus({ preventScroll: true }); });

  // Touch buttons. The two arrows act as one strip, so a thumb can slide between them.
  let moveId = null;
  function steer(e) {
    const rect = padMove.getBoundingClientRect();
    const right = e.clientX > rect.left + rect.width / 2;
    keys.left = !right;
    keys.right = right;
    padMove.querySelectorAll("button").forEach((b) => b.classList.toggle("is-down", (b.dataset.dir === "right") === right));
  }
  function stopSteer(e) {
    if (e.pointerId !== moveId) return;
    moveId = null;
    keys.left = keys.right = false;
    padMove.querySelectorAll("button").forEach((b) => b.classList.remove("is-down"));
  }
  padMove.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    moveId = e.pointerId;
    try { padMove.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    steer(e);
  });
  padMove.addEventListener("pointermove", (e) => { if (e.pointerId === moveId) steer(e); });
  padMove.addEventListener("pointerup", stopSteer);
  padMove.addEventListener("pointercancel", stopSteer);
  padJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try { padJump.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    padJump.classList.add("is-down");
    pressJump();
  });
  ["pointerup", "pointercancel"].forEach((t) => padJump.addEventListener(t, () => { padJump.classList.remove("is-down"); dog.held = false; }));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  // Clicking the game jumps (or starts and resumes)
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (steering()) pad.hidden = false; }
    if (!steering()) { primary(); return; }
    pressJump();
  });
  ["pointerup", "pointercancel"].forEach((t) => canvas.addEventListener(t, () => { dog.held = false; }));

  const JUMP_KEYS = [" ", "arrowup", "w"];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (key === "arrowleft" || key === "a") keys.left = true;
    else if (key === "arrowright" || key === "d") keys.right = true;
    else if (JUMP_KEYS.includes(key) && steering()) { if (!e.repeat) pressJump(); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (steering()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    const key = e.key.toLowerCase();
    if (key === "arrowleft" || key === "a") keys.left = false;
    else if (key === "arrowright" || key === "d") keys.right = false;
    else if (JUMP_KEYS.includes(key)) dog.held = false;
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
