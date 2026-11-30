/*
 * 🦴 Kibble Rush: a tiny YvyGrounds arcade game.
 * The kibble bag tipped over! Peaches races Lychee to gobble the most before
 * time runs out. A full belly is a slow belly, so let out a burp: it clears
 * your belly and bowls over anyone standing too close. Play as either pet,
 * or two players on one keyboard.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const BEST_KEY = "yvy-kibble-best";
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
  const padBurp = document.getElementById("padBurp");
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
  /* ---------- Riot, who can't see where she's going ---------- */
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
  /* ---------- Peaches: a little apricot Pomeranian with a bow (facing right) ---------- */
  const PEA = [0, 1].map((step) => pix(36, 34, ({ r, oval, line, tri }) => {
    const O = "#f2a95e", L = "#ffd9a8", D = "#d8873c", C = "#fff0dc";
    oval(8, 14, 6, 6.5, L); oval(7, 12, 4, 4, C); oval(10, 18, 4, 4, O);
    const l = step ? [[9, -3], [15, 3], [20, -3], [25, 3]] : [[11, 2], [14, -2], [21, 2], [24, -2]];
    l.forEach(([x, d], i) => { line(x, 26, x + d, 31, 3, i % 2 ? D : O); r(x + d - 1, 31, 4, 2, C); });
    oval(16, 22, 10.5, 7, O); oval(14, 18, 7, 2, L); oval(22, 23, 5.5, 6.5, C);
    [[8, 25], [13, 27], [18, 27]].forEach(([x, y]) => r(x, y, 2, 2, D));
    tri([[17, 10], [17, 2], [23, 7]], O); tri([[25, 7], [31, 2], [31, 10]], O);
    r(18, 5, 1, 3, "#ffb0a0"); r(29, 5, 1, 3, "#ffb0a0");
    oval(24, 13, 9, 8, O); oval(17, 16, 3, 4, L); oval(31, 16, 3, 4, L); oval(24, 17, 5, 4, C); oval(24, 8, 5, 2, L);
    [[19], [26]].forEach(([x]) => { r(x, 11, 3, 4, "#2b1418"); r(x + 1, 11, 1, 1, "#fff"); r(x + 2, 13, 1, 1, "#8a5a48"); });
    r(17, 15, 2, 1, "#ff9a8a"); r(29, 15, 2, 1, "#ff9a8a"); r(23, 15, 3, 2, "#1d1418");
    r(22, 18, 5, 3, "#3a1a22"); r(23, 19, 3, 2, "#ff8aa4");
    tri([[24, 5], [18, 2], [19, 8]], "#7cc6ff"); tri([[24, 5], [30, 2], [29, 8]], "#7cc6ff"); r(23, 4, 3, 3, "#ffd23f");
  }));
  /* ---------- Lychee: a gray tabby with a fluffy striped tail (facing right) ---------- */
  const LYC = [0, 1, 2].map((n) => pix(44, 40, ({ r, oval, line, tri }) => {
    const G = "#8a8078", S = "#4c4540", L = "#c9beb2", E = "#b9cf6a";
    // Tail straight up, like a flag
    const t = n === 1 ? 2 : 0;
    line(8, 26, 6 + t, 6, 5, G); oval(6 + t, 5, 3, 3, G);
    [10, 15, 20].forEach((y) => r(4 + Math.round(t * (26 - y) / 20), y, 6, 2, S));
    oval(6 + t, 4, 2.4, 2, S);
    const legs = n === 1 ? [[12, 15], [16, 12], [25, 28], [29, 25]] : [[12, 12], [16, 16], [25, 25], [29, 29]];
    legs.forEach(([a, b], i) => { line(a, 29, b, 36, 3, i % 2 ? G : "#776e66"); r(b - 2, 36, 4, 2, L); r(b - 1, 33, 3, 1, S); });
    oval(19, 26, 12, 6.5, G); oval(19, 30, 9, 2.4, L);
    [[12, 21], [17, 20], [22, 20]].forEach(([x, y]) => line(x, y, x - 1, y + 6, 2, S));
    // Head, ears, stripes
    tri([[24, 12], [23, 2], [30, 8]], G); tri([[34, 8], [41, 2], [40, 12]], G);
    tri([[25, 10], [25, 5], [28, 8]], "#e8a9a4"); tri([[36, 8], [39, 5], [39, 10]], "#e8a9a4");
    oval(32, 16, 9.6, 8.4, G);
    r(28, 8, 1, 4, S); r(31, 8, 2, 5, S); r(35, 8, 1, 4, S);
    r(23, 16, 3, 1, S); r(23, 19, 3, 1, S); r(39, 16, 3, 1, S); r(39, 19, 3, 1, S);
    oval(32, 20, 5, 3.4, L);
    if (n === 2) [[26], [35]].forEach(([x]) => { r(x, 16, 1, 1, INK); r(x + 1, 17, 2, 1, INK); r(x + 3, 16, 1, 1, INK); });
    else [[26], [35]].forEach(([x]) => { r(x, 14, 4, 4, E); r(x, 13, 4, 1, S); r(x + 1, 14, 2, 4, "#1d1a22"); r(x + 1, 14, 1, 1, "#ffffff"); });
    r(31, 18, 3, 2, "#e58a9a"); r(30, 21, 2, 1, S); r(33, 21, 2, 1, S);
    r(27, 24, 10, 2, "#ff8a1e"); r(31, 26, 2, 2, "#ffd23f");
    line(38, 20, 43, 19, 1, "#f4eee6"); line(38, 21, 43, 23, 1, "#f4eee6");
  }));
  /* ---------- Bojjii, fast asleep in the middle of everything ---------- */
  const NAP = [0, 1].map((peek) => pix(72, 36, ({ r, oval, line, tri }) => {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", K2 = "#5a3a26", C = "#f6e6cc";
    // Tail curled around, back, haunch
    [[6, 25, 4], [9, 29, 4.4], [15, 31, 4], [21, 32, 3]].forEach(([x, y, s], i) => oval(x, y, s, s, i < 3 ? "#9a6234" : "#c98a52"));
    oval(29, 22, 22, 11.5, F); oval(27, 14, 13, 3, L); oval(14, 24, 9, 8.5, F); oval(14, 22, 6, 5, L); oval(14, 23.5, 6, 5, F);
    oval(32, 30, 17, 3.5, D);
    [[22, 18], [28, 22], [35, 18], [30, 15], [38, 24]].forEach(([x, y]) => r(x, y, 3, 1, D));
    // Chest fluff, front paws
    oval(48, 27, 7, 6.5, C); line(50, 32, 66, 32, 4, F); oval(66, 32, 3.4, 2.6, C); r(65, 31, 1, 2, D); r(67, 31, 1, 2, D);
    // Ears flopped out sideways, head on paws
    tri([[46, 14], [40, 4], [54, 9]], K2); tri([[47, 14], [43, 7], [54, 10]], F);
    tri([[66, 14], [71, 5], [60, 9]], K2); tri([[65, 14], [69, 8], [60, 10]], F);
    oval(47, 20, 3.4, 5, L); oval(66, 20, 3, 4.6, L);
    oval(56, 18.5, 10.5, 9, F); oval(56, 12, 6, 2.4, L); r(55, 10, 2, 4, D);
    oval(57, 23.5, 6, 4.2, "#7a5038"); oval(57, 21.5, 3.6, 2.4, "#69432f");
    r(44, 27, 12, 2, "#2c2430"); oval(50, 23, 2, 1.2, "#f0a07a"); oval(64, 23, 2, 1.2, "#f0a07a");
    if (peek) { r(61, 16, 4, 3, "#3a2016"); r(62, 16, 1, 1, "#fff"); r(49, 18, 4, 1, INK); }
    else [[48], [60]].forEach(([x]) => { r(x, 16, 1, 1, "#2b1418"); r(x + 1, 17, 3, 1, "#2b1418"); r(x + 4, 16, 1, 1, "#2b1418"); });
    oval(57, 20.5, 3, 2, "#1d1418"); r(55, 19, 2, 1, "#6a5a66");
    r(54, 25, 3, 1, "#2b1418"); r(58, 25, 3, 1, "#2b1418"); r(57, 23, 1, 2, "#2b1418");
  }));

  /* ---------- Things on the floor ---------- */
  const IMG = {
    kibble: [0, 1].map((n) => pix(5, 5, ({ r }) => { const c = n ? ["#a8642c", "#c98344", "#e2a860"] : ["#8a4a24", "#b06a34", "#d08f50"]; r(1, 0, 3, 5, c[0]); r(0, 1, 5, 3, c[0]); r(1, 1, 3, 2, c[1]); r(1, 1, 1, 1, c[2]); })),
    heart: pix(11, 10, ({ g }) => { ["..RR..RR...", ".RPPRRPPR..", "RPWPPPPPPR.", "RPPPPPPPPR.", "RPPPPPPPPR.", ".RPPPPPPR..", "..RPPPPR...", "...RPPR....", "....RR....."].forEach((row, y) => [...row].forEach((c, x) => { if (c === ".") return; g.fillStyle = { R: "#c9284e", P: "#ff5a8a", W: "#ffd6e6" }[c]; g.fillRect(x, y, 1, 1); })); }),
    fish: pix(14, 10, ({ r, oval, tri }) => { tri([[5, 5], [0, 1], [0, 9]], "#e0801a"); oval(8.5, 5, 5, 3.6, "#e0801a"); oval(8.5, 4.6, 4.4, 2.9, "#ffa94d"); r(11, 3, 1, 2, INK); r(6, 4, 1, 2, "#ffd08a"); r(8, 6, 1, 1, "#ffd08a"); }),
    cucumber: pix(44, 18, ({ r, oval }) => { oval(22, 9.5, 21, 8, "#1f4a24"); oval(22, 8.5, 20, 7, "#2f6b34"); oval(22, 6.5, 17, 4, "#3f8444"); [[8, 5], [14, 3], [22, 4], [30, 3], [36, 6], [12, 9], [28, 9]].forEach(([x, y]) => r(x, y, 3, 1, "#79b06e")); r(42, 8, 2, 3, "#c9b06a"); }),
    bow: pix(22, 16, ({ r, tri, oval }) => { tri([[11, 8], [0, 0], [1, 15]], "#ff5aa8"); tri([[11, 8], [21, 0], [20, 15]], "#ff5aa8"); tri([[10, 8], [3, 3], [3, 11]], "#ff9ccc"); tri([[12, 8], [18, 3], [18, 11]], "#ff9ccc"); oval(11, 8, 3, 3, "#ffd23f"); r(10, 7, 1, 1, "#fff6c2"); r(5, 2, 1, 1, "#fff"); r(17, 3, 1, 1, "#fff"); }),
    bag: [0, 1].map((tip) => pix(44, 44, ({ r, oval, tri, line }) => {
      if (!tip) {
        r(10, 8, 24, 34, "#ff8cc6"); r(10, 8, 24, 5, "#e0609c"); r(8, 6, 28, 4, "#ffd6ec"); r(10, 38, 24, 4, "#e0609c"); r(12, 14, 2, 22, "#ffb3d8");
        r(14, 18, 16, 14, "#fff8e4"); oval(22, 26, 4, 3.4, "#b0562a"); [[17, 22], [21, 20], [25, 22]].forEach(([x, y]) => r(x, y, 2, 3, "#b0562a"));
      } else {
        // Tipped over towards the room
        r(2, 16, 34, 22, "#ff8cc6"); r(2, 16, 5, 22, "#e0609c"); r(34, 14, 5, 26, "#ffd6ec"); r(9, 18, 22, 2, "#ffb3d8");
        r(12, 20, 16, 14, "#fff8e4"); oval(20, 28, 4, 3.4, "#b0562a"); [[15, 24], [19, 22], [23, 24]].forEach(([x, y]) => r(x, y, 2, 3, "#b0562a"));
        oval(38, 27, 4, 10, "#8a4a24"); [[36, 22], [38, 27], [36, 31], [39, 33]].forEach(([x, y]) => r(x, y, 3, 3, "#c98344"));
      }
    })),
  };

  /* ---------- Kitchen layout ---------- */
  const BOX = { l: 18, r: W - 18, t: 74, b: 222 };        // where paws can go
  const BOJ_AT = { x: 160, y: 142, rx: 38, ry: 11 };      // he's not moving
  const BAG = { x: 44, y: 70 };
  const ROUND_MS = 40000;
  const PETS = {
    peaches: { name: "Peaches", speed: 98, cap: 14, home: { x: 92, y: 190 }, color: "#ffb46b", toy: "cucumber", weak: "bow" },
    lychee: { name: "Lychee", speed: 94, cap: 20, home: { x: 228, y: 190 }, color: "#c9beb2", toy: "bow", weak: "cucumber" },
  };
  const rivalOf = (n) => (n === "peaches" ? "lychee" : "peaches");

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
    spill: () => { for (let i = 0; i < 7; i++) tone(rand(700, 1300), rand(400, 700), 0.04, "triangle", 0.03, i * 0.05); noise(0.35, 0.06, 4000); },
    munch: (n) => { const f = 360 + (n % 12) * 26; noise(0.03, 0.07, 2600); tone(f, f * 1.25, 0.05, "square", 0.028); },
    heart: () => [660, 880, 1175].forEach((f, i) => tone(f, 0, 0.08, "square", 0.045, i * 0.05)),
    fish: () => [440, 660, 880, 1320].forEach((f, i) => tone(f, 0, 0.07, "square", 0.045, i * 0.045)),
    burp: (big) => { tone(big ? 105 : 150, big ? 62 : 110, big ? 0.5 : 0.25, "sawtooth", 0.11); tone(big ? 92 : 140, big ? 50 : 96, big ? 0.46 : 0.2, "square", 0.05, 0.03); },
    hic: () => tone(500, 720, 0.06, "square", 0.03),
    full: () => tone(240, 170, 0.14, "triangle", 0.07),
    bonk: () => { noise(0.1, 0.16, 900); tone(220, 90, 0.14, "triangle", 0.1); },
    toy: () => [784, 988, 784].forEach((f, i) => tone(f, 0, 0.1, "triangle", 0.06, i * 0.1)),
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    tick: () => tone(880, 0, 0.05, "square", 0.03),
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
    [0, "Crumb Inspector"], [300, "Polite Nibbler"], [800, "Snack Scout"], [1600, "Bowl Boss"],
    [3000, "Kibble Captain"], [5500, "Royal Gobbler"], [9000, "Supreme Snack Beast"],
  ];
  let state = "title";          // title, ready, play, round, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let mode = "peaches";         // who you are, or "two"
  let level = 1, score = 0, timeLeft = ROUND_MS, spillT = 0, toyT = 0, fishT = 0, riotT = 0, shakeT = 0, bagT = 0, peekT = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "", result = null;
  let wins = { peaches: 0, lychee: 0 };
  let stats = { kibble: 0, burps: 0, bowled: 0, hearts: 0 };
  const pets = {};
  const food = [], flying = [], bits = [], popups = [], rings = [];
  let toy = null, riot = null;
  const keys = { wasd: { l: 0, r: 0, u: 0, d: 0 }, arrows: { l: 0, r: 0, u: 0, d: 0 } };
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
  const skill = () => clamp((level - 1) / 7, 0, 1);
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];

  function startGame(who) {
    audio();
    mode = who;
    level = 1; score = 0; newBest = false;
    wins = { peaches: 0, lychee: 0 };
    stats = { kibble: 0, burps: 0, bowled: 0, hearts: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startRound();
  }
  function startRound() {
    Object.keys(PETS).forEach((n) => {
      pets[n] = { n, x: PETS[n].home.x, y: PETS[n].home.y, vx: 0, vy: 0, face: n === "peaches" ? 1 : -1, walk: 0, belly: 0, count: 0, stun: 0, burp: 0, zoom: 0, distract: 0, chomp: 0, bite: 0, streak: 0, think: 0, target: null, wantBurp: 0, warned: false };
    });
    food.length = flying.length = bits.length = popups.length = rings.length = 0;
    toy = riot = null;
    timeLeft = ROUND_MS;
    spillT = 0; bagT = 0; toyT = 8000; fishT = 12000; riotT = rand(11000, 17000); peekT = 0;
    result = null;
    setState("ready");
    spill(26);
  }

  /* ---------- Kibble ---------- */
  const inBojjii = (x, y, extra) => ((x - BOJ_AT.x) / (BOJ_AT.rx + extra)) ** 2 + ((y - BOJ_AT.y) / (BOJ_AT.ry + extra)) ** 2 < 1;
  function spot() {
    for (let i = 0; i < 30; i++) {
      const x = rand(BOX.l + 6, BOX.r - 6), y = rand(BOX.t + 8, BOX.b - 8);
      if (!inBojjii(x, y, 8)) return { x, y };
    }
    return { x: 60, y: 180 };
  }
  function launch(kind, x0, y0, x1, y1, time) {
    flying.push({ kind, x0, y0, x1: clamp(x1, BOX.l, BOX.r), y1: clamp(y1, BOX.t + 2, BOX.b), t: -rand(0, 260), time: time * rand(0.85, 1.15), n: Math.random() < 0.5 ? 0 : 1 });
  }
  function spill(n) {
    if (food.length + flying.length > 70) return;
    SFX.spill();
    bagT = 900;
    // One big pile somewhere, and a few strays
    const c = spot();
    for (let i = 0; i < n; i++) {
      const stray = i % 3 === 0, p = stray ? spot() : { x: c.x + rand(-26, 26), y: c.y + rand(-15, 15) };
      const q = inBojjii(p.x, p.y, 5) ? spot() : p;
      launch(i === 1 && Math.random() < 0.75 ? "heart" : "kibble", BAG.x + 20, BAG.y - 14, q.x, q.y, 620);
    }
  }
  function scatter(p, n) {
    n = Math.min(n, p.count);
    p.count -= n;
    for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), d = rand(16, 38); launch("kibble", p.x, p.y - 8, p.x + Math.cos(a) * d, p.y + Math.sin(a) * d * 0.6, 380); }
  }

  function eat(p, f) {
    const worth = f.kind === "heart" ? 5 : 1;
    p.count += worth;
    p.chomp = 160;
    p.streak++;
    if (human(p.n) && mode !== "two") { stats.kibble += worth; score += worth * 10; }
    if (f.kind === "heart") {
      if (human(p.n)) stats.hearts++;
      SFX.heart();
      popup("+5", p.x, p.y - 30, "#ff8cc6");
      burst(f.x, f.y, 8, ["#ff5a8a", "#ffd6e6"], 0.08);
    } else if (f.kind === "fish") {
      p.zoom = 4200;
      SFX.fish();
      popup("ZOOMIES!", p.x, p.y - 30, "#ffa94d");
    } else SFX.munch(p.streak);
    if (f.kind !== "fish") p.belly = Math.min(PETS[p.n].cap, p.belly + 1);
    if (p.belly >= PETS[p.n].cap && !p.warned) {
      p.warned = true;
      SFX.full();
      popup("FULL! BURP!", p.x, p.y - 32, "#7dff9d");
    }
  }

  function burp(p) {
    if (p.stun > 0 || p.burp > 0 || p.distract > 0 || state !== "play") return;
    if (p.belly < 6) { if (human(p.n)) { SFX.hic(); popup("hic", p.x, p.y - 30, "#ffffff"); } p.burp = 250; return; }
    const power = p.belly / PETS[p.n].cap;
    const reach = 24 + power * 32;
    p.burp = 480;
    p.belly = 0;
    p.warned = false;
    if (human(p.n)) stats.burps++;
    SFX.burp(power > 0.6);
    rings.push({ x: p.x, y: p.y - 8, r: reach, t: 0 });
    popup(power > 0.8 ? "BUUURRRP!" : "BURP!", p.x, p.y - 34, "#b8ff7a");
    burst(p.x + p.face * 10, p.y - 14, 10, ["#b8ff7a", "#7dde8d", "#fff6c2"], 0.1);
    if (!reduceMotion && power > 0.6) shakeT = 160;
    const o = pets[rivalOf(p.n)];
    const d = Math.hypot(o.x - p.x, (o.y - p.y) * 1.4);
    if (d < reach + 8 && o.stun <= 0) {
      knock(o, p.x, p.y, 120 + power * 120, 500 + power * 400);
      scatter(o, Math.round(2 + power * 4));
      if (human(p.n) && mode !== "two") { stats.bowled++; score += 50; }
      popup("BOWLED OVER!", o.x, o.y - 50, "#ff8cc6");
    }
    if (Math.hypot(BOJ_AT.x - p.x, BOJ_AT.y - p.y) < 64) peekT = 1200;
  }
  function knock(p, fx, fy, force, stun) {
    const a = Math.atan2(p.y - fy || 0.1, p.x - fx || 0.1);
    p.vx = Math.cos(a) * force;
    p.vy = Math.sin(a) * force * 0.7;
    p.stun = stun;
    p.distract = 0;
    SFX.bonk();
    burst(p.x, p.y - 10, 8, ["#ffd23f", "#ffffff"], 0.1);
  }

  /* ---------- A rival with opinions ---------- */
  function brain(p, dt, smart) {
    const o = pets[rivalOf(p.n)], cap = PETS[p.n].cap;
    p.think -= dt;
    if (p.think <= 0 || !p.target || p.target.gone) {
      p.think = lerp(520, 170, smart) * rand(0.8, 1.2);
      let bestV = -1, pickT = null;
      food.forEach((f) => {
        const d = Math.hypot(f.x - p.x, (f.y - p.y) * 1.2) + 14;
        let v = (f.kind === "heart" ? 3.6 : f.kind === "fish" ? 2.2 : 1) / d;
        if (smart > 0.35 && toy && toy.kind === PETS[p.n].weak && Math.hypot(f.x - toy.x, f.y - toy.y) < 28) v *= 0.1;
        // Piles are worth more than strays
        if (smart > 0.2) v *= 1 + Math.min(5, food.filter((g) => Math.abs(g.x - f.x) < 20 && Math.abs(g.y - f.y) < 16).length) * 0.12;
        v *= rand(1 - lerp(0.5, 0.1, smart), 1);
        if (v > bestV) { bestV = v; pickT = f; }
      });
      if (toy && toy.kind === PETS[p.n].toy && smart > 0.3 && 4 / (Math.hypot(toy.x - p.x, toy.y - p.y) + 14) > bestV) pickT = toy;
      p.target = pickT;
    }
    const near = Math.hypot(o.x - p.x, (o.y - p.y) * 1.4);
    if (p.belly >= cap || (p.belly > cap * 0.5 && near < 24 + (p.belly / cap) * 26 && o.stun <= 0)) {
      p.wantBurp += dt;
      if (p.wantBurp > (p.belly >= cap ? lerp(900, 240, smart) : lerp(1100, 260, smart))) { p.wantBurp = 0; burp(p); }
    } else p.wantBurp = Math.max(0, p.wantBurp - dt);
    if (!p.target) return { x: 0, y: 0 };
    let dx = p.target.x - p.x, dy = p.target.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    // Walk around the sleeping dog
    const bx = BOJ_AT.x - p.x, by = BOJ_AT.y - p.y;
    if (Math.abs(bx) < BOJ_AT.rx + 14 && Math.abs(by) < BOJ_AT.ry + 12 && dx * bx + dy * by > 0 && d > 14) {
      if (Math.abs(by) < BOJ_AT.ry + 3) { dx = -Math.sign(bx) * 0.3; dy = p.target.y > BOJ_AT.y ? 1 : -1; if (Math.sign(dy) === Math.sign(by) && Math.abs(bx) < BOJ_AT.rx - 2) dx = -Math.sign(bx || 1); }
      else dx = Math.abs(dx) > 0.2 ? Math.sign(dx) : -Math.sign(bx || 1);
    }
    return { x: dx, y: dy };
  }

  function wish(p, dt) {
    if (!human(p.n)) return brain(p, dt, skill());
    let x = 0, y = 0;
    const sets = mode === "two" ? [p.n === "peaches" ? keys.wasd : keys.arrows] : [keys.wasd, keys.arrows];
    sets.forEach((k) => { x += k.r - k.l; y += k.d - k.u; });
    if (mode !== "two" && drag.on) { x += drag.x; y += drag.y; }
    const d = Math.hypot(x, y);
    return d > 1 ? { x: x / d, y: y / d } : { x, y };
  }

  function updatePet(p, dt) {
    const s = dt / 1000, P = PETS[p.n];
    ["stun", "burp", "zoom", "distract", "chomp", "bite"].forEach((k) => { if (p[k] > 0) p[k] -= dt; });
    p.belly = Math.max(0, p.belly - s * 0.35);
    const held = p.stun > 0 || p.distract > 0 || p.burp > 230;
    const w = state === "play" ? wish(p, dt) : { x: 0, y: 0 };
    const go = held ? { x: 0, y: 0 } : w;
    let top = P.speed * lerp(1, 0.6, (p.belly / P.cap - 0.25) / 0.75) * (p.zoom > 0 ? 1.5 : 1);
    if (!human(p.n)) top *= lerp(0.7, 1.06, skill()) + Math.max(0, level - 8) * 0.03;
    if (p.stun > 0) { const k = Math.pow(0.02, s); p.vx *= k; p.vy *= k; }
    else {
      const k = Math.min(1, s * 11);
      p.vx += (go.x * top - p.vx) * k;
      p.vy += (go.y * top * 0.85 - p.vy) * k;
    }
    p.x += p.vx * s;
    p.y += p.vy * s;
    if (Math.abs(p.vx) > 8 && p.stun <= 0) p.face = Math.sign(p.vx);
    p.walk = Math.hypot(p.vx, p.vy) > 10 ? p.walk + dt : 0;
    // Bojjii is a very soft wall
    const ex = (p.x - BOJ_AT.x) / BOJ_AT.rx, ey = (p.y - BOJ_AT.y) / BOJ_AT.ry, e = Math.hypot(ex, ey);
    if (e < 1) { const k = 1 / (e || 0.01); p.x = BOJ_AT.x + ex * k * BOJ_AT.rx; p.y = BOJ_AT.y + (e ? ey * k : 1) * BOJ_AT.ry; }
    p.x = clamp(p.x, BOX.l, BOX.r);
    p.y = clamp(p.y, BOX.t, BOX.b);
    if (p.stun > 0 || p.distract > 0 || state !== "play") return;

    const mx = p.x + p.face * 5, full = p.belly >= P.cap - 0.2;
    for (let i = p.bite > 0 ? -1 : food.length - 1; i >= 0; i--) {
      const f = food[i];
      if (full && f.kind !== "fish") continue;
      if (Math.abs(f.x - mx) < 11 && Math.abs(f.y - p.y) < 8) { f.gone = true; food.splice(i, 1); p.bite = 105; eat(p, f); break; }   // chew a little
    }
    if (toy && Math.abs(toy.x - p.x) < 20 && Math.abs(toy.y - p.y) < 11 && toy.t > 300) {
      const t = toy;
      toy = null;
      t.gone = true;
      SFX.toy();
      if (t.kind === P.weak) {
        p.distract = 2000;
        p.toy = t.kind;
        popup(t.kind === "cucumber" ? "VEGGIE LOUNGE!" : "OUTFIT CHANGE!", p.x, p.y - 32, "#ff8cc6");
      } else {
        p.count += 4;
        if (human(p.n) && mode !== "two") { stats.kibble += 4; score += 40; }
        popup(t.kind === "cucumber" ? "CRUNCH! +4" : "SWIPED IT! +4", p.x, p.y - 32, "#7dff9d");
        burst(t.x, t.y, 10, t.kind === "cucumber" ? ["#3f8444", "#c9e6a0"] : ["#ff5aa8", "#ffd23f"], 0.1);
      }
    }
  }

  function updateRiot(dt) {
    if (!riot) {
      if ((riotT -= dt) <= 0 && timeLeft > 4000) {
        const side = Math.random() < 0.5 ? -1 : 1;
        riot = { side, x: side < 0 ? -20 : W + 20, y: pick([92, 110, 178, 200]), warn: 1100, t: 0 };
        riotT = lerp(17000, 9000, skill()) * rand(0.9, 1.2);
        SFX.bawk();
      }
      return;
    }
    if ((riot.warn -= dt) > 0) return;
    riot.t += dt;
    riot.x -= (riot.side * 165 * dt) / 1000;
    for (let i = food.length - 1; i >= 0; i--) if (Math.abs(food[i].x - riot.x) < 8 && Math.abs(food[i].y - riot.y) < 9) { food[i].gone = true; food.splice(i, 1); }
    Object.values(pets).forEach((p) => {
      if (p.stun <= 0 && Math.abs(p.x - riot.x) < 16 && Math.abs(p.y - riot.y) < 12) { knock(p, riot.x, riot.y + (p.y > riot.y ? -4 : 4), 150, 650); scatter(p, 3); popup("BLIND CHARGE!", p.x, p.y - 30, "#ffd23f"); if (!reduceMotion) shakeT = 120; }
    });
    if (riot.x < -26 || riot.x > W + 26) riot = null;
  }

  function endRound() {
    const a = pets.peaches.count, b = pets.lychee.count;
    const winner = a === b ? null : a > b ? "peaches" : "lychee";
    result = { winner, a, b };
    if (mode === "two") {
      if (winner) wins[winner]++;
      SFX.win();
    } else if (winner && winner !== mode) SFX.lose();
    else { if (winner) { result.bonus = 100 * level; score += result.bonus; } SFX.win(); }
    setState("round");
  }
  function afterRound() {
    const w = result.winner;
    if (mode === "two") {
      if (wins.peaches >= 2 || wins.lychee >= 2) { endGame(); return; }
      level++;
      startRound();
    } else if (w && w !== mode) endGame();
    else { if (w) level++; startRound(); }
  }
  function endGame() {
    if (mode !== "two") {
      if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
      if (stats.burps === 0) quip = "Not one burp? How dignified.";
      else if (stats.bowled >= 5) quip = "That last burp moved furniture.";
      else if (level >= 5) quip = "Bojjii slept through all of it.";
      else quip = mode === "peaches" ? pick(["Lychee is deeply tired of your nonsense.", "Peaches wants a recount.", "There's kibble in the fluff. Saving it."]) : pick(["Lychee wasn't even hungry.", "Lychee files a complaint.", "He let her win. (He did not.)"]);
    }
    setState("over");
    if (mode !== "two" && score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "kibble-rush", score, onPlayAgain: () => startGame(mode), onClose: () => canvas.focus({ preventScroll: true }) });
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
    if (state === "ready" && stateT > 1300) { setState("play"); SFX.go(); }
    if (state === "ready" || state === "play" || state === "round") {
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i];
        f.t += dt;
        if (f.t >= f.time) { flying.splice(i, 1); food.push({ kind: f.kind, x: f.x1, y: f.y1, n: f.n }); }
      }
    }
    if (state === "play" || state === "ready") Object.values(pets).forEach((p) => updatePet(p, dt));
    if (state === "play") {
      const before = timeLeft;
      timeLeft -= dt;
      if (timeLeft < 5200 && Math.ceil(before / 1000) !== Math.ceil(timeLeft / 1000)) SFX.tick();
      spillT += dt;
      if (spillT > 5200 && timeLeft > 3500) { spillT = 0; spill(13); }
      if (!toy && (toyT -= dt) <= 0) { const c = spot(); toy = { kind: pick(["cucumber", "bow"]), x: c.x, y: c.y, t: 0 }; toyT = 8500; }
      if (toy && (toy.t += dt) > 9000) { toy.gone = true; toy = null; }
      if ((fishT -= dt) <= 0) { const c = spot(); launch("fish", BAG.x + 20, BAG.y - 14, c.x, c.y, 700); bagT = 600; fishT = 13000; }
      // Pets don't overlap
      const a = pets.peaches, b = pets.lychee, dx = b.x - a.x, dy = (b.y - a.y) * 1.5, d = Math.hypot(dx, dy) || 1;
      if (d < 20) { const k = (20 - d) / 2 / d; a.x -= dx * k; b.x += dx * k; a.y -= dy * k * 0.5; b.y += dy * k * 0.5; }
      updateRiot(dt);
      if (timeLeft <= 0) { timeLeft = 0; endRound(); }
    }
    if (state === "round" && stateT > 2800) afterRound();
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (bagT > 0) bagT -= dt;
    if (peekT > 0) peekT -= dt;
    for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > 420) rings.splice(i, 1);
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
  // The kitchen never changes, so it's painted once and stamped each frame
  const KITCHEN = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const heart = (x, y, col) => { r(x, y, 2, 1, col); r(x + 3, y, 2, 1, col); r(x - 1, y + 1, 7, 2, col); r(x, y + 3, 5, 1, col); r(x + 1, y + 4, 3, 1, col); r(x + 2, y + 5, 1, 1, col); };
    // Pale wall
    r(0, 0, W, 64, "#eaf3ef"); r(0, 58, W, 4, "#ffffff"); r(0, 62, W, 2, "#cdd9d6");
    // Pink fridge with magnets
    r(84, 24, 66, 42, "#f3cfe6"); r(84, 24, 4, 42, "#ffe2f2"); r(146, 24, 4, 42, "#d9aacb"); r(84, 64, 66, 2, "#b98aac"); r(136, 34, 3, 18, "#ffffff");
    heart(98, 38, "#ff5a8a"); r(112, 36, 12, 14, "#ffffff"); r(114, 42, 8, 5, "#f2a95e"); r(115, 39, 2, 3, "#f2a95e"); r(119, 39, 2, 3, "#f2a95e"); r(108, 54, 5, 5, "#7cc85a"); r(120, 54, 5, 4, "#ffd23f");
    // Lower cupboards and counter
    r(150, 34, 112, 32, "#ffffff"); r(148, 30, 116, 5, "#e8c9a0"); r(148, 35, 116, 2, "#c9a274");
    [156, 184, 212, 240].forEach((x) => { r(x, 41, 22, 20, "#f3eaf6"); r(x + 2, 43, 18, 16, "#fbf6fd"); r(x + 18, 49, 2, 5, "#c9a4d8"); });
    // Things on the counter: treats jar, flowers for February
    r(174, 22, 14, 9, "#cfeaf2"); r(172, 20, 18, 3, "#ff8cc6"); r(177, 25, 3, 3, "#b06a34"); r(182, 26, 3, 3, "#b06a34");
    r(224, 24, 9, 7, "#7cc6ff"); [[220, 21], [227, 19], [233, 22]].forEach(([x, y]) => { r(x, y, 4, 4, "#ff5a8a"); r(x + 1, y + 1, 1, 1, "#ffd23f"); }); r(228, 23, 1, 2, "#3f8f4a");
    // Cat door
    r(272, 34, 34, 32, "#c98f5e"); r(275, 37, 28, 29, "#a8714a"); r(278, 40, 22, 26, "#e8b98a"); r(278, 40, 22, 2, "#c98f5e"); r(287, 46, 4, 3, "#7d4f2e"); [[284, 44], [288, 42], [292, 44]].forEach(([x, y]) => r(x, y, 2, 2, "#7d4f2e"));
    // Heart bunting along the top of the wall
    g.strokeStyle = "#e0609c"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 30); for (let x = 0; x <= 84; x += 6) g.lineTo(x, 30 + Math.sin((x / 84) * Math.PI) * 5); g.stroke();
    [[6, 31], [24, 34], [42, 35], [60, 34], [76, 31]].forEach(([x, y], i) => heart(x, y, ["#ff5a8a", "#ff8cc6", "#c9284e"][i % 3]));
    // Brown tile, like at home
    r(0, 64, W, H - 64, "#5f4a42");
    for (let y = 64, row = 0; y < H; y += 30, row++) for (let x = -30 + (row % 2) * 24; x < W; x += 48) {
      r(x + 1, y + 1, 46, 28, ["#664f46", "#614a41", "#6b544a"][(row * 2 + Math.abs(x)) % 3]);
      r(x + 8, y + 8, 12, 1, "#73594f"); r(x + 26, y + 19, 10, 1, "#57423a"); r(x + 15, y + 22, 5, 1, "#73594f");
      r(x, y, 48, 1, "#9b8a7e"); r(x, y, 1, 30, "#9b8a7e");
    }
    r(0, 64, W, 4, "rgba(43, 26, 82, .22)");
    // Feeding tray with paw prints, just like theirs
    g.fillStyle = "#b9aa9c"; g.beginPath(); g.roundRect ? g.roundRect(124, 206, 72, 28, 12) : g.rect(124, 206, 72, 28); g.fill();
    g.fillStyle = "#d8cbbd"; g.beginPath(); g.roundRect ? g.roundRect(127, 208, 66, 23, 10) : g.rect(127, 208, 66, 23); g.fill();
    [[144, "#bfe0f2"], [176, "#e9dccb"]].forEach(([x, col]) => { g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(x, 218, 12, 8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(x, 217, 9, 5, 0, 0, Math.PI * 2); g.fill(); });
    r(158, 224, 4, 3, "#a8988a"); r(157, 222, 1, 1, "#a8988a"); r(159, 221, 1, 1, "#a8988a"); r(161, 222, 1, 1, "#a8988a");
    return c;
  })();

  function drawFood(f) {
    const img = f.kind === "kibble" ? IMG.kibble[f.n] : IMG[f.kind];
    const bob = f.kind !== "kibble" && !reduceMotion ? Math.round(Math.sin(performance.now() / 180 + f.x)) : 0;
    ctx.fillStyle = "rgba(30, 16, 24, .3)";
    ctx.fillRect(Math.round(f.x - img.width / 2), Math.round(f.y + 1), img.width, 2);
    centered(img, f.x, f.y - 2 + bob);
  }

  function drawPet(p, now) {
    const P = PETS[p.n], pea = p.n === "peaches";
    const fat = p.belly / P.cap;
    shadow(p.x, p.y + 1, 12 + fat * 4, 0.35);
    if (p.zoom > 0 && !reduceMotion) { ctx.fillStyle = "rgba(255,255,255,.6)"; for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(p.x - p.face * (20 + i * 4)), Math.round(p.y - 22 + i * 8), 8, 1); }
    const step = p.walk > 0 && !reduceMotion ? Math.floor(p.walk / (p.zoom > 0 ? 60 : 95)) % 2 : 0;
    let img, lift = step, face = p.face;
    if (pea) img = PEA[p.walk > 0 ? step : 0];
    else img = p.distract > 0 || p.chomp > 0 ? LYC[2] : LYC[p.walk > 0 ? step : 0];
    if (p.distract > 0) {
      if (p.toy === "cucumber") { centered(IMG.cucumber, p.x, p.y - 4); lift = 12; }
      else { face = reduceMotion || Math.floor(now / 130) % 2 ? 1 : -1; lift = reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 130) * 4)); }
    }
    // A full belly makes for a rounder pet
    const wobble = p.stun > 0 && !reduceMotion ? Math.round(Math.sin(now / 45) * 2) : 0;
    const sw = 1 + fat * 0.28, sh = 1 + fat * 0.08;
    ctx.save();
    ctx.translate(Math.round(p.x + wobble), Math.round(p.y + 2 - lift));
    ctx.scale(face * sw, p.burp > 230 ? sh * 0.88 : sh);
    ctx.drawImage(img, -Math.round(img.width / 2) - (pea ? 2 : 4), pea ? -33 : -38);
    ctx.restore();
    if (p.distract > 0 && p.toy === "bow") sparkles(p.x, p.y - 18, 22, now, "#ffd6ec");
    if (p.stun > 0) for (let i = 0; i < 3; i++) { const a = (reduceMotion ? 0 : now / 200) + i * 2.1; ctx.fillStyle = "#ffd23f"; ctx.fillRect(Math.round(p.x + Math.cos(a) * 14) - 1, Math.round(p.y - 36 + Math.sin(a) * 4), 3, 3); }
    if (p.belly >= P.cap - 0.2 && p.burp <= 0 && (reduceMotion || Math.floor(now / 200) % 2)) text("!", p.x, p.y - 42, { size: 8, color: "#b8ff7a" });
    if (p.burp > 120 && p.burp <= 480 && p.belly < 2) { ctx.fillStyle = "#b8ff7a"; for (let i = 0; i < 4; i++) ctx.fillRect(Math.round(p.x + face * (14 + i * 4)), Math.round(p.y - 18 - (i % 2) * 4), 3, 3); }
    if (human(p.n)) { ctx.fillStyle = mode === "two" ? P.color : "#ffffff"; const y = Math.round(p.y - 45 + (reduceMotion ? 0 : Math.sin(now / 200) * 1.5)); if (p.belly < P.cap - 0.2) { ctx.fillRect(Math.round(p.x) - 2, y, 5, 1); ctx.fillRect(Math.round(p.x) - 1, y + 1, 3, 1); ctx.fillRect(Math.round(p.x), y + 2, 1, 1); } }
  }

  function drawScene(now) {
    ctx.drawImage(KITCHEN, 0, 0, W, H);
    food.forEach(drawFood);
    const things = [];
    Object.values(pets).forEach((p) => things.push([p.y, () => drawPet(p, now)]));
    things.push([BOJ_AT.y + 4, () => {
      shadow(BOJ_AT.x, BOJ_AT.y + 9, 38, 0.35);
      const breathe = reduceMotion ? 0 : Math.round((Math.sin(now / 700) + 1) / 2);
      sprite(NAP[peekT > 0 ? 1 : 0], BOJ_AT.x - 36, BOJ_AT.y - 25 - breathe);
      if (peekT <= 0) { const t = reduceMotion ? 0.4 : (now / 1800) % 1; ctx.globalAlpha = 1 - t; text("z", BOJ_AT.x + 34 + t * 8, BOJ_AT.y - 24 - t * 14, { size: 6 + Math.round(t * 3) }); ctx.globalAlpha = 1; }
    }]);
    things.push([BAG.y + 4, () => { const t = bagT > 0 || state === "ready" ? 1 : 0; sprite(IMG.bag[1], BAG.x - 24, BAG.y - 38 + (t && !reduceMotion ? Math.floor(now / 60) % 2 : 0)); }]);
    if (toy) things.push([toy.y, () => { const blink = toy.t > 7200 && !reduceMotion && Math.floor(toy.t / 120) % 2; if (blink) return; shadow(toy.x, toy.y + 2, toy.kind === "cucumber" ? 20 : 10, 0.3); centered(IMG[toy.kind], toy.x, toy.y - 5); sparkles(toy.x, toy.y - 5, 20, now); }]);
    if (riot && riot.warn <= 0) things.push([riot.y, () => {
      shadow(riot.x, riot.y + 1, 11, 0.35);
      sprite(Math.floor(now / 70) % 2 ? HEN.riot.down : HEN.riot.sit, riot.x - 18, riot.y - 34 - (Math.floor(now / 70) % 2), 1, riot.side < 0);
    }]);
    things.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    flying.forEach((f) => {
      if (f.t < 0) return;
      const k = f.t / f.time, x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k) - Math.sin(k * Math.PI) * 34;
      centered(f.kind === "kibble" ? IMG.kibble[f.n] : IMG[f.kind], x, y);
    });
    rings.forEach((r) => {
      const k = r.t / 420;
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = "#b8ff7a";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * (0.3 + k * 0.7), r.r * 0.7 * (0.3 + k * 0.7), 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    });
    if (riot && riot.warn > 0 && (reduceMotion || Math.floor(now / 120) % 2)) {
      const x = riot.side < 0 ? 12 : W - 12;
      ctx.fillStyle = "#e8352e"; ctx.fillRect(x - 8, riot.y - 24, 16, 18);
      text("!", x + 0.5, riot.y - 14, { size: 10 });
      ctx.fillStyle = "rgba(255, 210, 63, .35)"; ctx.fillRect(0, riot.y - 8, W, 12);
    }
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
    ctx.fillRect(0, 0, W, 20);
    ctx.fillStyle = "#ff8cc6";
    ctx.fillRect(0, 20, W, 2);
    const side = (p, x, right) => {
      const P = PETS[p.n], full = p.belly >= P.cap - 0.2;
      text(`${P.name.toUpperCase()} ${p.count}`, x, 7, { align: right ? "right" : "left", size: 7, color: P.color, outline: false });
      const bx = right ? x - 72 : x;
      bar(bx, 14, 72, 3, p.belly / P.cap, full ? (reduceMotion || Math.floor(now / 160) % 2 ? "#ff5a6e" : "#ffd23f") : "#b8ff7a", "#4a3a72");
    };
    side(pets.peaches, 6, false);
    side(pets.lychee, W - 6, true);
    const secs = Math.ceil(timeLeft / 1000);
    text(String(secs), W / 2, mode === "two" ? 10 : 7, { size: 9, color: secs <= 5 ? "#ff8c9a" : "#ffd23f", outline: false });
    if (mode !== "two") text(`LV${level}  ${score}`, W / 2, 16, { size: 5, outline: false });
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Kibble Rush", W / 2, 52, { font: "logo", size: 38, color: "#ffd23f", outline: INK, ow: 5 });
    text("The kibble bag tipped over!", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    const rows = [
      [IMG.kibble[1], "GOBBLE MORE THAN YOUR RIVAL", 2],
      [IMG.heart, "HEARTS COUNT AS FIVE", 1.2],
      [IMG.fish, "FISH CRACKER = ZOOMIES", 1.1],
      [IMG.cucumber, "LYCHEE CAN'T RESIST THESE", 0.6],
      [IMG.bow, "PEACHES CAN'T RESIST THESE", 0.9],
    ];
    rows.forEach(([img, label, s], i) => { const y = 94 + i * 16; centered(img, 40, y, s); text(label, 60, y, { size: 7, align: "left", color: INK, outline: false }); });
    text("Belly full? BURP to get moving", W / 2, 176, { size: 6, color: "#2f8f4e", outline: false });
    text("(and bowl over your rival)", W / 2, 186, { size: 6, color: "#2f8f4e", outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const step = reduceMotion ? 0 : Math.floor(now / 200) % 2;
    sprite(PEA[step], 26, 163 - step); sprite(LYC[step ? 2 : 0], 250, 159, 1, true);
  }

  function drawRound() {
    const r = result;
    const title = !r.winner ? "It's a tie!" : mode === "two" ? `${PETS[r.winner].name} wins!` : r.winner === mode ? `Level ${level} cleared!` : `${PETS[r.winner].name} wins!`;
    ctx.fillStyle = "rgba(43, 26, 82, .5)";
    ctx.fillRect(0, 22, W, H - 22);
    text(title, W / 2, 74, { font: "logo", size: 36, color: "#ffd23f", outline: INK, ow: 6 });
    text(`PEACHES ${r.a}`, W / 2 - 60, 108, { size: 10, color: PETS.peaches.color });
    text(`LYCHEE ${r.b}`, W / 2 + 60, 108, { size: 10, color: PETS.lychee.color });
    if (r.bonus) text(`BONUS +${r.bonus}`, W / 2, 130, { size: 8, color: "#7dff9d" });
    else if (!r.winner) text("Same again!", W / 2, 130, { size: 8 });
    if (mode === "two") text(`ROUNDS  ${wins.peaches} - ${wins.lychee}`, W / 2, 130, { size: 8 });
  }

  function drawOver(now) {
    panel(26, 34, 268, 198);
    if (mode === "two") {
      const w = wins.peaches > wins.lychee ? "peaches" : "lychee";
      text(`${PETS[w].name} wins it!`, W / 2, 64, { font: "logo", size: 32, color: "#ffa31a", outline: INK, ow: 5 });
      text(`ROUNDS ${wins.peaches} - ${wins.lychee}`, W / 2, 96, { size: 10, color: INK, outline: false });
      text(w === "peaches" ? "She'll be wearing that crown all week." : "He was never worried. Obviously.", W / 2, 118, { size: 5, color: "#7d5ad4", outline: false });
      const img = w === "peaches" ? PEA[0] : LYC[2];
      sprite(img, W / 2 - img.width, 126 - (reduceMotion ? 0 : Math.floor(now / 200) % 2) * 2, 2);
      return;
    }
    text(`${PETS[result.winner || rivalOf(mode)].name} ate more!`, W / 2, 58, { font: "logo", size: 30, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`LEVEL ${level}   KIBBLE ${stats.kibble}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`BURPS ${stats.burps}   BOWLED OVER ${stats.bowled}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(PEA[0], 46, 178); sprite(LYC[mode === "lychee" ? 0 : 2], 232, 174, 1, true);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(KITCHEN, 0, 0, W, H); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 900 ? (mode === "two" ? "Ready?" : `Level ${level}`) : "GO!", W / 2, 106, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "round") drawRound();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    [keys.wasd, keys.arrows].forEach((k) => { k.l = k.r = k.u = k.d = 0; });
    endDrag();
    padBurp.classList.remove("is-down");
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
  document.getElementById("start").addEventListener("click", () => startGame("peaches"));
  document.getElementById("startLychee").addEventListener("click", () => startGame("lychee"));
  const two = document.getElementById("startTwo");
  two.hidden = touch;                                // two players need a keyboard
  two.addEventListener("click", () => startGame("two"));
  document.getElementById("again").addEventListener("click", () => startGame(mode));
  document.getElementById("change").addEventListener("click", backToTitle);

  // Touch: a little joystick at the bottom left, and anywhere on the floor works as one too
  let dragId = null, dragAt = { x: 0, y: 0 };
  function moveDrag(e) {
    const reach = Math.max(18, canvas.clientWidth * 0.07);
    const dx = (e.clientX - dragAt.x) / reach, dy = (e.clientY - dragAt.y) / reach, d = Math.hypot(dx, dy);
    drag.x = d > 1 ? dx / d : Math.abs(dx) < 0.15 ? 0 : dx;
    drag.y = d > 1 ? dy / d : Math.abs(dy) < 0.15 ? 0 : dy;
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
  padBurp.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    padBurp.classList.add("is-down");
    if (pets[mode]) burp(pets[mode]);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => padBurp.addEventListener(t, () => padBurp.classList.remove("is-down")));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { a: ["wasd", "l"], d: ["wasd", "r"], w: ["wasd", "u"], s: ["wasd", "d"], arrowleft: ["arrows", "l"], arrowright: ["arrows", "r"], arrowup: ["arrows", "u"], arrowdown: ["arrows", "d"] };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (MOVES[key]) keys[MOVES[key][0]][MOVES[key][1]] = 1;
    else if ((key === " " || key === "enter") && playing()) { if (!e.repeat) burp(pets[mode === "two" ? (key === " " ? "peaches" : "lychee") : mode]); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const m = MOVES[e.key.toLowerCase()]; if (m) keys[m[0]][m[1]] = 0; });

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
