/*
 * 🐛 Mealworm Mayhem: a YvyGrounds arcade game.
 * Yvy's tossing mealworms in the garden, and Riot and Beyonce don't share.
 * Grab one and you still have to gulp it down before your rival snatches it
 * right out of your beak. Jumbo worms turn into a tug-of-war. Play as either
 * hen, or two players on one keyboard.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const FLOOR = 200;
  const BEST_KEY = "yvy-mealworm-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const stick = document.getElementById("stick");
  const knob = document.getElementById("knob");
  const padPeck = document.getElementById("padPeck");
  const padSpecial = document.getElementById("padSpecial");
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
  // A tapered, round-ended limb drawn row by row, so it's crisp at any angle
  function limbOn(g, x0, y0, r0, x1, y1, r1, color) {
    const top = Math.floor(Math.min(y0 - r0, y1 - r1)), bottom = Math.ceil(Math.max(y0 + r0, y1 + r1));
    const left = Math.floor(Math.min(x0 - r0, x1 - r1)), right = Math.ceil(Math.max(x0 + r0, x1 + r1));
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1;
    g.fillStyle = color;
    for (let y = top; y <= bottom; y++) {
      let a = null, b = 0;
      for (let x = left; x <= right; x++) {
        const px = x + 0.5 - x0, py = y + 0.5 - y0;
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / len));
        const ex = px - dx * t, ey = py - dy * t, r = r0 + (r1 - r0) * t;
        if (ex * ex + ey * ey <= r * r) { if (a === null) a = x; b = x; }
      }
      if (a !== null) g.fillRect(a, y, b - a + 1, 1);
    }
  }
  /* ---------- The contestants (facing right): mood (calm, hurt) x wing (rest, up, out). The box they stand in starts at 12, 16 and is 48 x 36 ---------- */
  const WINGS = ["rest", "up", "out"];
  function bird(c) {
    const frames = {};
    ["calm", "hurt"].forEach((m) => WINGS.forEach((w) => {
      frames[m + w] = pix(72, 64, ({ r, oval, line, tri }) => {
        // Tail
        [[18, 32, 8, 22], [17, 34, 4, 28], [17, 37, 4, 34], [19, 30, 13, 18]].forEach(([a, b, x, y], i) => line(a, b, x, y, 5, i % 2 ? c.mid : c.dark));
        [[10, 24], [6, 29], [5, 35], [14, 20]].forEach(([x, y]) => oval(x, y, 3, 3, c.dark));
        // Body
        oval(29, 41, 18, 12, c.mid); oval(30, 40, 17, 11.4, c.base); oval(40, 42, 9, 9.4, c.light);
        [[22, 47], [28, 50], [34, 50], [40, 49], [45, 45], [42, 41], [36, 45], [46, 40], [30, 46]].forEach(([x, y]) => { r(x - 2, y, 2, 1, c.lace); r(x - 1, y + 1, 3, 1, c.lace); r(x + 1, y, 2, 1, c.lace); });
        // Neck, head
        line(43, 38, 50, 28, 11, c.light); oval(51, 27, 8, 7.4, c.light); [[44, 34], [48, 36], [45, 39]].forEach(([x, y]) => { r(x, y, 2, 1, c.lace); r(x + 1, y + 1, 2, 1, c.lace); });
        // Beak, wattles
        oval(55, 35, 2.4, 3.6, "#e0263e"); oval(57, 34, 2, 3, "#ff4f5e");
        tri([[56, 24], [56, 31], [66, 29]], "#e0902a"); tri([[56, 24], [56, 28], [65, 28]], "#ffc247"); r(58, 26, 1, 1, "#fff0b8");
        if (m === "hurt") { tri([[56, 30], [56, 34], [63, 35]], "#d9801a"); r(57, 30, 5, 1, "#7a2238"); }
        // The hairdo
        [[42, 16, 7], [58, 15, 6.4], [46, 9, 7], [54, 8, 7], [50, 6, 6.4], [41, 22, 4.6]].forEach(([x, y, n]) => oval(x, y, n, n, c.pomD));
        oval(50, 15, 11, 9.4, c.pom); [[43, 15, 5.6], [57, 14, 5.4], [46, 9, 5.8], [54, 8, 5.8], [50, 7, 5.4], [46, 20, 4.4], [53, 20, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, c.pom));
        [[42, 10], [47, 5], [53, 4], [57, 10], [41, 16], [46, 14], [52, 11], [56, 17], [49, 18], [44, 20]].forEach(([x, y]) => { r(x, y, 3, 1, c.pomL); r(x + 1, y + 1, 1, 1, c.pomL); });
        if (c.eye) {
          r(52, 24, 5, 4, "#fff6dc"); r(53, 24, 3, 4, "#1d1018"); r(54, 24, 1, 1, "#fff"); r(50, 23, 8, 1, "#1d1018");
          if (m === "hurt") { r(50, 22, 8, 7, c.light); for (let i = 0; i < 5; i++) { r(51 + i, 23 + i, 1, 1, "#1d1018"); r(55 - i, 23 + i, 1, 1, "#1d1018"); } }
          else { r(50, 22, 3, 1, "#1d1018"); r(56, 24, 2, 1, "#1d1018"); }
        } else if (m === "hurt") { oval(54, 24, 3.4, 3.4, "#fff6dc"); r(53, 23, 2, 2, "#1d1018"); }    // ...so THAT'S where Riot's eyes are
        // Wing
        if (w === "up") { tri([[20, 40], [38, 40], [22, 10]], c.dark); tri([[22, 40], [36, 40], [24, 15]], c.mid); tri([[25, 40], [34, 40], [26, 22]], c.base); line(24, 34, 23, 18, 1, c.lace); line(28, 36, 25, 22, 1, c.lace); }
        else if (w === "out") { tri([[26, 34], [28, 46], [60, 40]], c.dark); tri([[27, 35], [29, 45], [57, 40]], c.mid); oval(32, 40, 7, 5, c.base); line(34, 38, 54, 39, 1, c.lace); line(34, 42, 52, 41, 1, c.lace); }
        else { oval(28, 39, 11, 7.6, c.dark); oval(29, 38, 10.4, 7, c.mid); oval(30, 37, 8, 5, c.base); [[22, 37], [26, 40], [31, 41], [27, 35], [33, 37]].forEach(([x, y]) => { r(x, y, 3, 1, c.lace); r(x + 1, y + 1, 3, 1, c.lace); }); }
      });
    }));
    return frames;
  }
  const HENS = {
    riot: bird({ base: "#f2dcb8", light: "#f9ead0", mid: "#e2c596", dark: "#c99a62", lace: "#cda16a", pom: "#fbeed6", pomD: "#e2c596", pomL: "#e8cfa4" }),
    beyonce: bird({ base: "#c98a3e", light: "#e0a552", mid: "#a8662a", dark: "#40281c", lace: "#40281c", pom: "#40281c", pomD: "#26150f", pomL: "#c9862e", eye: true }),
  };

  /* ---------- Yvy with the bag of mealworms: [waiting, winding up, tossing] ---------- */
  const YVY = [0, 1, 2].map((n) => pix(52, 64, ({ g, r, oval, line, tri }) => {
    const HAIR = "#3a2319", HL = "#6b4330", SK = "#f2c09c", SD = "#dc9c78", TEE = "#ffd23f", TEE_D = "#e0a52a", JEAN = "#6f8fd8", JD = "#5470b6", HAT = "#f2d489", HD = "#d9b25a";
    const L = (a, b, c, d, e, f, col) => limbOn(g, a, b, c, d, e, f, col);
    oval(25, 24, 11, 12, HAIR); L(17, 24, 4, 16, 38, 3, HAIR); L(34, 24, 4, 35, 36, 2.6, HAIR); line(16, 26, 15, 36, 1, HL);
    L(22, 48, 4, 21, 58, 3.6, JEAN); L(30, 48, 4, 31, 58, 3.6, JD); r(16, 57, 9, 6, "#ff6fae"); r(27, 57, 9, 6, "#e0508e"); r(17, 57, 2, 4, "#ffb3d8");
    L(26, 38, 8.4, 26, 46, 7.4, TEE); oval(19, 41, 3, 6, TEE_D); r(19, 42, 15, 8, JEAN); r(19, 49, 15, 1, JD); r(20, 33, 3, 10, JEAN); r(30, 33, 3, 10, JD); r(22, 43, 9, 4, JD); r(20, 41, 3, 2, "#fff"); r(30, 41, 3, 2, "#fff");
    // Left arm with the bag
    L(18, 37, 3.4, 11, 45, 2.8, TEE_D); oval(10, 47, 2.6, 2.6, SD); r(2, 44, 13, 15, "#b98a5a"); r(2, 44, 3, 15, "#d0a878"); r(1, 42, 15, 3, "#e8c9a0"); r(5, 49, 8, 6, "#fff8e4"); r(6, 51, 6, 1, "#c98f3a"); r(7, 53, 4, 1, "#c98f3a");
    // Tossing arm
    if (n === 0) { L(34, 37, 3.4, 39, 46, 2.8, TEE); oval(39, 48, 2.6, 2.6, SK); }
    else if (n === 1) { L(34, 37, 3.4, 42, 44, 2.8, TEE); L(42, 44, 2.6, 47, 50, 2.2, SK); oval(48, 51, 2.6, 2.6, SK); [[47, 53], [50, 52], [49, 55]].forEach(([x, y]) => r(x, y, 3, 1, "#e0a25a")); }
    else { L(34, 37, 3.4, 43, 28, 2.8, TEE); L(43, 28, 2.6, 47, 18, 2.2, SK); oval(47, 16, 2.8, 2.8, SK); }
    // Face
    oval(26, 22, 10, 9.4, HAIR); oval(26.5, 23.5, 8.4, 8, SK); oval(26.5, 27, 6, 4.4, SK); tri([[17, 15], [27, 13], [17, 25]], HAIR); tri([[27, 13], [37, 15], [36, 23]], HAIR); line(18, 17, 24, 14, 1, HL);
    [[22], [29]].forEach(([x]) => { r(x, 21, 3, 5, "#fff"); r(x, 22, 3, 4, "#6f9bc4"); r(x + 1, 22, 1, 3, "#1e2a48"); r(x + 1, 22, 1, 1, "#fff"); r(x - 1, 20, 5, 1, "#26150f"); });
    r(20, 27, 3, 1, "#f59aa0"); r(31, 27, 3, 1, "#f59aa0"); r(26, 25, 1, 2, SD); r(30, 29, 1, 1, "#7a4632");
    if (n === 2) { r(24, 29, 6, 2, "#7a2238"); r(25, 31, 4, 1, "#ff8aa4"); r(25, 29, 4, 1, "#fff"); } else { r(23, 29, 1, 1, "#b03a56"); r(24, 30, 5, 1, "#b03a56"); r(29, 29, 1, 1, "#b03a56"); }
    oval(26, 14, 17, 4, HD); oval(26, 13, 16.4, 3.4, HAT); oval(26, 8.5, 9.4, 6, HAT); r(17, 11, 19, 2, "#4fa64a"); r(22, 4, 7, 1, "#fff0bd"); oval(33, 10, 3.4, 3.4, "#ffffff"); oval(33, 10, 1.4, 1.4, "#ffb62e");
  }));
  // Wallace would rather not look
  const WALLACE = [0, 1].map((n) => pix(30, 30, ({ oval, r, line }) => { const P = "#ff9eb5", D = "#e0718f"; [[6, 26, 4], [11, 23, 4.4], [17, 24, 4.6], [21, 19, 5]].forEach(([x, y, k]) => { oval(x, y, k, k, D); oval(x, y - 0.6, k - 0.8, k - 0.8, P); }); oval(21, 12, 6.4, 6, D); oval(21, 11.6, 5.8, 5.4, P); if (n) { r(17, 10, 3, 4, "#fff"); r(23, 10, 3, 4, "#fff"); r(18, 11, 2, 2, INK); r(24, 11, 2, 2, INK); oval(21, 16, 1.6, 1.6, "#7a2238"); } else { r(17, 12, 3, 1, INK); r(23, 12, 3, 1, INK); line(19, 15, 23, 15, 1, "#b03a56"); } oval(21, 6, 9, 2, "#f2d489"); oval(21, 3.6, 5, 3, "#f2d489"); r(16, 5, 11, 1, "#4fa64a"); }));

  const IMG = {
    worm: [0, 1].map((n) => pix(15, 8, ({ oval, r }) => { [[2.5, n ? 4.5 : 3.5], [5.5, n ? 3 : 4.5], [8.5, n ? 4.5 : 3.5], [12, n ? 3.5 : 4.5]].forEach(([x, y], i) => { oval(x, y, 2.4, 2.4, "#a8641e"); oval(x, y - 0.4, 2, 1.8, i % 2 ? "#e0a25a" : "#f2bc74"); }); r(12, n ? 2 : 3, 1, 1, INK); })),
    gold: [0, 1].map((n) => pix(19, 10, ({ oval, r }) => { [[3, n ? 6 : 4], [7, n ? 4 : 6], [11, n ? 6 : 4], [15, n ? 4 : 5]].forEach(([x, y], i) => { oval(x, y, 3, 3, "#c98a0a"); oval(x, y - 0.5, 2.5, 2.2, i % 2 ? "#ffe27a" : "#ffd23f"); }); r(15, n ? 2 : 3, 1, 2, INK); r(4, 2, 1, 1, "#fff"); })),
    king: [0, 1].map((n) => pix(40, 14, ({ oval, r }) => { for (let i = 0; i < 9; i++) { const y = 8 + (((i + n) % 2) * 2 - 1); oval(4 + i * 4, y, 4, 4, "#8f4f16"); oval(4 + i * 4, y - 0.6, 3.4, 3.2, i % 2 ? "#c9803a" : "#e0a25a"); } r(34, 5, 2, 2, INK); r(37, 5, 1, 2, INK); r(33, 1, 6, 2, "#ffd23f"); r(33, 0, 1, 1, "#ffd23f"); r(36, 0, 1, 1, "#ffd23f"); r(38, 0, 1, 1, "#ffd23f"); })),
    twig: [0, 0].map(() => pix(18, 9, ({ line, r }) => { line(1, 6, 16, 3, 2, "#6f4422"); line(6, 5, 9, 1, 1, "#6f4422"); line(11, 4, 14, 7, 1, "#8f5f38"); r(2, 5, 8, 1, "#a8714a"); })),
    jay: [0, 1].map((n) => pix(38, 26, ({ oval, tri, r, line }) => { if (n) tri([[14, 13], [26, 13], [17, 0]], "#2f5aa8"); else tri([[14, 13], [26, 13], [24, 25]], "#2f5aa8"); tri([[28, 12], [37, 8], [37, 15]], "#3f74c4"); oval(20, 13, 10, 5, "#4a8ad8"); oval(17, 15, 6, 3, "#dfe8f4"); oval(10, 10, 5.4, 5, "#4a8ad8"); oval(8, 13, 3, 2, "#ffffff"); tri([[5, 9], [5, 12], [0, 11]], "#2b2433"); r(8, 8, 2, 2, INK); r(8, 8, 1, 1, "#fff"); })),
  };
  const WORTH = { worm: 1, gold: 3, king: 5 };
  const GULP = { worm: 750, gold: 900, king: 1500 };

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
    flap: () => noise(0.08, 0.05, 1500),
    peck: () => { noise(0.04, 0.06, 2600); tone(700, 500, 0.05, "square", 0.025); },
    grab: () => tone(520, 760, 0.07, "square", 0.04),
    gulp: (n) => [300, 240, 340].forEach((f, i) => tone(f * (1 + (n % 6) * 0.05), f * 0.8, 0.07, "sine", 0.08, i * 0.07)),
    gold: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0, 0.08, "square", 0.04, i * 0.05)),
    steal: () => [660, 880].forEach((f, i) => tone(f, 0, 0.06, "square", 0.05, i * 0.05)),
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    toss: () => tone(300, 620, 0.18, "triangle", 0.04),
    bonk: () => { noise(0.1, 0.14, 900); tone(220, 100, 0.14, "triangle", 0.09); },
    tug: () => tone(rand(200, 260), 180, 0.05, "sawtooth", 0.04),
    special: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0, 0.1, "square", 0.045, i * 0.06)),
    glare: () => { tone(120, 90, 0.5, "sawtooth", 0.06); tone(180, 130, 0.5, "square", 0.03); },
    ready: () => [523, 784, 1047].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.05, i * 0.07)),
    twig: () => tone(180, 120, 0.2, "square", 0.04),
    jay: () => { tone(1200, 900, 0.1, "sawtooth", 0.03); tone(1200, 900, 0.12, "sawtooth", 0.03, 0.14); },
    tick: () => tone(880, 0, 0.05, "square", 0.03),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.09)),
    lose: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.08, i * 0.2)),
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
    [0, "Bug Curious"], [300, "Worm Wrangler"], [900, "Crop Stuffer"], [1800, "Snack Bandit"],
    [3200, "Tug Champion"], [5500, "Mealworm Mogul"], [9000, "Queen of the Wiggle"],
  ];
  const ROUND_MS = 45000;
  const NAMES = { riot: "Riot", beyonce: "Beyonce" }, COLORS = { riot: "#f9ead0", beyonce: "#ffb84a" };
  const SPECIAL = { riot: "BLIND CHARGE", beyonce: "SIGNATURE GLARE" };
  const rivalOf = (n) => (n === "riot" ? "beyonce" : "riot");
  let state = "title";          // title, ready, play, round, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let mode = "beyonce", level = 1, score = 0, timeLeft = ROUND_MS, result = null, wins = { riot: 0, beyonce: 0 };
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { gulps: 0, steals: 0, tugs: 0, specials: 0, twigs: 0 };
  let tossT = 0, tossPose = 0, jayT = 0, shakeT = 0, gaspT = 0, tug = null, jay = null;
  const F = {}, worms = [], bits = [], popups = [];
  const blank = () => ({ l: 0, r: 0, u: 0, d: 0, peck: 0, sup: 0 });
  const keysA = blank(), keysB = blank();
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => state === "play" || state === "ready" || state === "round";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const human = (n) => mode === "two" || mode === n;
  function skill() { return clamp((level - 1) / 8 + 0.08, 0, 1); }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];

  function startGame(who) {
    audio();
    mode = who;
    level = 1; score = 0; newBest = false;
    wins = { riot: 0, beyonce: 0 };
    stats = { gulps: 0, steals: 0, tugs: 0, specials: 0, twigs: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startRound();
  }
  function startRound() {
    ["riot", "beyonce"].forEach((n) => {
      F[n] = { n, x: n === "riot" ? 84 : 236, y: 0, vx: 0, vy: 0, face: n === "riot" ? 1 : -1, count: 0, worm: null, gulp: 0, peck: 0, cool: 0, stun: 0, freeze: 0, safe: 0, flaps: 0, flapT: 0, dash: 0, meter: 0, full: false, walk: 0, want: blank(), was: blank(), think: 0, crop: 0, tip: 0 };
    });
    worms.length = bits.length = popups.length = 0;
    tug = jay = null;
    timeLeft = ROUND_MS;
    tossT = 500; tossPose = 0; jayT = level >= 3 ? 9000 : 1e9; gaspT = 0;
    result = null;
    setState("ready");
  }

  /* ---------- Worms ---------- */
  function toss() {
    const r = Math.random(), n = r < 0.14 ? 1 : r < 0.6 ? 2 : 3;
    const late = timeLeft < 12000 ? 0.75 : 1;
    for (let i = 0; i < n; i++) {
      const q = Math.random(), kind = q < 0.075 && !worms.some((w) => w.kind === "king") ? "king" : q < 0.17 ? "gold" : q < 0.26 ? "twig" : "worm";
      const tx = rand(30, W - 30), time = rand(0.95, 1.35);
      worms.push({ kind, st: "air", x: 168, y: 108, vx: (tx - 168) / time, vy: (340 * time) / 2 - 108 / time + 20, t: 0, spin: rand(0, 6) });
    }
    tossPose = 420;
    tossT = lerp(1900, 1350, skill()) * late * rand(0.85, 1.15);
    SFX.toss();
  }
  function drop(f, dir) {
    if (!f.worm) return;
    worms.push({ kind: f.worm, st: "air", x: f.x + f.face * 26, y: f.y + 34, vx: dir * rand(50, 110), vy: rand(110, 160), t: 0, spin: 0 });
    f.worm = null; f.gulp = 0;
  }
  function grab(f, w) {
    if (w.kind === "twig") {
      f.stun = 550; f.vx = 0;
      SFX.twig();
      popup("TWIG. BLEH!", f.x, FLOOR - 74 - f.y, "#d9c9a8");
      if (human(f.n)) stats.twigs++;
      burst(f.x + f.face * 28, FLOOR - 40 - f.y, 5, ["#8f5f38", "#a8714a"], 0.08);
      return;
    }
    f.worm = w.kind; f.gulp = 0; f.safe = 350;
    SFX.grab();
    if (w.kind === "king") popup("JUMBO WORM!", f.x, FLOOR - 78 - f.y, "#ffd23f");
    else if (human(f.n) && f.tip < 2) { f.tip++; popup("GET AWAY AND GULP!", f.x, FLOOR - 78 - f.y, "#ffffff"); }
  }
  function swallow(f) {
    const n = WORTH[f.worm];
    f.count += n;
    f.crop = 420;
    if (f.worm === "gold" || f.worm === "king") SFX.gold();
    SFX.gulp(f.count);
    popup(`GULP! +${n}`, f.x, FLOOR - 74 - f.y, n > 1 ? "#ffd23f" : "#7dff9d");
    if (human(f.n) && mode !== "two") { score += n * 10; stats.gulps += n; }
    f.meter = Math.min(1, f.meter + n / 7);
    if (f.meter >= 1 && !f.full) { f.full = true; SFX.ready(); popup(`${SPECIAL[f.n]} READY`, clamp(f.x, 80, W - 80), FLOOR - 92, COLORS[f.n]); }
    f.worm = null; f.gulp = 0;
    gaspT = 700;
  }
  function knock(f, dir, force, stun) {
    f.vx = dir * force; f.vy = Math.max(f.vy, 70); f.y = Math.max(f.y, 1); f.stun = stun; f.safe = stun + 500;
    SFX.bonk();
    burst(f.x, FLOOR - 30 - f.y, 9, n2c(f.n), 0.12);
  }
  const n2c = (n) => (n === "riot" ? ["#fbeed6", "#e2c596", "#ffffff"] : ["#c98a3e", "#40281c", "#e0a552"]);
  function startTug(a, b) {
    tug = { v: 0, t: 0, x: (a.x + b.x) / 2, left: a.x < b.x ? a.n : b.n, cpu: 0 };
    [a, b].forEach((f) => { f.worm = null; f.vx = f.vy = 0; f.y = 0; f.stun = 0; f.dash = 0; });
    const l = F[tug.left], r = F[rivalOf(tug.left)];
    tug.x = clamp(tug.x, 90, W - 90);
    l.x = tug.x - 48; r.x = tug.x + 48; l.face = 1; r.face = -1;
    SFX.bawk();
    popup("TUG OF WAR!", W / 2, 92, "#ffd23f");
  }
  function pull(n) {
    if (!tug) return;
    tug.v += (n === tug.left ? -1 : 1) * (mode === "two" ? 0.085 : 0.095);
    SFX.tug();
    const f = F[n];
    f.peck = 110;
    if (Math.abs(tug.v) >= 1) endTug();
  }
  function endTug() {
    const winner = tug.v < 0 ? tug.left : rivalOf(tug.left), f = F[winner], o = F[rivalOf(winner)];
    tug = null;
    f.worm = "king"; f.gulp = 900; f.safe = 900;
    if (human(winner) && mode !== "two") { stats.tugs++; score += 50; }
    popup("YOINK!", f.x, FLOOR - 84, COLORS[winner]);
    knock(o, Math.sign(o.x - f.x) || 1, 170, 900);
    if (!reduceMotion) shakeT = 160;
  }
  function peck(f) {
    if (f.cool > 0 || f.stun > 0 || f.freeze > 0 || f.dash > 0) return;
    f.peck = 170; f.cool = 300;
    SFX.peck();
    const o = F[rivalOf(f.n)], dx = (o.x - f.x) * f.face;
    // Right out of her beak
    if (o.worm && dx > -6 && dx < 66 && Math.abs(o.y - f.y) < 40 && o.safe <= 0 && !f.worm) {
      if (o.worm === "king") { startTug(f, o); return; }
      f.worm = o.worm; f.gulp = 0; f.safe = 450; o.worm = null; o.gulp = 0; o.stun = 260; o.safe = 600;
      SFX.steal();
      popup("SNATCHED!", f.x, FLOOR - 80 - f.y, "#ff8cc6");
      if (human(f.n) && mode !== "two") { stats.steals++; score += 20; }
      return;
    }
    // Digging up a worm that's burrowing
    worms.forEach((w) => { if (w.st === "ground" && w.t > 2600 && Math.abs(w.x - f.x - f.face * 22) < 26 && f.y < 6) w.t = 1500; });
    if (jay && Math.hypot(jay.x - f.x - f.face * 20, jay.y - f.y - 34) < 40 && jay.worm) { worms.push({ kind: jay.worm, st: "air", x: jay.x, y: jay.y, vx: 0, vy: 60, t: 0, spin: 0 }); jay.worm = null; jay.off = true; popup("SHOO, JAY!", jay.x, FLOOR - jay.y - 20, "#7dff9d"); SFX.jay(); if (human(f.n) && mode !== "two") score += 20; }
  }
  function special(f) {
    if (!f.full || f.stun > 0 || f.freeze > 0 || tug) return;
    f.full = false; f.meter = 0;
    if (human(f.n) && mode !== "two") stats.specials++;
    SFX.special();
    const o = F[rivalOf(f.n)];
    if (f.n === "riot") { f.dash = 620; f.vx = f.face * 310; popup("BLIND CHARGE!", f.x, FLOOR - 84, "#fbeed6"); }
    else { SFX.glare(); o.freeze = 750; o.vx = 0; drop(o, Math.sign(f.x - o.x) || 1); popup("SIGNATURE GLARE", clamp(f.x, 70, W - 70), FLOOR - 92, "#ffd23f"); popup("THINKING ABOUT IT", clamp(o.x, 60, W - 60), FLOOR - 76, "#c9b8f2"); if (!reduceMotion) shakeT = 120; }
  }

  /* ---------- Acting ---------- */
  function wishHuman(f) {
    const set = mode === "two" ? (f.n === "riot" ? keysA : keysB) : null;
    const k = blank();
    (set ? [set] : [keysA, keysB]).forEach((s) => Object.keys(k).forEach((n) => { if (s[n]) k[n] = 1; }));
    if (!set && drag.on) { if (drag.x < -0.3) k.l = 1; if (drag.x > 0.3) k.r = 1; if (drag.y < -0.5) k.u = 1; }
    return k;
  }
  const landsAt = (w) => { if (w.st !== "air") return w.x; const t = (w.vy + Math.sqrt(Math.max(0, w.vy * w.vy + 2 * 340 * w.y))) / 340; return clamp(w.x + w.vx * t, 20, W - 20); };
  function wishCpu(f, dt) {
    const o = F[rivalOf(f.n)], s = skill(), k = f.want, dx = o.x - f.x, ad = Math.abs(dx);
    k.u = k.peck = k.sup = 0;
    f.think -= dt;
    if (f.think > 0) { return k; }
    f.think = lerp(380, 90, s) * rand(0.7, 1.3);
    k.l = k.r = 0;
    const toward = (x, gap) => { if (x > f.x + (gap || 6)) k.r = 1; else if (x < f.x - (gap || 6)) k.l = 1; };
    if (f.full && (o.worm || ad < 120) && Math.random() < 0.2 + s * 0.5 && (f.n === "beyonce" || Math.sign(dx) === f.face)) { k.sup = 1; return k; }
    if (f.worm) { // keep away!
      const away = dx > 0 ? 30 : W - 30;
      if (Math.abs(f.x - away) < 24 && ad < 90) { toward(dx > 0 ? W - 30 : 30); k.u = Math.random() < 0.4 + s * 0.4 ? 1 : 0; } else toward(away);
      return k;
    }
    if (o.worm && ad < 150 && Math.random() < 0.35 + s * 0.6) { toward(o.x, 30); if (ad < 60 && Math.sign(dx) === f.face) k.peck = Math.random() < 0.35 + s * 0.6 ? 1 : 0; if (o.y > 30 && f.y < 10) k.u = 1; return k; }
    let bestV = -1, t = null;
    worms.forEach((w) => {
      if (w.kind === "twig" && Math.random() < 0.3 + s * 0.7) return;
      const x = landsAt(w), d = Math.abs(x - f.x) + 20, od = Math.abs(x - o.x) + 20;
      const v = ((WORTH[w.kind] || 0.4) / d) * (od < d ? lerp(1, 0.6, s) : 1) * rand(1 - lerp(0.5, 0.1, s), 1);
      if (v > bestV) { bestV = v; t = w; }
    });
    if (t) {
      toward(landsAt(t), 10);
      const near = Math.abs(t.x - f.x - f.face * 22);
      if (near < 34 && t.y < f.y + 60) k.peck = Math.random() < 0.4 + s * 0.5 ? 1 : 0;
      if (t.st === "air" && t.vy < 0 && near < 40 && t.y > 50 && t.y < 120 && Math.random() < s * 0.8) k.u = 1;
    } else if (Math.random() < 0.4) toward(160, 30);
    return k;
  }
  function updateHen(f, dt) {
    const s = dt / 1000;
    ["peck", "cool", "stun", "freeze", "safe", "flapT", "dash", "crop"].forEach((n) => { if (f[n] > 0) f[n] -= dt; });
    const k = state === "play" ? (human(f.n) ? wishHuman(f) : wishCpu(f, dt)) : blank();
    const press = (n) => k[n] && !f.was[n];
    const on = f.y <= 0;
    if (tug) {
      if (!human(f.n)) { tug.cpu -= dt; if (tug.cpu <= 0) { tug.cpu = 1000 / lerp(3, 6.8, skill()) * rand(0.75, 1.25); pull(f.n); } }
      f.was = Object.assign({}, k);
      return;
    }
    if (f.stun <= 0 && f.freeze <= 0 && f.dash <= 0) {
      const mv = k.r - k.l, load = f.worm === "king" ? 0.72 : f.worm ? 0.95 : 1, sp = 118 * load * (human(f.n) ? 1 : lerp(0.74, 1.05, skill()));
      f.vx += (mv * sp - f.vx) * Math.min(1, s * (on ? 13 : 7));
      if (mv) f.face = mv;
      if (press("u") || (k.u && !human(f.n))) {
        if (on) { f.vy = 190; f.y = 1; f.flaps = 2; f.flapT = 260; SFX.flap(); }
        else if (f.flaps > 0 && f.flapT <= 90) { f.flaps--; f.vy = Math.max(f.vy, 0) * 0.3 + 150; f.flapT = 260; SFX.flap(); burst(f.x, FLOOR - 20 - f.y, 3, n2c(f.n), 0.06); }
      }
      if (press("peck") || (k.peck && !human(f.n))) peck(f);
      if (press("sup")) special(f);
    } else if (f.dash > 0) {
      f.vx = f.face * 310;
      const o = F[rivalOf(f.n)];
      if (Math.abs(o.x - f.x) < 30 && Math.abs(o.y - f.y) < 36 && o.safe <= 0) { if (o.worm && !f.worm) { f.worm = o.worm; f.gulp = 0; o.worm = null; o.gulp = 0; SFX.steal(); } else drop(o, f.face); knock(o, f.face, 230, 1300); popup("BONK!", o.x, FLOOR - 70, "#ffd23f"); if (!reduceMotion) shakeT = 160; }
      if (f.x < 30 || f.x > W - 30) { f.dash = 0; f.stun = 220; popup("WAS THAT A FENCE?", clamp(f.x, 70, W - 70), FLOOR - 80, "#fbeed6"); SFX.bonk(); }
    } else f.vx *= Math.pow(0.02, s);
    if (tug) { f.was = Object.assign({}, k); return; }
    if (f.y > 0 || f.vy > 0) { f.vy -= 420 * s; f.y += f.vy * s; if (f.y <= 0) { f.y = 0; f.vy = 0; f.flaps = 0; } }
    f.x = clamp(f.x + f.vx * s, 26, W - 26);
    f.walk = Math.abs(f.vx) > 12 && f.y <= 0 ? f.walk + dt : 0;
    if (state !== "play") { f.was = Object.assign({}, k); return; }
    // Grab what's in front of the beak
    if (!f.worm && f.stun <= 0 && f.freeze <= 0) for (let i = worms.length - 1; i >= 0; i--) {
      const w = worms[i], bx = f.x + f.face * (f.peck > 0 ? 30 : 24), by = f.y + (f.peck > 0 ? 14 : 24), rx = f.peck > 0 ? 22 : 12, ry = f.peck > 0 ? 28 : 22;
      if (w.t < 140 && w.st === "air" && w.vy > 0) continue;
      if (Math.abs(w.x - bx) < rx && w.y > by - ry && w.y < by + ry && (f.peck > 0 || w.st === "air")) { worms.splice(i, 1); grab(f, w); break; }
    }
    // Gulp (easier with some elbow room)
    if (f.worm && f.stun <= 0 && f.freeze <= 0) {
      const o = F[rivalOf(f.n)], room = Math.hypot(o.x - f.x, o.y - f.y);
      f.gulp += dt * (room > 74 ? 1 : 0.42) * (Math.abs(f.vx) < 30 ? 1.25 : 1);
      if (f.gulp >= GULP[f.worm]) swallow(f);
    }
    f.was = Object.assign({}, k);
  }
  function updateWorld(dt) {
    const s = dt / 1000;
    if (tossPose > 0) tossPose -= dt;
    if (!tug && (tossT -= dt) <= 0 && timeLeft > 1500) toss();
    for (let i = worms.length - 1; i >= 0; i--) {
      const w = worms[i];
      w.t += dt;
      if (w.st === "air") {
        w.vy -= 340 * s; w.x += w.vx * s; w.y += w.vy * s;
        if (w.x < 16 || w.x > W - 16) { w.vx *= -0.5; w.x = clamp(w.x, 16, W - 16); }
        if (w.y <= 0) { w.y = 0; w.st = "ground"; w.t = 0; burst(w.x, FLOOR, 3, ["#8f5f38", "#b57f4e"], 0.05); }
      } else {
        if (w.kind !== "twig") w.x = clamp(w.x + Math.sin(w.t / 300 + w.spin) * 8 * s, 16, W - 16);
        if (w.t > 3600) { worms.splice(i, 1); if (w.kind !== "twig") popup("burrowed!", w.x, FLOOR - 12, "#d9c9a8"); }
      }
    }
    if (tug) { tug.t += dt; const l = F[tug.left], r = F[rivalOf(tug.left)], x = tug.x + tug.v * 34; l.x += (x - 48 - l.x) * Math.min(1, s * 10); r.x += (x + 48 - r.x) * Math.min(1, s * 10); if (tug.t > 6500) { if (tug.v === 0) tug.v = 0.01; endTug(); } }
    // A scrub jay who has been watching all this
    if (!jay && (jayT -= dt) <= 0 && timeLeft > 5000) { const t = worms.find((w) => w.st === "ground" && w.kind !== "twig"); if (t) { const side = pick([-1, 1]); jay = { x: side < 0 ? -20 : W + 20, y: 120, dir: -side, w: t, worm: null, off: false }; jayT = rand(9000, 14000); SFX.jay(); } else jayT = 800; }
    if (jay) {
      if (!jay.off && worms.includes(jay.w)) { const dx = jay.w.x - jay.x, dy = jay.w.y + 8 - jay.y, d = Math.hypot(dx, dy) || 1; jay.x += (dx / d) * 120 * s; jay.y += (dy / d) * 120 * s; jay.dir = Math.sign(dx) || jay.dir; if (d < 9) { worms.splice(worms.indexOf(jay.w), 1); jay.worm = jay.w.kind; jay.off = true; popup("YOINK (JAY)", jay.x, FLOOR - 30, "#7cc6ff"); } }
      else { jay.off = true; jay.x += jay.dir * 105 * s; jay.y += 62 * s; if (jay.x < -40 || jay.x > W + 40 || jay.y > 200) jay = null; }
    }
    // Elbow room
    if (!tug) { const a = F.riot, b = F.beyonce, dx = b.x - a.x; if (Math.abs(dx) < 26 && Math.abs(a.y - b.y) < 30 && a.dash <= 0) { const p = ((26 - Math.abs(dx)) / 2) * (Math.sign(dx) || 1); a.x = clamp(a.x - p, 26, W - 26); b.x = clamp(b.x + p, 26, W - 26); } }
  }

  function endRound() {
    const a = F.riot.count, b = F.beyonce.count, winner = a === b ? null : a > b ? "riot" : "beyonce";
    result = { winner, a, b };
    tug = null;
    popups.length = 0;
    if (mode === "two") { if (winner) wins[winner]++; SFX.win(); }
    else if (winner && winner !== mode) SFX.lose();
    else { if (winner) { result.bonus = 100 * level; score += result.bonus; } SFX.win(); }
    setState("round");
  }
  function afterRound() {
    const w = result.winner;
    if (mode === "two") { if (wins.riot >= 2 || wins.beyonce >= 2) { endGame(); return; } level++; startRound(); }
    else if (w && w !== mode) endGame();
    else { if (w) level++; startRound(); }
  }
  function endGame() {
    if (mode !== "two") {
      if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
      if (stats.twigs >= 4) quip = "Twigs are not worms. Write that down.";
      else if (stats.steals >= 8) quip = "It's only stealing if she notices.";
      else if (stats.tugs >= 2) quip = "Excellent neck strength.";
      else quip = mode === "riot" ? pick(["Riot thought the hose was a worm.", "She'll get them next time. If she sees them.", "Beyonce is telling everyone."]) : pick(["Beyonce demands a recount of the worms.", "Those were HER worms.", "Riot won? By accident, surely."]);
    }
    setState("over");
    if (mode !== "two" && score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "mealworm-mayhem", score, onPlayAgain: () => startGame(mode), onClose: () => canvas.focus({ preventScroll: true }) });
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
  function update(dt) {
    stateT += dt;
    if (state === "ready" && stateT > 1400) { setState("play"); SFX.go(); }
    if (["ready", "play"].includes(state)) Object.values(F).forEach((f) => updateHen(f, dt));
    if (state === "play") {
      const before = timeLeft;
      if (!tug) timeLeft -= dt;
      if (timeLeft < 5200 && Math.ceil(before / 1000) !== Math.ceil(timeLeft / 1000)) SFX.tick();
      updateWorld(dt);
      if (timeLeft <= 0) { timeLeft = 0; endRound(); }
    }
    if (state === "round" && stateT > 3000) afterRound();
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (gaspT > 0) gaspT -= dt;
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
  const GARDEN = (() => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const R = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const O = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) { const dy = (y + 0.5 - cy) / ry; if (dy * dy > 1) continue; const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half); g.fillRect(a, y, b - a, 1); } };
    let seed = 31;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    ["#86cdf6", "#9ad7f8", "#b2e1fa", "#cbecfb", "#e4f6fc"].forEach((col, i) => R(0, i * 24, W, 25, col));
    O(46, 46, 15, 15, "#ffe9a8"); O(46, 46, 12, 12, "#ffd23f"); [[120, 40], [262, 34]].forEach(([x, y]) => { O(x, y + 4, 18, 5, "#eaf6fc"); O(x - 6, y, 9, 7, "#fff"); O(x + 7, y + 1, 8, 6, "#fff"); });
    O(60, 130, 100, 30, "#a4dc92"); O(270, 132, 110, 34, "#94d284"); O(170, 136, 90, 22, "#b4e6a0");
    [[20, 92, 17], [300, 88, 19], [270, 98, 13]].forEach(([x, y, s]) => { R(x - 2, y, 4, 26, "#8a5a38"); O(x, y - 4, s, s * 0.85, "#5fb07a"); O(x - 4, y - 8, s * 0.6, s * 0.45, "#7cc894"); });
    R(0, 124, W, 50, "#a4dc92");
    // Passion fruit vine on a trellis fence
    for (let x = 0; x < W; x += 13) { R(x, 98, 10, 42, "#d9b48a"); R(x, 98, 2, 42, "#f0d0aa"); R(x + 8, 98, 2, 42, "#b58a60"); R(x + 2, 96, 6, 2, "#d9b48a"); } R(0, 106, W, 3, "#b58a60"); R(0, 128, W, 3, "#b58a60");
    for (let i = 0; i < 60; i++) { const x = rnd() * 96 + (i % 2 ? 0 : 224), y = 94 + rnd() * 30; O(x, y, 6, 4, i % 3 ? "#3f8f4a" : "#5fb05a"); R(x - 2, y - 1, 3, 1, "#8ad47a"); } [[16, 112], [52, 104], [80, 116], [240, 106], [270, 116], [300, 108]].forEach(([x, y]) => { O(x, y, 4, 4.6, "#5a2a6a"); O(x - 1, y - 1, 2, 2, "#8a4a9c"); }); [[34, 100], [66, 122], [252, 120], [288, 100]].forEach(([x, y]) => { O(x, y, 4, 3, "#f4eefc"); O(x, y, 2, 2, "#8a5ad0"); R(x, y, 1, 1, "#ffd23f"); });
    // Beds behind the action
    [[6, 112], [206, 108]].forEach(([x, w]) => { R(x + 2, 168, w, 3, "rgba(43,26,82,.2)"); for (let i = 4; i < w - 4; i += 6) { const y = 138 + rnd() * 8; O(x + i, y, 6, 5, "#2f7a38"); O(x + i - 1, y - 1.5, 4, 3, "#4fa64a"); R(x + i - 2, y - 3, 3, 1, "#8ad46a"); } for (let i = 12; i < w; i += 22) { O(x + i, 144, 3.4, 3.4, i % 44 < 22 ? "#e8352e" : "#ffb03f"); R(x + i - 1, 142, 1, 1, "#fff"); } R(x, 148, w, 20, "#b57f4e"); R(x, 148, w, 2, "#d9a670"); R(x, 158, w, 1, "#8f5f38"); R(x, 167, w, 1, "#7d5230"); [0, w - 4].forEach((i) => { R(x + i, 146, 4, 23, "#8f5f38"); R(x + i, 146, 1, 23, "#c98f5e"); }); });
    // Path, then the arena: soft dirt with straw
    R(0, 168, W, 72, "#8ccf6a"); for (let y = 170; y < H; y += 16) R(0, y, W, 8, "#98d876");
    R(118, 140, 88, 32, "#d9b98a"); O(162, 170, 60, 10, "#d9b98a");
    O(160, 206, 158, 25, "#8f6238"); O(160, 205, 155, 23, "#b5834e"); O(160, 204, 130, 17, "#c4925c");
    for (let i = 0; i < 160; i++) { const a = rnd() * Math.PI * 2, k = Math.sqrt(rnd()); R(160 + Math.cos(a) * k * 146, 205 + Math.sin(a) * k * 20, 4, 1, i % 3 ? "#e0c488" : "#9a6a3e"); }
    for (let i = 0; i < 90; i++) { const x = rnd() * W, y = 226 + rnd() * 12; R(x, y, 1, 4, i % 2 ? "#6cb84a" : "#b4e890"); }
    [[14, 182, "#ff8cc6"], [306, 184, "#ffd23f"], [40, 234, "#fff"], [120, 236, "#c9b8f2"], [210, 235, "#ff8cc6"], [284, 234, "#ffd23f"]].forEach(([x, y, col]) => { R(x - 2, y, 5, 1, col); R(x, y - 2, 1, 5, col); R(x - 1, y - 1, 3, 3, col); R(x, y, 1, 1, "#ff8a1e"); });
    return c;
  })();

  function drawWorm(kind, x, y, now, spin) {
    const img = IMG[kind][reduceMotion ? 0 : Math.floor(now / 130 + x) % 2];
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (spin && !reduceMotion) ctx.rotate(spin);
    ctx.drawImage(img, -Math.round(img.width / 2), -Math.round(img.height / 2));
    ctx.restore();
  }
  function drawHen(f, now) {
    const on = f.y <= 0, step = f.walk > 0 && !reduceMotion ? Math.floor(f.walk / 95) % 2 : 0;
    const x = Math.round(f.x), y = Math.round(FLOOR - f.y);
    shadow(f.x, FLOOR + 1, 18 - Math.min(9, f.y / 10), 0.35);
    if (f.safe > 400 && f.stun <= 0 && !reduceMotion && Math.floor(now / 70) % 2 && state === "play") return;
    ctx.save();
    ctx.translate(x + (f.stun > 0 && !reduceMotion ? Math.round(Math.sin(now / 40) * 1.5) : 0), y);
    ctx.scale(f.face, 1);
    // Legs
    const legs = "#ffb62e", legD = "#d98f1e";
    const leg = (lx, lift, col) => { ctx.fillStyle = col; ctx.fillRect(lx, -10, 3, 10 - lift); ctx.fillRect(lx - 2, -2 - lift, 8, 2); };
    if (on) { leg(-7, step ? 3 : 0, legD); leg(2, step ? 0 : f.walk > 0 ? 3 : 0, legs); } else { ctx.fillStyle = legs; ctx.fillRect(-6, -9, 3, 5); ctx.fillRect(-8, -5, 6, 2); ctx.fillRect(3, -9, 3, 5); ctx.fillRect(1, -5, 6, 2); }
    // Body tips forward for a peck
    const p = f.peck > 0 && !tug ? Math.sin(clamp(f.peck / 170, 0, 1) * Math.PI) : 0;
    if (p || f.dash > 0) { ctx.translate(0, -9); ctx.rotate(f.dash > 0 ? 0.3 : 0.62 * p); ctx.translate(5 * p, 9); }
    if (tug) { const back = reduceMotion ? 0.12 : 0.12 + Math.sin(now / 60) * 0.05; ctx.translate(0, -9); ctx.rotate(-back); ctx.translate(0, 9); }
    const flap = !on || f.flapT > 0 || f.dash > 0;
    const wing = f.stun > 0 ? (Math.floor(now / 80) % 2 ? "up" : "rest") : flap ? (reduceMotion || Math.floor(now / 80) % 2 ? "up" : "out") : "rest";
    const bob = f.crop > 0 && !reduceMotion ? Math.round(Math.sin(f.crop / 40)) : 0;
    ctx.drawImage(HENS[f.n][(f.stun > 0 ? "hurt" : "calm") + wing], -24 - 12, -45 - 16 - bob);
    ctx.restore();
    const bx = f.x + f.face * 33, by = FLOOR - f.y - 29;
    if (f.worm) {
      const jig = reduceMotion ? 0 : Math.sin(now / 60) * 2;
      drawWorm(f.worm, bx + f.face * 4, by + 6 + jig, now, f.face * 0.9);
      bar(f.x - 16, FLOOR - f.y - 74, 32, 3, f.gulp / GULP[f.worm], "#7dff9d", "#4a3a72");
    }
    if (f.freeze > 0) { for (let i = 0; i < 3; i++) { ctx.fillStyle = "#c9b8f2"; ctx.fillRect(Math.round(f.x - 10 + i * 9), FLOOR - 74 - (reduceMotion ? 0 : Math.floor(now / 160 + i) % 3), 4, 4); } }
    if (f.stun > 0) for (let i = 0; i < 3; i++) { const a = (reduceMotion ? 0 : now / 200) + i * 2.1; ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(f.x + f.face * 14 + Math.cos(a) * 14) - 1, Math.round(FLOOR - f.y - 64 + Math.sin(a) * 4), 3, 3); }
    if (f.full) sparkles(f.x, FLOOR - 32 - f.y, 32, now, COLORS[f.n]);
    if (human(f.n) && state !== "over" && !f.worm) { ctx.fillStyle = mode === "two" ? COLORS[f.n] : "#ffffff"; const ty = Math.round(FLOOR - f.y - 72 + (reduceMotion ? 0 : Math.sin(now / 200) * 1.5)); ctx.fillRect(x - 2 + f.face * 12, ty, 5, 1); ctx.fillRect(x - 1 + f.face * 12, ty + 1, 3, 1); ctx.fillRect(x + f.face * 12, ty + 2, 1, 1); }
  }
  function drawScene(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    sprite(WALLACE[gaspT > 0 || tug ? 1 : 0], 124, 128);
    shadow(162, 166, 16, 0.3);
    sprite(YVY[tossPose > 230 ? 2 : tossPose > 0 ? 1 : tossT < 260 && state === "play" ? 1 : 0], 138, 104 - (tossPose > 230 && !reduceMotion ? 2 : 0));
    worms.forEach((w) => { if (w.st === "ground") { const sink = clamp((w.t - 2600) / 1000, 0, 1); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, FLOOR + 2); ctx.clip(); drawWorm(w.kind, w.x, FLOOR - 3 + sink * 7, now, 0); ctx.restore(); if (sink > 0) { ctx.fillStyle = "#7a5230"; ctx.fillRect(Math.round(w.x - 8), FLOOR, 16, 2); } } });
    const a = F.riot, b = F.beyonce;
    (a.y > b.y ? [a, b] : [b, a]).forEach((f) => drawHen(f, now));
    if (tug) {
      const l = F[tug.left], r = F[rivalOf(tug.left)], x0 = l.x + 29, x1 = r.x - 29, n = 10;
      for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), y = FLOOR - 34 + (reduceMotion ? 0 : Math.sin(now / 50 + i) * 1.5); ctx.fillStyle = "#8f4f16"; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 4, 6, 8); ctx.fillStyle = i % 2 ? "#c9803a" : "#e0a25a"; ctx.fillRect(Math.round(x) - 3, Math.round(y) - 4, 6, 5); }
      bar(100, 108, 120, 5, 1, "#4a3a72", "#4a3a72"); const px = 160 + tug.v * 60; ctx.fillStyle = COLORS[tug.left]; ctx.fillRect(100, 108, 60, 5); ctx.fillStyle = COLORS[rivalOf(tug.left)]; ctx.fillRect(160, 108, 60, 5); ctx.fillStyle = "#ff5a8a"; ctx.fillRect(Math.round(px) - 2, 104, 5, 13);
      text(touch ? "TAP PECK! FAST!" : "PECK! PECK! PECK!", 160, 124, { size: 7, color: reduceMotion || Math.floor(now / 120) % 2 ? "#ffd23f" : "#fff" });
    }
    worms.forEach((w) => { if (w.st === "air") { ctx.fillStyle = "rgba(43, 26, 82, .28)"; ctx.beginPath(); ctx.ellipse(w.x, FLOOR + 2, clamp(9 - w.y / 24, 3, 9), 2, 0, 0, Math.PI * 2); ctx.fill(); drawWorm(w.kind, w.x, FLOOR - w.y, now, w.t / 110 + w.spin); if (w.kind === "gold" || w.kind === "king") sparkles(w.x, FLOOR - w.y, 13, now); } });
    if (jay) { sprite(IMG.jay[reduceMotion ? 0 : Math.floor(now / 80) % 2], jay.x - 19, FLOOR - jay.y - 13, 1, jay.dir > 0); if (jay.worm) drawWorm(jay.worm, jay.x + jay.dir * 18, FLOOR - jay.y + 2, now, 0); }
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
  function drawHud(now) {
    ctx.fillStyle = "rgba(43, 26, 82, .94)";
    ctx.fillRect(0, 0, W, 22);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 22, W, 2);
    const side = (f, x, right) => {
      text(`${NAMES[f.n].toUpperCase()} ${f.count}`, x, 8, { align: right ? "right" : "left", size: 7, color: COLORS[f.n], outline: false });
      bar(right ? x - 76 : x, 16, 76, 3, f.meter, f.full ? (reduceMotion || Math.floor(now / 160) % 2 ? "#ffd23f" : "#fff") : "#ff8cc6", "#4a3a72");
    };
    side(F.riot, 6, false); side(F.beyonce, W - 6, true);
    const secs = Math.ceil(timeLeft / 1000);
    text(String(secs), W / 2, mode === "two" ? 11 : 8, { size: 9, color: secs <= 5 ? "#ff8c9a" : "#ffd23f", outline: false });
    if (mode !== "two") text(`LV${level}  ${score}`, W / 2, 18, { size: 5, outline: false });
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Mealworm Mayhem", W / 2, 52, { font: "logo", size: 32, color: "#ffb03f", outline: INK, ow: 5 });
    text("Yvy brought snacks. Nobody's sharing.", W / 2, 76, { size: 6, color: "#d4377f", outline: false });
    const rows = [["worm", "PECK TO GRAB A WORM"], ["gold", "GOLDEN ONES COUNT AS 3"], ["king", "JUMBO = TUG OF WAR"], ["twig", "TWIGS ARE NOT FOOD"]];
    rows.forEach(([k, label], i) => { const y = 93 + i * 14; drawWorm(k, 46, y, now, 0); text(label, 74, y, { size: 6, align: "left", color: INK, outline: false }); });
    text("Got one? Get away and GULP it", W / 2, 152, { size: 6, color: "#2f8f4e", outline: false });
    text("before she snatches it!", W / 2, 162, { size: 6, color: "#2f8f4e", outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.floor(now / 300) % 2;
    ctx.save(); ctx.translate(24, 138); ctx.scale(2 / 3, 2 / 3); ctx.drawImage(HENS.riot[b ? "calmup" : "calmrest"], 0, 0); ctx.restore();
    ctx.save(); ctx.translate(296, 138); ctx.scale(-2 / 3, 2 / 3); ctx.drawImage(HENS.beyonce[b ? "calmrest" : "calmout"], 0, 0); ctx.restore();
  }
  function drawRound() {
    const r = result, two = mode === "two";
    ctx.fillStyle = "rgba(43, 26, 82, .5)";
    ctx.fillRect(0, 24, W, H - 24);
    text(!r.winner ? "It's a tie!" : two || r.winner !== mode ? `${NAMES[r.winner]} wins!` : `Level ${level} cleared!`, W / 2, 78, { font: "logo", size: 36, color: "#ffd23f", outline: INK, ow: 6 });
    text(`RIOT ${r.a}`, W / 2 - 62, 112, { size: 10, color: COLORS.riot });
    text(`BEYONCE ${r.b}`, W / 2 + 56, 112, { size: 10, color: COLORS.beyonce });
    if (two) text(`ROUNDS  ${wins.riot} - ${wins.beyonce}`, W / 2, 136, { size: 8 });
    else if (r.bonus) text(`BONUS +${r.bonus}`, W / 2, 136, { size: 8, color: "#7dff9d" });
    else if (!r.winner) text("Same again!", W / 2, 136, { size: 8 });
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    const art = (n, w, x, y, s) => { ctx.save(); ctx.translate(x, y); ctx.scale(s, Math.abs(s)); ctx.drawImage(HENS[n][w], 0, 0); ctx.restore(); };
    if (mode === "two") {
      const w = wins.riot > wins.beyonce ? "riot" : "beyonce";
      text(`${NAMES[w]} wins it!`, W / 2, 64, { font: "logo", size: 32, color: "#ffa31a", outline: INK, ow: 5 });
      text(`ROUNDS ${wins.riot} - ${wins.beyonce}`, W / 2, 96, { size: 10, color: INK, outline: false });
      art(w, "calm" + (reduceMotion || Math.floor(now / 200) % 2 ? "up" : "rest"), 112, 108, 4 / 3);
      return;
    }
    text(`${NAMES[(result && result.winner) || rivalOf(mode)]} ate more!`, W / 2, 58, { font: "logo", size: 30, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`LEVEL ${level}   GULPED ${stats.gulps}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`SNATCHED ${stats.steals}   TUGS WON ${stats.tugs}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    art("riot", "calmrest", 34, 178, 2 / 3); art("beyonce", "calmrest", 288, 178, -2 / 3);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(GARDEN, 0, 0, W, H); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 950 ? (mode === "two" ? "Ready?" : `Level ${level}`) : "GO!", W / 2, 84, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "round") drawRound();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    [keysA, keysB].forEach((s) => Object.keys(s).forEach((k) => { s[k] = 0; }));
    endDrag();
    [padPeck, padSpecial].forEach((b) => b.classList.remove("is-down"));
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
  function backToTitle() {
    overMenu.hidden = true;
    menu.hidden = false;
    setState("title");
    document.getElementById("start").focus({ preventScroll: true });
  }
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame(mode);
  }
  document.getElementById("start").addEventListener("click", () => startGame("riot"));
  document.getElementById("startBey").addEventListener("click", () => startGame("beyonce"));
  const two = document.getElementById("startTwo");
  two.hidden = touch;                                // two players need a keyboard
  two.addEventListener("click", () => startGame("two"));
  document.getElementById("again").addEventListener("click", () => startGame(mode));
  document.getElementById("change").addEventListener("click", backToTitle);

  // Touch: a little joystick at the bottom left (up flaps), and anywhere in the garden works as one too
  let dragId = null, dragAt = { x: 0, y: 0 };
  function moveDrag(e) {
    const reach = Math.max(18, canvas.clientWidth * 0.07);
    const dx = (e.clientX - dragAt.x) / reach, dy = (e.clientY - dragAt.y) / reach, d = Math.hypot(dx, dy);
    drag.x = d > 1 ? dx / d : dx;
    drag.y = d > 1 ? dy / d : dy;
    knob.style.transform = `translate(${drag.x * 60}%, ${drag.y * 60}%)`;
  }
  function startDrag(e, x, y, el) {
    dragId = e.pointerId;
    dragAt = { x, y };
    drag.on = true;
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    moveDrag(e);
  }
  function endDrag() { dragId = null; drag.on = false; drag.x = drag.y = 0; knob.style.transform = ""; }
  stick.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    const r = stick.getBoundingClientRect();
    startDrag(e, r.left + r.width / 2, r.top + r.height / 2, stick);
  });
  [stick, canvas].forEach((el) => {
    el.addEventListener("pointermove", (e) => { if (e.pointerId === dragId) moveDrag(e); });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, (e) => { if (e.pointerId === dragId) endDrag(); }));
  });
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; two.hidden = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    if (mode !== "two" && dragId === null) startDrag(e, e.clientX, e.clientY, canvas);
  });
  [[padPeck, "peck"], [padSpecial, "sup"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); keysA[k] = 1; if (k === "peck") tugTap(keysA); });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keysA[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  // Every tap counts in a tug of war, however fast
  function tugTap(set) { if (tug && state === "play") pull(mode === "two" ? (set === keysA ? "riot" : "beyonce") : mode); }

  // One player: arrows or WASD, Space pecks, Shift or Enter for the special. Two: Riot WASD + F G, Beyonce arrows + , .
  const A = { a: "l", d: "r", w: "u", s: "d", f: "peck", g: "sup" };
  const B = { arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d", ",": "peck", ".": "sup" };
  const SOLO = { " ": "peck", j: "peck", shift: "sup", enter: "sup", k: "sup" };
  const slot = (key) => (A[key] ? [keysA, A[key]] : B[key] ? [keysB, B[key]] : mode !== "two" && SOLO[key] ? [keysA, SOLO[key]] : null);
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase(), s = slot(key);
    let handled = true;
    if (playing() && s) { s[0][s[1]] = 1; if (s[1] === "peck" && !e.repeat) tugTap(s[0]); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const s = slot(e.key.toLowerCase()); if (s) s[0][s[1]] = 0; });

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
