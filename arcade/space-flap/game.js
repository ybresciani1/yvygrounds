/*
 * 🚀 Riot's Space Flap: a YvyGrounds arcade game.
 * Riot (the Buff Laced Polish with the pom-pom over her eyes) flaps through
 * outer space with a rainbow behind her, past the garden planets. Steer up and
 * down, gobble mealworms, corn and passion fruit, and dodge the space rocks.
 * A rainbow star lets her smash through everything for a few seconds. And
 * yes, Beyonce followed her all the way up here.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const TRIES = 3;
  const BEST_KEY = "yvy-spaceflap-best";
  const MUTE_KEY = "yvy-arcade-muted";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const pauseBtn = document.getElementById("pause");
  const menu = document.getElementById("menu");
  const overMenu = document.getElementById("overMenu");
  const pad = document.getElementById("pad");
  const padUp = document.getElementById("padUp");
  const padDown = document.getElementById("padDown");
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
  /* ---------- Riot and Beyonce, side-on (facing right): mood (calm, hurt) x wing (rest, up, out) ---------- */
  const WINGS = ["rest", "up", "out", "back", "down"];  // back and down are for flying
  function bird(name, c) {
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
        else if (w === "back") { tri([[26, 33], [42, 38], [0, 41]], c.dark); tri([[28, 34], [40, 38], [5, 40]], c.mid); oval(34, 36, 7, 3.6, c.base); line(34, 36, 10, 39, 1, c.lace); line(36, 38, 15, 40, 1, c.lace); }
        else if (w === "down") { tri([[26, 35], [42, 38], [12, 60]], c.dark); tri([[28, 36], [40, 38], [15, 56]], c.mid); oval(34, 37, 7, 4, c.base); line(33, 38, 18, 54, 1, c.lace); line(37, 38, 24, 52, 1, c.lace); }
        else if (w === "out") { tri([[26, 34], [28, 46], [60, 40]], c.dark); tri([[27, 35], [29, 45], [57, 40]], c.mid); oval(32, 40, 7, 5, c.base); line(34, 38, 54, 39, 1, c.lace); line(34, 42, 52, 41, 1, c.lace); }
        else { oval(28, 39, 11, 7.6, c.dark); oval(29, 38, 10.4, 7, c.mid); oval(30, 37, 8, 5, c.base); [[22, 37], [26, 40], [31, 41], [27, 35], [33, 37]].forEach(([x, y]) => { r(x, y, 3, 1, c.lace); r(x + 1, y + 1, 3, 1, c.lace); }); }
      });
    }));
    return frames;
  }
  const RIOT = bird("riot", { base: "#f2dcb8", light: "#f9ead0", mid: "#e2c596", dark: "#c99a62", lace: "#cda16a", pom: "#fbeed6", pomD: "#e2c596", pomL: "#e8cfa4" });
  const BEY = bird("bey", { base: "#c98a3e", light: "#e0a552", mid: "#a8662a", dark: "#40281c", lace: "#40281c", pom: "#40281c", pomD: "#26150f", pomL: "#c9862e", eye: true });
  /* ---------- Snacks, rocks and power-ups ---------- */
  const IMG = {
    worm: [0, 1].map((n) => pix(14, 8, ({ oval, r }) => {
      for (let i = 0; i < 5; i++) { const x = 2 + i * 2.4, y = 4 + Math.sin(i * 1.3 + n * 1.6) * 1.4; oval(x, y, 2, 2, "#b07a3c"); oval(x, y - 0.4, 1.6, 1.5, "#e8b46a"); }
      r(12, 3 + n, 1, 1, INK);
    })),
    corn: pix(8, 9, ({ oval, r }) => { oval(4, 5, 3.2, 3.8, "#e0a020"); oval(4, 4.6, 2.6, 3.2, "#ffd23f"); r(3, 2, 2, 2, "#fff6c2"); }),
    fruit: pix(16, 17, ({ oval, r, line }) => {
      oval(8, 10, 6.6, 6.4, "#4a2160"); oval(8, 9.6, 6, 5.8, "#7a3a8f"); oval(6, 7.6, 2.2, 1.8, "#a86cc0");
      [[5, 12], [10, 8], [11, 12], [7, 14]].forEach(([x, y]) => r(x, y, 1, 1, "#c99ad8"));
      line(8, 4, 9, 1, 1, "#5a3a20"); oval(11.5, 2, 2.6, 1.4, "#4fa64a");
    }),
    star: [0, 1].map((n) => pix(18, 18, ({ g }) => {
      const cols = ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"];
      for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
        const dx = x - 8.5, dy = y - 9, a = Math.atan2(dy, dx) + Math.PI / 2, k = Math.abs((((a / (Math.PI * 2)) * 5) % 1 + 1) % 1 - 0.5) * 2, edge = 3.6 + 5.4 * k, d = Math.hypot(dx, dy);
        if (d < edge) { g.fillStyle = d > edge - 1.2 ? "#ffffff" : cols[(Math.floor(d * 1.3) + n * 3) % 6]; g.fillRect(x, y, 1, 1); }
      }
    })),
    heart: pix(15, 14, ({ r, oval, tri }) => { oval(4.5, 4.5, 4, 4, "#c9284e"); oval(10.5, 4.5, 4, 4, "#c9284e"); tri([[0.5, 5], [14.5, 5], [7.5, 13.5]], "#c9284e"); oval(4.5, 4.2, 3.2, 3.2, "#ff5a8a"); oval(10.5, 4.2, 3.2, 3.2, "#ff5a8a"); tri([[1.5, 5], [13.5, 5], [7.5, 12]], "#ff5a8a"); r(3, 2, 2, 2, "#ffd6e6"); }),
    feather: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#e2c596"); oval(3.4, 4.4, 1.8, 3.4, "#fbeed6"); line(4, 2, 4, 12, 1, "#a87a48"); }),
    plucked: pix(8, 13, ({ oval, line }) => { oval(4, 5, 3.2, 5, "#4a3a72"); line(4, 2, 4, 12, 1, "#5a4a86"); }),
    // Space rocks in three sizes, lumpy, with craters
    rock: [8, 12, 17].map((R, n) => pix(R * 2 + 2, R * 2 + 2, ({ g, oval }) => {
      const c = R + 1;
      for (let y = 0; y < R * 2 + 2; y++) for (let x = 0; x < R * 2 + 2; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, a = Math.atan2(dy, dx), rr = R * (0.86 + 0.1 * Math.sin(a * 3 + n) + 0.05 * Math.sin(a * 7)), d = Math.hypot(dx, dy);
        if (d < rr) { const lit = dx + dy < -R * 0.3; g.fillStyle = d > rr - 1.3 ? "#3c2f5e" : lit ? "#a597c4" : dx + dy > R * 0.6 ? "#5d4f84" : "#7b6da2"; g.fillRect(x, y, 1, 1); }
      }
      [[0.3, 0.2, 0.22], [-0.25, 0.3, 0.16], [0.1, -0.35, 0.14]].forEach(([ox, oy, s]) => { oval(c + ox * R, c + oy * R, R * s + 0.6, R * s + 0.6, "#5d4f84"); oval(c + ox * R + 0.5, c + oy * R + 0.5, R * s, R * s, "#6b5d92"); });
    })),
  };
  const ROCK_R = [7, 10.5, 15];   // hit sizes (a little smaller than they look)

  // Garden planets, far away
  const PLANETS = [
    pix(60, 60, ({ oval, tri, r }) => { oval(30, 32, 26, 25, "#a8202c"); oval(29, 31, 25, 24, "#e8352e"); oval(22, 23, 9, 6, "#ff7a6a"); oval(20, 21, 3, 2, "#ffc4b8"); [[30, 8], [22, 10], [38, 10], [26, 6], [34, 6]].forEach(([x, y], i) => tri([[30, 11], [x, y - 3], [x + (i % 2 ? 4 : -4), y + 2]], i % 2 ? "#3c8a3a" : "#4fa64a")); r(29, 3, 2, 6, "#3c8a3a"); }),
    pix(76, 50, ({ oval, line }) => {
      oval(38, 25, 18, 18, "#3c8a3a"); oval(37, 24, 17, 17, "#6cc04a"); oval(31, 19, 6, 4, "#a8e384");
      for (let i = -3; i <= 3; i++) line(38, 40, 38 + i * 5, 10, 1, "#4fa64a");
      for (let x = 2; x < 74; x++) { const y = 25 + (x - 38) * 0.18 + Math.sin(((x - 2) / 72) * Math.PI) * 5; if (x < 22 || x > 54 || y > 30) oval(x, y, 1, 1.2, "#e8c070"); }
    }),
    pix(30, 30, ({ oval }) => { oval(15, 15, 13, 13, "#cfc8e0"); oval(14, 14, 12, 12, "#ece8f6"); [[10, 10, 3], [19, 18, 2.4], [11, 19, 1.8], [19, 9, 1.4]].forEach(([x, y, s]) => oval(x, y, s, s, "#c3bad8")); }),
    pix(40, 40, ({ oval }) => { oval(20, 20, 18, 18, "#2a5fb0"); oval(19, 19, 17, 17, "#3f8ad8"); oval(13, 14, 6, 5, "#4fa64a"); oval(25, 24, 7, 4, "#4fa64a"); oval(22, 9, 5, 2, "#ffffff"); oval(14, 27, 4, 2, "#ffffff"); }),
  ];

  /* ---------- The flight ---------- */
  const RIOT_X = 80, TOP = 30, BOT = 230;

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
  // A chicken voice: a buzzy note through a beak-shaped filter, with a quick pitch bend
  function cry(f1, f2, dur, delay, vol) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), bp = a.createBiquadFilter(), g = a.createGain();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    bp.type = "bandpass"; bp.frequency.value = 1500; bp.Q.value = 1.5;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.25, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(bp).connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function hiss(dur, vol, freq, type, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    noise(0.001, 0.0001, 100); // makes sure the noise buffer exists
    const t = a.currentTime + (delay || 0), src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf;
    fl.type = type || "lowpass"; fl.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(a.destination);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  const squawk = (d) => { cry(720, 1050, 0.08, d, 0.3); cry(1000, 520, 0.24, d + 0.08, 0.3); }; // BAWK!
  const SFX = {
    flap: () => hiss(0.06, 0.05, 2200, "bandpass"),
    munch: (n) => { tone(600 + Math.min(n, 20) * 40, 0, 0.04, "square", 0.04); tone(900 + Math.min(n, 20) * 40, 0, 0.04, "square", 0.035, 0.04); },
    fruit: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.06, i * 0.05)); cry(700, 950, 0.08, 0.2, 0.2); },
    hit: () => { hiss(0.3, 0.3, 900); tone(160, 45, 0.25, "sine", 0.35); squawk(0.12); },
    smash: () => { hiss(0.22, 0.22, 2500, "highpass"); tone(220, 60, 0.15, "sine", 0.25); [988, 1319, 1568].forEach((f, i) => tone(f, 0, 0.07, "square", 0.035, i * 0.04)); },
    star: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0, 0.12, "triangle", 0.06, i * 0.06)); hiss(0.5, 0.1, 3000, "highpass", 0.1); },
    starEnd: () => [1047, 784, 659].forEach((f, i) => tone(f, 0, 0.1, "triangle", 0.05, i * 0.07)),
    heart: () => [660, 880, 1175].forEach((f, i) => tone(f, 0, 0.1, "triangle", 0.06, i * 0.07)),
    bey: () => { cry(520, 700, 0.1, 0, 0.28); cry(640, 380, 0.3, 0.12, 0.28); },          // Beyonce's grumpy BAWWK
    beyBonk: () => { tone(300, 900, 0.2, "triangle", 0.08); cry(900, 1300, 0.1, 0.05, 0.25); cry(1200, 600, 0.3, 0.15, 0.25); },
    go: () => [523, 659, 784].forEach((f, i) => tone(f, 0, 0.1, "square", 0.045, i * 0.08)),
    mile: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0, 0.16, "triangle", 0.04, i * 0.1)),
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
  /* ---------- Music: "Bok Bok Space Bop", an original chiptune with a chicken in the band ----------
   * 150 beats a minute, 16 bars that loop (about 26 seconds). Square-wave lead, bouncing bass,
   * a cluck for the snare, "bok bok BAGAWK" fills, and in the middle Riot takes the melody herself.
   * Written as eighth notes: a note name, "-" holds, "." rests, "K" clucks, "Q" is a big BAWK. */
  const SONG = {
    a: [
      "B4 . G#4 B4 E5 . D#5 B4", "C#5 . E5 C#5 G#4 . E4 G#4", "A4 C#5 E5 C#5 A4 B4 C#5 E5", "D#5 - B4 - F#4 . K K",
      "B4 . G#4 B4 E5 . F#5 G#5", "E5 . C#5 E5 G#5 . F#5 E5", "C#5 E5 A5 G#5 F#5 E5 D#5 C#5", "B4 - D#5 - K K K Q",
    ],
    b: [   // Riot sings this part
      "A4 A4 . C#5 E5 . C#5 .", "B4 B4 . D#5 F#5 . D#5 .", "G#4 B4 D#5 B4 G#4 B4 D#5 F#5", "E5 - D#5 - C#5 - B4 -",
      "C#5 C#5 . E5 A5 . G#5 F#5", "D#5 D#5 . F#5 B5 . A5 G#5", "G#5 E5 B4 E5 G#5 E5 B4 G#4", "E5 - - - K . K Q",
    ],
    chords: ["E", "C#", "A", "B", "E", "C#", "A", "B", "A", "B", "G#", "C#", "A", "B", "E", "E"],
  };
  const NOTE = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
  const hz = (name) => { const m = /^([A-G]#?)(\d)$/.exec(name); return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12); };
  const BARS = SONG.a.concat(SONG.b).map((bar) => bar.split(" "));
  const EIGHTH = 60 / 150 / 2;
  let bus = null, songOn = false, songAt = 0, songStep = 0;
  function musicBus() {
    const a = audio();
    if (a && !bus) { bus = a.createGain(); bus.gain.value = 0; bus.connect(a.destination); }
    return bus;
  }
  function voice(type, f1, f2, t, dur, vol, filt) {
    const a = actx, o = a.createOscillator(), g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.setValueAtTime(vol, t + Math.max(0.011, dur - 0.04));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (filt) { const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = filt; bp.Q.value = 1.5; o.connect(bp).connect(g); } else o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function drum(t, dur, vol, freq, type) {
    noise(0.001, 0.0001, 100); // makes sure the noise buffer exists
    const a = actx, src = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    src.buffer = noiseBuf; fl.type = type; fl.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl).connect(g).connect(bus);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  const songCluck = (t, v) => { voice("sawtooth", 620, 820, t, 0.05, 0.13 * v, 1500); voice("sawtooth", 780, 560, t + 0.05, 0.07, 0.13 * v, 1500); };
  const songBawk = (t) => { voice("sawtooth", 700, 1050, t, 0.08, 0.17, 1500); voice("sawtooth", 1000, 540, t + 0.08, 0.2, 0.17, 1500); };
  function playStep(step, t) {
    const bar = Math.floor(step / 8), i = step % 8, note = BARS[bar][i], riotSings = bar >= 8;
    // Lead
    if (note === "K") songCluck(t, 1.2);
    else if (note === "Q") songBawk(t);
    else if (note !== "-" && note !== ".") {
      let len = 1;
      while (i + len < 8 && BARS[bar][i + len] === "-") len++;
      const f = hz(note), dur = EIGHTH * len * 0.92;
      if (riotSings) { voice("sawtooth", f * 1.06, f, t, Math.min(dur, 0.16), 0.15, 1400); if (dur > 0.2) voice("sawtooth", f, f * 0.94, t + 0.16, dur - 0.16, 0.11, 1400); }
      else { voice("square", f, 0, t, dur, 0.05); voice("square", f * 2, 0, t, Math.min(dur, 0.05), 0.012); }
    }
    // Bass: root, octave up, bouncing on every eighth
    const root = hz(SONG.chords[bar] + "2") * (SONG.chords[bar] === "G#" || SONG.chords[bar] === "A" || SONG.chords[bar] === "B" ? 1 : 2);
    voice("triangle", i % 2 ? root * 2 : root, 0, t, EIGHTH * 0.85, 0.14);
    // A little arpeggio sparkle on the offbeats
    if (i % 2) voice("square", root * 4 * [1, 1.26, 1.5, 2][(i >> 1) % 4], 0, t, 0.04, 0.012);
    // Drums: kick, cluck snare, hi-hat
    if (i === 0 || i === 4) voice("sine", 150, 45, t, 0.14, 0.32);
    if (i === 2 || i === 6) { drum(t, 0.08, 0.12, 1800, "bandpass"); if (!riotSings || i === 6) songCluck(t, 0.5); }
    drum(t, 0.03, i % 2 ? 0.05 : 0.03, 7000, "highpass");
  }
  function song(on) {
    songOn = on && !muted;
    const b = musicBus();
    if (!b) return;
    const now = actx.currentTime;
    b.gain.cancelScheduledValues(now);
    b.gain.setValueAtTime(b.gain.value, now);
    b.gain.linearRampToValueAtTime(songOn ? 0.8 : 0, now + (songOn ? 0.05 : 0.12));
    if (songOn && songAt < now) songAt = now + 0.06;
  }
  function songTick() {
    if (!songOn || !actx || actx.state !== "running") return;
    if (songAt < actx.currentTime - 0.2) songAt = actx.currentTime + 0.05; // after a hiccup, don't rush to catch up
    while (songAt < actx.currentTime + 0.18) {
      playStep(songStep, songAt);
      songAt += EIGHTH;
      songStep = (songStep + 1) % (BARS.length * 8);
    }
  }
  const muteOnly = setMuted;
  setMuted = (on) => { muteOnly(on); song(!on && (state === "title" || playing()) && heard); };
  let heard = false;   // browsers only allow sound after the first tap or key
  const firstTouch = () => { if (heard) return; heard = true; audio(); if (state === "title") song(true); };
  window.addEventListener("pointerdown", firstTouch, true);
  window.addEventListener("keydown", firstTouch, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) song(false); else if (state !== "paused" && state !== "over") song(heard); });
  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "Barnyard Hopper"], [1500, "Sky Chicken"], [4000, "Moon Pecker"], [8000, "Comet Clucker"],
    [14000, "Star Hen"], [22000, "Galaxy Pom-Pom"], [35000, "Queen of the Cosmos"],
  ];
  let state = "title";          // title, ready, play, down, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let score = 0, dist = 0, tries = TRIES, speed = 130, worldX = 0, combo = 0, comboT = 0, nextSpawn = 0, nextMile = 1000;
  let starT = 0, heartT = 0, shakeT = 0, beyT = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  let stats = { worms: 0, corn: 0, fruit: 0, smashed: 0, bestCombo: 0, beyBonks: 0, hits: 0 };
  const riot = { y: 130, vy: 0, safe: 0, flapT: 0 };
  const things = [], trail = [], bits = [], popups = [], planets = [], stars = [];
  let bey = null;               // Beyonce, when she shows up
  const keys = { up: 0, down: 0 };
  let aimY = null;              // where a finger is pointing

  const playing = () => state === "play" || state === "ready" || state === "down";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp(dist / 4000, 0, 1);
  const mult = () => 1 + Math.min(4, Math.floor(combo / 6));

  // Star field: three layers drifting at different speeds
  for (let i = 0; i < 90; i++) stars.push({ x: rand(0, W), y: rand(22, H), z: pick([0.08, 0.2, 0.45]), tw: rand(0, 6) });

  /* ---------- What's coming ---------- */
  function add(kind, x, y, extra) { things.push(Object.assign({ kind, x, y, t: rand(0, 1000) }, extra || {})); }
  function snackRow(x, n, y0, amp, kind) { for (let i = 0; i < n; i++) add(kind, x + i * 18, clamp(y0 + Math.sin(i * 0.55) * amp, TOP + 6, BOT - 6)); return n * 18; }
  function spawn() {
    const x = worldX + W + 30, h = hard(), r = Math.random();
    let len;
    if (r < 0.32 - h * 0.08) {
      // A snack wave
      len = snackRow(x, 7 + Math.floor(rand(0, 5)), rand(60, 200), rand(0, 40), Math.random() < 0.6 ? "worm" : "corn");
    } else if (r < 0.62) {
      // A wall of rocks with a gap (and a snack in the gap)
      const gap = rand(60, 200), half = lerp(42, 26, h);
      for (let y = TOP + 8; y < BOT; y += rand(24, 34)) if (Math.abs(y - gap) > half + 10) add("rock", x + rand(-8, 8), y, { s: Math.random() < 0.6 ? 1 : 0 });
      add(Math.random() < 0.2 ? "fruit" : "worm", x, gap);
      len = 60;
    } else if (r < 0.88) {
      // A rock field with snacks in between
      len = lerp(200, 320, h);
      const n = Math.round(lerp(3, 9, h));
      for (let i = 0; i < n; i++) add("rock", x + rand(0, len), rand(TOP + 10, BOT - 10), { s: Math.random() < 0.25 + h * 0.2 ? 2 : Math.random() < 0.5 ? 1 : 0, vy: Math.random() < 0.3 + h * 0.3 ? rand(-25, 25) : 0 });
      for (let i = 0; i < 6; i++) add("corn", x + 20 + i * (len / 6), rand(TOP + 10, BOT - 10));
    } else {
      // A big rock with a passion fruit tucked behind it
      const y = rand(70, 190);
      add("rock", x, y, { s: 2 });
      add("fruit", x + 46, y + (Math.random() < 0.5 ? -1 : 1) * 30);
      len = 80;
    }
    // Remove snacks stuck inside rocks
    for (let i = things.length - 1; i >= 0; i--) {
      const q = things[i];
      if (q.kind === "rock" || q.x < x - 40) continue;
      if (things.some((o) => o.kind === "rock" && Math.hypot(o.x - q.x, o.y - q.y) < ROCK_R[o.s] + 9)) things.splice(i, 1);
    }
    // Power-ups now and then
    if (Math.random() < 0.07) add("star", x + len + 30, rand(70, 190));
    else if (tries < TRIES && Math.random() < 0.05) add("heart", x + len + 30, rand(70, 190));
    nextSpawn = worldX + len + lerp(170, 90, h) + rand(0, 60);
  }

  function startGame() {
    audio();
    score = 0; dist = 0; tries = TRIES; speed = 130; worldX = 0; combo = 0; comboT = 0; nextMile = 1000; newBest = false;
    starT = 0; heartT = 0; shakeT = 0; beyT = 30000; bey = null; aimY = null;
    stats = { worms: 0, corn: 0, fruit: 0, smashed: 0, bestCombo: 0, beyBonks: 0, hits: 0 };
    things.length = trail.length = bits.length = popups.length = planets.length = 0;
    Object.assign(riot, { y: 130, vy: 0, safe: 0, flapT: 0 });
    nextSpawn = 260;
    planets.push({ n: 0, x: 250, y: 60, k: 0.05 });
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("ready");
    heard = true;
    songStep = 0; songAt = 0;
    song(true);
  }

  function gotHit(why) {
    if (riot.safe > 0 || starT > 0 || state !== "play") return;
    tries--;
    stats.hits++;
    combo = 0;
    SFX.hit();
    if (!reduceMotion) shakeT = 300;
    burst(RIOT_X, riot.y, 22, ["#f9ead0", "#e2c596", "#fbeed6", "#c99a62"], 0.16);
    popup(why, RIOT_X + 30, riot.y - 24, "#ffd6ec");
    riot.safe = 1800;
    if (tries <= 0) { riot.vy = 60; setState("down"); }
  }

  function updatePlay(dt) {
    const s = dt / 1000;
    speed = Math.min(330, 130 + dist * 0.05) * (starT > 0 ? 1.5 : 1);
    worldX += speed * s;
    dist += (speed * s) / 10;
    score += (speed * s) / 10;
    if (dist > nextMile) { nextMile += 1000; SFX.mile(); popup(`${Math.round(nextMile - 1000)} LIGHT-YARDS!`, W / 2, 70, "#fff6c2"); }
    if (riot.safe > 0) riot.safe -= dt;
    if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
    if (starT > 0 && (starT -= dt) <= 0) SFX.starEnd();
    // Steering: keys push, a finger pulls her toward it
    const want = aimY != null ? clamp((aimY - riot.y) * 7, -230, 230) : (keys.down - keys.up) * 190;
    riot.vy += (want - riot.vy) * Math.min(1, dt / 90);
    riot.y = clamp(riot.y + riot.vy * s, TOP + 4, BOT - 4);
    if ((riot.flapT -= dt) <= 0) { riot.flapT = riot.vy < -40 ? 160 : 300; SFX.flap(); }
    trail.unshift({ wx: worldX + RIOT_X, y: riot.y });
    if (trail.length > 80) trail.pop();
    if (worldX > nextSpawn) spawn();
    // Planets drift by now and then
    if (!planets.length || planets[planets.length - 1].x < 60) { if (Math.random() < 0.004) planets.push({ n: Math.floor(rand(0, PLANETS.length)), x: W + 50, y: rand(50, 190), k: pick([0.04, 0.07, 0.1]) }); }
    // Beyonce
    if (!bey && (beyT -= dt) <= 0) { bey = { x: W + 40, y: riot.y, warn: 1300, vy: 0, bonk: 0 }; SFX.bey(); }
    if (bey) {
      if (bey.warn > 0) { bey.warn -= dt; bey.y += clamp(riot.y - bey.y, -1, 1) * 60 * s; }
      else if (bey.bonk > 0) { bey.x += 160 * s; bey.y -= 120 * s; bey.bonk -= dt; }
      else {
        bey.x -= (60 + hard() * 40) * s;
        if (bey.x > RIOT_X + 70) bey.y += clamp(riot.y - bey.y, -1, 1) * Math.min(Math.abs(riot.y - bey.y) * 3, lerp(55, 85, hard())) * s; // up close she commits
        if (Math.abs(bey.x - RIOT_X) < 20 && Math.abs(bey.y - riot.y) < 16) {
          if (starT > 0) { bey.bonk = 1400; stats.beyBonks++; score += 500; SFX.beyBonk(); popup("BOUNCED HER! +500", bey.x, bey.y - 24, "#ff8cc6"); burst(bey.x, bey.y, 16, ["#ffd23f", "#ffffff", "#ff8cc6"], 0.14); if (!reduceMotion) shakeT = 150; }
          else gotHit("BEYONCE!");
        }
      }
      if (bey && (bey.x < -50 || bey.y < -40)) { bey = null; beyT = rand(lerp(40000, 25000, hard()), lerp(55000, 35000, hard())); }
    }
    // Snacks, rocks and power-ups
    const wx = worldX + RIOT_X;
    for (let i = things.length - 1; i >= 0; i--) {
      const q = things[i];
      if (q.vy) { q.y += q.vy * s; if (q.y < TOP + 8 || q.y > BOT - 8) q.vy = -q.vy; }
      const dx = q.x - wx, dy = q.y - riot.y;
      if (q.x < worldX - 40) { things.splice(i, 1); continue; }
      if (q.kind === "rock") {
        if (Math.hypot(dx, dy) < ROCK_R[q.s] + 8) {
          if (starT > 0) {
            things.splice(i, 1); stats.smashed++;
            const pts = 50 * mult(); score += pts;
            SFX.smash(); popup(`+${pts}`, q.x - worldX, q.y - 14, "#c9b8f2");
            burst(q.x - worldX, q.y, 16, ["#7b6da2", "#a597c4", "#5d4f84", "#ffd23f"], 0.16);
          } else if (riot.safe <= 0) { things.splice(i, 1); burst(q.x - worldX, q.y, 12, ["#7b6da2", "#a597c4"], 0.12); gotHit("BONK!"); if (state !== "play") return; }
        }
      } else if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
        things.splice(i, 1);
        const sx = q.x - worldX;
        if (q.kind === "worm" || q.kind === "corn") {
          combo++; comboT = 1600; stats.bestCombo = Math.max(stats.bestCombo, combo);
          stats[q.kind === "worm" ? "worms" : "corn"]++;
          const pts = (q.kind === "worm" ? 10 : 5) * mult(); score += pts;
          SFX.munch(combo);
          burst(sx, q.y, 4, q.kind === "worm" ? ["#e8b46a", "#b07a3c"] : ["#ffd23f", "#fff6c2"], 0.06);
          if (combo % 6 === 0 && combo <= 24) popup(`x${mult()} SNACKS!`, sx, q.y - 16, "#ffe27c");
        } else if (q.kind === "fruit") {
          stats.fruit++; const pts = 200 * mult(); score += pts; combo += 3; comboT = 1600;
          SFX.fruit(); popup(`PASSION FRUIT! +${pts}`, sx, q.y - 18, "#e6a8ff"); burst(sx, q.y, 14, ["#7a3a8f", "#c99ad8", "#ffd23f"], 0.12);
        } else if (q.kind === "star") {
          starT = 5500; SFX.star(); popup("RAINBOW RIOT!", W / 2, 90, "#fff6c2"); burst(sx, q.y, 20, ["#ff8cc6", "#ffe27c", "#a8e384", "#9fd8f2"], 0.16);
        } else {
          heartT = 900; SFX.heart();
          if (tries < TRIES) { tries++; popup("+1 FEATHER", sx, q.y - 16, "#ff8cc6"); } else { score += 250; popup("+250", sx, q.y - 16, "#ff8cc6"); }
        }
      }
    }
  }

  function endGame() {
    score = Math.floor(score);
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.beyBonks >= 2) quip = "Beyonce has been bounced. Twice. In space.";
    else if (stats.bestCombo >= 40) quip = "That was one long, beautiful snack.";
    else if (stats.fruit >= 5) quip = "Passion fruit tastes better in zero gravity.";
    else if (stats.worms + stats.corn < 10) quip = "Riot says: next time, more snacks.";
    else quip = pick(["Riot can't see a thing and she still did that.", "Back to the coop for a space nap.", "One small flap for a hen...", "The pom-pom is aerodynamic, actually."]);
    song(false);
    SFX.end();
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "space-flap", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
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
    songTick();
    const s = dt / 1000;
    if (state === "ready") {
      worldX += 60 * s;
      trail.unshift({ wx: worldX + RIOT_X, y: riot.y }); if (trail.length > 80) trail.pop();
      if (stateT > 1500) { setState("play"); SFX.go(); }
    } else if (state === "play") updatePlay(dt);
    else if (state === "down") {
      // Out of feathers: Riot tumbles gently down and away
      worldX += 60 * s; riot.vy += 120 * s; riot.y += riot.vy * s;
      if (stateT > 1800) endGame();
    }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    // Stars and planets drift even on the title screen
    const drift = state === "title" || state === "over" ? 40 : state === "paused" ? 0 : speed;
    stars.forEach((st) => { st.x -= drift * st.z * s; if (st.x < -2) { st.x = W + 2; st.y = rand(22, H); } });
    planets.forEach((p) => { p.x -= drift * p.k * s; });
    for (let i = planets.length - 1; i >= 0; i--) if (planets[i].x < -80) planets.splice(i, 1);
    if (heartT > 0) heartT -= dt;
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
  const RAINBOW = ["#ff5a8a", "#ffa24a", "#ffe27c", "#7ed957", "#5cc8f2", "#9f7ae6"];
  function drawSpace(now) {
    ctx.fillStyle = "#140c33"; ctx.fillRect(0, 0, W, H);
    // A soft nebula band
    ctx.globalAlpha = 0.18;
    [["#7a3a8f", 70, 60], ["#2a5fb0", 170, 46], ["#c9284e", 120, 30]].forEach(([c, y, rr]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(W / 2, y, W * 0.7, rr, -0.15, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    stars.forEach((st) => {
      const tw = reduceMotion ? 1 : 0.55 + 0.45 * Math.sin(now / 300 + st.tw);
      ctx.globalAlpha = st.z > 0.3 ? 1 : tw * (st.z > 0.1 ? 0.85 : 0.6);
      ctx.fillStyle = st.z > 0.3 ? "#ffffff" : st.z > 0.1 ? "#c9b8f2" : "#7d6ab8";
      const x = Math.round(st.x), y = Math.round(st.y);
      if (st.z > 0.3) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else ctx.fillRect(x, y, 1, 1);
    });
    ctx.globalAlpha = 1;
    planets.forEach((p) => { const img = PLANETS[p.n]; ctx.globalAlpha = 0.5; ctx.drawImage(img, Math.round(p.x - img.width / 2), Math.round(p.y - img.height / 2)); });
    ctx.globalAlpha = 1;
  }
  function drawTrail(now) {
    if (trail.length < 2) return;
    const bright = starT > 0, len = Math.min(trail.length, 34 + Math.min(40, combo * 2));
    for (let i = 1; i < len; i++) {
      const a = trail[i], b = trail[i - 1], x0 = Math.round(a.wx - worldX) - 16, x1 = Math.round(b.wx - worldX) - 16;
      if (x1 < -4) break;
      const fade = 1 - i / len, wob = reduceMotion ? 0 : Math.round(Math.sin(now / 80 + a.wx / 18) * 1.5);
      ctx.globalAlpha = bright ? 1 : Math.min(1, fade * 1.3);
      RAINBOW.forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(x0, Math.round(a.y) - 9 + k * 3 + wob, Math.max(1, x1 - x0 + 1), 3); });
    }
    ctx.globalAlpha = 1;
  }
  function drawHen(set, x, y, flip, now, hurt) {
    const wing = reduceMotion ? "back" : ["up", "back", "down", "back"][Math.floor(now / 90) % 4];
    const img = set[(hurt ? "hurt" : "calm") + wing], k = 2 / 3;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -38 * k, -38 * k, 72 * k, 64 * k);
    ctx.restore();
  }
  function drawRiot(now) {
    if (riot.safe > 0 && state === "play" && !reduceMotion && Math.floor(now / 80) % 2) return;
    const tilt = clamp(riot.vy / 900, -0.25, 0.25) + (state === "down" ? stateT / 400 : 0);
    if (starT > 0) { ctx.fillStyle = `rgba(255, 246, 194, ${0.25 + (reduceMotion ? 0 : Math.sin(now / 60) * 0.1)})`; ctx.beginPath(); ctx.arc(RIOT_X, riot.y, 20, 0, Math.PI * 2); ctx.fill(); }
    ctx.save();
    ctx.translate(RIOT_X, riot.y);
    ctx.rotate(tilt);
    ctx.translate(-RIOT_X, -riot.y);
    drawHen(RIOT, RIOT_X, riot.y, false, now, state === "down" || riot.safe > 1300);
    ctx.restore();
    if (starT > 0) sparkles(RIOT_X, riot.y, 22, now, RAINBOW[Math.floor(now / 100) % 6]);
  }
  function drawThings(now) {
    things.forEach((q) => {
      const x = q.x - worldX;
      if (x < -30 || x > W + 30) return;
      const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 260 + q.t) * 2);
      if (q.kind === "rock") centered(IMG.rock[q.s], x, q.y);
      else if (q.kind === "worm") centered(IMG.worm[reduceMotion ? 0 : Math.floor(now / 200 + q.t) % 2], x, q.y + bob);
      else if (q.kind === "corn") centered(IMG.corn, x, q.y + bob);
      else if (q.kind === "fruit") { centered(IMG.fruit, x, q.y + bob); sparkles(x, q.y + bob, 12, now, "#e6a8ff"); }
      else if (q.kind === "star") { ctx.fillStyle = "rgba(255, 246, 194, .25)"; ctx.beginPath(); ctx.arc(x, q.y + bob, 13, 0, Math.PI * 2); ctx.fill(); centered(IMG.star[reduceMotion ? 0 : Math.floor(now / 150) % 2], x, q.y + bob); }
      else { centered(IMG.heart, x, q.y + bob); sparkles(x, q.y + bob, 12, now, "#ffd6e6"); }
    });
  }
  function drawBey(now) {
    if (!bey) return;
    if (bey.warn > 0) {
      if (reduceMotion || Math.floor(now / 160) % 2) { ctx.fillStyle = "#e8352e"; ctx.beginPath(); ctx.arc(W - 14, bey.y, 10, 0, Math.PI * 2); ctx.fill(); text("!", W - 14, bey.y + 1, { size: 10, outline: false }); }
      return;
    }
    drawHen(BEY, bey.x, bey.y, true, now + 45, bey.bonk > 0);
    if (bey.bonk > 0 && !reduceMotion) sparkles(bey.x, bey.y - 14, 10, now, "#ffd23f");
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
    ctx.fillStyle = "rgba(43, 26, 82, .92)";
    ctx.fillRect(0, 0, W, 20);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 20, W, 2);
    text(String(Math.floor(score)), 6, 10, { align: "left", size: 8, outline: false });
    text(`${Math.floor(dist)} LY`, 124, 10, { size: 7, outline: false, color: "#bfe6ff" });
    if (mult() > 1) text(`SNACKS x${mult()}`, 196, 10, { size: 6, outline: false, color: "#ffe27c" });
    if (starT > 0) bar(232, 8, 30, 4, starT / 5500, RAINBOW[Math.floor(now / 100) % 6], "#4a3a72");
    for (let i = 0; i < TRIES; i++) { const hot = heartT > 0 && !reduceMotion && Math.floor(now / 90) % 2; sprite(i < tries ? IMG.feather : IMG.plucked, 272 + i * 14, 4 + (hot ? -1 : 0), 1); }
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Riot's Space Flap", W / 2, 52, { font: "logo", size: 34, color: "#ffe27c", outline: INK, ow: 5 });
    text("Snack your way across the stars!", W / 2, 76, { size: 6, color: "#d4377f", outline: false });
    const rows = [
      [IMG.worm[0], "MEALWORMS AND CORN: SNACKS!", 1.2],
      [IMG.rock[0], "DODGE THE SPACE ROCKS", 1],
      [IMG.star[0], "RAINBOW STAR: SMASH EVERYTHING", 0.9],
      [BEY.calmrest, "BEYONCE FOLLOWED YOU. AVOID HER!", 0.28],
    ];
    rows.forEach(([img, label, s], i) => { const y = 96 + i * 17; centered(img, 36, y, s); text(label, 52, y, { size: 6, align: "left", color: INK, outline: false }); });
    text(touch ? "Drag up and down to steer" : "Steer with UP and DOWN", W / 2, 166, { size: 5, color: "#7d5ad4", outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const b = reduceMotion ? 0 : Math.floor(now / 120) % 2;
    ctx.drawImage(RIOT[b ? "calmup" : "calmdown"], 246, 128 - b, 48, 42.7);
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("Touchdown!", W / 2, 58, { font: "logo", size: 34, color: "#ffe27c", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`FLEW ${Math.floor(dist)} LY   SNACKS ${stats.worms + stats.corn}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`FRUIT ${stats.fruit}   ROCKS SMASHED ${stats.smashed}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    ctx.drawImage(RIOT.calmrest, 40, 168, 48, 42.7);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawSpace(now);
    if (state === "title") { drawTitle(now); return; }
    drawThings(now);
    drawTrail(now);
    drawRiot(now);
    drawBey(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 1000 ? "Ready?" : "FLAP!", W / 2, 84, { font: "logo", size: 44, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    keys.up = keys.down = 0;
    aimY = null;
    [padUp, padDown].forEach((b) => b.classList.remove("is-down"));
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
  const pauseOnly = pause, resumeOnly = resume;
  pause = () => { pauseOnly(); if (state === "paused") song(false); };
  resume = () => { resumeOnly(); if (state !== "paused") song(true); };
  window.addEventListener("blur", () => { if (state === "paused") song(false); });
  function primary() {
    if (scoresOpen()) return;
    if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame();
  }
  document.getElementById("start").addEventListener("click", startGame);
  document.getElementById("again").addEventListener("click", startGame);

  // Touch or mouse: hold and drag, and Riot flies toward your finger
  const toY = (e) => { const r = canvas.getBoundingClientRect(); return ((e.clientY - r.top) / r.height) * H; };
  let dragId = null;
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    dragId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    aimY = toY(e);
  });
  canvas.addEventListener("pointermove", (e) => { if (e.pointerId === dragId && playing()) aimY = toY(e); });
  ["pointerup", "pointercancel"].forEach((t) => canvas.addEventListener(t, (e) => { if (e.pointerId === dragId) { dragId = null; aimY = null; } }));
  [[padUp, "up"], [padDown, "down"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); keys[k] = 1; aimY = null; });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keys[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { arrowup: "up", w: "up", arrowdown: "down", s: "down" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) { keys[MOVES[key]] = 1; aimY = null; }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const m = MOVES[e.key.toLowerCase()]; if (m) keys[m] = 0; });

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
