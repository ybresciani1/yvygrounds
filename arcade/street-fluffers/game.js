/*
 * 🥊 Street Fluffers: a tiny YvyGrounds arcade fighting game.
 * Pick a critter (Peaches, Bojjii, Lychee, Penny, Riot, Beyonce or Snow) and
 * fight your way up the ladder against the rest of the crew, one stage each,
 * Mortal Kombat style. Pets bap and kick in little boxing gloves; chickens peck
 * and kick with their feet. Everyone's two special moves come from their
 * Critter of the Month trading card (js/data.js), acted out like the card
 * animations. Beat everyone and you're the champ (party hat included).
 *
 * Plain canvas, no libraries. Drawn on a 320x240 "pixel" grid, scaled K times.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const FLOOR_Y = 190;          // where the fighters' feet touch the ground
  const ROUND_SECS = 60;
  const WINS_NEEDED = 2;
  const MAX_HP = 100;
  const HURT_W = 28, HURT_H = 44;  // everyone is the same size to hit, whatever they look like
  const SPEED = 95, JUMP = 315;     // ...and walks and jumps the same, so nobody has the edge
  const GRAVITY = 900;
  const RECORD_KEY = "yvy-fluffers-ladder";
  const MUTE_KEY = "yvy-arcade-muted";
  const KO_FREEZE = 260;        // the last hit freezes for a moment (hitstop)...
  const KO_SLOW = 2600;         // ...then plays out in slow motion, easing back to full speed
  const TYPE_MS = 34;           // speech box typing speed
  const STORY_MS = 30;          // story caption typing speed

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const muteBtn = document.getElementById("mute");
  const selectMenu = document.getElementById("select");
  const ladderMenu = document.getElementById("ladderMenu");
  const overMenu = document.getElementById("overMenu");
  const overA = document.getElementById("overA");
  const overB = document.getElementById("overB");
  const talkMenu = document.getElementById("talkMenu");
  const titleMenu = document.getElementById("titleMenu");
  const storyMenu = document.getElementById("storyMenu");
  const pad = document.getElementById("pad");
  const embedded = window.self !== window.top;
  if (embedded) document.body.classList.add("embedded");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let touchUI = window.matchMedia("(pointer: coarse)").matches;

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const shuffle = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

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
  const INK = "#2b1a52";
  const puff = (g, x, y, r, color) => limbOn(g, x, y, r, x, y, r, color);   // a crisp round dot
  // A white copy of a sprite, for the flash when a hit lands
  function whiteCopy(img) {
    return pix(img.width, img.height, ({ g }) => { g.drawImage(img, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#ffffff"; g.fillRect(0, 0, img.width, img.height); });
  }

  /* ---------- The fighters ---------- */
  // Pets stand up like little boxers: a front-facing head on a body. Each head is painted in every
  // mood, looking left and right. A sheet remembers where the old letter-grid box sits inside the
  // painting (bx, by, bw, bh), so ears and fluff can stick out without changing anyone's size.
  const SHEET = {};
  // w, h: the size the game thinks this sprite is (in chunky grid pixels)
  function sheet(name, w, h, box, frames) {
    SHEET[name] = Object.assign({ w, h, frames, flash: {} }, box);
    Object.keys(frames).forEach((k) => { SHEET[name].flash[k] = whiteCopy(Array.isArray(frames[k]) ? frames[k][0] : frames[k]); });
  }
  const MOODS = ["calm", "glare", "hurt", "happy", "ko"];
  // One eye, 5 wide. style: "button" (all dark, only the shine moves), "round" (white with a pupil), or a color (cat eyes)
  function eye(r, x, y, look, mood, style, dark, lid) {
    if (mood === "hurt") { const L = look ? 0 : 1; for (let i = 0; i < 3; i++) { r(L ? x + 3 - i * 2 + 1 : x + i * 2 - 1, y + 1 + i, 2, 1, dark); r(L ? x + 3 - i * 2 + 1 : x + i * 2 - 1, y + 5 - i, 2, 1, dark); } return; }
    if (mood === "ko") { for (let i = 0; i < 5; i++) { r(x + i, y + i + 1, 1, 1, dark); r(x + 4 - i, y + i + 1, 1, 1, dark); } return; }
    if (mood === "happy") { r(x, y + 4, 1, 2, dark); r(x + 1, y + 3, 1, 1, dark); r(x + 2, y + 2, 2, 1, dark); r(x + 4, y + 3, 1, 1, dark); r(x + 5, y + 4, 1, 2, dark); return; }
    if (style === "button") { r(x, y + 1, 5, 5, dark); r(x + 1, y, 3, 7, dark); r(x + (look > 0 ? 3 : 0), y + 1, 2, 2, "#ffffff"); r(x + (look > 0 ? 1 : 3), y + 5, 1, 1, "#8a5a48"); }
    else {
      const white = style === "round" ? "#ffffff" : style;
      r(x, y + 1, 5, 5, white); r(x + 1, y, 3, 7, white);
      const px = look > 0 ? x + 2 : x; r(px, y + 1, 3, 5, dark); r(look > 0 ? px : px + 1, y, 2, 7, dark); r(px + 1, y + 1, 1, 2, "#ffffff");
    }
    if (mood === "glare") { r(x - 1, y - 1, 7, 4, lid); r(x - 1, y + 3, 7, 1, dark); }
  }
  // Both eyes: "hurt" squeezes them shut toward the nose, like > <
  function eyes(r, xl, xr, y, look, mood, style, dark, lid) {
    if (mood === "hurt") { eye(r, xl, y, 1, mood, style, dark, lid); eye(r, xr, y, 0, mood, style, dark, lid); }
    else { eye(r, xl, y, look, mood, style, dark, lid); eye(r, xr, y, look, mood, style, dark, lid); }
  }
  function heads(name, w, h, box, cw, ch, paint) {
    const frames = {};
    MOODS.forEach((m) => { frames[m] = [-1, 1].map((look) => pix(cw, ch, (p) => paint(p, m, look))); });
    sheet(name, w, h, box, frames);
  }

  // Peaches: a fox-faced apricot Pomeranian, mid "hehe"
  heads("peaches", 14, 14, { bx: 8, by: 9, bw: 28, bh: 28 }, 44, 42, ({ r, oval, line, tri }, m, look) => {
    const O = "#f2a95e", L = "#ffd9a8", D = "#d8873c", C = "#fff0dc", K2 = "#2b1418";
    // Fluffy ruff
    [[8, 27, 6], [36, 27, 6], [11, 33, 6], [33, 33, 6], [17, 36, 5.6], [27, 36, 5.6], [22, 36, 5], [8, 21, 5], [36, 21, 5]].forEach(([x, y, n]) => oval(x, y, n, n, L));
    [[7, 28], [37, 28], [12, 35], [32, 35], [18, 38], [26, 38]].forEach(([x, y]) => r(x, y, 2, 1, "#eebb80"));
    // Ears
    tri([[9, 20], [8, 3], [20, 12]], O); tri([[35, 20], [36, 3], [24, 12]], O); tri([[11, 16], [10, 7], [17, 12]], "#ffb0a0"); tri([[33, 16], [34, 7], [27, 12]], "#ffb0a0"); r(8, 2, 2, 4, D); r(34, 2, 2, 4, D);
    // Head, pale cheeks and brows
    oval(22, 22, 14, 12, O); oval(22, 14, 8, 3, "#f8bb78"); tri([[19, 11], [25, 11], [22, 20]], "#f8bb78");
    oval(13, 27, 6, 6, L); oval(31, 27, 6, 6, L); oval(22, 29, 8, 6.4, C); oval(15, 17, 2.4, 1.6, L); oval(29, 17, 2.4, 1.6, L);
    eyes(r, 12, 27, 19, look, m, "button", K2, O);
    r(10, 26, 4, 2, "#ff9a8a"); r(30, 26, 4, 2, "#ff9a8a");
    oval(22, 25.5, 2.8, 2, "#1d1418"); r(21, 24, 2, 1, "#6a5a66");
    if (m === "hurt" || m === "ko") { oval(22, 31, 3, 2.4, "#7a2238"); r(21, 32, 3, 1, "#ff8aa4"); }
    else if (m === "glare") { r(18, 30, 8, 1, K2); r(19, 31, 1, 2, "#fff"); r(24, 31, 1, 2, "#fff"); }
    else { r(17, 29, 1, 1, K2); r(26, 29, 1, 1, K2); r(18, 30, 8, 4, "#5a1a2a"); r(19, 34, 6, 1, "#5a1a2a"); r(19, 32, 6, 3, "#ff8aa4"); r(20, 35, 4, 1, "#ff8aa4"); r(22, 32, 1, 3, "#e0607e"); r(18, 30, 1, 1, "#fff"); r(25, 30, 1, 1, "#fff"); }
  });
  // Lychee: gray tabby with his orange collar charm. Very dignified.
  heads("lychee", 14, 14, { bx: 8, by: 9, bw: 28, bh: 28 }, 44, 40, ({ r, oval, line, tri }, m, look) => {
    const G = "#8a8078", S = "#4c4540", L = "#cfc5b9", G2 = "#9c9289", K2 = "#1d1a22";
    tri([[8, 22], [7, 2], [20, 12]], G); tri([[36, 22], [37, 2], [24, 12]], G); tri([[10, 17], [9, 7], [17, 12]], "#e8a9a4"); tri([[34, 17], [35, 7], [27, 12]], "#e8a9a4"); r(7, 1, 2, 4, S); r(35, 1, 2, 4, S);
    oval(22, 24, 15, 12.6, G); oval(22, 15, 9, 3, G2);
    // Tabby "M", cheek stripes
    [[17, 12, 2, 6], [21, 11, 3, 8], [26, 12, 2, 6]].forEach(([x, y, w2, h2]) => r(x, y, w2, h2, S)); r(15, 14, 2, 3, S); r(28, 14, 2, 3, S);
    [[8, 24], [9, 28], [8, 32]].forEach(([x, y], i) => { r(x, y, 5 - i, 2, S); r(44 - x - 5 + i, y, 5 - i, 2, S); });
    oval(22, 30, 8, 5.4, L); oval(22, 26, 3, 4, G2);
    eyes(r, 12, 27, 20, look, m, "#b9cf6a", K2, G);
    if (m === "calm") { r(11, 20, 7, 1, S); r(26, 20, 7, 1, S); }   // permanently unimpressed
    tri([[19, 26], [25, 26], [22, 29]], "#e58a9a"); r(20, 26, 2, 1, "#f5b6c0");
    if (m === "hurt" || m === "ko") oval(22, 32, 2.6, 2.4, "#7a2238");
    else { r(22, 29, 1, 2, S); line(22, 31, 18, 32, 1, S); line(22, 31, 26, 32, 1, S); }
    [[3, 28, 12, 29], [3, 33, 12, 31], [41, 28, 32, 29], [41, 33, 32, 31]].forEach(([a, b, c, d]) => line(a, b, c, d, 1, "#f4eee6"));
    r(14, 36, 16, 2, "#ff8a1e"); r(14, 36, 16, 1, "#ffb066"); oval(22, 38, 2.4, 2, "#ffd23f");
  });
  // Bojjii: golden-ginger and fluffy, dark ear tips and muzzle, cream-white chest
  heads("bojjii", 12, 10, { bx: 8, by: 12, bw: 36, bh: 30 }, 52, 46, ({ r, oval, line, tri }, m, look) => {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", K2 = "#5a3a26", C = "#f6e6cc", N = "#1d1418";
    tri([[10, 24], [6, 1], [23, 14]], K2); tri([[42, 24], [46, 1], [29, 14]], K2); tri([[12, 23], [10, 10], [21, 15]], F); tri([[40, 23], [42, 10], [31, 15]], F); tri([[13, 20], [11, 10], [18, 15]], "#f0b088"); tri([[39, 20], [41, 10], [34, 15]], "#f0b088");
    // Fluffy cheeks
    [[10, 29, 6], [42, 29, 6], [13, 35, 5.4], [39, 35, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, L)); [[8, 31], [42, 31], [12, 38], [38, 38]].forEach(([x, y]) => r(x, y, 2, 1, D));
    oval(26, 26, 17, 13.4, F); oval(26, 17, 10, 3.4, L); r(25, 14, 3, 6, D); oval(17, 21, 2.6, 1.6, "#f2cf9a"); oval(35, 21, 2.6, 1.6, "#f2cf9a");
    oval(26, 36, 9, 5, C);
    oval(26, 31, 9, 6.6, "#7a5038"); oval(26, 28, 5.4, 4.6, "#69432f");
    eyes(r, 14, 32, 22, look, m, "round", "#3a2016", F);
    if (m === "calm") { r(14, 21, 5, 1, K2); r(33, 21, 5, 1, K2); }
    oval(26, 28, 4, 2.8, N); r(24, 26, 3, 1, "#6a5a66");
    if (m === "hurt" || m === "ko") { oval(26, 35, 4, 2.6, "#7a2238"); r(24, 36, 4, 1, "#ff8aa4"); }
    else if (m === "glare") { r(22, 34, 8, 1, N); r(21, 33, 1, 1, N); r(30, 33, 1, 1, N); }
    else { r(26, 31, 1, 2, N); r(20, 32, 1, 1, N); r(21, 33, 5, 1, N); r(27, 33, 5, 1, N); r(32, 32, 1, 1, N); r(23, 34, 7, 5, "#ff8aa4"); r(24, 39, 5, 2, "#ff8aa4"); r(26, 34, 1, 5, "#e0607e"); }
  });
  // Penny: black and tan, with big ears, a white chest, her pink collar and heart tag
  heads("penny", 14, 14, { bx: 8, by: 11, bw: 28, bh: 28 }, 44, 44, ({ r, oval, line, tri }, m, look) => {
    const B = "#2f2838", H = "#4a4158", T = "#d8b088", L = "#f0dcc0", K2 = "#120e18";
    tri([[10, 24], [2, 1], [20, 14]], T); tri([[34, 24], [42, 1], [24, 14]], T); tri([[11, 22], [5, 6], [17, 15]], "#e8a9a4"); tri([[33, 22], [39, 6], [27, 15]], "#e8a9a4"); line(3, 2, 10, 22, 2, B); line(40, 2, 33, 22, 2, B);
    oval(22, 24, 13.6, 12, B); oval(22, 15, 7, 3, H); r(16, 15, 4, 1, H);
    // Tan brows, cheeks and muzzle with a pale stripe
    oval(15, 19, 3.4, 2.4, T); oval(29, 19, 3.4, 2.4, T);
    oval(13, 29, 6, 5, T); oval(31, 29, 6, 5, T); oval(22, 30, 8.4, 6.4, L); oval(22, 25, 3.2, 5, T);
    eyes(r, 12, 27, 20, look, m, "button", m === "calm" || m === "glare" ? K2 : "#f0dcc0", B);
    if (m === "calm" || m === "glare") { r(11, 20, 1, 5, L); r(32, 20, 1, 5, L); }
    oval(22, 28, 3.2, 2.2, K2); r(20, 27, 2, 1, "#6a5a66");
    if (m === "hurt" || m === "ko") { oval(22, 33, 2.8, 2.2, "#7a2238"); }
    else if (m === "happy") { r(17, 31, 1, 1, K2); r(18, 32, 8, 1, K2); r(26, 31, 1, 1, K2); r(20, 33, 4, 3, "#ff8aa4"); }
    else { r(22, 30, 1, 2, K2); r(18, 32, 4, 1, K2); r(23, 32, 4, 1, K2); }
    r(12, 37, 20, 3, "#ff8cc6"); r(12, 37, 20, 1, "#ffc2df");
    [[20, 40], [23, 40]].forEach(([x, y]) => r(x, y, 2, 2, "#e8352e")); r(20, 41, 5, 2, "#e8352e"); r(21, 43, 3, 1, "#e8352e");
  });

  // Standing bodies (24x20 boxes; Bojjii's is 28x24)
  const body = (name, w, h, cw, ch, paint) => sheet(name + "Body", w, h, { bx: 5, by: 3, bw: w * 2, bh: h * 2 }, { calm: pix(cw, ch, paint) });
  body("peaches", 12, 10, 34, 24, ({ r, oval, line, tri }) => {
    const O = "#f2a95e", L = "#ffd9a8", D = "#d8873c", C = "#fff0dc";
    oval(17, 10, 11, 9, O); oval(8, 11, 3, 6, D); oval(17, 9, 7.6, 8, C); [[13, 8], [19, 6], [16, 12], [21, 11]].forEach(([x, y]) => r(x, y, 2, 1, L));
    oval(17, 5, 2.6, 2.4, "#ff9ebb"); r(16, 4, 1, 1, "#fff");
  });
  body("lychee", 12, 10, 34, 24, ({ r, oval }) => {
    const G = "#8a8078", S = "#4c4540", L = "#cfc5b9";
    oval(17, 10, 10, 9, G); oval(17, 11, 5.6, 7.4, L); [[8, 6], [7, 10], [8, 14]].forEach(([x, y]) => { r(x, y, 4, 2, S); r(34 - x - 4, y, 4, 2, S); });
   
  });
  body("bojjii", 14, 12, 38, 28, ({ r, oval, line }) => {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", C = "#f6e6cc";
    oval(19, 13, 13, 10.4, F); oval(8, 12, 3, 7, D); oval(30, 12, 3, 7, D); oval(19, 9, 9, 9, C); [[14, 8], [20, 6], [17, 12], [23, 11], [19, 15]].forEach(([x, y]) => r(x, y, 2, 1, "#dcc6a2"));
   
  });
  body("penny", 12, 10, 34, 24, ({ r, oval }) => {
    const B = "#2f2838", H = "#4a4158", T = "#d8b088", W2 = "#fff8ee";
    oval(17, 10, 10, 9, B); oval(9, 10, 2, 5, H); oval(17, 9, 5.6, 8, W2); oval(17, 15, 4, 3, T);
   
  });

  // Chickens stand side-on (facing right) and fight with their beaks and feet
  const WINGS = ["rest", "up", "out"];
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
        else if (w === "out") { tri([[26, 34], [28, 46], [60, 40]], c.dark); tri([[27, 35], [29, 45], [57, 40]], c.mid); oval(32, 40, 7, 5, c.base); line(34, 38, 54, 39, 1, c.lace); line(34, 42, 52, 41, 1, c.lace); }
        else { oval(28, 39, 11, 7.6, c.dark); oval(29, 38, 10.4, 7, c.mid); oval(30, 37, 8, 5, c.base); [[22, 37], [26, 40], [31, 41], [27, 35], [33, 37]].forEach(([x, y]) => { r(x, y, 3, 1, c.lace); r(x + 1, y + 1, 3, 1, c.lace); }); }
      });
    }));
    sheet(name, 16, 12, { bx: 12, by: 16, bw: 48, bh: 36 }, frames);
  }
  // Riot: Buff Laced Polish, a giant pom-pom that covers her eyes
  bird("riotSide", { base: "#f2dcb8", light: "#f9ead0", mid: "#e2c596", dark: "#c99a62", lace: "#cda16a", pom: "#fbeed6", pomD: "#e2c596", pomL: "#e8cfa4" });
  // Beyonce: Golden Laced Polish, dark-laced gold, and you can see her glare
  bird("beyonceSide", { base: "#c98a3e", light: "#e0a552", mid: "#a8662a", dark: "#40281c", lace: "#40281c", pom: "#40281c", pomD: "#26150f", pomL: "#c9862e", eye: true });
  // Snow: Silkie, one big white puff with turquoise ears and a little gray beak
  (() => {
    const frames = {}, W2 = "#ffffff", F = "#ece6f7", S = "#d3c9e6";
    ["calm", "hurt"].forEach((m) => WINGS.forEach((w) => {
      frames[m + w] = pix(72, 64, ({ r, oval, line, tri }) => {
        [[12, 32, 8], [8, 38, 7], [16, 26, 7], [14, 40, 8]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[12, 31, 7], [8, 37, 6], [16, 26, 6]].forEach(([x, y, n]) => oval(x, y, n, n, F)); [[12, 30, 5], [16, 25, 4.4], [8, 36, 4]].forEach(([x, y, n]) => oval(x, y, n, n, W2));
        oval(31, 41, 19, 13, S); oval(31, 40, 18.4, 12, F); oval(33, 38, 16, 10, W2);
        [[18, 46, 5], [26, 50, 5], [35, 50, 5], [44, 47, 5]].forEach(([x, y, n]) => { oval(x, y, n, n, S); oval(x, y - 1, n - 0.6, n - 0.8, W2); });
        [[22, 42], [30, 46], [38, 44], [45, 40], [27, 36], [36, 34]].forEach(([x, y]) => { line(x, y, x - 1, y + 3, 1, S); line(x + 3, y, x + 2, y + 2, 1, S); });
        line(44, 38, 50, 26, 12, W2); oval(47, 36, 8, 7, W2); oval(43, 36, 2, 5, F);
        // Puffy topknot
        [[44, 14, 6.4], [56, 13, 6], [50, 9, 7.4], [47, 6, 4.4], [54, 6, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[44, 14, 5.6], [56, 13, 5.2], [50, 10, 6.8], [47, 6, 3.6], [54, 6, 3.6]].forEach(([x, y, n]) => oval(x, y, n, n, W2));
        oval(51, 23, 9.6, 9, W2); [[42, 20], [45, 12], [52, 6], [49, 15], [56, 16]].forEach(([x, y]) => line(x, y, x + 1, y - 3, 1, S));
        oval(47.5, 26, 2.6, 3, "#37c6e6"); r(46, 25, 2, 1, "#bff2ff");
        if (m === "hurt") { for (let i = 0; i < 4; i++) { r(52 + i, 20 + i, 1, 1, INK); r(55 - i, 20 + i, 1, 1, INK); } } else { r(52, 20, 4, 5, INK); r(53, 19, 2, 7, INK); r(54, 20, 1, 2, "#fff"); }
        r(54, 26, 3, 2, "#ffb3cf");
        tri([[58, 21], [58, 28], [66, 26]], "#7f7a92"); tri([[58, 21], [58, 25], [65, 25]], "#a8a2ba"); if (m === "hurt") { tri([[58, 27], [58, 31], [63, 31]], "#6c667e"); }
        oval(54, 30, 3, 2.4, "#8f6f9a");
        if (w === "up") { [[26, 30, 8], [24, 22, 7], [22, 15, 5]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[26, 30, 7], [24, 22, 6], [22, 15, 4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else if (w === "out") { [[34, 40, 8], [44, 40, 7], [53, 39, 5.4]].forEach(([x, y, n]) => oval(x, y, n, n, S)); [[34, 39, 7], [44, 39, 6], [53, 38, 4.4]].forEach(([x, y, n]) => oval(x, y, n, n, W2)); }
        else { oval(28, 40, 10, 7, S); oval(29, 38.6, 10, 6.6, W2); [[22, 42], [27, 44], [32, 44]].forEach(([x, y]) => line(x, y, x - 1, y + 2, 1, S)); }
      });
    }));
    sheet("snowSide", 16, 12, { bx: 12, by: 16, bw: 48, bh: 36 }, frames);
  })();

  // The whole crew from the side, for the crowd and the stories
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
  const BOJ = [0, 1, 2].map((n) => pix(50, 48, ({ r, oval, line, tri }) => {
    const F = "#d9934a", D = "#b8763a", L = "#ecb873", K2 = "#5a3a26", C = "#f6e6cc";
    const wag = n === 1 ? -3 : 0;
    [[8, 30, 3.6], [5, 26 + wag / 2, 4], [4, 22 + wag, 3.6], [6, 18 + wag, 2.4]].forEach(([x, y, s], i) => oval(x, y, s, s, i < 3 ? "#9a6234" : "#c98a52"));
    const legs = n === 1 ? [[14, 18, 1], [26, 22, 1], [11, 6, 0], [30, 35, 0]] : [[15, 15, 1], [26, 26, 1], [11, 11, 0], [30, 30, 0]];
    legs.forEach(([a, b, far]) => { line(a, 36, b, 44, 4, far ? D : F); r(b - 2, 44, 5, 3, far ? "#e2cda8" : C); });
    oval(20, 31, 13, 7.5, F); oval(17, 27, 8, 2, L); oval(20, 36, 9, 2.5, D); oval(31, 32, 5.5, 7, C);
    r(29, 34, 1, 3, "#dcc6a2"); r(33, 33, 1, 3, "#dcc6a2");
    tri([[21, 17], [18, 2], [31, 10]], K2); tri([[22, 18], [21, 9], [31, 12]], F);
    tri([[45, 17], [48, 2], [35, 10]], K2); tri([[44, 18], [45, 9], [35, 12]], F);
    oval(22.5, 21, 3.4, 5, L); oval(43.5, 21, 3.4, 5, L);
    oval(33, 17.5, 11.5, 9.4, F); oval(33, 11.5, 7, 2.6, L); r(32, 9, 2, 4, D);
    r(25, 28, 16, 2, "#2c2430"); r(32, 30, 3, 3, "#ffd23f");
    oval(34, 22, 7, 5, "#7a5038"); oval(34, 20, 4.6, 3.4, "#69432f");
    if (n === 2) [[26], [38]].forEach(([x]) => { r(x, 16, 1, 1, INK); r(x + 1, 15, 2, 1, INK); r(x + 3, 16, 1, 1, INK); });
    else [[26], [38]].forEach(([x]) => { r(x, 14, 4, 4, "#3a2016"); r(x, 14, 4, 1, "#1d1018"); r(x + 2, 14, 1, 2, "#ffffff"); r(x + 1, 17, 2, 1, "#7a4a2a"); });
    r(27, 11, 2, 1, K2); r(39, 11, 2, 1, K2);
    oval(34, 19, 3.2, 2.2, "#1d1418"); r(32, 18, 2, 1, "#6a5a66");
    r(30, 25, 1, 1, "#2b1418"); r(31, 26, 3, 1, "#2b1418"); r(35, 26, 3, 1, "#2b1418"); r(38, 25, 1, 1, "#2b1418");
    if (n === 2) { r(37, 24, 8, 3, "#ff8aa4"); r(43, 23, 3, 3, "#ff8aa4"); r(38, 25, 6, 1, "#e0607e"); }
    else { r(32, 27, 4, 3, "#ff8aa4"); r(34, 27, 1, 2, "#e0607e"); }
  }));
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
  const MINI = {
    peaches: { img: PEA[0], right: true }, bojjii: { img: BOJ[0], right: true }, lychee: { img: LYC[0], right: true },
    riot: { img: HEN.riot.sit }, beyonce: { img: HEN.beyonce.sit },
    penny: { right: true, img: pix(38, 36, ({ r, oval, line, tri }) => {
      const B = "#2f2838", H = "#4a4158", T = "#d8b088", L = "#f0dcc0", W2 = "#fff8ee";
      line(8, 22, 4, 17, 3, B); line(4, 17, 6, 14, 2, B); r(6, 13, 2, 2, B);
      [[11, 11], [15, 15], [23, 23], [26, 26]].forEach(([a, b], i) => { line(a, 27, b, 33, 3, i % 2 ? T : B); r(b - 2, 33, 4, 2, L); });
      oval(17, 24, 10.5, 6, B); oval(15, 20, 6, 1.6, H); oval(24, 26, 4, 5, W2);
      tri([[18, 13], [14, 1], [24, 9]], T); tri([[28, 9], [37, 1], [34, 13]], T); tri([[19, 12], [17, 4], [23, 9]], "#e8a9a4"); tri([[29, 9], [35, 4], [33, 12]], "#e8a9a4");
      oval(26, 15, 8.6, 7.6, B); oval(22, 12, 2, 1.4, T); oval(30, 12, 2, 1.4, T); oval(27, 19, 5.6, 4, L); oval(21, 18, 2.6, 2.6, T); oval(32, 18, 2.4, 2.6, T);
      [[20], [29]].forEach(([x]) => { r(x, 13, 3, 4, "#120e18"); r(x + 1, 13, 1, 1, "#fff"); }); oval(27, 17.5, 2, 1.4, "#120e18"); r(25, 20, 4, 1, "#120e18"); r(27, 19, 1, 1, "#120e18");
      r(20, 23, 12, 2, "#ff8cc6"); r(25, 25, 3, 2, "#e8352e");
    }) },
    snow: { img: pix(36, 36, ({ r, oval, line, tri }) => {
      const W2 = "#ffffff", F = "#ece6f7", S = "#d3c9e6";
      [[28, 18, 6], [31, 22, 5], [26, 14, 5]].forEach(([x, y, n]) => { oval(x, y, n, n, S); oval(x, y - 1, n - 1, n - 1, F); });
      [[15], [21]].forEach(([x]) => { oval(x, 32, 3.4, 2.4, "#b7b1c9"); r(x - 3, 33, 6, 2, "#8a84a3"); });
      oval(19, 23, 11.6, 9, S); oval(19, 22, 11, 8.4, W2); [[13, 28, 4], [19, 30, 4], [25, 28, 4]].forEach(([x, y, n]) => { oval(x, y, n, n, S); oval(x, y - 1, n - 0.5, n - 0.5, W2); });
      line(13, 20, 11, 13, 8, W2); oval(10, 13, 6, 6, W2); [[8, 7, 4], [13, 7, 4.4], [10, 5, 4.4]].forEach(([x, y, n]) => { oval(x, y, n, n, S); oval(x, y + 0.4, n - 0.6, n - 0.6, W2); }); oval(10.5, 9, 5, 4, W2);
      tri([[5, 12], [0, 15], [5, 16]], "#9a94a8"); r(7, 11, 2, 3, INK); r(7, 11, 1, 1, "#fff"); oval(12, 15, 1.6, 2, "#37c6e6"); r(6, 15, 2, 1, "#ffb3cf"); oval(21, 22, 6, 4, F); line(17, 24, 16, 26, 1, S); line(23, 24, 22, 26, 1, S);
    }) },
  };

  // The Critter of the Month Crown: the prize everyone is fighting over
  const CROWN = pix(33, 24, ({ r, oval, tri }) => {
    const Y = "#ffd23f", D = "#e0a012", L = "#fff0a8";
    tri([[2, 22], [1, 6], [11, 18]], D); tri([[31, 22], [32, 6], [22, 18]], D); tri([[8, 20], [16, 2], [25, 20]], Y); tri([[3, 21], [3, 9], [11, 19]], Y); tri([[30, 21], [30, 9], [22, 19]], Y);
    r(2, 15, 29, 8, Y); r(2, 15, 29, 1, L); r(2, 20, 29, 3, D); r(2, 23, 29, 1, "#b87a0a"); tri([[14, 14], [16, 6], [18, 14]], L);
    oval(2.5, 5, 2.4, 2.4, "#ff8cc6"); oval(30.5, 5, 2.4, 2.4, "#7cc6ff"); oval(16.5, 2.5, 2.6, 2.6, "#ff4d6d"); r(16, 1, 1, 1, "#fff");
    oval(9, 18, 2, 2, "#7cc6ff"); oval(16.5, 18, 2.8, 2.4, "#ff4d6d"); oval(24, 18, 2, 2, "#7de08a"); r(8, 17, 1, 1, "#fff"); r(15, 17, 1, 1, "#fff"); r(23, 17, 1, 1, "#fff");
  });
  // Boxing gloves (one set per color), outfits and things that fly
  const GLOVES = {};
  function glove(color) {
    if (!GLOVES[color]) GLOVES[color] = pix(13, 12, ({ r, oval }) => {
      r(0, 3, 4, 7, "#fff8e4"); r(0, 3, 4, 1, "#ffffff"); r(0, 9, 4, 1, "#d9c9b0");
      oval(7.5, 6, 5.2, 5.2, color); oval(8, 7.6, 4.6, 3.4, "rgba(43, 26, 82, .22)"); oval(7.5, 5.4, 4.6, 4, color); oval(6.4, 2.8, 2.8, 2, color); r(7, 3, 3, 1, "rgba(255, 255, 255, .75)"); r(9, 4, 1, 1, "rgba(255, 255, 255, .75)"); r(4, 7, 4, 1, "rgba(43, 26, 82, .3)");
    });
    return GLOVES[color];
  }
  const OUTFIT = {
    bunny: pix(32, 24, ({ oval, r }) => { [[8], [24]].forEach(([x]) => { oval(x, 11, 5, 11, "#e6def0"); oval(x, 11, 4.4, 10.4, "#ffffff"); oval(x, 12, 2.2, 7.4, "#ffb3cf"); }); r(6, 20, 20, 3, "#ff8cc6"); r(6, 20, 20, 1, "#ffc2df"); }),
    bee: pix(32, 24, ({ oval, r, line, tri }) => { line(10, 16, 6, 5, 1, INK); line(22, 16, 26, 5, 1, INK); oval(6, 4, 3, 3, "#ffc62e"); oval(26, 4, 3, 3, "#ffc62e"); r(5, 3, 1, 1, "#fff6c2"); r(25, 3, 1, 1, "#fff6c2"); tri([[9, 20], [9, 12], [14, 19]], "#ffd23f"); tri([[23, 20], [23, 12], [18, 19]], "#ffd23f"); tri([[11, 20], [16, 10], [21, 20]], "#ffd23f"); r(9, 18, 15, 4, "#ffd23f"); r(9, 21, 15, 1, "#e0a012"); r(15, 18, 2, 2, "#ff4d6d"); }),
    bow: pix(28, 18, ({ oval, r, tri }) => { tri([[14, 9], [0, 0], [2, 17]], "#ff5aa8"); tri([[14, 9], [27, 0], [25, 17]], "#ff5aa8"); tri([[13, 9], [3, 3], [4, 14]], "#ff9ccc"); tri([[15, 9], [24, 3], [23, 14]], "#ff9ccc"); oval(14, 9, 4, 4, "#ff2f8e"); oval(14, 8, 3, 2.6, "#ff7ab8"); r(5, 4, 1, 1, "#fff"); r(22, 4, 1, 1, "#fff"); }),
  };
  const SHOT = {
    pancake: pix(30, 22, ({ oval, r }) => { oval(15, 15, 14, 6, "#a0643a"); oval(15, 13, 14, 6, "#e0b066"); oval(15, 11, 13.4, 5.4, "#c9863e"); oval(15, 10, 11, 4, "#d99a50"); oval(15, 9, 8, 3, "#a85a1e"); r(8, 11, 2, 6, "#a85a1e"); r(19, 11, 3, 7, "#a85a1e"); r(11, 5, 8, 5, "#ffe27a"); r(11, 5, 8, 2, "#fff6c2"); r(11, 9, 8, 1, "#e0b83a"); r(10, 9, 2, 1, "#d9863e"); }),
    cucumber: pix(32, 16, ({ oval, r }) => { oval(16, 8, 15, 7, "#1f4a24"); oval(16, 7.4, 14.4, 6.2, "#2f6b34"); oval(16, 6, 12, 3.6, "#4a9450"); [[6, 5], [12, 3], [18, 4], [24, 5], [9, 9], [20, 9], [26, 8]].forEach(([x, y]) => r(x, y, 3, 1, "#8cc880")); r(30, 7, 2, 2, "#c9b06a"); }),
    bolt: pix(26, 22, ({ r, tri }) => { tri([[14, 0], [4, 12], [13, 12]], "#e0a012"); tri([[10, 22], [20, 8], [11, 9]], "#e0a012"); tri([[25, 4], [14, 8], [18, 14]], "#e0a012"); tri([[15, 2], [7, 11], [14, 11]], "#ffd23f"); tri([[12, 19], [18, 9], [11, 10]], "#ffd23f"); tri([[23, 6], [14, 9], [17, 12]], "#ffd23f"); r(12, 7, 2, 4, "#fff6c2"); r(14, 11, 2, 3, "#fff6c2"); }),
    zzz: pix(26, 24, ({ r, line }) => { const z = (x, y, n, c, t) => { r(x, y, n, t, c); line(x + n - 1, y + t, x + 1, y + n - t, t, c); r(x, y + n - t, n, t, c); }; z(1, 10, 13, "#7d5ad4", 3); z(1, 9, 12, "#c9b8f2", 3); z(15, 4, 8, "#4a9cf0", 2); z(15, 3, 7, "#9fd4ff", 2); z(22, 0, 4, "#d6f0ff", 1); }),
  };

  // The move effects are the same pixel emoji the trading cards use (js/emoji-sprites.js)
  const FX_ART = {
    "✨": {
      c: { Y: "#ffd23f", G: "#e0a800", W: "#ffffff" },
      g: ["............", ".........Y..", "....G...YWY.", "....Y....Y..", "...YYY......", "..YYWYY.....", "GYYWWWYYG...", "..YYWYY.....", "...YYY...Y..", "....Y...YWY.", "....G....Y..", "............"],
    },
    "💥": {
      c: { K: "#2b1a52", R: "#e8352e", O: "#ff8a1e", Y: "#ffd23f" },
      g: [".K...KK...K.", "KRK.KRRK.KRK", ".KRKKRRKKRK.", "..KROOOORK..", ".KKOOYYOOKK.", "KRROYYYYORRK", "KRROYYYYORRK", ".KKOOYYOOKK.", "..KROOOORK..", ".KRKKRRKKRK.", "KRK.KRRK.KRK", ".K...KK...K."],
    },
    "⚡": {
      c: { K: "#2b1a52", Y: "#ffd23f", W: "#ffffff", D: "#e0a800" },
      g: ["......KKKKK.", ".....KYYYK..", "....KYWYK...", "...KYWYK....", "..KYYYKKKK..", ".KYYYYYYYK..", ".KKKKYYYK...", "....KYYK....", "...KYYK.....", "...KYDK.....", "..KYK.......", "..KK........"],
    },
    "💕": {
      c: { K: "#2b1a52", P: "#ff8cc6", H: "#ff4d8d", W: "#ffffff" },
      g: ["........K.K.", ".......KHKHK", ".......KHHHK", "........KHK.", "..KK..KK.K..", ".KPPKKPPK...", ".KPWPPPPK...", ".KPPPPPPK...", "..KPPPPK....", "...KPPK.....", "....KK......", "............"],
    },
    "🌼": {
      c: { K: "#2b1a52", Y: "#ffd23f", O: "#ff8a1e" },
      g: ["....KKKK....", "..KKKYYKKK..", ".KYYKYYKYYK.", ".KYYYKKYYYK.", "KKKKKOOKKKKK", "KYYKOOOOKYYK", "KYYKOOOOKYYK", "KKKKKOOKKKKK", ".KYYYKKYYYK.", ".KYYKYYKYYK.", "..KKKYYKKK..", "....KKKK...."],
    },
    "🎀": {
      c: { K: "#2b1a52", P: "#ff8cc6", H: "#ffd6ec", D: "#ff4d8d", R: "#ff4d8d" },
      g: ["............", ".KK......KK.", "KPPKK..KKPPK", "KPHPPKKPPPDK", "KPPPKRRKPPDK", "KPPPKRRKPPDK", "KPPKKRRKKPDK", ".KKKPKKPKKK.", "..KPK..KPK..", ".KPK....KPK.", ".KK......KK.", "............"],
    },
    "🎉": {
      c: { K: "#2b1a52", Y: "#ffd23f", O: "#ff8a1e", P: "#ff4d8d", S: "#37c6e6", G: "#7cc85a" },
      g: ["....P.....Y.", ".......S....", "..Y.....SP..", "......G.....", "...K......S.", "..KOK...Y...", "..KYOK.....P", ".KYOYOK.....", ".KOYOYOK....", ".KYOKKK.....", "KOKK........", "KK.........."],
    },
    "🎾": {
      c: { K: "#2b1a52", Y: "#d4e84a", L: "#eef78a", W: "#ffffff" },
      g: ["....KKKK....", "..KKYYYYKK..", ".KYLLYYYWYK.", ".KLLYYYWYYK.", "KYLYYYWYYYYK", "KYYYYWYYYYYK", "KYYYWYYYYYYK", "KYYWYYYYYYYK", ".KYWYYYYYYK.", ".KYYWYYYYYK.", "..KKYYYYKK..", "....KKKK...."],
    },
    "🥞": {
      c: { K: "#2b1a52", T: "#e0c98e", G: "#e0a800", B: "#a0643a", Y: "#ffd23f" },
      g: ["............", "............", ".....KK.....", "....KYYK....", "..KKBBBBKK..", ".KTBBBBBBTK.", "KGGBGGGBGGGK", "KTTBTTTTTTTK", "KGGGGGGGGGGK", "KTTTTTTTTTTK", "KGGGGGGGGGGK", ".KKKKKKKKKK."],
    },
    "🥒": {
      c: { K: "#2b1a52", G: "#3f8f2e", L: "#7cc85a", D: "#2a6a20", B: "#a0643a" },
      g: ["........KKKB", ".......KLGGK", "......KLGGDK", ".....KLGLDK.", "....KLGGDK..", "...KLLGDK...", "..KLGGDK....", ".KLGLDK.....", "KLGGDK......", "KGGDK.......", ".KKK........", "............"],
    },
    "💤": {
      c: { K: "#2b1a52", L: "#c9b8f2", S: "#7cc6ff" },
      g: [".......KKKKK", ".......KSSSK", ".......KKKSK", "........KSKK", "KKKKKKKKSSSK", "KLLLLLKKKKKK", "KKKKLLK.....", "..KLLK......", ".KLLK.......", "KLLKKKK.....", "KLLLLLK.....", "KKKKKKK....."],
    },
    "💖": {
      c: { K: "#2b1a52", H: "#ff4d8d", P: "#ff8cc6", W: "#ffffff", M: "#c72a6e" },
      g: ["............", "..KKK..KKK..", ".KHPPKKHHHK.", "KHPWHHHHHHHK", "KHWWWHHHHHMK", "KHHWHHHHWHMK", ".KHHHHHHHMK.", "..KHHHHHMK..", "...KHHHMK...", "....KHMK....", ".....KK.....", "............"],
    },
  };

  function bakeGrid(grid, colors) {
    const c = document.createElement("canvas");
    c.width = grid[0].length;
    c.height = grid.length;
    const g = c.getContext("2d");
    grid.forEach((row, y) => [...row].forEach((ch, x) => {
      if (colors[ch]) { g.fillStyle = colors[ch]; g.fillRect(x, y, 1, 1); }
    }));
    return c;
  }
  const FX = {};
  Object.keys(FX_ART).forEach((k) => { FX[k] = bakeGrid(FX_ART[k].g, FX_ART[k].c); });

  /* ---------- The critters ---------- */
  // Everyone has the same strength. Specials come from their trading cards:
  //   dash  : runs at you (Blind Charge, Hehe Bite)        burst : a close-up flourish that stuns (Hair Flip)
  //   stomp : jumps and sends a shockwave (Coop Rules)      bolt  : a stunning projectile (glares and stares)
  //   roll  : loafs and rolls a cucumber (Veggie Lounge)    drop  : a pancake falls on you (Pancake Stare)
  //   spin  : spins in place, hitting up close              hug   : heals, and hugs whoever is close
  //   hide  : can't be found, can't be hit
  const CHARS = {
    peaches: {
      name: "Peaches", kind: "pet", type: "Fashion", headScale: 2, headDrop: 4,
      quote: "Fashion first. Fighting second.",
      main: "#f2a95e", light: "#fff0dc", dark: "#d8873c", glove: "#ff6fa8",
      specials: [
        { name: "Outfit Change", fx: "🎀", kind: "spin", dmg: 10, range: 36, move: 40, startup: 120, dur: 650, cool: 2600, outfit: true,
          blurb: "Spins into a brand new outfit" },
        { name: "Hehe Bite", fx: "💥", kind: "dash", dmg: 10, speed: 240, dist: 80, startup: 110, cool: 2600, chomp: true,
          blurb: "A tiny, very dramatic nibble" },
      ],
      win: "The crowd goes wild for the outfit!",
      lose: "Peaches does her sad hamster face.",
      sayWin: ["Did you see my outfit? EVERYONE saw my outfit.", "Hehe! Tiny teeth, big win!"],
      sayLose: ["This outfit was supposed to be lucky...", "Hmph. I'm still the cutest one here."],
    },
    bojjii: {
      name: "Bojjii", kind: "pet", type: "Gentle Giant", headScale: 3, headDrop: 6,
      quote: "Fight now, pancakes later!",
      main: "#d9934a", light: "#f6e6cc", dark: "#b8763a", glove: "#e8352e",
      specials: [
        { name: "Ball Frenzy", fx: "🎾", kind: "spin", dmg: 10, range: 36, move: 0, startup: 120, dur: 700, cool: 2600, balls: true,
          blurb: "Spins and sprays tennis balls" },
        { name: "Pancake Stare", fx: "🥞", kind: "drop", dmg: 10, startup: 480, cool: 2600, pose: "glare",
          blurb: "Stares until a pancake drops on you" },
      ],
      win: "Good game! Now... pancakes?",
      lose: "Bojjii flops over for belly rubs.",
      sayWin: ["Good game! Now... pancakes?", "FETCH! I mean... I win!"],
      sayLose: ["That's okay. Belly rubs instead?", "I just wanted to play ball..."],
    },
    lychee: {
      name: "Lychee", kind: "pet", type: "Loaf", headScale: 2, headDrop: 4,
      quote: "Wake me when it's over.",
      main: "#8a8078", light: "#cfc5b9", dark: "#4c4540", glove: "#ff8a1e",
      specials: [
        { name: "Veggie Lounge", fx: "🥒", kind: "roll", dmg: 10, speed: 165, startup: 260, dur: 750, cool: 2600,
          blurb: "Loafs low and rolls a cucumber" },
        { name: "Unimpressed Stare", fx: "💤", kind: "bolt", shot: "zzz", dmg: 6, speed: 170, stun: 900, status: "SNOOZING...", statusFx: "💤", startup: 340, cool: 3000, pose: "glare",
          blurb: "So boring you fall asleep" },
      ],
      win: "I wasn't even trying. Mrrp.",
      lose: "Lychee pretends he slipped.",
      sayWin: ["I wasn't even trying. Mrrp.", "This cucumber is mine now."],
      sayLose: ["I meant to do that.", "I'm going back to my nap."],
    },
    penny: {
      name: "Penny", kind: "pet", type: "Sweetheart", headScale: 2, headDrop: 4,
      quote: "Spin first, snuggle after!",
      main: "#2f2838", light: "#f0dcc0", dark: "#1d1826", glove: "#ff6fa8",
      specials: [
        { name: "Happy Circles", fx: "💖", kind: "spin", dmg: 0, range: 36, move: 0, startup: 100, dur: 800, cool: 3000, heal: 6,
          stun: 900, status: "SMILING!", statusFx: "💕", unblockable: true,
          blurb: "Spins until everyone is smiling" },
        { name: "Chocolate Stash", fx: "💖", kind: "hide", dur: 1500, heal: 8, cool: 3000, cover: "blanket",
          blurb: "Hides under the blankets (+health)" },
      ],
      win: "Happy circles for everybody!",
      lose: "Penny curls up under the blankets.",
      sayWin: ["Happy circles for everybody!", "I saved you some chocolate! ...For momma."],
      sayLose: ["That's okay! I still love you.", "Time for blankets and snuggles."],
    },
    riot: {
      name: "Riot", kind: "bird", type: "Pom-Pom", side: "riotSide", legs: "#ffb62e",
      quote: "Where's my opponent? Over there?",
      specials: [
        { name: "Blind Charge", fx: "💨", kind: "dash", dmg: 10, speed: 260, dist: 150, startup: 200, cool: 2600, blind: true,
          blurb: "Can't see you. Hits anyway" },
        { name: "Hair Flip", fx: "✨", kind: "burst", dmg: 6, range: 44, stun: 900, status: "DAZZLED!", statusFx: "✨", startup: 260, cool: 3000,
          blurb: "So fabulous you can't move" },
      ],
      win: "Couldn't see a thing. Still won!",
      lose: "Riot walks into the fence. Again.",
      sayWin: ["I couldn't see a thing! Did I win?!", "Pom-pom power!"],
      sayLose: ["Who turned off the lights?", "Ow. That fence came out of nowhere."],
    },
    beyonce: {
      name: "Beyonce", kind: "bird", type: "Diva", side: "beyonceSide", legs: "#ffb62e",
      quote: "My coop. My rules. My crown.",
      specials: [
        { name: "Coop Rules", fx: "💥", kind: "stomp", dmg: 10, range: 100, speed: 230, startup: 120, cool: 2600,
          blurb: "A stomp everyone has to obey" },
        { name: "Signature Glare", fx: "⚡", kind: "bolt", shot: "bolt", dmg: 6, speed: 170, stun: 900, status: "THINKING ABOUT IT", statusFx: "⚡", startup: 300, cool: 3000, pose: "glare",
          blurb: "Think about what you did" },
      ],
      win: "The coop runs on MY rules.",
      lose: "Beyonce demands a recount.",
      sayWin: ["The coop runs on MY rules.", "Bow down, hun."],
      sayLose: ["I demand a recount.", "This never happened. Got it?"],
    },
    snow: {
      name: "Snow", kind: "bird", type: "Cloud", side: "snowSide", legs: "#8a84a3", fluffyFeet: true,
      quote: "Everyone gets a hug. Even you.",
      specials: [
        { name: "Marshmallow Hug", fx: "💕", kind: "hug", heal: 8, range: 36, stun: 900, status: "HUGGED!", statusFx: "💕", startup: 300, cool: 3000,
          blurb: "Heals up, then hugs you tight" },
        { name: "Puffball Camo", fx: "🌼", kind: "hide", dur: 1500, heal: 8, cool: 3000, cover: "flowers",
          blurb: "Hides in dandelions (+health)" },
      ],
      win: "A big marshmallow hug for the loser.",
      lose: "Snow floats off for a cloud nap.",
      sayWin: ["Come here, everyone gets a hug!", "Fluffy AND victorious."],
      sayLose: ["That's okay... I'll float off for a cloud nap.", "Hugs anyway?"],
    },
  };
  const ROSTER = ["peaches", "bojjii", "lychee", "penny", "riot", "beyonce", "snow"];

  // What they say after a match, depending on who they beat (or lost to):
  // TALK[winner][loser] = [what the winner says, what the loser says back]
  const TALK = {
    peaches: {
      bojjii: ["Sorry, big guy. Fashion beats fetch.", "You looked so pretty doing it, Peaches."],
      lychee: ["Who's leaving the room NOW, Lychee?", "I'm only lying down because I want to."],
      penny: ["Penny! Twirl with me! Victory twirl!", "You're so fancy, Peaches! Happy circles!"],
      riot: ["Riot, sweetie, your hair is in your eyes.", "Peaches? Is that you? Where did you go?"],
      beyonce: ["New coop rule: Peaches wins. Write it down.", "Ugh. Fine. You can make ONE rule."],
      snow: ["You're the fluffiest, Snow... but I'm the fanciest!", "Your outfit is so pretty! Hug?"],
    },
    bojjii: {
      peaches: ["Good game, Peaches! Share a pancake?", "Ew! You got slobber on my outfit!"],
      lychee: ["Lychee! Play ball with me now? Please?", "Do not. Fetch. With me."],
      penny: ["Penny, you're the best! Nap together?", "Yay, Bojjii! I'll share my blanket!"],
      riot: ["Over here, Riot! No, HERE!", "Was that a dog or a really big squirrel?"],
      beyonce: ["New coop rule... pancakes for everyone?", "Big dog, big mistake. I'll remember this."],
      snow: ["Snow! You're like a tennis ball made of clouds!", "Such a sweet boy. Belly rubs for you."],
    },
    lychee: {
      peaches: ["Peaches. Leave the room.", "I'm telling Yvy you were mean!"],
      bojjii: ["Do not bring me that ball.", "You won, Lychee! Can I lick you?"],
      penny: ["Fine, Penny. You may sit near me. Briefly.", "Yay, Lychee! Can I nap next to you?"],
      riot: ["You walked into me. I simply stayed still.", "Was that a cat? Or a fuzzy cucumber?"],
      beyonce: ["Your rules bore me.", "Unimpressed? I'll show you unimpressed!"],
      snow: ["...Okay, Snow. You can be my pillow.", "Nap time? I'll be your cloud."],
    },
    penny: {
      peaches: ["Happy circles, Peaches! You did so good!", "Even when I lose, I look adorable."],
      bojjii: ["I love you, Bojjii! Snuggle time?", "Penny won! Best day ever!"],
      lychee: ["Lychee! Can we be friends now? Please?", "...Fine. One snuggle. Tell no one."],
      riot: ["Riot! I'm over here! You did great!", "Somebody is spinning. Is it me?"],
      beyonce: ["Don't be grumpy, Beyonce. Have a hug!", "Nobody beats me AND hugs me. Hmph."],
      snow: ["Snow! Let's spin happy circles together!", "My sweet Penny. Come cuddle with me."],
    },
    riot: {
      peaches: ["I bonked someone fancy-smelling! Peaches?", "My outfit! She didn't even LOOK!"],
      bojjii: ["Something big and fluffy fell over. Was it me?", "You're really good at running into things!"],
      lychee: ["I think I bonked a cat. Sorry, cat!", "Beaten by a pom-pom. How embarrassing."],
      penny: ["Penny? Where are you? Did I win?", "You won, Riot! Yay! Watch out for the fence!"],
      beyonce: ["Sis! I beat you! ...I think?", "You can't even SEE, Riot! How?!"],
      snow: ["Snow? Your hug feels like a cloud!", "You did it, Riot! I'll guide you home."],
    },
    beyonce: {
      peaches: ["Cute outfit. Too bad it lost.", "This is NOT my color."],
      bojjii: ["Sit. Stay. Good boy.", "Can I still have a pancake?"],
      lychee: ["Who's unimpressed now, kitty?", "Whatever. I was napping anyway."],
      penny: ["Okay, okay. One hug. Don't tell the coop.", "That's okay! You're still my friend!"],
      riot: ["Sis, the fence is that way.", "I can't see, but I bet you're smirking."],
      snow: ["Even I can't stay mad at that much fluff.", "You run the coop, Beyonce. We know."],
    },
    snow: {
      peaches: ["You're so pretty, Peaches! Come get a hug!", "Beaten by a marshmallow? Honestly."],
      bojjii: ["Good boy, Bojjii! Fluffy hugs for you.", "Snow won! Can I have a fluffy hug?"],
      lychee: ["Shh, Lychee. Rest on my fluff.", "...Your fluff is acceptable. Zzz."],
      penny: ["My sweet Penny. Hug time?", "Snow won! Everybody, happy circles!"],
      riot: ["Riot, sweetie, follow my voice!", "I lost to a cloud? A soft cloud?"],
      beyonce: ["Even bosses need hugs, Beyonce.", "Okay... that hug was really nice."],
    },
  };

  // Regular attacks: frame data in ms. reach = how far the paw/beak/foot sticks out past the body.
  const MOVES = {
    bap:  { startup: 60, active: 90, recover: 130, dmg: 5, stun: 240, block: 150, push: 70 },
    kick: { startup: 150, active: 100, recover: 250, dmg: 10, stun: 380, block: 220, push: 150, heavy: true },
  };
  const WORDS = {
    pet: { bap: ["BAP!", "BOP!", "PAP!"], kick: ["POW!", "WHAM!", "THWACK!"] },
    bird: { bap: ["PECK!", "BOK!", "TOK!"], kick: ["SCRATCH!", "WHAP!", "KICK!"] },
  };

  /* ---------- Stages: each opponent fights you at home ---------- */
  function layer(paint) {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    g.imageSmoothingEnabled = false;
    paint(g);
    return c;
  }
  // Stage painter's tools: everything lands on whole pixels
  const R = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  function O(g, cx, cy, rx, ry, color) {
    g.fillStyle = color;
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (dy * dy > 1) continue;
      const half = Math.sqrt(1 - dy * dy) * rx, a = Math.round(cx - half), b = Math.round(cx + half);
      g.fillRect(a, y, b - a, 1);
    }
  }
  function bands(g, y0, y1, colors) {
    const h = (y1 - y0) / colors.length;
    R(g, 0, 0, W, y0 + 1, colors[0]);
    colors.forEach((c, i) => {
      R(g, 0, y0 + i * h, W, h + 1, c);
      if (i) for (let x = (i % 2) * 2; x < W; x += 4) R(g, x, y0 + i * h - 1, 2, 1, c);    // a dithered edge
    });
  }
  function dice(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647); }
  function star(g, x, y, c) { R(g, x, y - 1, 1, 3, c || "#fff6c2"); R(g, x - 1, y, 3, 1, c || "#fff6c2"); }
  function flower(g, x, y, c, stem) { if (stem) R(g, x, y + 2, 1, stem, "#4fa64a"); R(g, x - 2, y, 5, 1, c); R(g, x, y - 2, 1, 5, c); R(g, x - 1, y - 1, 3, 3, c); R(g, x, y, 1, 1, "#ffb62e"); }
  function tree(g, x, y, s, a, b, c) { R(g, x - 2, y, 4, 16, "#8a5a38"); R(g, x - 2, y, 1, 16, "#a8714a"); O(g, x, y - s * 0.5, s, s * 0.8, a); O(g, x - s * 0.5, y - s * 0.2, s * 0.6, s * 0.5, a); O(g, x + s * 0.5, y - s * 0.2, s * 0.6, s * 0.5, a); O(g, x - s * 0.2, y - s * 0.7, s * 0.65, s * 0.45, b); O(g, x - s * 0.35, y - s * 0.85, s * 0.3, s * 0.2, c); }
  function fence(g, top, light, mid, dark) {
    R(g, 0, top + 10, W, 4, mid); R(g, 0, top + 13, W, 1, dark); R(g, 0, top + 23, W, 4, mid); R(g, 0, top + 26, W, 1, dark);
    for (let x = -4; x < W; x += 14) {
      R(g, x, top + 6, 11, 29, light); R(g, x + 1, top + 4, 9, 2, light); R(g, x + 2, top + 2, 7, 2, light); R(g, x + 4, top, 3, 2, light);
      R(g, x + 9, top + 5, 2, 30, mid); R(g, x + 10, top + 6, 1, 29, dark); R(g, x + 5, top + 12, 1, 1, dark); R(g, x + 5, top + 25, 1, 1, dark);
    }
  }
  function tufts(g, colors, y0, y1, n) {
    const rnd = dice(n * 31 + 7);
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(y0 + rnd() * (y1 - y0));
      if (Math.abs(y - FLOOR_Y) < 12 && x > 20 && x < 300) continue;
      const c = colors[i % colors.length];
      R(g, x, y, 1, 3, c); R(g, x + 2, y - 1, 1, 4, c); R(g, x + 4, y + 1, 1, 2, c);
    }
  }
  function patch(g, rim, mid, light) {
    O(g, 160, FLOOR_Y + 4, 152, 15, rim); O(g, 160, FLOOR_Y + 2, 150, 14, mid); O(g, 160, FLOOR_Y + 2, 128, 9, light);
    const rnd = dice(91);
    for (let i = 0; i < 70; i++) { const a = rnd() * Math.PI * 2, k = Math.sqrt(rnd()); R(g, 160 + Math.cos(a) * k * 140, FLOOR_Y + 2 + Math.sin(a) * k * 11, 3, 1, i % 2 ? rim : mid); }
  }
  function cloud(g, x, y, s) {
    const w = 15 * s;
    O(g, x + w, y + 5 * s, 17 * s, 5 * s, "#dfe6f6"); O(g, x + w * 0.6, y + 2 * s, 8 * s, 6 * s, "#f4f7ff"); O(g, x + w * 1.2, y, 10 * s, 7 * s, "#ffffff"); O(g, x + w * 1.8, y + 3 * s, 6 * s, 5 * s, "#f4f7ff"); O(g, x + w, y + 4 * s, 15 * s, 4 * s, "#ffffff");
  }
  function moon(g, x, y, sky) { O(g, x, y, 9, 9, "#fff6c2"); O(g, x - 2, y - 2, 5, 5, "#fffbe0"); O(g, x + 4, y - 3, 8, 8, sky); }

  const STAGES = {
    peaches: {
      name: "Sunset Backyard", dust: ["#c8a070", "#e6cfa6"], crowd: [[30, 92], [276, 92], [206, 96]],
      paint(g) {
        bands(g, 0, 132, ["#6a4cc0", "#7d5ad4", "#a06ad6", "#c97ad2", "#f088c4", "#ff9cb0", "#ffb296", "#ffcf8a"]);
        // A big striped sun going down behind the hills
        O(g, 160, 118, 46, 46, "#ffb347"); O(g, 160, 118, 43, 43, "#ffd23f"); O(g, 148, 100, 14, 9, "#ffe98a");
        [[92, 2], [99, 3], [107, 4], [115, 5]].forEach(([y, h]) => R(g, 112, y, 96, h, "#ff9a6b"));
        [[24, 40], [60, 54], [252, 44], [292, 60], [210, 36], [120, 46], [96, 26], [14, 70]].forEach(([x, y]) => star(g, x, y));
        O(g, 40, 136, 90, 34, "#7a4aa0"); O(g, 280, 136, 100, 38, "#7a4aa0"); O(g, 160, 144, 120, 28, "#8e58b0");
        tree(g, 22, 112, 22, "#5a3a86", "#7048a0", "#8e5cbc"); tree(g, 300, 110, 24, "#5a3a86", "#7048a0", "#8e5cbc"); tree(g, 64, 118, 14, "#644092", "#7a50a8", "#9464c4");
        // Party lights
        for (let x = 0; x < W; x += 4) R(g, x, 64 + Math.round(Math.sin((x / W) * Math.PI * 3) ** 2 * 10), 4, 1, "#4a2f7a");
        for (let i = 0; i < 14; i++) { const x = 10 + i * 23, y = 66 + Math.round(Math.sin((x / W) * Math.PI * 3) ** 2 * 10), c = ["#ffd23f", "#ff8cc6", "#7cc6ff", "#a8e384"][i % 4]; R(g, x - 1, y, 3, 4, c); R(g, x - 1, y, 1, 1, "#fff"); }
        fence(g, 110, "#ffe9d6", "#e8b8a8", "#b07a9a");
        R(g, 0, 144, W, H - 144, "#7fb85c"); R(g, 0, 144, W, 2, "#5f9a4a"); for (let y = 146; y < H; y += 20) R(g, 0, y, W, 10, "#88c264");
        // Picnic bits by the fence
        [[14, 150, "#ff8cc6"], [26, 154, "#ffd23f"], [40, 150, "#fff8e4"], [282, 152, "#ffd23f"], [296, 150, "#ff8cc6"], [308, 155, "#fff8e4"], [120, 149, "#ff8cc6"], [214, 150, "#c9b8f2"]].forEach(([x, y, c]) => flower(g, x, y, c, 4));
        patch(g, "#a8805a", "#c8a070", "#d9b98a");
        tufts(g, ["#5f9a4a", "#9ad474"], 150, H - 4, 70);
        R(g, 0, H - 6, W, 6, "#5a9a44"); for (let x = 0; x < W; x += 4) R(g, x, H - 8 + (x % 3), 2, 4, "#6cae52");
      },
    },
    bojjii: {
      name: "Pancake Kitchen", dust: ["#ffffff", "#ffd6ec"], crowd: [[176, 106], [212, 106]],
      paint(g) {
        R(g, 0, 0, W, 150, "#ffe9a8"); for (let y = 8; y < 100; y += 16) for (let x = 6 + ((y / 8) % 2) * 8; x < W; x += 16) { R(g, x, y, 2, 2, "#ffdc86"); R(g, x - 1, y + 1, 4, 1, "#ffdc86"); }
        // Window with the moon out, and ruffly curtains
        R(g, 24, 26, 88, 68, "#c98f5e"); R(g, 24, 26, 88, 2, "#e6b684"); R(g, 30, 32, 76, 56, "#3d2f7a"); R(g, 30, 32, 76, 18, "#322567"); R(g, 30, 74, 76, 14, "#4d3d92");
        [[40, 42], [56, 54], [74, 40], [48, 70], [98, 66]].forEach(([x, y]) => star(g, x, y)); moon(g, 88, 48, "#322567"); O(g, 46, 88, 18, 8, "#2a4a5e"); O(g, 92, 89, 18, 7, "#2a4a5e"); R(g, 24, 88, 88, 8, "#c98f5e"); R(g, 20, 92, 96, 4, "#e6b684");
        R(g, 66, 32, 4, 56, "#fff8e4"); R(g, 30, 58, 76, 3, "#fff8e4");
        R(g, 16, 22, 104, 4, "#a8714a"); [[18, 20], [98, 20]].forEach(([x, w]) => { for (let i = 0; i < w; i += 4) { R(g, x + i, 26, 4, 50 - Math.abs(i - 8), i % 8 ? "#ff8cc6" : "#ffa8d4"); } }); for (let x = 16; x < 120; x += 8) { O(g, x + 4, 29, 4, 5, "#ff6fae"); O(g, x + 3, 28, 2, 3, "#ff9ccc"); }
        // Cabinets with little knobs
        R(g, 138, 10, 182, 46, "#8cc6e6"); R(g, 138, 10, 182, 3, "#c9ecf7"); R(g, 138, 54, 182, 3, "#5a9cc4");
        for (let x = 144; x < 320; x += 44) { R(g, x, 17, 38, 33, "#a8dcf5"); R(g, x, 17, 38, 2, "#d6f0ff"); R(g, x + 3, 21, 32, 25, "#9ad2ee"); R(g, x + 3, 21, 32, 1, "#7cb8dc"); R(g, x + 3, 21, 1, 25, "#7cb8dc"); O(g, x + 31, 35, 2, 2, "#ffd23f"); }
        // Shelf of mugs
        R(g, 138, 78, 96, 4, "#c98f5e"); R(g, 138, 82, 96, 1, "#a06c3e"); [["#ff8cc6", 148], ["#7de0c8", 166], ["#ffd23f", 184], ["#c9b8f2", 202]].forEach(([c, x]) => { R(g, x, 69, 11, 9, c); R(g, x, 69, 2, 9, "rgba(255,255,255,.5)"); R(g, x + 11, 71, 3, 1, c); R(g, x + 13, 71, 1, 4, c); R(g, x + 11, 75, 3, 1, c); });
        // Tiled backsplash
        R(g, 0, 100, W, 30, "#fff8e4"); for (let y = 100; y < 130; y += 10) for (let x = 0; x < W; x += 10) { if ((x / 10 + y / 10) % 3 === 0) R(g, x, y, 10, 10, "#ffe0ee"); R(g, x, y, 10, 1, "#f2c9dc"); R(g, x, y, 1, 10, "#f2c9dc"); R(g, x + 2, y + 2, 2, 1, "#fff"); }
        // Counter, stove, and a giant stack of pancakes
        R(g, 140, 126, 180, 4, "#e6b684"); R(g, 140, 130, 180, 4, "#c98a4a"); R(g, 140, 134, 180, 16, "#fff8e4"); R(g, 140, 134, 180, 2, "#d9c9b0"); for (let x = 148; x < 320; x += 42) { R(g, x, 138, 34, 10, "#f0e2c6"); R(g, x, 138, 34, 1, "#fff"); R(g, x + 14, 140, 6, 2, "#c98a4a"); }
        O(g, 276, 125, 24, 4, "#d9d2e6"); O(g, 276, 124, 22, 3, "#ffffff");
        for (let i = 0; i < 6; i++) { const y = 121 - i * 5; O(g, 276 + (i % 2), y, 17, 4, "#a0643a"); O(g, 276 + (i % 2), y - 1, 17, 3.4, i % 2 ? "#e0b066" : "#eec284"); }
        O(g, 276, 94, 16, 3.6, "#a85a1e"); R(g, 262, 95, 3, 12, "#a85a1e"); R(g, 286, 95, 4, 17, "#a85a1e"); R(g, 274, 96, 3, 8, "#a85a1e"); R(g, 271, 88, 10, 6, "#ffe27a"); R(g, 271, 88, 10, 2, "#fff6c2");
        R(g, 10, 112, 30, 18, "#6c647e"); R(g, 10, 112, 30, 2, "#9a94a8"); O(g, 25, 111, 14, 2, "#4a4358"); R(g, 40, 110, 14, 2, "#4a4358"); O(g, 25, 110, 11, 2, "#eec284");
        // Checkered floor
        for (let y = 150; y < H; y += 12) for (let x = 0; x < W; x += 12) { const a = (x / 12 + (y - 150) / 12) % 2; R(g, x, y, 12, 12, a ? "#ffb8da" : "#fff8e4"); R(g, x, y, 12, 1, a ? "#ffd0e8" : "#ffffff"); R(g, x + 11, y, 1, 12, a ? "#eea0c6" : "#f0e2d0"); }
        R(g, 0, 150, W, 4, "rgba(43, 26, 82, .16)");
        O(g, 160, FLOOR_Y + 3, 140, 11, "rgba(43, 26, 82, .07)");
      },
    },
    lychee: {
      name: "Veggie Patch", dust: ["#a0643a", "#c8834f"], crowd: [[36, 98], [262, 98]],
      paint(g) {
        bands(g, 0, 130, ["#8cd0f0", "#9fd8f2", "#b8def6", "#cfe0fa", "#e6dcff"]);
        cloud(g, 40, 30, 1); cloud(g, 200, 44, 1.2); cloud(g, 120, 20, 0.7);
        [[30, 116, 46, 26], [100, 120, 40, 22], [220, 114, 50, 28], [290, 122, 42, 24]].forEach(([x, y, a, b], i) => { O(g, x, y, a, b, i % 2 ? "#8acb84" : "#9ad68e"); O(g, x - 8, y - 8, a * 0.6, b * 0.5, i % 2 ? "#9ad68e" : "#b0e2a2"); });
        // A scarecrow in a sun hat
        R(g, 163, 66, 4, 80, "#a8714a"); R(g, 144, 88, 42, 3, "#a8714a"); R(g, 152, 86, 26, 24, "#7cc6ff"); R(g, 152, 86, 4, 24, "#a8dcf5"); R(g, 144, 86, 8, 8, "#7cc6ff"); R(g, 178, 86, 8, 8, "#7cc6ff"); [[140, 88], [186, 88]].forEach(([x, y]) => { R(g, x, y, 5, 1, "#ffd23f"); R(g, x, y + 2, 5, 1, "#ffd23f"); }); R(g, 156, 94, 4, 4, "#ff8cc6"); R(g, 168, 101, 5, 4, "#ffd23f"); O(g, 165, 78, 9, 9, "#f2dcb8"); R(g, 161, 76, 2, 2, INK); R(g, 168, 76, 2, 2, INK); R(g, 162, 81, 7, 1, INK); R(g, 163, 79, 4, 2, "#ff8a1e"); O(g, 165, 71, 15, 3, "#e0b85a"); O(g, 165, 66, 8, 6, "#f2d489"); R(g, 157, 68, 16, 2, "#ff6fae");
        // Raised beds full of cucumbers and tomatoes
        [[8, 130], [186, 126]].forEach(([x, w], n) => {
          R(g, x + 2, 144, w, 3, "rgba(43,26,82,.25)");
          for (let i = 4; i < w; i += 18) { R(g, x + i, 86, 2, 36, "#c98f5e"); R(g, x + i, 86, 1, 36, "#e6b684"); } R(g, x + 4, 94, w - 8, 1, "#c98f5e"); R(g, x + 4, 104, w - 8, 1, "#c98f5e");
          const rnd = dice(17 + n);
          for (let i = 2; i < w - 2; i += 5) { const y = 96 + rnd() * 20; O(g, x + i, y, 6, 4.4, "#2f7a38"); O(g, x + i - 1, y - 1, 4.4, 3, "#4fa64a"); R(g, x + i - 2, y - 2, 3, 1, "#8ad46a"); }
          for (let i = 8; i < w - 4; i += 21) { O(g, x + i, 106 + (i % 3) * 3, 4, 4, "#b0211a"); O(g, x + i - 0.5, 105.5 + (i % 3) * 3, 3, 3, "#ff4a36"); R(g, x + i - 2, 104 + (i % 3) * 3, 1, 1, "#ffd0c4"); }
          for (let i = 18; i < w - 4; i += 26) { O(g, x + i, 110, 2.6, 8, "#1f5a2a"); O(g, x + i - 0.6, 109, 1.6, 6.4, "#4a9450"); R(g, x + i - 1, 105, 1, 2, "#a8dca0"); }
          for (let i = 14; i < w; i += 33) flower(g, x + i, 95, "#ffd23f");
          R(g, x, 120, w, 25, "#b57f4e"); R(g, x, 120, w, 2, "#d9a670"); R(g, x, 132, w, 1, "#8f5f38"); R(g, x, 144, w, 1, "#7d5230"); for (let i = 10; i < w; i += 26) { R(g, x + i, 126, 12, 1, "#a06c3e"); R(g, x + i + 8, 138, 10, 1, "#a06c3e"); } [0, w - 4].forEach((i) => { R(g, x + i, 119, 4, 26, "#8f5f38"); R(g, x + i, 119, 1, 26, "#c98f5e"); });
        });
        // Garden sign for the resident loaf
        R(g, 144, 128, 3, 18, "#8f5f38"); R(g, 176, 128, 3, 18, "#8f5f38"); R(g, 140, 114, 44, 16, "#e8c9a0"); R(g, 140, 114, 44, 1, "#fff0d6"); R(g, 140, 129, 44, 1, "#a06c3e"); O(g, 162, 122, 11, 5, "#2f6b34"); O(g, 162, 121, 9, 3, "#4a9450");
        R(g, 0, 145, W, H - 145, "#8a5a3a"); R(g, 0, 145, W, 2, "#6f452a");
        const rnd = dice(5); for (let i = 0; i < 260; i++) { const x = rnd() * W, y = 148 + rnd() * 88; R(g, x, y, 4, 1, i % 3 ? "#9a6844" : "#774a2e"); }
        for (let y = 156; y < H; y += 22) R(g, 0, y, W, 1, "#774a2e");
        patch(g, "#7a4a2c", "#a8703f", "#b98250");
        R(g, 0, H - 6, W, 6, "#6cb84a"); for (let x = 0; x < W; x += 4) R(g, x, H - 9 + (x % 3), 2, 5, x % 8 ? "#6cb84a" : "#8cd46a");
      },
    },
    riot: {
      name: "Windy Field", dust: ["#e6cf8a", "#c8a070"], crowd: [[242, 110], [274, 110]], wind: true,
      paint(g) {
        bands(g, 0, 140, ["#8ed6fa", "#a0defc", "#b4e6fd", "#cdeefe", "#e9f8ff"]);
        cloud(g, 20, 24, 1.2); cloud(g, 150, 40, 1); cloud(g, 250, 20, 1.3); cloud(g, 206, 70, 0.6);
        O(g, 150, 152, 120, 46, "#b9e6a8"); O(g, 80, 152, 140, 42, "#a4dc88"); O(g, 60, 140, 80, 20, "#b4e69a"); O(g, 260, 154, 130, 38, "#92d272"); O(g, 280, 138, 70, 14, "#a4dc88");
        // Far farmhouse and rows of sunflowers
        R(g, 148, 106, 26, 18, "#e8604f"); R(g, 148, 106, 26, 2, "#ff8a78"); for (let i = 0; i < 8; i++) R(g, 146 + i * 2, 105 - i, 30 - i * 4, 1, "#7d4a3a"); R(g, 157, 114, 8, 10, "#fff8e4"); R(g, 158, 115, 6, 9, "#a8414a");
        for (let i = 0; i < 12; i++) { const x = 100 + i * 12, y = 134 + (i % 2) * 4; R(g, x, y, 1, 14, "#4fa64a"); O(g, x, y - 1, 4, 4, "#ffc62e"); O(g, x, y - 1, 2, 2, "#6b3d1e"); }
        // Windmill tower (the blades spin, drawn each frame)
        for (let y = 62; y < 148; y++) { const half = 4 + (y - 62) * 0.1; R(g, 64 - half, y, half * 2, 1, "#fff8e4"); R(g, 64 - half, y, 2, 1, "#ffffff"); R(g, 64 + half - 3, y, 3, 1, "#e0d2c0"); if ((y - 70) % 12 === 0) R(g, 64 - half, y, half * 2, 2, "#c9b8f2"); }
        R(g, 55, 55, 18, 9, "#ff8cc6"); R(g, 55, 55, 18, 2, "#ffc2df"); R(g, 58, 51, 12, 4, "#ff8cc6"); R(g, 60, 92, 8, 9, "#7cc6ff"); R(g, 60, 92, 8, 1, "#fff"); R(g, 63, 92, 1, 9, "#fff"); R(g, 58, 130, 12, 18, "#a8714a"); R(g, 58, 130, 12, 2, "#c98f5e"); R(g, 67, 139, 1, 2, "#ffd23f");
        // Hay bales
        [[236, 132], [268, 132]].forEach(([x, y]) => { R(g, x, y + 18, 32, 2, "rgba(43,26,82,.2)"); R(g, x, y, 30, 18, "#e6c35c"); R(g, x, y, 30, 2, "#f8e4a0"); R(g, x, y + 15, 30, 3, "#c9a23c"); R(g, x + 7, y, 2, 18, "#c96a5a"); R(g, x + 21, y, 2, 18, "#c96a5a"); for (let i = 0; i < 14; i++) R(g, x + ((i * 7) % 27), y + 3 + ((i * 5) % 12), 4, 1, i % 2 ? "#c9a23c" : "#f2d98a"); [[-1, 4], [30, 9], [-1, 13]].forEach(([a, b]) => R(g, x + a, y + b, 2, 1, "#e6c35c")); });
        R(g, 0, 150, W, H - 150, "#a8dc86"); for (let y = 152; y < H; y += 18) R(g, 0, y, W, 9, "#b4e494");
        patch(g, "#c9a85c", "#d9bc74", "#e6cf8a");
        tufts(g, ["#7cc85a", "#c9f0aa", "#8ed46c"], 154, H - 2, 110);
        [[16, 162, "#ff8cc6"], [34, 218, "#ffffff"], [290, 164, "#ffd23f"], [304, 220, "#ff8cc6"], [100, 226, "#c9b8f2"], [226, 228, "#ffffff"]].forEach(([x, y, c]) => flower(g, x, y, c, 3));
      },
    },
    beyonce: {
      name: "The Coop", dust: ["#e6cf8a", "#f2e2b0"], crowd: [[22, 86], [276, 86]],
      paint(g) {
        bands(g, 0, 130, ["#a8dcfa", "#b8e2fc", "#cbeafc", "#e0f0fa", "#f6f0f6"]);
        cloud(g, 244, 22, 1); cloud(g, 24, 34, 0.9);
        tree(g, 40, 92, 22, "#6cb86a", "#86cc80", "#a4dc9a"); tree(g, 284, 94, 20, "#6cb86a", "#86cc80", "#a4dc9a");
        // Wire fence on the sides
        for (let x = 0; x < W; x += 8) for (let i = 0; i < 44; i++) { if (x + (i % 8) > 92 && x + (i % 8) < 228) continue; R(g, x + (i % 8), 106 + i, 1, 1, "#a9a0bc"); R(g, x + 7 - (i % 8), 106 + i, 1, 1, "#a9a0bc"); }
        [0, 70, 246, 314].forEach((x) => { R(g, x, 98, 6, 52, "#a8714a"); R(g, x, 98, 2, 52, "#c98f5e"); R(g, x - 1, 96, 8, 3, "#8a5a38"); }); R(g, 0, 103, 94, 3, "#b57f4e"); R(g, 228, 103, 94, 3, "#b57f4e");
        // The coop: shingled pink roof, planks, nest boxes with eggs, a door, a ramp and a crown over the door
        R(g, 96, 56, 128, 94, "#f2c9a0"); for (let y = 60; y < 150; y += 8) { R(g, 96, y, 128, 1, "#d9a878"); R(g, 96, y + 1, 128, 1, "#fadcba"); for (let x = 100 + ((y / 4) % 3) * 14; x < 222; x += 42) R(g, x, y, 1, 8, "#d9a878"); }
        R(g, 96, 56, 4, 94, "#fff8e4"); R(g, 220, 56, 4, 94, "#e8d6c0");
        for (let i = 0; i < 44; i++) R(g, 86 + i * 1.68, 60 - i, 148 - i * 3.36, 1, i % 8 < 1 ? "#a8324d" : i % 8 < 2 ? "#ff8c9e" : "#e85d75"); for (let row = 0; row < 5; row++) for (let x = 100 + row * 13 + (row % 2) * 6; x < 220 - row * 13; x += 12) R(g, x, 53 - row * 8, 1, 6, "#b83e58");
        R(g, 84, 58, 152, 4, "#fff8e4"); R(g, 84, 62, 152, 1, "#d9b8a0"); O(g, 160, 40, 9, 9, "#fff8e4"); O(g, 160, 40, 7, 7, "#7cc6ff"); R(g, 159, 32, 2, 16, "#fff8e4"); R(g, 152, 39, 16, 2, "#fff8e4");
        [[106, 70], [180, 70]].forEach(([x, y]) => { R(g, x, y, 34, 26, "#fff8e4"); R(g, x + 2, y + 2, 30, 22, "#4a2f3a"); R(g, x + 2, y + 14, 30, 10, "#e6cf8a"); for (let i = 0; i < 9; i++) R(g, x + 3 + i * 3, y + 13 + (i % 3), 3, 1, i % 2 ? "#f8e8b4" : "#c9a23c"); });
        [[114, 83, "#fff8e4"], [124, 84, "#f2c9a0"], [190, 83, "#fff8e4"], [200, 84, "#ffd23f"]].forEach(([x, y, c]) => { O(g, x, y, 3.6, 4.6, c); R(g, x - 2, y - 2, 1, 2, "#fff"); });
        [[106, 97], [180, 97]].forEach(([x, y]) => { R(g, x, y, 34, 6, "#7d5ad4"); [4, 12, 20, 28].forEach((i, n) => { R(g, x + i, y - 1, 1, 3, "#4fa64a"); flower(g, x + i, y - 3, n % 2 ? "#ff8cc6" : "#ffd23f"); }); });
        R(g, 146, 102, 28, 48, "#fff8e4"); R(g, 148, 104, 24, 46, "#7a4526"); R(g, 150, 106, 20, 44, "#5a3018"); R(g, 152, 110, 16, 1, "#8a5a38"); R(g, 152, 128, 16, 1, "#8a5a38");
        g.drawImage(CROWN, 144, 80);
        for (let i = 0; i < 14; i++) { R(g, 147 - i, 150 + i, 26 + i * 2, 1, i % 4 === 0 ? "#8f5f38" : "#c98a4a"); }
        // Straw
        R(g, 0, 150, W, H - 150, "#e6cf8a"); for (let i = 0; i < 14; i++) { R(g, 147 - i, 150 + i, 26 + i * 2, 1, i % 4 === 0 ? "#8f5f38" : "#d9a25c"); }
        const rnd = dice(23); for (let i = 0; i < 420; i++) { const x = rnd() * W, y = 152 + rnd() * 86; if (y < 164 && x > 130 && x < 190) continue; const c = ["#c9a23c", "#f8e8b4", "#d9b860"][i % 3]; R(g, x, y, 5, 1, c); R(g, x + 2, y + 1, 4, 1, c); }
        O(g, 160, FLOOR_Y + 4, 138, 10, "#d9bc74"); O(g, 160, FLOOR_Y + 3, 136, 9, "#f2e2b0");
        for (let i = 0; i < 40; i++) R(g, 40 + rnd() * 240, FLOOR_Y - 3 + rnd() * 11, 4, 1, "#e0c88a");
        // Water and feed
        R(g, 12, 138, 16, 14, "#e8604f"); R(g, 14, 126, 12, 12, "#d6f0ff"); R(g, 14, 126, 3, 12, "#fff"); R(g, 13, 124, 14, 3, "#e8604f"); O(g, 20, 152, 12, 3, "#c9483a"); O(g, 20, 151, 10, 2, "#7cc6ff");
      },
    },
    snow: {
      name: "Cloud Kingdom", dust: ["#ffffff", "#e2dbef"], crowd: [[30, 100], [270, 94]],
      paint(g) {
        bands(g, 0, 190, ["#b8a6ee", "#c9b8f2", "#dcc4f4", "#f0cdf0", "#ffd6ec", "#f0dcf4", "#dceafa", "#c9f0ff"]);
        ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"].forEach((c, i) => { for (let a = 0; a <= 360; a++) { const t = (a / 360) * Math.PI, rr = 130 - i * 6; R(g, 160 - Math.cos(t) * rr - 3, 178 - Math.sin(t) * rr - 3, 6, 6, c); } });
        // A soft little castle in the clouds
        R(g, 136, 92, 48, 50, "#fbf4ff"); R(g, 136, 92, 5, 50, "#ffffff"); R(g, 178, 92, 6, 50, "#e2d6f2"); [[126, 80], [180, 80]].forEach(([x, y]) => { R(g, x, y, 14, 62, "#f4eafc"); R(g, x, y, 3, 62, "#ffffff"); R(g, x + 11, y, 3, 62, "#dccdf0"); for (let i = 0; i < 20; i++) R(g, x + 6.5 - i * 0.5, y - 20 + i, 1 + i, 1, i % 5 ? "#ff8cc6" : "#ffb3d9"); R(g, x + 5, y + 14, 4, 7, "#a98fe6"); R(g, x + 7, y - 26, 1, 7, "#a98fe6"); R(g, x + 8, y - 26, 6, 3, "#ffd23f"); });
        for (let x = 138; x < 182; x += 8) R(g, x, 88, 5, 5, "#fbf4ff"); for (let i = 0; i < 26; i++) R(g, 160 - i * 0.5, 62 + i, 1 + i, 1, i % 6 ? "#c9a8f2" : "#e0ccfa"); O(g, 160, 108, 6, 6, "#a98fe6"); O(g, 160, 108, 4, 4, "#ffe98a"); R(g, 151, 122, 18, 20, "#a98fe6"); O(g, 160, 122, 9, 7, "#a98fe6"); O(g, 160, 124, 7, 5, "#8a6cd0"); R(g, 153, 124, 14, 18, "#8a6cd0"); R(g, 163, 132, 2, 2, "#ffd23f");
        [[20, 120, 1.4], [262, 114, 1.4], [104, 34, 0.9], [226, 50, 0.9], [60, 70, 0.7], [128, 138, 1.2], [160, 140, 1.4]].forEach(([x, y, s]) => cloud(g, x, y, s));
        [[40, 30], [96, 70], [180, 24], [280, 40], [250, 90], [60, 90], [20, 60], [304, 74]].forEach(([x, y]) => star(g, x, y));
        // A fluffy cloud to stand on
        for (let x = -10; x < W + 20; x += 22) O(g, x, 184, 18, 18, "#d3c9e6"); R(g, 0, 184, W, H - 184, "#d3c9e6");
        for (let x = 2; x < W + 20; x += 22) O(g, x, 181, 17, 16, "#ece6f7"); R(g, 0, 184, W, 30, "#ece6f7");
        for (let x = -4; x < W + 20; x += 26) { O(g, x, 180, 16, 14, "#f4eefc"); O(g, x - 4, 174, 8, 6, "#ffffff"); } R(g, 0, 182, W, 30, "#e6dbf6"); O(g, 160, FLOOR_Y + 4, 150, 13, "#d9cbf0"); O(g, 160, FLOOR_Y + 3, 146, 11, "#e0d4f4");
        for (let x = 8; x < W + 20; x += 30) O(g, x, 214, 18, 8, "#f6f2ff"); R(g, 0, 218, W, H - 218, "#e6def6"); for (let x = -8; x < W + 20; x += 24) O(g, x, 236, 16, 12, "#f0ebfa");
        const rnd = dice(77); for (let i = 0; i < 60; i++) { const x = rnd() * W, y = 180 + rnd() * 40; R(g, x, y, 5, 1, "#d3c6ec"); R(g, x + 2, y + 1, 5, 1, "#f4eefc"); }
      },
    },
    penny: {
      name: "Blanket Fort", dust: ["#ffc2df", "#ffffff"], crowd: [[22, 124], [278, 124]], lights: true,
      paint(g) {
        R(g, 0, 0, W, 150, "#5a3f8f"); for (let x = 0; x < W; x += 24) { R(g, x, 0, 12, 150, "#654a9c"); for (let y = 8 + ((x / 24) % 2) * 14; y < 140; y += 28) { R(g, x + 4, y, 2, 2, "#8468bc"); R(g, x + 7, y, 2, 2, "#8468bc"); R(g, x + 4, y + 2, 5, 1, "#8468bc"); R(g, x + 5, y + 3, 3, 1, "#8468bc"); } }
        R(g, 0, 140, W, 10, "#fff0f6"); R(g, 0, 140, W, 1, "#ffffff"); R(g, 0, 148, W, 2, "#c9a8c4");
        // Window with the moon and stars
        R(g, 208, 24, 92, 74, "#c9a8e0"); R(g, 210, 26, 88, 70, "#fff8e4"); R(g, 216, 32, 76, 58, "#1e1640"); R(g, 216, 62, 76, 28, "#2a2058"); [[228, 42], [246, 70], [282, 78], [236, 82], [224, 60], [262, 84]].forEach(([x, y]) => star(g, x, y)); moon(g, 270, 48, "#1e1640"); R(g, 252, 32, 3, 58, "#fff8e4"); R(g, 216, 60, 76, 3, "#fff8e4"); R(g, 204, 96, 100, 5, "#fff8e4"); R(g, 204, 100, 100, 1, "#c9a8e0");
        // Framed heart picture
        R(g, 14, 62, 34, 30, "#c98f5e"); R(g, 16, 64, 30, 26, "#ffe6f2"); [[24, 72], [32, 72]].forEach(([x, y]) => O(g, x, y, 4.6, 4.6, "#ff4d8d")); for (let i = 0; i < 9; i++) R(g, 20 + i, 75 + i, 17 - i * 2, 1, "#ff4d8d"); R(g, 22, 70, 2, 2, "#ffb3d9");
        // The blanket fort: patchwork, with a glow inside
        for (let i = 0; i < 88; i++) { const half = i * 0.82; R(g, 110 - half, 62 + i, half * 2, 1, "#e0609c"); }
        for (let i = 0; i < 84; i++) { const half = i * 0.82; for (let x = -half; x < half; x += 1) { const c = (Math.floor((x + 400) / 16) + Math.floor(i / 16)) % 4; R(g, 110 + x, 66 + i, 1, 1, ["#ff8cc6", "#ffb3d9", "#c9b8f2", "#ffd6ec"][c]); } }
        for (let i = 0; i < 84; i += 16) R(g, 110 - i * 0.82, 66 + i, i * 1.64, 1, "#fff0f6");
        for (let i = 0; i < 52; i++) { const half = i * 0.56; R(g, 110 - half, 98 + i, half * 2, 1, "#ffd98a"); } for (let i = 0; i < 44; i++) { const half = i * 0.5; R(g, 110 - half, 106 + i, half * 2, 1, "#7a3f6a"); } for (let i = 0; i < 26; i++) { const half = i * 0.5; R(g, 110 - half, 124 + i, half * 2, 1, "#4a2a5a"); }
        R(g, 104, 138, 12, 10, "#ffd23f"); R(g, 106, 136, 8, 2, "#fff6c2"); O(g, 110, 142, 14, 8, "rgba(255, 226, 122, .35)");
        [[66, 130], [88, 98], [140, 118], [154, 136], [128, 90]].forEach(([x, y]) => { R(g, x, y, 2, 2, "#ff4d8d"); R(g, x + 3, y, 2, 2, "#ff4d8d"); R(g, x, y + 2, 5, 1, "#ff4d8d"); R(g, x + 1, y + 3, 3, 1, "#ff4d8d"); R(g, x + 2, y + 4, 1, 1, "#ff4d8d"); });
        // Bookshelf
        R(g, 190, 106, 64, 44, "#a8714a"); R(g, 192, 108, 60, 18, "#6f452a"); R(g, 192, 130, 60, 18, "#6f452a"); R(g, 190, 106, 64, 2, "#c98f5e"); for (let s = 0; s < 2; s++) for (let i = 0; i < 13; i++) { const h = 10 + ((i * 7 + s * 3) % 6); R(g, 194 + i * 4, 126 + s * 22 - h, 3, h, ["#ff8cc6", "#ffd23f", "#7cc6ff", "#a8e384", "#c9b8f2", "#ff8a5c"][(i + s) % 6]); }
        // Wood floor and a fluffy heart rug
        R(g, 0, 150, W, H - 150, "#b9875a"); for (let y = 150, n = 0; y < H; y += 10, n++) { R(g, 0, y, W, 1, "#946640"); R(g, 0, y + 1, W, 1, "#cc9a6c"); for (let x = (n * 47) % 70; x < W; x += 70) R(g, x, y, 1, 10, "#946640"); for (let x = (n * 31) % 40; x < W; x += 52) R(g, x, y + 5, 14, 1, "#ad7c50"); }
        R(g, 0, 150, W, 3, "rgba(43,26,82,.25)");
        O(g, 160, FLOOR_Y + 5, 144, 14, "rgba(43,26,82,.2)"); O(g, 160, FLOOR_Y + 3, 142, 13, "#ffc2df"); O(g, 160, FLOOR_Y + 2, 138, 11, "#ffe0ee"); O(g, 160, FLOOR_Y + 3, 120, 8, "#ff9ccc"); O(g, 160, FLOOR_Y + 3, 114, 7, "#ff8cc6"); for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; R(g, 160 + Math.cos(a) * 142, FLOOR_Y + 3 + Math.sin(a) * 13, 2, 2, "#fff0f6"); }
        [60, 110, 160, 210, 260].forEach((x) => { R(g, x - 3, FLOOR_Y, 2, 2, "#ffd6ec"); R(g, x, FLOOR_Y, 2, 2, "#ffd6ec"); R(g, x - 3, FLOOR_Y + 2, 5, 1, "#ffd6ec"); R(g, x - 2, FLOOR_Y + 3, 3, 1, "#ffd6ec"); });
        // Floor cushions for the crowd
        [[34, "#9fd8f2", "#c9ecf7", "#6cb0d4"], [290, "#ffd23f", "#ffe98a", "#e0a012"]].forEach(([x, c, l, d]) => { O(g, x, 152, 24, 7, d); O(g, x, 150, 23, 6, c); O(g, x - 4, 148, 12, 3, l); R(g, x, 149, 2, 2, d); });
      },
    },
  };
  const STAGE_IMG = {};
  function stageImg(id) {
    if (!STAGE_IMG[id]) STAGE_IMG[id] = layer(STAGES[id].paint);
    return STAGE_IMG[id];
  }

  /* ---------- Sound (tiny WebAudio bleeps, battle music and the K.O.! clip) ---------- */
  // Battle music streams from Yvy's Tijuana Estuary Explorer game (nothing loads until a fight starts)
  const MUSIC = [
    "https://tijuana-estuary-game.vercel.app/Sound/Battle/Battle%20Music/Battle%20Music%201.mp3",
    "https://tijuana-estuary-game.vercel.app/Sound/Battle/Battle%20Music/Battle%20Music%202.mp3",
  ];
  const VOLUME_KEY = "yvy-fluffers-volume";
  let actx = null;
  let noiseBuf = null;      // one second of noise, reused by every hit
  let muted = store.get(MUTE_KEY) === "1";
  const vol = { music: 0.5, sfx: 0.8 };
  try { Object.assign(vol, JSON.parse(store.get(VOLUME_KEY)) || {}); } catch (e) { /* defaults */ }
  let sfxGain = null, musicGain = null, musicEl = null, musicTrack = -1, musicOn = false;
  // The announcer (deep, echoey voice clips in this folder)
  const CLIPS = { ko: "ko.wav", double: "double-ko.wav", win: "you-win.wav", perfect: "perfect.wav" };
  const clipBuf = {};
  function audio() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        actx = new AC({ latencyHint: "interactive" });
        sfxGain = actx.createGain();
        sfxGain.gain.value = vol.sfx;
        sfxGain.connect(actx.destination);
        loadClips();
      }
    }
    if (actx && actx.state === "suspended") actx.resume();
    return actx;
  }
  const out = (a) => sfxGain || a.destination;

  function loadClips() {
    Object.keys(CLIPS).forEach((name) => {
      fetch(CLIPS[name]).then((r) => r.arrayBuffer())
        .then((b) => new Promise((res, rej) => actx.decodeAudioData(b, res, rej)))
        .then((buf) => { clipBuf[name] = buf; })
        .catch(() => { /* no clip, the bleeps still play */ });
    });
  }
  function announce(name, delay) {
    if (muted || !clipBuf[name] || !actx) return;
    const src = actx.createBufferSource();
    src.buffer = clipBuf[name];
    src.connect(out(actx));
    src.start(actx.currentTime + (delay || 0));
  }

  // Music goes through its own gain so the volume slider works everywhere (iPhones ignore audio.volume)
  function musicPlayer() {
    if (musicEl) return musicEl;
    musicEl = new Audio();
    musicEl.crossOrigin = "anonymous";
    musicEl.loop = true;
    musicEl.preload = "none";
    const a = audio();
    if (a && a.createMediaElementSource) {
      try {
        musicGain = a.createGain();
        a.createMediaElementSource(musicEl).connect(musicGain).connect(a.destination);
      } catch (e) { musicGain = null; }
    }
    return musicEl;
  }
  function applyVolume() {
    const m = muted ? 0 : vol.music;
    if (musicGain && actx) { musicGain.gain.cancelScheduledValues(actx.currentTime); musicGain.gain.setValueAtTime(musicOn ? m : 0, actx.currentTime); }
    else if (musicEl) musicEl.volume = m;
    if (sfxGain) sfxGain.gain.value = vol.sfx;
  }
  function playMusic(track, fromTop) {
    const el = musicPlayer();
    if (musicTrack !== track) { musicTrack = track; el.src = MUSIC[track]; }
    else if (fromTop) el.currentTime = 0;
    musicOn = true;
    applyVolume();
    const pr = el.play();
    if (pr && pr.catch) pr.catch(() => { /* offline or blocked: play on without music */ });
  }
  function resumeMusic() { if (musicTrack >= 0) playMusic(musicTrack, false); }
  function stopMusic(fadeMs) {
    musicOn = false;
    if (!musicEl || musicEl.paused) return;
    if (fadeMs && musicGain && actx) {
      musicGain.gain.cancelScheduledValues(actx.currentTime);
      musicGain.gain.setValueAtTime(musicGain.gain.value, actx.currentTime);
      musicGain.gain.linearRampToValueAtTime(0, actx.currentTime + fadeMs / 1000);
      setTimeout(() => { if (!musicOn) musicEl.pause(); }, fadeMs + 50);
    } else musicEl.pause();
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
    o.connect(g).connect(out(a));
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, cutoff, delay) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = a.currentTime + (delay || 0);
    const src = a.createBufferSource();
    const filter = a.createBiquadFilter();
    const g = a.createGain();
    src.buffer = noiseBuf;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(out(a));
    src.start(t, Math.random() * (1 - dur), dur);
  }
  // A critter cry: a sliding pitch with vibrato and a little grit, through a vowel-ish filter
  // o: { mid (pitch halfway), type, vib (Hz), vibDepth, fA/fB (filter sweep, like "ee" to "ow"), q, vol, delay }
  let grit = null;
  function cry(f0, f1, dur, o) {
    if (muted) return;
    const a = audio();
    if (!a) return;
    o = o || {};
    if (!grit) { grit = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; grit[i] = Math.tanh(x * 2.5) / Math.tanh(2.5); } }
    const t = a.currentTime + (o.delay || 0);
    const osc = a.createOscillator();
    osc.type = o.type || "sawtooth";
    osc.frequency.setValueAtTime(f0, t);
    if (o.mid) osc.frequency.linearRampToValueAtTime(o.mid, t + dur * 0.35);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (o.vib) {
      const lfo = a.createOscillator(), depth = a.createGain();
      lfo.frequency.value = o.vib;
      depth.gain.value = o.vibDepth || f1 * 0.04;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t); lfo.stop(t + dur + 0.05);
    }
    const shape = a.createWaveShaper();
    shape.curve = grit;
    const filt = a.createBiquadFilter();
    filt.type = "bandpass";
    filt.Q.value = o.q || 1.1;
    filt.frequency.setValueAtTime(o.fA || f0 * 2, t);
    filt.frequency.exponentialRampToValueAtTime(o.fB || f1 * 2, t + dur);
    const g = a.createGain();
    const v = o.vol || 0.22;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.015);
    g.gain.setValueAtTime(v, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(shape).connect(filt).connect(g).connect(out(a));
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  const bark = (f, delay, vol) => { cry(f, f * 0.6, 0.11, { delay, vol: vol || 0.25, fA: 1400, fB: 700, q: 0.9 }); noise(0.07, 0.12, 1500, delay); };
  const cluck = (f, delay, vol) => { cry(f, f * 0.8, 0.07, { delay, type: "square", vol: vol || 0.16, fA: 1500, q: 1.4 }); cry(f * 0.85, f * 1.35, 0.12, { delay: delay + 0.08, type: "square", vol: vol || 0.16, fA: 1700, q: 1.4 }); };
  // What each critter cries out as they go down (cats, dogs and chickens, not people!)
  const KO_CRIES = {
    peaches: () => { bark(1000, 0); bark(1050, 0.13); cry(1300, 480, 0.6, { delay: 0.28, vib: 9, vibDepth: 35, fA: 2000, fB: 900 }); },             // yip yip yeeelp
    bojjii: () => { bark(330, 0, 0.3); cry(340, 250, 1.1, { delay: 0.18, mid: 470, type: "triangle", vib: 5, vibDepth: 12, fA: 800, fB: 520, q: 0.8, vol: 0.32 }); }, // WOOF, awoooo
    penny: () => { [0, 0.1, 0.2].forEach((d) => bark(1250, d, 0.18)); cry(900, 560, 0.65, { delay: 0.34, mid: 1150, type: "triangle", vib: 11, vibDepth: 28, vol: 0.2 }); }, // yip yip yip, whimper
    lychee: () => { cry(250, 300, 0.16, { vib: 25, vibDepth: 20, fA: 600, fB: 700, vol: 0.18 }); cry(420, 380, 0.8, { delay: 0.14, mid: 760, vib: 6, vibDepth: 14, fA: 2600, fB: 650, q: 1.6, vol: 0.26 }); }, // mrr... mee-OWWW
    riot: () => { cluck(720, 0); cluck(640, 0.24); cluck(560, 0.48); cry(620, 300, 0.55, { delay: 0.74, type: "square", fA: 1300, fB: 800, q: 1.3, vol: 0.18 }); }, // bawk bawk bawk BAWWWK
    beyonce: () => { cry(540, 450, 0.1, { type: "square", fA: 1400, q: 1.4, vol: 0.18 }); cry(620, 430, 0.55, { delay: 0.12, mid: 1050, fA: 1600, fB: 1100, q: 2, vol: 0.24 }); }, // buh-GAWWK!
    snow: () => { [1600, 1400, 1200].forEach((f, i) => cry(f, f * 1.18, 0.08, { delay: i * 0.18, type: "triangle", fA: 3000, q: 0.7, vol: 0.14 - i * 0.03 })); cry(1000, 680, 0.45, { delay: 0.6, type: "triangle", fA: 1800, fB: 1300, q: 0.7, vol: 0.1 }); }, // peep, peep... peep
  };
  const bawk = () => { tone(620, 480, 0.09, "square", 0.06); tone(520, 820, 0.14, "square", 0.06, 0.1); };
  const VOICES = {
    peaches: () => { tone(560, 360, 0.08, "square", 0.06); tone(600, 380, 0.09, "square", 0.06, 0.12); },
    lychee: () => tone(620, 940, 0.28, "triangle", 0.07),
    bojjii: () => { tone(260, 150, 0.14, "square", 0.08); tone(240, 140, 0.16, "square", 0.08, 0.17); },
    penny: () => { tone(900, 700, 0.06, "square", 0.05); tone(950, 720, 0.06, "square", 0.05, 0.09); tone(1000, 760, 0.07, "square", 0.05, 0.18); },
    riot: bawk,
    beyonce: () => { tone(500, 380, 0.1, "square", 0.07); tone(440, 700, 0.18, "square", 0.07, 0.11); },
    snow: () => { tone(1200, 1500, 0.08, "triangle", 0.05); tone(1300, 1600, 0.08, "triangle", 0.05, 0.12); },
  };
  const SFX = {
    swish: () => noise(0.06, 0.08, 3000),
    bap: () => { noise(0.08, 0.2, 1800); tone(320, 160, 0.07, "square", 0.05); },
    pow: () => { noise(0.16, 0.3, 900); tone(180, 60, 0.16, "square", 0.07); },
    block: () => { tone(1300, 900, 0.06, "square", 0.04); noise(0.05, 0.1, 4000); },
    dash: () => { noise(0.3, 0.12, 2200); tone(200, 500, 0.25, "sawtooth", 0.03); },
    sparkle: () => [1320, 1760, 2093].forEach((f, i) => tone(f, 0, 0.08, "square", 0.035, i * 0.05)),
    stomp: () => { tone(120, 40, 0.3, "square", 0.09); noise(0.25, 0.25, 500); },
    zap: () => { tone(1400, 300, 0.18, "sawtooth", 0.05); noise(0.08, 0.1, 5000); },
    snore: () => { tone(160, 120, 0.4, "triangle", 0.07); tone(140, 200, 0.3, "triangle", 0.05, 0.4); },
    roll: () => { for (let i = 0; i < 4; i++) tone(220 + i * 30, 0, 0.05, "square", 0.04, i * 0.07); },
    whistle: () => tone(1800, 500, 0.5, "triangle", 0.05),
    splat: () => { noise(0.18, 0.25, 900); tone(160, 70, 0.14, "square", 0.06); },
    heal: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0, 0.12, "triangle", 0.06, i * 0.07)),
    hide: () => { noise(0.14, 0.14, 1600); tone(700, 300, 0.2, "triangle", 0.04); },
    spin: () => tone(300, 900, 0.4, "triangle", 0.05),
    chomp: () => { tone(500, 200, 0.06, "square", 0.06); tone(500, 200, 0.06, "square", 0.06, 0.09); },
    bonk: () => tone(620, 110, 0.22, "square", 0.07),
    jump: () => tone(300, 520, 0.1, "square", 0.03),
    round: () => [523, 659].forEach((f, i) => tone(f, 0, 0.14, "square", 0.05, i * 0.12)),
    fight: () => { tone(880, 0, 0.09, "square", 0.08); tone(1320, 0, 0.2, "square", 0.07, 0.08); },
    ko: () => { tone(150, 32, 0.6, "sine", 0.4); tone(95, 30, 0.45, "square", 0.08); noise(0.45, 0.45, 900); noise(0.14, 0.3, 5200); }, // the big K.O. crunch
    fanfare: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0, 0.14, "square", 0.05, i * 0.11)),
    champ: () => [523, 659, 784, 1046, 1318, 1046, 1318, 1568].forEach((f, i) => tone(f, 0, 0.16, "square", 0.05, i * 0.12)),
    sad: () => [392, 370, 349, 294].forEach((f, i) => tone(f, i === 3 ? 200 : 0, i === 3 ? 0.5 : 0.18, "triangle", 0.07, i * 0.2)),
    tick: () => tone(880, 0, 0.05, "square", 0.04),
  };
  const volPanel = document.getElementById("volPanel");
  const volMusic = document.getElementById("volMusic");
  const volSfx = document.getElementById("volSfx");
  const volMute = document.getElementById("volMute");
  function setMuted(on) {
    muted = on;
    store.set(MUTE_KEY, on ? "1" : "0");
    muteBtn.textContent = on ? "🔇" : "🔊";
    volMute.textContent = on ? "🔊 Sound on" : "🔇 Mute all";
    volMute.setAttribute("aria-pressed", String(on));
    applyVolume();
  }
  setMuted(muted);
  volMusic.value = Math.round(vol.music * 100);
  volSfx.value = Math.round(vol.sfx * 100);
  const saveVolume = () => store.set(VOLUME_KEY, JSON.stringify(vol));
  volMusic.addEventListener("input", () => { vol.music = volMusic.value / 100; applyVolume(); saveVolume(); });
  volSfx.addEventListener("input", () => { vol.sfx = volSfx.value / 100; audio(); applyVolume(); saveVolume(); });
  volSfx.addEventListener("change", () => tone(880, 0, 0.08, "square", 0.06));   // a little test bleep
  volMute.addEventListener("click", () => setMuted(!muted));
  function showVolume(open) {
    volPanel.hidden = !open;
    muteBtn.setAttribute("aria-expanded", String(open));
    if (open) { pause(); volMusic.focus({ preventScroll: true }); }
    else canvas.focus({ preventScroll: true });
  }
  muteBtn.addEventListener("click", () => { audio(); showVolume(volPanel.hidden); });
  // Click anywhere else to close it
  document.addEventListener("pointerdown", (e) => {
    if (!volPanel.hidden && !volPanel.contains(e.target) && e.target !== muteBtn) showVolume(false);
  }, true);

  /* ---------- Game state ---------- */
  let state = "title";      // title, select, ladder, intro, fight, ko, talk, lose, champ, paused
  let pausedFrom = null;
  let stateT = 0;           // ms spent in the current state
  let hero = "peaches";     // who you play as
  let preview = "peaches";  // who the select screen is showing
  let ladder = [];          // the opponents, in order
  let level = 0;            // index into ladder
  let lastBeaten = null;
  let score = 0;            // points for this run up the ladder (for the high score board)
  let story = null;         // the backstory or ending being shown: { kind, panels, i, t, said }
  let round = 0, timeLeft = ROUND_SECS * 1000, clock = 0, lastTick = 0;
  let wins = { p1: 0, p2: 0 };
  let roundResult = null;   // { winner: fighter | null, how: "ko" | "time", perfect }
  let freezeT = 0, shakeT = 0, flashT = 0, cheerT = 0;
  let slow = null;          // K.O. slow motion, zoomed in on the last hit: { t, dur, x, y }
  let fade = null;          // fades between scenes: { t, dur, out, then }
  let talk = null;          // the after-match speech boxes
  let matchWon = false;     // did the player win the match that just ended?
  let pausedT = 0;
  let banner = null;        // "PEACHES used OUTFIT CHANGE!"
  let dress = {};           // outfits Peaches picks up during the current match
  let record = {};          // per critter: { best: levels beaten, champ: times }
  try { record = JSON.parse(store.get(RECORD_KEY)) || {}; } catch (e) { record = {}; }
  let p1 = null, p2 = null;
  const shots = [];
  const bits = [];
  const fxBits = [];
  const popups = [];

  function makeInput() {
    return { left: false, right: false, up: false, bap: -1e9, kick: -1e9, sp1: -1e9, sp2: -1e9 };
  }
  const pin = makeInput();      // the player's buttons
  const cin = makeInput();      // the CPU's buttons
  const motion = [];            // recent ↓ and → presses, for ↓→+BAP / ↓→+KICK specials
  const ai = { next: 0 };

  function makeFighter(id, x, face, input, side) {
    const C = CHARS[id];
    const f = {
      id, C, x, y: FLOOR_Y, vx: 0, vy: 0, kb: 0, face, input, side,
      hp: MAX_HP, trail: MAX_HP, trailT: 0,
      state: "idle", t: 0, move: null, didHit: false, cool: [0, 0], stun: 0,
      sp: null, holdBack: false, hideT: 0, hideHeal: 0, status: null, loaf: false,
    };
    if (C.kind === "pet") {
      const head = SHEET[id], body = SHEET[id + "Body"];
      f.bw = body.w * 2; f.bh = body.h * 2;
      f.hw = head.w * C.headScale; f.hh = head.h * C.headScale;
      f.height = f.bh + f.hh - C.headDrop;
    } else {
      f.bw = 28; f.height = 43; f.bh = 36;
    }
    // Same reach for everyone
    f.front = HURT_W / 2; f.space = HURT_W;
    f.bapY = -22; f.kickY = -8; f.reachBap = 16; f.reachKick = 20;
    return f;
  }

  function setState(s) { state = s; stateT = 0; syncMenus(); }

  const difficulty = () => clamp(0.32 + level * 0.06, 0, 0.65);
  const opponent = () => ladder[Math.min(level, ladder.length - 1)];

  function saveRecord() { store.set(RECORD_KEY, JSON.stringify(record)); }

  let lineup = null;
  function showTitle() {
    setState("title");
    document.getElementById("startBtn").focus({ preventScroll: true });
  }

  // ----- Story scenes: the backstory after the title screen, and each champion's ending -----
  function startStory(kind) {
    story = { kind, panels: kind === "intro" ? INTRO : ENDINGS[hero].concat(THE_END), i: 0, t: 0, said: 0 };
    setState("story");
    document.getElementById("storyNext").focus({ preventScroll: true });
  }
  const captionDone = () => story.t >= 300 + story.panels[story.i].text.length * STORY_MS;
  function advanceStory() {
    if (state !== "story" || fade) return;
    if (!captionDone()) { story.t = 1e9; return; }          // show the whole caption first
    if (story.i < story.panels.length - 1) transition(() => { story.i++; story.t = 0; story.said = 0; });
    else finishStory();
  }
  function skipStory() {
    if (state !== "story" || fade) return;
    if (story.kind === "intro" || story.i === story.panels.length - 1) finishStory();
    else transition(() => { story.i = story.panels.length - 1; story.t = 0; story.said = 0; });
  }
  function finishStory() {
    if (story.kind === "intro") transition(showSelect);
    else transition(() => { setState("champ"); offerScores(); });
  }

  // The shared high score box (arcade/scores.js) asks for 3-letter initials
  function offerScores() {
    if (!window.YvyScores || !(score > 0)) return;
    setTimeout(() => {
      if (state !== "champ") return;
      YvyScores.show({
        game: "street-fluffers", score, format: (n) => `${n.toLocaleString("en-US")} pts`,
        onPlayAgain: () => startRun(hero),
        onClose: () => overA.focus({ preventScroll: true }),
      });
    }, 900);
  }

  function showSelect() {
    stopMusic(0);
    setState("select");
    const btn = selectMenu.querySelector(`[data-pick="${hero}"]`) || selectMenu.querySelector("button");
    setPreview(btn.dataset.pick);
    btn.focus({ preventScroll: true });
  }

  function setPreview(id) {
    preview = id;
    selectMenu.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pick === id)));
  }

  function startRun(id) {
    audio();
    hero = id;
    // Everyone else, in a random order; Beyonce runs the coop, so she's always the final boss
    let others = shuffle(ROSTER.filter((c) => c !== id));
    if (others.includes("beyonce")) others = others.filter((c) => c !== "beyonce").concat("beyonce");
    ladder = others;
    level = 0;
    lastBeaten = null;
    score = 0;
    VOICES[id]();
    showLadder();
  }

  function showLadder() {
    setState("ladder");
    document.getElementById("fight").focus({ preventScroll: true });
  }

  function startMatch() {
    playMusic(level === ladder.length - 1 ? 1 : level % 2, true);   // battle music starts with the match
    audio();
    wins = { p1: 0, p2: 0 };
    round = 0;
    dress = {};
    canvas.focus({ preventScroll: true });
    nextRound();
  }

  function nextRound() {
    round++;
    if (round > 1) resumeMusic();
    p1 = makeFighter(hero, 96, 1, pin, 0);
    p2 = makeFighter(opponent(), 224, -1, cin, 1);
    Object.assign(pin, makeInput(), { left: pin.left, right: pin.right, up: pin.up });
    Object.assign(cin, makeInput());
    shots.length = bits.length = fxBits.length = popups.length = 0;
    timeLeft = ROUND_SECS * 1000;
    lastTick = 99;
    roundResult = null;
    banner = null;
    freezeT = 0;
    ai.next = 600;
    setState("intro");
    SFX.round();
  }

  function endRound(winner, how) {
    if (roundResult) return;
    stopMusic(700);           // the music stops when someone wins
    roundResult = { winner, how, perfect: !!winner && winner.hp >= MAX_HP, at: slow ? KO_FREEZE + KO_SLOW : 900, celebrated: false, done: false };
    if (winner) wins[winner === p1 ? "p1" : "p2"]++;
    if (how === "double") { wins.p1++; wins.p2++; }      // both fighters get the round
    // Points for winning a round: health left, time left, and a big bonus for a perfect
    if (winner === p1) {
      roundResult.points = 100 + Math.round(p1.hp) * 10 + Math.ceil(timeLeft / 1000) * 10 + (roundResult.perfect ? 1000 : 0);
      score += roundResult.points;
    }
    setState("ko");
  }

  // The winner puts on the party hat (only now, when they're celebrating)
  function celebrate() {
    const w = roundResult.winner;
    roundResult.celebrated = true;
    if (!w) return;
    w.state = "win"; w.t = 0; w.sp = null; w.hideT = 0; w.move = null;
    burst(w.x, w.y - w.height - 6, 18, ["#ff8cc6", "#ffd23f", "#7cc6ff", "#c9d86a"], 0.12); // confetti
    emitFx("🎉", w.x, w.y - w.height, 4, "pop");
    cheerT = 1500;
    VOICES[w.id]();
    // "YOU WIN!" when this round takes the match (after any "PERFECT!" has finished)
    if (w === p1 && wins.p1 >= WINS_NEEDED && wins.p1 > wins.p2) announce("win", roundResult.perfect ? 1.0 : 0.3);
  }

  function finishRound() {
    roundResult.done = true;
    // First to 2 takes it; if a Double K.O. ties it up at 2-2, there's one more round
    const champ = wins.p1 >= WINS_NEEDED && wins.p1 > wins.p2 ? "p1" : wins.p2 >= WINS_NEEDED && wins.p2 > wins.p1 ? "p2" : null;
    if (!champ && round < 5) { transition(nextRound); return; }
    matchWon = champ ? champ === "p1" : wins.p1 >= wins.p2;
    transition(startTalk);
  }

  // After the match, both critters say something: the winner happy, the loser sad
  function startTalk() {
    const w = matchWon ? p1 : p2, l = matchWon ? p2 : p1;
    const pair = TALK[w.id] && TALK[w.id][l.id];   // matchup lines first, general ones as a backup
    talk = { winner: w.id, loser: l.id, winLine: pair ? pair[0] : pick(w.C.sayWin), loseLine: pair ? pair[1] : pick(l.C.sayLose), t: 0, said: 0 };
    talk.winAt = 350 + talk.loseLine.length * TYPE_MS + 450;
    talk.endAt = talk.winAt + talk.winLine.length * TYPE_MS;
    if (reduceMotion) talk.t = talk.endAt;
    setState("talk");
    document.getElementById("talkNext").focus({ preventScroll: true });
  }

  function advanceTalk() {
    if (state !== "talk" || fade) return;
    if (talk.t < talk.endAt) talk.t = talk.endAt;   // show the whole thing first
    else transition(endMatch);
  }

  // Fade out, do the thing, fade back in
  function transition(then) {
    if (fade && fade.out) return;
    fade = { t: 0, dur: 450, out: true, then };
  }

  function endMatch() {
    const r = record[hero] || (record[hero] = { best: 0, champ: 0 });
    if (matchWon) {
      lastBeaten = opponent();
      score += 1000 * (level + 1);                    // level clear bonus
      level++;
      r.best = Math.max(r.best, level);
      if (level >= ladder.length) {
        r.champ++;
        saveRecord();
        startStory("ending");
        SFX.champ();
        setTimeout(() => VOICES[hero](), 900);
        return;
      }
      saveRecord();
      SFX.fanfare();
      setTimeout(() => VOICES[hero](), 600);
      showLadder();
    } else {
      saveRecord();
      setState("lose");
      SFX.sad();
    }
  }

  function pause() {
    if (state === "intro" || state === "fight" || state === "ko") {
      pausedFrom = state;
      pausedT = stateT;
      setState("paused");
      if (pausedFrom !== "ko") stopMusic(0);
      pin.left = pin.right = pin.up = false;
      document.querySelectorAll(".pad .is-down").forEach((b) => b.classList.remove("is-down"));
    }
  }
  function resume() {
    if (state !== "paused") return;
    setState(pausedFrom);
    stateT = pausedT;
    if (pausedFrom !== "ko") resumeMusic();
  }

  /* ---------- Fighting ---------- */
  const grounded = (f) => f.y >= FLOOR_Y && f.vy >= 0;
  const free = (f) => f.state === "idle" || f.state === "walk";
  const fresh = (pressT) => clock - pressT < 160;      // a press is remembered briefly (input buffer)

  function startMove(f, name) {
    f.state = "attack";
    f.move = name;
    f.t = 0;
    f.didHit = false;
    f.hideT = 0;
    if (name === "bap") f.jab = !f.jab;   // one-two: the hands take turns
    if (grounded(f)) f.vx = 0;
    SFX.swish();
  }

  function startSpecial(f, i) {
    const m = f.C.specials[i];
    f.cool[i] = m.cool;
    f.state = "special"; f.sp = m; f.t = 0;
    f.spHit = false; f.spDone = false; f.dashLeft = m.dist || 0; f.dashEnd = 0;
    f.vx = 0;
    banner = { text: `${f.C.name.toUpperCase()} used ${m.name.toUpperCase()}!`, t: 0, side: f.side };
    if (m.kind === "burst") { f.vy = -230; SFX.sparkle(); }
    else if (m.kind === "stomp") { f.vy = -300; SFX.jump(); }
    else if (m.kind === "dash") (m.chomp ? SFX.chomp : SFX.dash)();
    else if (m.kind === "spin") SFX.spin();
    else if (m.kind === "hide") { f.hideT = m.dur; f.hideHeal = m.heal || 0; SFX.hide(); emitFx(m.fx, f.x, f.y - 16, 6, "pop"); }
    else if (m.kind === "hug") SFX.heal();
    if (m.pose === "glare") emitFx(m.fx, f.x, f.y - f.height, 3, "pop");
  }

  function endSpecial(f) {
    f.state = grounded(f) ? "idle" : "jump";
    f.sp = null;
    f.vx = 0;
    f.loaf = false;
  }

  function hurtbox(f) {
    const h = f.loaf ? HURT_H * 0.45 : HURT_H;
    return { x0: f.x - HURT_W / 2, x1: f.x + HURT_W / 2, y0: f.y - h, y1: f.y };
  }

  function hitbox(f) {
    const reach = f.move === "kick" ? f.reachKick : f.reachBap;
    const front = f.x + f.face * f.front;
    const tip = front + f.face * (reach + 6);
    const y = f.y + (f.move === "kick" ? f.kickY : f.bapY);
    return { x0: Math.min(front, tip), x1: Math.max(front, tip), y0: y - 7, y1: y + 7 };
  }

  const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

  function heal(f, n) {
    if (!n) return;
    const gained = Math.min(MAX_HP, f.hp + n) - f.hp;
    f.hp += gained;
    f.trail = Math.max(f.trail, f.hp);
    if (gained) popup(`+${gained}`, f.x, f.y - f.height - 8, "#a8e384", 8);
    emitFx("💕", f.x, f.y - f.height / 2, 4, "pop");
  }

  // m: { dmg, stun, block, push, heavy, status, statusFx, unblockable }
  // While the fighters move, their hits wait in hitQueue and then all land together at the end of
  // the frame, so two fighters who hit each other at the same instant both get hit (a trade).
  // K.O.s from those hits are collected in koQueue to spot a Double K.O.
  let hitQueue = null, koQueue = null;
  function flushHits() {
    const q = hitQueue;
    hitQueue = null;
    if (!q || !q.length) return;
    koQueue = [];
    q.forEach((args) => applyHit(...args));
    const kos = koQueue;
    koQueue = null;
    if (kos.length === 2) doubleKO(kos[0].x, kos[0].y);
    else if (kos.length === 1) { announceKO(kos[0].att); endRound(kos[0].att, "ko"); }
  }

  // "K.O.!" and, if the winner never got touched, "PERFECT!"
  function announceKO(winner) {
    announce("ko", 0.5);
    if (winner && winner.hp >= MAX_HP) announce("perfect", 1.7);
  }

  function doubleKO() {
    announce("double", 0.5);
    endRound(null, "double");
  }

  // face: which way the hit pushes (projectiles push the way they fly)
  function applyHit(att, def, m, word, x, y, face) {
    if (hitQueue) { hitQueue.push([att, def, m, word, x, y, face]); return true; }
    face = face || att.face;
    if (def.state === "ko" || state !== "fight") return false;
    if (def.hideT > 0) { popup("MISS", x, y - 8, "#fff8e4", 7); return false; }
    const dmg = m.dmg || 0;
    const blocking = !m.unblockable && def.holdBack && grounded(def) && (free(def) || def.state === "blockstun");
    if (blocking) {
      def.hp -= dmg ? Math.max(1, Math.round(dmg * 0.15)) : 0;
      def.state = "blockstun"; def.t = 0; def.stun = m.block || 180;
      def.kb = face * (m.push || 80) * 0.7;
      SFX.block();
      burst(x, y, 6, ["#ffffff", "#c9f0ff"], 0.08);
      popup("BLOCK", x, y - 8, "#c9f0ff", 7);
    } else {
      def.hp -= dmg;
      def.state = "hit"; def.t = 0; def.stun = m.stun || 300;
      def.sp = null; def.loaf = false; def.move = null;
      def.kb = face * (m.push || 0);
      if (m.status) def.status = { text: m.status, fx: m.statusFx, t: m.stun };
      if (!grounded(def)) def.vy = -140;
      if (dmg) {
        freezeT = m.heavy ? 110 : 70;
        if (m.heavy && !reduceMotion) shakeT = 200;
        (m.heavy ? SFX.pow : SFX.bap)();
        burst(x, y, m.heavy ? 14 : 8, [def.C.main, def.C.light || "#fff", "#ffd23f", "#ffffff"]);
      }
      if (word) popup(word, x, y - 10, m.heavy ? "#ffd23f" : "#ff8cc6", m.heavy ? 18 : 14, true);
      if (m.heavy || m.status) cheerT = 900;
    }
    def.trailT = 500;
    def.move = null;
    if (def.hp <= 0) {
      def.hp = 0;
      def.state = "ko"; def.t = 0; def.status = null;
      def.vy = -230; def.kb = face * 170;
      freezeT = KO_FREEZE;
      if (!reduceMotion) slow = { t: 0, dur: KO_SLOW, x, y };
      flashT = reduceMotion ? 0 : 120;
      if (!reduceMotion) shakeT = 350;
      cheerT = 2000;
      SFX.ko();
      KO_CRIES[def.id]();
      if (koQueue) koQueue.push({ att, def, x, y });     // decided once every hit this frame has landed
      else { announceKO(att); endRound(att, "ko"); }
    }
    return true;
  }

  function updateSpecial(f, o, dt) {
    const m = f.sp, t = f.t;
    const dx = (o.x - f.x) * f.face;              // how far in front the opponent is
    const near = (r, around) => (around ? Math.abs(dx) : dx) > -HURT_W / 2 && Math.abs(dx) < HURT_W + r && Math.abs(o.y - f.y) < 40;
    if (m.kind === "dash") {
      if (t < m.startup) { f.vx = 0; return; }
      if (f.dashLeft > 0 && !f.spHit) {
        f.vx = f.face * m.speed;
        f.dashLeft -= (m.speed * dt) / 1000;
        if (!reduceMotion && Math.random() < 0.6) bits.push({ x: f.x - f.face * 14, y: f.y - rand(6, f.height - 6), vx: -f.face * 0.06, vy: 0, life: 0, max: 220, color: "#ffffff", size: 2, streak: true });
        const hb = { x0: Math.min(f.x, f.x + f.face * (HURT_W / 2 + 8)), x1: Math.max(f.x, f.x + f.face * (HURT_W / 2 + 8)), y0: f.y - HURT_H * 0.8, y1: f.y };
        if (overlap(hb, hurtbox(o))) {
          f.spHit = true; f.dashLeft = 0;
          applyHit(f, o, { dmg: m.dmg, stun: 420, block: 220, push: 170, heavy: true }, m.chomp ? "CHOMP!" : "WHUMP!", f.x + f.face * (f.bw / 2 + 4), f.y - f.height / 2);
          emitFx("💥", f.x + f.face * f.bw / 2, f.y - f.height / 2, 3, "pop");
        } else if (f.x <= 15 || f.x >= W - 15) {
          f.dashLeft = 0;
          if (m.blind) {
            SFX.bonk(); popup("BONK!", f.x, f.y - f.height - 6, "#ffd23f", 14, true);
            f.state = "hit"; f.t = 0; f.stun = 450; f.sp = null; f.vx = 0;
            f.status = { text: "OOPS", fx: "✨", t: 450 };
            return;
          }
        }
      } else {
        f.vx = 0;
        if (!f.dashEnd) f.dashEnd = t;
        if (t - f.dashEnd > 220) endSpecial(f);
      }
    } else if (m.kind === "burst") {
      if (!f.spDone && t >= m.startup) {
        f.spDone = true;
        emitFx(m.fx, f.x + f.face * 24, f.y - f.height / 2, 7, "orbit");
        if (near(m.range)) applyHit(f, o, { dmg: m.dmg, stun: m.stun, block: 200, push: 60, status: m.status, statusFx: m.statusFx }, "FABULOUS!", f.x + f.face * 30, f.y - f.height / 2);
      }
      if (t >= m.startup + 300 && grounded(f)) endSpecial(f);
    } else if (m.kind === "stomp") {
      if (!f.spDone && t > 150 && grounded(f)) {
        f.spDone = true;
        SFX.stomp();
        if (!reduceMotion) shakeT = 260;
        emitFx(m.fx, f.x, f.y - 6, 5, "pop");
        [-1, 1].forEach((d) => shots.push({ owner: f, kind: "quake", x: f.x + d * 12, y: FLOOR_Y - 4, vx: d * m.speed, r: 8, t: 0, life: m.range / m.speed * 1000, ground: true, dmg: m.dmg, stun: 400, push: 120, heavy: true, word: "COOP RULES!" }));
        f.spDoneT = t;
      }
      if (f.spDone && t - f.spDoneT > 260) endSpecial(f);
    } else if (m.kind === "bolt") {
      if (!f.spDone && t >= m.startup) {
        f.spDone = true;
        const zzz = m.shot === "zzz";
        shots.push({ owner: f, kind: m.shot, x: f.x + f.face * (HURT_W / 2 + 8), y: f.y - HURT_H + (zzz ? 8 : 14), y0: f.y - HURT_H + 8, vx: f.face * m.speed, r: 7, t: 0, life: 4000,
          dmg: m.dmg, stun: m.stun, status: m.status, statusFx: m.statusFx, push: 40, word: zzz ? "YAWN!" : "ZAP!" });
        (zzz ? SFX.snore : SFX.zap)();
      }
      if (t >= m.startup + 280) endSpecial(f);
    } else if (m.kind === "roll") {
      f.loaf = true;
      if (!f.spDone && t >= m.startup) {
        f.spDone = true;
        shots.push({ owner: f, kind: "cucumber", x: f.x + f.face * (HURT_W / 2 + 6), y: FLOOR_Y - 7, vx: f.face * m.speed, r: 7, t: 0, life: 4000, ground: true,
          dmg: m.dmg, stun: 320, push: 90, word: "BONK!" });
        SFX.roll();
      }
      if (t >= m.dur) endSpecial(f);
    } else if (m.kind === "drop") {
      if (!f.spDone && t >= m.startup) {
        f.spDone = true;
        shots.push({ owner: f, kind: "pancake", x: clamp(o.x, 16, W - 16), y: -20, vx: 0, vy: 0, delay: 280, r: 11, t: 0, life: 4000, unblockable: true,
          dmg: m.dmg, stun: 450, push: 30, heavy: true, word: "PANCAKE!" });
        SFX.whistle();
      }
      if (t >= m.startup + 260) endSpecial(f);
    } else if (m.kind === "spin") {
      if (t >= m.startup && t < m.dur) {
        if (m.move) f.vx = f.face * (m.move / ((m.dur - m.startup) / 1000));
        if (!reduceMotion && Math.random() < 0.25) emitFx(m.fx, f.x, f.y - f.height / 2, 1, "orbit");
        if (!f.spHit && near(m.range, true)) {
          f.spHit = true;
          applyHit(f, o, { dmg: m.dmg, stun: m.stun || 340, block: 200, push: m.dmg ? 130 : 20, heavy: m.dmg >= 10, status: m.status, statusFx: m.statusFx, unblockable: m.unblockable },
            m.dmg ? (m.balls ? "FETCH!" : "TWIRL!") : "AWW!", f.x + f.face * 20, f.y - f.height / 2);
        }
      } else if (t >= m.dur) {
        if (m.outfit) { dress[f.side] = (dress[f.side] || 0) % 3 + 1; emitFx("🎀", f.x, f.y - f.height, 5, "pop"); }
        if (m.balls) emitFx("🎾", f.x, f.y - f.height / 2, 7, "bounce");
        heal(f, m.heal);
        endSpecial(f);
      }
    } else if (m.kind === "hug") {
      if (!f.spDone && t >= m.startup) {
        f.spDone = true;
        heal(f, m.heal);
        if (near(m.range, true)) applyHit(f, o, { dmg: 0, stun: m.stun, unblockable: true, status: m.status, statusFx: m.statusFx }, "SQUISH!", (f.x + o.x) / 2, f.y - f.height / 2);
      }
      if (t >= m.startup + 450) endSpecial(f);
    } else if (m.kind === "hide") {
      if (t >= 200) endSpecial(f);
    }
  }

  function updateFighter(f, o, dt) {
    const s = dt / 1000;
    const inp = f.input;
    f.t += dt;
    f.cool[0] = Math.max(0, f.cool[0] - dt);
    f.cool[1] = Math.max(0, f.cool[1] - dt);
    if (f.trailT > 0) f.trailT -= dt; else if (f.trail > f.hp) f.trail = Math.max(f.hp, f.trail - dt * 0.06);
    if (f.status && (f.status.t -= dt) <= 0) f.status = null;
    if (f.hideT > 0) {
      f.hideT -= dt;
      if (f.hideT <= 0) { f.hideT = 0; if (f.hideHeal) { heal(f, f.hideHeal); f.hideHeal = 0; } SFX.hide(); }
    }

    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (grounded(f) && (free(f) || f.state === "blockstun")) f.face = o.x >= f.x ? 1 : -1;
    f.holdBack = dir !== 0 && dir === -f.face;

    const fighting = state === "fight";
    if (f.state === "idle" || f.state === "walk") {
      if (!fighting) {
        f.vx = 0;
        f.state = "idle";
      } else if (inp.up && grounded(f)) {
        f.state = "jump"; f.t = 0;
        f.vy = -JUMP;
        f.vx = dir * SPEED * 1.1;
        SFX.jump();
      } else if (fresh(inp.sp1) && f.cool[0] <= 0) {
        inp.sp1 = -1e9; startSpecial(f, 0);
      } else if (fresh(inp.sp2) && f.cool[1] <= 0) {
        inp.sp2 = -1e9; startSpecial(f, 1);
      } else if (fresh(inp.kick)) {
        inp.kick = -1e9; startMove(f, "kick");
      } else if (fresh(inp.bap)) {
        inp.bap = -1e9; startMove(f, "bap");
      } else {
        f.vx = dir * SPEED * (f.holdBack ? 0.7 : 1);
        f.state = dir ? "walk" : "idle";
      }
    } else if (f.state === "jump") {
      if (fighting && fresh(inp.kick)) { inp.kick = -1e9; startMove(f, "kick"); }
      else if (fighting && fresh(inp.bap)) { inp.bap = -1e9; startMove(f, "bap"); }
    } else if (f.state === "attack") {
      const m = MOVES[f.move];
      if (!f.didHit && f.t >= m.startup && f.t < m.startup + m.active) {
        const hb = hitbox(f);
        if (overlap(hb, hurtbox(o))) {
          f.didHit = true;
          applyHit(f, o, m, pick(WORDS[f.C.kind][f.move]), (hb.x0 + hb.x1) / 2, (hb.y0 + hb.y1) / 2);
        }
      }
      if (f.state === "attack" && f.t >= m.startup + m.active + m.recover) {
        f.state = grounded(f) ? "idle" : "jump"; f.move = null;
      }
    } else if (f.state === "special") {
      if (fighting) updateSpecial(f, o, dt); else endSpecial(f);
    } else if (f.state === "hit" || f.state === "blockstun") {
      if (f.t >= f.stun) { f.state = grounded(f) ? "idle" : "jump"; f.status = null; }
    }

    // Physics
    const wasAir = !grounded(f);
    if (wasAir || f.vy < 0) f.vy += GRAVITY * s;
    if (f.state === "attack" && grounded(f)) f.vx = 0;
    if (f.state === "hit" || f.state === "blockstun" || f.state === "ko" || f.state === "win") { if (grounded(f)) f.vx = 0; }
    f.x += (f.vx + f.kb) * s;
    f.y += f.vy * s;
    f.kb *= Math.max(0, 1 - 7 * s);
    if (Math.abs(f.kb) < 2) f.kb = 0;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      if (f.vy > 0) {
        f.vy = 0;
        if (wasAir) {
          burst(f.x, FLOOR_Y, 4, STAGES[opponent()].dust, 0.05);
          if (f.state === "jump" || f.state === "attack") { f.state = "idle"; f.move = null; f.vx = 0; }
        }
      }
    }
    f.x = clamp(f.x, 14, W - 14);
  }

  // Keep the two fighters from standing inside each other (jumping over is fine)
  function separate() {
    if (p1.hideT > 0 || p2.hideT > 0) return;
    const minD = (p1.space + p2.space) / 2 - 6;
    const d = p2.x - p1.x;
    if (Math.abs(d) < minD && Math.abs(p1.y - p2.y) < 24) {
      const push = (minD - Math.abs(d)) / 2;
      const sgn = d === 0 ? (p1.face > 0 ? 1 : -1) : Math.sign(d);
      p1.x = clamp(p1.x - sgn * push, 14, W - 14);
      p2.x = clamp(p2.x + sgn * push, 14, W - 14);
    }
  }

  function updateShots(dt) {
    const s = dt / 1000;
    for (let i = shots.length - 1; i >= 0; i--) {
      const sh = shots[i];
      sh.t += dt;
      if (sh.kind === "pancake") {
        if (sh.t > sh.delay) { sh.vy += GRAVITY * 0.9 * s; sh.y += sh.vy * s; }
      } else {
        sh.x += sh.vx * s;
        if (sh.kind === "zzz") sh.y = sh.y0 + Math.sin(sh.t / 180) * 5;
      }
      if (sh.x < -24 || sh.x > W + 24 || sh.t > sh.life) { shots.splice(i, 1); continue; }
      const target = sh.owner === p1 ? p2 : p1;
      const hb = hurtbox(target);
      const lowEnough = !sh.ground || target.y > FLOOR_Y - 14;
      if (target.state !== "ko" && lowEnough && sh.x + sh.r > hb.x0 && sh.x - sh.r < hb.x1 && sh.y + sh.r > hb.y0 && sh.y - sh.r < hb.y1) {
        shots.splice(i, 1);
        if (sh.kind === "pancake") { SFX.splat(); emitFx("🥞", sh.x, sh.y, 4, "pop"); }
        applyHit(sh.owner, target, sh, sh.word, sh.x, sh.y, Math.sign(sh.vx) || (target.x > sh.x ? 1 : -1));
        continue;
      }
      if (sh.kind === "pancake" && sh.y >= FLOOR_Y - 6) {
        shots.splice(i, 1);
        SFX.splat();
        burst(sh.x, FLOOR_Y - 4, 10, ["#e0c98e", "#e0a800", "#a0643a"], 0.08);
        popup("SPLAT", sh.x, FLOOR_Y - 18, "#e0c98e", 7);
      }
    }
    // Two flying specials meeting in the middle cancel out
    const flyers = shots.filter((sh) => sh.kind === "bolt" || sh.kind === "zzz" || sh.kind === "cucumber");
    for (let a = 0; a < flyers.length; a++) for (let b = a + 1; b < flyers.length; b++) {
      const A = flyers[a], B = flyers[b];
      if (A.owner !== B.owner && Math.abs(A.x - B.x) < A.r + B.r && Math.abs(A.y - B.y) < A.r + B.r + 6) {
        shots.splice(shots.indexOf(A), 1);
        shots.splice(shots.indexOf(B), 1);
        burst((A.x + B.x) / 2, A.y, 14, ["#ffffff", "#ffd23f", "#ff8cc6"], 0.12);
        popup("POOF!", (A.x + B.x) / 2, A.y - 10, "#ffffff", 12, true);
        return;
      }
    }
  }

  /* ---------- CPU opponent ---------- */
  // How well a special fits the moment (0 = not now)
  function specialFit(c, p, m, dist) {
    const low = c.hp < 60;
    switch (m.kind) {
      case "dash": return m.dist > 100 ? (dist > 60 && dist < m.dist + 20 ? 1 : 0) : (dist < 70 ? 1 : 0);
      case "burst": case "spin": return dist < (m.range || 40) + 24 ? (m.heal && !low ? 0.4 : 1) : 0;
      case "stomp": return dist < m.range && p.y > FLOOR_Y - 10 ? 1 : 0;
      case "bolt": case "roll": case "drop": return dist > 80 ? 1 : 0.15;
      case "hug": return low ? 1 : dist < m.range + 10 ? 0.5 : 0;
      case "hide": return low ? 0.6 : 0.15;
      default: return 0;
    }
  }

  function cpuThink() {
    const c = p2, p = p1;
    const lvl = difficulty();
    const dist = Math.abs(p.x - c.x);
    const toward = p.x > c.x ? "right" : "left";
    const away = toward === "right" ? "left" : "right";
    cin.left = cin.right = cin.up = false;
    ai.next = lerp(340, 170, lvl) * rand(0.8, 1.2);

    if (c.state === "jump" && dist < 46) { if (Math.random() < 0.6) cin.kick = clock; return; }
    const incoming = shots.find((s) => s.owner === p && (s.kind === "pancake" ? Math.abs(s.x - c.x) < 22 : Math.sign(s.vx) === Math.sign(c.x - s.x) && Math.abs(s.x - c.x) < 90));
    if (incoming && Math.random() < lvl + 0.15) {
      if (incoming.kind === "pancake") cin[Math.random() < 0.5 ? "left" : "right"] = true;
      else if (incoming.ground || Math.random() < 0.5) { cin.up = true; cin[toward] = true; }
      else cin[away] = true;
      ai.next = 380;
      return;
    }
    if ((p.state === "attack" || p.state === "special") && dist < 60 && Math.random() < lvl * 0.8) { cin[away] = true; ai.next = 300; return; }
    // Card moves: the higher the level, the more often
    if (Math.random() < 0.12 + lvl * 0.35) {
      const options = c.C.specials.map((m, i) => ({ i, fit: c.cool[i] <= 0 ? specialFit(c, p, m, dist) * Math.random() : 0 }))
        .filter((o) => o.fit > 0.1).sort((a, b) => b.fit - a.fit);
      if (options.length) { cin["sp" + (options[0].i + 1)] = clock; return; }
    }
    if (p.hideT > 0) { cin[Math.random() < 0.5 ? away : toward] = true; return; } // can't find them!
    const r = Math.random();
    if (dist > 120) {
      cin[toward] = true;
    } else if (dist > 44) {
      if (r < 0.1) { cin.up = true; cin[toward] = true; }
      else if (r < 0.2) cin[away] = true;
      else cin[toward] = true;
    } else {
      if (r < 0.42) cin.bap = clock;
      else if (r < 0.68) cin.kick = clock;
      else if (r < 0.84) { cin[away] = true; ai.next = 260; }
      else if (r < 0.92) { cin.up = true; cin[away] = true; }
    }
  }

  /* ---------- Effects ---------- */
  function popup(text, x, y, color, size, logo) {
    popups.push({ text, x, y, t: 0, color: color || "#fff", size: size || 7, logo: !!logo });
  }

  function burst(x, y, n, colors, speed) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), v = rand(0.03, speed || 0.12);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.06, life: 0, max: rand(300, 600), color: pick(colors), size: pick([1, 2, 2, 3]) });
    }
  }

  // The card's little emoji fly out: "pop" floats up, "orbit" swirls around, "bounce" scatters along the ground
  function emitFx(emoji, x, y, n, how) {
    if (reduceMotion || !FX[emoji]) return;
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2);
      fxBits.push({ img: FX[emoji], x: x + rand(-10, 10), y: y + rand(-8, 8), a, r: rand(6, 14), how, life: 0, max: how === "bounce" ? rand(1100, 1500) : rand(700, 1000), cx: x, cy: y,
        vx: rand(-0.14, 0.14), vy: rand(-0.28, -0.14) });
    }
  }

  /* ---------- Update ---------- */
  // Slow motion: 15% speed at first, easing back to full speed
  function slowEase() {
    if (!slow) return 1;
    const k = clamp((slow.t / slow.dur - 0.3) / 0.7, 0, 1);
    return k * k * (3 - 2 * k);
  }
  const timeScale = () => (slow && freezeT <= 0 ? 0.15 + 0.85 * slowEase() : 1);

  function update(realDt) {
    if (fade) {
      fade.t += realDt;
      if (fade.t >= fade.dur) {
        if (fade.out) { const then = fade.then; fade = { t: 0, dur: 450, out: false }; then(); }
        else fade = null;
      }
    }
    if (state === "story") {
      story.t += realDt;
      const said = Math.floor(Math.max(0, story.t - 300) / STORY_MS);
      const len = story.panels[story.i].text.length;
      if (said > story.said && said % 3 === 0 && said < len) tone(rand(420, 620), 0, 0.025, "square", 0.02);
      story.said = said;
    }
    if (state === "talk") {
      const before = talk.t;
      talk.t += realDt;
      // A little Animal Crossing babble while the words type out
      const said = Math.floor(Math.max(0, talk.t - 350) / TYPE_MS) + Math.floor(Math.max(0, talk.t - talk.winAt) / TYPE_MS);
      if (said > talk.said && said % 2 === 0 && before < talk.endAt) {
        const who = talk.t >= talk.winAt ? talk.winner : talk.loser;
        tone(who === talk.winner ? rand(600, 900) : rand(260, 420), 0, 0.03, "square", 0.025);
      }
      talk.said = said;
    }
    const dt = realDt * timeScale();          // the world runs slow during a K.O.
    stateT += realDt;
    if (cheerT > 0) cheerT -= dt;
    if (shakeT > 0) shakeT -= dt;
    if (flashT > 0) flashT -= dt;
    if (banner && (banner.t += dt) > 1300) banner = null;

    if (state === "intro" && stateT >= 1700) { setState("fight"); SFX.fight(); }
    if (state === "fight") {
      timeLeft -= dt;
      const secs = Math.ceil(timeLeft / 1000);
      if (secs <= 5 && secs !== lastTick && secs > 0) SFX.tick();
      lastTick = secs;
      if (timeLeft <= 0) {
        timeLeft = 0;
        endRound(p1.hp > p2.hp ? p1 : p2.hp > p1.hp ? p2 : null, "time");
      }
    }
    if (state === "ko" && roundResult) {
      if (!roundResult.celebrated && stateT >= roundResult.at) celebrate();
      if (!roundResult.done && stateT >= roundResult.at + 1500) finishRound();
    }
    if (state === "lose" && stateT >= 10000) { showSelect(); return; }
    if ((state === "lose" || state === "champ") && stateT > 600 && overMenu.hidden) {
      overMenu.hidden = false;
      overA.focus({ preventScroll: true });
    }
    if (state === "lose") {
      const n = Math.max(0, 9 - Math.floor(stateT / 1000));
      if (overA.dataset.n !== String(n)) { overA.dataset.n = String(n); overA.textContent = `Continue (${n})`; }
    }
    if (state === "champ" && !reduceMotion && Math.random() < 0.15) emitFx(pick(["🎉", "✨", "💖"]), rand(40, 280), rand(40, 120), 1, "pop");

    if (p1 && (state === "intro" || state === "fight" || state === "ko")) {
      if (freezeT > 0) {
        freezeT -= realDt;
      } else {
        if (slow && (slow.t += realDt) >= slow.dur) slow = null;
        clock += dt;
        if (state === "fight") {
          ai.next -= dt;
          if (ai.next <= 0 && (free(p2) || p2.state === "jump")) cpuThink();
        }
        if (state !== "fight") { cin.left = cin.right = cin.up = false; }
        hitQueue = [];
        updateFighter(p1, p2, dt);
        updateFighter(p2, p1, dt);
        flushHits();
        separate();
        updateShots(dt);
      }
    }

    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life += dt;
      if (!b.streak) b.vy += 0.0005 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life >= b.max) bits.splice(i, 1);
    }
    for (let i = fxBits.length - 1; i >= 0; i--) {
      const b = fxBits[i];
      b.life += dt;
      if (b.how === "orbit") { b.a += dt / 160; b.r += dt * 0.03; b.x = b.cx + Math.cos(b.a) * b.r; b.y = b.cy + Math.sin(b.a) * b.r * 0.7; }
      else if (b.how === "bounce") {
        b.vy += 0.0008 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > FLOOR_Y - 6) { b.y = FLOOR_Y - 6; b.vy *= -0.6; b.vx *= 0.8; }
      }
      else b.y -= dt * 0.04;
      if (b.life >= b.max) fxBits.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) if ((popups[i].t += dt) > 800) popups.splice(i, 1);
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

  // Draw a sheet so its old letter-grid box lands on x, y, w (wide); fluff and ears stick out around it
  function put(name, frame, x, y, w, o) {
    o = o || {};
    const sh = SHEET[name], set = o.flash ? sh.flash : sh.frames;
    let img = set[frame] || set.calm;
    if (Array.isArray(img)) img = img[o.look < 0 ? 0 : 1];
    const k = w / sh.bw;
    ctx.drawImage(img, x - sh.bx * k, y - sh.by * k, img.width * k, img.height * k);
  }

  // Portrait used on the menus: pets show their face, chickens their whole side
  function portrait(id, cx, bottom, scale, hat) {
    const C = CHARS[id], pet = C.kind === "pet", sh = SHEET[pet ? id : C.side];
    const s = pet && C.headScale === 3 ? scale * 1.5 : scale;
    const w = sh.w * s, h = sh.h * s;
    if (!pet) cx -= w * 0.15;                          // the beak sticks out a ways
    put(pet ? id : C.side, pet ? (hat ? "happy" : "calm") : "calmrest", Math.round(cx - w / 2), Math.round(bottom - h), w);
    if (hat) {
      const hx = pet ? cx : cx + w * 0.29;
      partyHat(Math.round(hx), Math.round(bottom - h + s * (pet ? 1.5 : -3.6)), Math.round(5 * s), Math.round(7 * s));
    }
  }

  function drawStage(id, now) {
    const st = STAGES[id];
    ctx.drawImage(stageImg(id), 0, 0, W, H);
    if (st.wind) {
      // Windmill blades and gusts of wind (Riot's weakness)
      const a = reduceMotion ? 0.4 : now / 300;
      ctx.save(); ctx.translate(64, 60); ctx.rotate(a);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = "#fff8e4"; ctx.fillRect(-2, 0, 4, 26);
        ctx.fillStyle = i % 2 ? "#ff8cc6" : "#9fd8f2"; ctx.fillRect(-2 + 4, 6, 8, 20);
      }
      ctx.restore();
      if (!reduceMotion) {
        ctx.fillStyle = "rgba(255, 255, 255, .7)";
        for (let i = 0; i < 5; i++) {
          const x = (now / 4 + i * 83) % (W + 60) - 40, y = 70 + ((i * 37) % 90);
          ctx.fillRect(Math.round(x), y, 22, 1); ctx.fillRect(Math.round(x) + 8, y + 3, 14, 1);
        }
      }
    }
    if (st.lights) {
      for (let i = 0; i < 16; i++) {
        const x = 8 + i * 20, y = 98 + Math.round(Math.sin(i * 0.9) * 4);
        const on = reduceMotion || Math.floor(now / 400 + i) % 3 !== 0;
        ctx.fillStyle = "#2b1a52"; ctx.fillRect(x, y - 3, 1, 3);
        ctx.fillStyle = on ? ["#ffd23f", "#ff8cc6", "#7cc6ff", "#a8e384"][i % 4] : "#6b5a90";
        ctx.fillRect(x - 1, y, 3, 4);
      }
    }
    // The crowd: everyone who isn't fighting cheers from the side
    const fighting = state === "title" ? ROSTER : state === "select" ? [preview] : [hero, opponent()];
    const crowd = ROSTER.filter((c) => !fighting.includes(c));
    st.crowd.forEach(([x, y], i) => {
      const id = crowd[i];
      if (!id) return;
      const hop = cheerT > 0 && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 90 + i) * 3)) : 0;
      mini(id, x, y, 2, x < 160, hop);
    });
  }

  const paw = (x, y, C) => ctx.drawImage(glove(C.glove), Math.round(x - 4), Math.round(y - 4));
  function drawTail(f, now, bt) {
    const C = f.C, x = -f.bw / 2;
    const wag = reduceMotion ? 0 : Math.round(Math.sin(now / 150 + f.side) * 1.5);
    const dot = (tx, ty, r, color) => puff(ctx, tx, ty, r, color);
    if (f.id === "peaches") {
      // A big plume, curled over her back
      [[x - 1, bt + 9, 5, C.dark], [x - 4, bt + 4 + wag, 6.4, C.main], [x - 7, bt - 1 + wag, 6, "#ffd9a8"], [x - 4, bt - 5 + wag, 5, "#ffd9a8"], [x - 5, bt - 1 + wag, 3.6, C.light], [x - 8, bt + 3 + wag, 2.6, C.light]].forEach((d) => dot(...d));
    } else if (f.id === "lychee") {
      // Fluffy striped tabby tail: starts tucked behind his hip and curls up
      [[-8, -8], [-12, -9], [-15, -12], [-17, -16], [-18, -21], [-17, -26], [-14, -30]].forEach(([tx, ty], i) => dot(tx + (i > 2 ? wag : 0), ty, i < 4 ? 4.6 : i < 6 ? 4.2 : 3.6, i % 2 || i === 6 ? C.dark : C.main));
    } else if (f.id === "penny") {
      // Curly tail
      limbOn(ctx, x + 2, bt + 8, 2.4, x - 4, bt + 3 + wag, 2, C.main);
      limbOn(ctx, x - 4, bt + 3 + wag, 2, x - 3, bt - 3 + wag, 1.8, C.main);
      limbOn(ctx, x - 3, bt - 3 + wag, 1.8, x + 1, bt - 2 + wag, 1.4, C.main);
    } else {
      // Bojjii: a big fluffy brown tail
      [[-12, -11, 5, "#8a5230"], [-16, -13, 5.6, "#a8642e"], [-20, -16, 5.4, "#9a6234"], [-23, -20, 4.6, "#b8763a"], [-24, -24, 3.2, "#d9934a"]].forEach(([tx, ty, r, c], i) => dot(tx, ty + (i ? wag : 0), r, c));
      dot(-18, -17 + wag, 2.4, "#c98a52");
    }
  }

  // Peaches' outfits, picked up from her Outfit Change spin
  function drawDress(f, ht) {
    const d = dress[f.side];
    if (!d || f.id !== "peaches") return;
    if (d === 1) ctx.drawImage(OUTFIT.bunny, -16, ht - 16);
    else if (d === 2) ctx.drawImage(OUTFIT.bee, -16, ht - 14);
    else ctx.drawImage(OUTFIT.bow, -14, ht - 9);
  }

  // Striped party hat with a pom-pom, centered on x with its brim at baseY
  function partyHat(x, baseY, w, h) {
    const top = baseY - h;
    for (let i = 0; i <= h; i++) {
      const half = Math.max(1, Math.round((w / 2) * (i / h)));
      ctx.fillStyle = "#2b1a52";
      ctx.fillRect(x - half - 1, top + i, half * 2 + 2, 1);
    }
    for (let i = 1; i < h; i++) {
      const half = Math.round((w / 2) * (i / h));
      if (half < 1) continue;
      ctx.fillStyle = Math.floor(i / 3) % 2 ? "#ffd23f" : "#ff8cc6";
      ctx.fillRect(x - half, top + i, half * 2, 1);
    }
    ctx.fillStyle = "#2b1a52";
    ctx.fillRect(x - 3, top - 4, 6, 5);
    ctx.fillStyle = "#fff8e4";
    ctx.fillRect(x - 2, top - 3, 4, 3);
  }

  function shotColor(f, i) {
    const k = f.C.specials[i].fx;
    return { "🎀": "#ff8cc6", "💥": "#ff8a1e", "🎾": "#d4e84a", "🥞": "#e0c98e", "🥒": "#7cc85a", "💤": "#c9b8f2", "💖": "#ff4d8d", "💨": "#ffffff", "✨": "#ffd23f", "⚡": "#ffd23f", "💕": "#ff8cc6", "🌼": "#ffd23f" }[k] || "#ffd23f";
  }

  // Pose transforms for the card-style special moves
  function specialPose(f, now) {
    const m = f.sp, t = f.t, p = { sx: 1, sy: 1, rot: 0, lean: 0 };
    if (!m || f.state !== "special" || reduceMotion) return p;
    if (m.kind === "spin" && t >= m.startup) p.rot = ((t - m.startup) / (m.dur - m.startup)) * Math.PI * 4;
    else if (m.kind === "burst") p.rot = Math.min(1, t / (m.startup + 300)) * -Math.PI * 2;
    else if (m.kind === "dash") { p.rot = t < m.startup ? -0.1 : 0.18; p.sx = t < m.startup ? 0.9 : 1.05; }
    else if (m.kind === "stomp") { if (!f.spDone) { p.sx = 1.1; p.sy = 1.1; } else { p.sx = 1.25; p.sy = 0.8; } }
    else if (m.kind === "hug") { const k = Math.floor(t / 150) % 2; p.sx = k ? 1.3 : 0.88; p.sy = k ? 0.82 : 1.2; }
    else if (m.kind === "roll") { p.sx = 1.3; p.sy = 0.6; }
    else if (m.pose === "glare" && t < m.startup + 150) { p.sx = p.sy = 1.25; p.lean = 4 + (Math.floor(now / 60) % 2); }
    return p;
  }

  function drawFighter(f, now) {
    const C = f.C;
    const flash = (freezeT > 0 && f.state === "hit") || (f.state === "ko" && f.t < 200);
    let bob = 0, lean = 0, tilt = 0;
    if (f.state === "idle" && !reduceMotion) bob = Math.floor(now / 300 + f.side) % 2;
    if (f.state === "walk" && !reduceMotion) bob = Math.floor(now / 120) % 2;
    if (f.state === "win" && !reduceMotion) bob = Math.abs(Math.round(Math.sin(now / 140) * 4));
    if (f.state === "attack" && C.kind === "pet") lean = f.move === "kick" ? -1 : 2;
    if (f.state === "hit") { lean = -2; tilt = -0.12; }
    const pose = specialPose(f, now);
    const hidden = f.hideT > 0;

    // Shadow
    ctx.fillStyle = "rgba(43, 26, 82, .25)";
    ctx.beginPath(); ctx.ellipse(Math.round(f.x), FLOOR_Y + 1, f.bw / 2 + 2, 3, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    if (hidden) ctx.globalAlpha = 0.18;
    ctx.translate(Math.round(f.x), Math.round(f.y) - bob);
    if (f.state === "ko") ctx.rotate(-f.face * Math.min(1, f.t / 300) * Math.PI / 2);
    ctx.scale(f.face, 1);
    if (tilt) ctx.rotate(tilt);
    ctx.translate(lean + pose.lean, 0);
    if (pose.rot || pose.sx !== 1 || pose.sy !== 1) {
      const cy = -f.height / 2;
      ctx.translate(0, pose.rot ? cy : 0);
      ctx.rotate(pose.rot);
      ctx.scale(pose.sx, pose.sy);
      ctx.translate(0, pose.rot ? -cy : 0);
    }

    if (C.kind === "pet") drawPet(f, now, flash);
    else drawBird(f, now, flash);
    ctx.restore();

    // Hiding: dandelions or a blanket
    if (hidden) {
      const m = f.C.specials.find((s) => s.kind === "hide");
      if (m && m.cover === "flowers") {
        [[-12, -14], [4, -20], [-2, -6], [10, -8]].forEach(([dx, dy], i) => sprite(FX["🌼"], f.x + dx - 6, f.y + dy - 6 + (reduceMotion ? 0 : Math.round(Math.sin(now / 200 + i))), 1));
      } else {
        ctx.fillStyle = "#2b1a52"; ctx.beginPath(); ctx.ellipse(f.x, f.y - 9, 19, 12, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(f.x - 19, f.y - 9, 38, 9);
        ctx.fillStyle = "#ff8cc6"; ctx.beginPath(); ctx.ellipse(f.x, f.y - 9, 17, 10, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(f.x - 17, f.y - 9, 34, 8);
        sprite(FX["💖"], f.x - 6, f.y - 18, 1);
      }
    }

    // Stun effects from card moves
    if (f.status && f.state === "hit") {
      const top = f.y - f.height - 10;
      text(f.status.text, clamp(f.x, 44, W - 44), top - 6, { size: 5, color: "#fff8e4" });
      if (f.status.fx && FX[f.status.fx]) {
        const spin = reduceMotion ? 0 : now / 220;
        for (let i = 0; i < 3; i++) {
          const a = spin + (i * Math.PI * 2) / 3;
          sprite(FX[f.status.fx], f.x + Math.cos(a) * 12 - 6, top + 4 + Math.sin(a) * 4 - 6, 1);
        }
      }
    }
    // Dizzy stars on a K.O.
    if (f.state === "ko" && f.t > 400) {
      const cx = f.x - f.face * f.height * 0.7;
      sparkles(cx, FLOOR_Y - 12, 8, now, "#ffd23f");
    }
  }

  // Arms and legs: every pet has exactly two of each. Legs stand, step, tuck in the air or kick;
  // arms guard, punch (one hand, then the other), block or go up in the air.
  function reachArm(C, sx, sy, gx, gy, flash) {
    limbOn(ctx, sx, sy + 1, 3.4, gx - 1, gy + 1, 2.9, flash ? "#ffffff" : C.dark);
    limbOn(ctx, sx, sy, 3, gx - 1, gy, 2.6, flash ? "#ffffff" : C.main);
    paw(gx - 3, gy - 2, C);
  }
  function foot(C, x, y, far, flash, big) {
    const s = big ? 1.2 : 1;
    limbOn(ctx, x, y - 6, 3.6 * s, x, y - 4 * s, 3.2 * s, flash ? "#ffffff" : far ? C.dark : C.main);
    const px = Math.round(x - 3 * s), w = Math.round(7 * s), py = Math.round(y - 3);
    ctx.fillStyle = flash ? "#ffffff" : C.light;
    ctx.fillRect(px, py, w, 3); ctx.fillRect(px + 1, py - 1, w - 2, 1);
    if (!flash) { ctx.fillStyle = C.dark; ctx.fillRect(px + 2, y - 2, 1, 2); ctx.fillRect(px + w - 3, y - 2, 1, 2); }
  }
  function drawLegs(f, now, kick, flash) {
    const C = f.C, big = f.id === "bojjii", hip = big ? 6 : 5, air = f.y < FLOOR_Y - 2 && f.state !== "ko";
    const step = f.state === "walk" && !reduceMotion ? Math.floor(now / 110) % 2 : -1;
    const lift = (n) => (air ? 2 : step === n ? 2 : 0);
    foot(C, -hip + (air ? 1 : 0), -lift(0), true, flash, big);
    if (kick < 0) { foot(C, hip - (air ? 1 : 0), -lift(1), false, flash, big); return; }
    // The front leg swings out for the kick
    const r = big ? 4.4 : 3.8, tx = hip + 3 + kick * f.reachKick * 0.7 + (big ? 5 : 4), ty = -4 - kick * 8;
    limbOn(ctx, hip, -5, r + 0.4, tx - 2, ty + 1, r - 0.2, flash ? "#ffffff" : C.dark);
    limbOn(ctx, hip, -6, r, tx - 2, ty, r - 0.6, flash ? "#ffffff" : C.main);
    limbOn(ctx, tx, ty - 2, r - 0.4, tx + 1, ty + 1, r - 0.2, flash ? "#ffffff" : C.light);
    if (!flash) { ctx.fillStyle = C.dark; ctx.fillRect(Math.round(tx + 2), Math.round(ty - 3), 2, 1); ctx.fillRect(Math.round(tx + 2), Math.round(ty), 2, 1); }
  }
  function drawArms(f, now, bt, ht, front, out, flash) {
    const C = f.C, sy = bt + 7, lead = front - 5, rear = -front + 5;
    const L = (gx, gy) => reachArm(C, lead, sy, gx, gy, flash), B = (gx, gy) => reachArm(C, rear, sy, gx, gy, flash);
    const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 260 + f.side));
    const st = f.state;
    if (st === "attack" && f.move === "bap") {
      const gx = front + 1 + Math.round(out * f.reachBap), gy = bt + 8;
      if (f.jab) { B(rear + 8, bt + 11); L(gx, gy); }       // one...
      else { B(gx, gy); L(front - 1, bt + 1); }             // ...two!
    } else if (st === "attack") { B(rear + 4, bt + 11); L(front + 1, bt + 7); }
    else if (st === "special") {
      if (f.sp.kind === "hug" || f.sp.kind === "spin") { B(-front - 3, bt + 6); L(front + 3, bt + 6); }
      else { B(front - 4, bt + 13); L(front + 2, bt + 6); }
    } else if (st === "hit" || st === "ko") { B(-front - 2, bt - 1); L(front + 2, bt - 2); }
    else if (st === "win") { B(-front - 2, bt - 3 + bob); L(front + 2, bt - 3 - bob); }
    else if (f.holdBack || st === "blockstun") { L(front - 3, ht + f.hh / 2); B(front + 1, ht + f.hh / 2 + 11); }
    else { B(rear + 8, bt + 11 - bob); L(front + 2, bt + 8 + bob); }   // guard up, boxer style
  }

  function moodOf(f) {
    if (f.state === "ko") return "ko";
    if (f.state === "hit") return "hurt";
    if (f.state === "win" || f.hideT > 0) return "happy";
    if (f.state === "attack") return "glare";
    if (f.state === "special") return f.sp.kind === "hug" || (f.sp.kind === "spin" && !f.sp.dmg) ? "happy" : "glare";
    return "calm";
  }

  function drawPet(f, now, flash) {
    const C = f.C;
    const bt = -f.bh;                                  // body top
    const ht = bt - f.hh + C.headDrop;                 // head top
    const front = f.bw / 2;
    drawTail(f, now, bt);
    const m = f.state === "attack" && MOVES[f.move], t = f.t;
    const out = !m ? 0 : t < m.startup ? (t / m.startup) * 0.3 : t < m.startup + m.active ? 1 : Math.max(0, 1 - (t - m.startup - m.active) / m.recover);
    drawLegs(f, now, m && f.move === "kick" ? out : -1, flash);
    put(f.id + "Body", "calm", -f.bw / 2, bt, f.bw, { flash });
    // Which way they look: toward the opponent (in this mirrored space, +1 is the way they face)
    let look;
    if (f.lookX === undefined) look = reduceMotion ? 1 : Math.sin(now / 900 + f.x) > 0 ? 1 : -1;
    else look = Math.sign((f.lookX - f.x) * f.face) || 1;
    put(f.id, moodOf(f), -f.hw / 2, ht, f.hw, { look, flash });
    if (f.state !== "win") drawDress(f, ht);

    if (f.state === "win") partyHat(0, ht + 3, f.id === "bojjii" ? 12 : 10, f.id === "bojjii" ? 16 : 14);
    drawArms(f, now, bt, ht, front, out, flash);
    if (f.state === "blockstun") blockShield(f, front);
  }

  function blockShield(f, front) {
    ctx.strokeStyle = "rgba(201, 240, 255, .9)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(front - 2, -f.height / 2, f.height / 2, -0.9, 0.9); ctx.stroke();
  }

  function drawBird(f, now, flash) {
    const C = f.C;
    const legH = 9, top = -36 - legH;
    const step = (f.state === "walk" && !reduceMotion) ? Math.floor(now / 110) % 2 : 0;
    let kickOut = 0, peck = 0;
    if (f.state === "attack") {
      const m = MOVES[f.move], t = f.t;
      const out = t < m.startup ? t / m.startup * 0.3 : t < m.startup + m.active ? 1 : Math.max(0, 1 - (t - m.startup - m.active) / m.recover);
      if (f.move === "kick") kickOut = out; else peck = out;
    }
    // Legs (fluffy gray feet for Snow)
    const legW = C.fluffyFeet ? 4 : 3;
    ctx.fillStyle = C.legs;
    const leg = (x, lift) => {
      if (C.fluffyFeet) { puff(ctx, x + 2, -6 - lift, 4.4, "#d3c9e6"); puff(ctx, x + 2, -7 - lift, 4, "#ffffff"); }
      ctx.fillStyle = C.legs;
      ctx.fillRect(x, -legH - 1, legW, legH + 1 - lift);
      ctx.fillRect(x - 2, -2 - lift, legW + 5, 2);
      ctx.fillStyle = "rgba(43, 26, 82, .25)";
      ctx.fillRect(x, -legH - 1, 1, legH + 1 - lift); ctx.fillRect(x + legW, -1 - lift, 1, 1);
      if (C.fluffyFeet) { puff(ctx, x + 2, -4 - lift, 3, "#ece6f7"); }
      ctx.fillStyle = C.legs;
    };
    if (f.state !== "ko") {
      leg(-7, step ? 2 : 0);
      if (kickOut > 0) {
        const fx = 2 + Math.round(kickOut * f.reachKick);
        ctx.fillRect(2, -legH - 1, legW, 4);
        ctx.fillRect(2, -legH + 1, fx, legW);
        if (C.fluffyFeet) { puff(ctx, 4, -8, 4.4, "#d3c9e6"); puff(ctx, 4, -9, 4, "#ffffff"); puff(ctx, fx - 4, -7, 3.6, "#d3c9e6"); puff(ctx, fx - 4, -8, 3.2, "#ffffff"); ctx.fillStyle = C.legs; }
        ctx.fillRect(fx, -legH - 2, 2, 7); ctx.fillRect(fx + 2, -legH - 1, 3, 2); ctx.fillRect(fx + 2, -legH + 3, 3, 2);
      } else leg(2, step ? 0 : 2);
    }
    // Body: leans in for a peck
    ctx.save();
    if (peck > 0) { ctx.translate(0, -legH); ctx.rotate(0.38 * peck); ctx.translate(4 * peck, legH); }
    if (f.state === "hit") { ctx.translate(0, -legH); ctx.rotate(-0.2); ctx.translate(0, legH); }
    const flap = reduceMotion || Math.floor(now / 90) % 2;
    const sp = f.state === "special" && f.sp.kind;
    const wing = f.state === "win" || sp === "stomp" || sp === "burst" || f.state === "hit" || (f.y < FLOOR_Y - 2 && f.state === "jump") ? (flap ? "up" : "rest") : sp === "hug" || sp === "dash" || f.state === "blockstun" || (f.holdBack && free(f)) ? "out" : "rest";
    put(C.side, (f.state === "hit" || f.state === "ko" ? "hurt" : "calm") + wing, -24, top, 48, { flash });
    if (f.state === "win") partyHat(14, top - 10, 10, 14);
    ctx.restore();
    if (f.state === "blockstun") blockShield(f, f.bw / 2);
  }

  function sparkles(x, y, r, now, color) {
    const spin = reduceMotion ? 0 : now / 200;
    ctx.fillStyle = color || "#fff6c2";
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      const sx = Math.round(x + Math.cos(a) * r), sy = Math.round(y + Math.sin(a) * r * 0.8);
      ctx.fillRect(sx - 1, sy - 2, 2, 4); ctx.fillRect(sx - 2, sy - 1, 4, 2);
    }
  }

  function drawShot(sh, now) {
    const x = Math.round(sh.x), y = Math.round(sh.y), dir = Math.sign(sh.vx) || 1;
    if (sh.kind === "quake") {
      const k = Math.floor(sh.t / 60) % 2;
      ctx.fillStyle = STAGES[opponent()].dust[0];
      ctx.fillRect(x - 6, FLOOR_Y - 5 - k * 2, 4, 5 + k * 2); ctx.fillRect(x, FLOOR_Y - 8 + k * 2, 5, 8 - k * 2); ctx.fillRect(x + 6, FLOOR_Y - 4, 3, 4);
      ctx.fillStyle = "#2b1a52"; ctx.fillRect(x - 8, FLOOR_Y - 1, 18, 1);
      return;
    }
    if (sh.kind === "pancake") {
      if (sh.y < FLOOR_Y) {
        const s = clamp((sh.y + 20) / (FLOOR_Y + 20), 0.2, 1);
        ctx.fillStyle = `rgba(43, 26, 82, ${0.15 + s * 0.25})`;
        ctx.beginPath(); ctx.ellipse(x, FLOOR_Y + 1, 12 * s, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
      sprite(SHOT.pancake, x - 15, y - 12, 1);
      return;
    }
    if (sh.kind === "cucumber") {
      ctx.save(); ctx.translate(x, y); ctx.rotate(reduceMotion ? 0 : dir * sh.t / 90);
      ctx.drawImage(SHOT.cucumber, -16, -8); ctx.restore();
      return;
    }
    if (sh.kind === "bolt") {
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.fillStyle = "rgba(255, 210, 63, .5)"; ctx.fillRect(-22, -1, 14, 2); ctx.fillRect(-18, 3, 10, 1);
      ctx.drawImage(SHOT.bolt, -13, -11); ctx.restore();
      return;
    }
    if (sh.kind === "zzz") sprite(SHOT.zzz, x - 13, y - 12, 1);
  }

  function drawHud(now) {
    // Health bars: they drain toward the outside edges, with a red "ouch" trail
    const bar = (f, x, w, alignRight) => {
      ctx.fillStyle = "#2b1a52";
      ctx.fillRect(x - 2, 8, w + 4, 11);
      ctx.fillStyle = "#5a2a4a";
      ctx.fillRect(x, 10, w, 7);
      const tw = Math.round(w * f.trail / MAX_HP), hw = Math.round(w * f.hp / MAX_HP);
      ctx.fillStyle = "#ff4d6d";
      ctx.fillRect(alignRight ? x + w - tw : x, 10, tw, 7);
      ctx.fillStyle = f.hp > 30 ? "#ffd23f" : (reduceMotion || Math.floor(now / 200) % 2 ? "#ff8a1e" : "#ffd23f");
      ctx.fillRect(alignRight ? x + w - hw : x, 10, hw, 7);
      ctx.fillStyle = "rgba(255, 255, 255, .5)";
      ctx.fillRect(alignRight ? x + w - hw : x, 10, hw, 2);
    };
    bar(p1, 24, 110, false);
    bar(p2, W - 134, 110, true);
    const face = (f, x) => {
      const pet = f.C.kind === "pet";
      if (pet) put(f.id, moodOf(f) === "ko" ? "ko" : f.hp <= 30 ? "hurt" : "calm", x, 7, SHEET[f.id].w, { look: f === p1 ? 1 : -1 });
      else mini(f.id, x - 3, 3, 1.5, f === p1);
    };
    face(p1, 4);
    face(p2, W - 18);
    text(p1.C.name.toUpperCase(), 24, 26, { size: 6, align: "left", color: "#fff8e4" });
    text(p2.C.name.toUpperCase(), W - 24, 26, { size: 6, align: "right", color: "#fff8e4" });
    // Round wins
    for (let i = 0; i < WINS_NEEDED; i++) {
      ctx.fillStyle = i < wins.p1 ? "#ffd23f" : "rgba(43, 26, 82, .5)";
      ctx.fillRect(126 - i * 9, 22, 6, 6);
      ctx.fillStyle = i < wins.p2 ? "#ffd23f" : "rgba(43, 26, 82, .5)";
      ctx.fillRect(W - 132 + i * 9, 22, 6, 6);
    }
    // Special move meters, with the card emoji
    const meters = (f, x, rightSide) => {
      f.C.specials.forEach((m, i) => {
        const bx = rightSide ? x - i * 36 - 34 : x + i * 36;
        const ready = f.cool[i] <= 0;
        const fill = ready ? 1 : 1 - f.cool[i] / m.cool;
        if (FX[m.fx]) sprite(FX[m.fx], bx, 31, 1);
        else { ctx.fillStyle = "#ffffff"; ctx.fillRect(bx + 2, 35, 8, 1); ctx.fillRect(bx, 38, 10, 1); ctx.fillRect(bx + 3, 41, 7, 1); }
        ctx.fillStyle = "rgba(43, 26, 82, .6)";
        ctx.fillRect(bx + 13, 35, 20, 4);
        ctx.fillStyle = ready ? shotColor(f, i) : "#a98fe6";
        ctx.fillRect(bx + 13, 35, Math.round(20 * fill), 4);
      });
    };
    meters(p1, 24, false);
    meters(p2, W - 24, true);
    // Timer and level
    ctx.fillStyle = "#2b1a52";
    ctx.fillRect(W / 2 - 13, 5, 26, 18);
    const secs = Math.ceil(timeLeft / 1000);
    text(String(secs).padStart(2, "0"), W / 2, 15, { size: 10, outline: false, color: secs <= 10 ? "#ff6b6b" : "#ffd23f" });
    text(`LV ${level + 1}`, W / 2, 29, { size: 5, color: "#fff8e4" });
    text(`${score}`, W / 2, 37, { size: 5, color: "#ffd23f" });
    // "PEACHES used OUTFIT CHANGE!"
    if (banner) {
      ctx.font = '6px "Press Start 2P", monospace';
      const w = ctx.measureText(banner.text).width + 12;
      ctx.fillStyle = "#2b1a52"; ctx.fillRect(Math.round(W / 2 - w / 2) - 1, 47, Math.round(w) + 2, 14);
      ctx.fillStyle = "#fff8e4"; ctx.fillRect(Math.round(W / 2 - w / 2), 48, Math.round(w), 12);
      text(banner.text, W / 2, 54, { size: 6, color: "#2b1a52", outline: false });
    }
  }

  function drawTitle(now) {
    // All seven critters lined up and ready to rumble
    if (!lineup) lineup = ROSTER.map((id, i) => {
      const x = 34 + i * 42;
      return makeFighter(id, x, x < W / 2 ? 1 : -1, makeInput(), i % 2);
    });
    lineup.forEach((f, i) => { f.t = now + i * 120; drawFighter(f, now + i * 170); });
    // Logo with a chunky drop shadow, like an arcade marquee
    const bounce = reduceMotion ? 0 : Math.round(Math.sin(now / 400) * 2);
    text("Street", W / 2 - 48, 46 + bounce, { font: "logo", size: 40, color: "#ff8cc6", outline: "#2b1a52", ow: 7 });
    text("Fluffers", W / 2 + 40, 82 - bounce, { font: "logo", size: 48, color: "#ffd23f", outline: "#2b1a52", ow: 8 });
    text("THE BACKYARD BRAWL", W / 2, 108, { size: 8, color: "#fff8e4" });
    sprite(FX["✨"], 40, 30, 1); sprite(FX["💥"], 264, 56, 1);
    if (!reduceMotion && Math.floor(now / 500) % 2) sprite(FX["✨"], 270, 24, 1);
    const champs = ROSTER.filter((id) => record[id] && record[id].champ);
    if (champs.length) text(`CHAMPS: ${champs.map((id) => CHARS[id].name.toUpperCase()).join(", ")}`, W / 2, 124, { size: 5, color: "#ffd23f" });
  }

  function drawSelect(now) {
    text("Street Fluffers", W / 2, 14, { font: "logo", size: 22, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
    panel(14, 28, 292, 134);
    const C = CHARS[preview];
    // Trading card frame
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(24, 38, 82, 114);
    ctx.fillStyle = "#2b1a52"; ctx.fillRect(27, 41, 76, 108);
    const bg = ctx.createLinearGradient(0, 44, 0, 146);
    bg.addColorStop(0, "#c9b8f2"); bg.addColorStop(1, "#ffd6ec");
    ctx.fillStyle = bg; ctx.fillRect(29, 43, 72, 104);
    const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 250) * 1.5);
    ctx.save();
    ctx.beginPath(); ctx.rect(29, 43, 72, 104); ctx.clip();
    ctx.fillStyle = "rgba(255, 255, 255, .5)";
    for (let i = 0; i < 6; i++) ctx.fillRect(34 + ((i * 37) % 62), 48 + ((i * 23) % 50), 2, 2);
    const pet = C.kind === "pet", z = pet ? 4 / 3 : 1.12;
    ctx.translate(pet ? 65 : 62, 130);
    ctx.scale(z, z);
    ctx.translate(0, -FLOOR_Y);
    const poser = makeFighter(preview, 0, 1, makeInput(), 5);
    poser.y = FLOOR_Y + bob * 0.5;
    drawFighter(poser, now);
    ctx.restore();
    text(C.type.toUpperCase(), 65, 140, { size: 5, color: "#fff8e4" });
    // Name, type and the two card moves
    text(C.name, 116, 50, { font: "logo", size: 24, align: "left", color: "#ff5a3c", outline: "#2b1a52", ow: 4 });
    text(C.kind === "pet" ? "BAPS & KICKS" : "PECKS & KICKS", 296, 52, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    C.specials.forEach((m, i) => {
      const y = 70 + i * 32;
      if (FX[m.fx]) sprite(FX[m.fx], 116, y, 1);
      else { ctx.fillStyle = "#7cc6ff"; ctx.fillRect(118, y + 3, 9, 2); ctx.fillRect(116, y + 6, 11, 2); ctx.fillRect(119, y + 9, 8, 2); }
      text(m.name.toUpperCase(), 132, y + 6, { size: 6, align: "left", color: "#2b1a52", outline: false });
      text(m.blurb, 116, y + 19, { size: 5, align: "left", color: "#7d5ad4", outline: false });
    });
    // Something they might say
    text(`"${C.quote}"`, 116, 137, { font: "logo", size: 10, align: "left", color: "#e8357f", outline: false });
    const r = record[preview];
    const rec = !r ? "Never played yet!" : r.champ ? `CHAMPION x${r.champ}!` : `BEST: BEAT ${r.best} OF 6`;
    text(rec, 116, 152, { size: 5, align: "left", color: r && r.champ ? "#ff5a3c" : "#2b1a52", outline: false });
  }

  function drawLadder(now) {
    panel(20, 18, 280, 162);
    const opp = opponent();
    const final = level === ladder.length - 1;
    if (score) text(`SCORE ${score}`, 290, 28, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    text(final ? "Final boss!" : `Level ${level + 1}`, W / 2, 38, { font: "logo", size: 28, color: final ? "#ff4d6d" : "#ffd23f", outline: "#2b1a52", ow: 5 });
    if (lastBeaten) text(`You beat ${CHARS[lastBeaten].name}!`, W / 2, 56, { size: 6, color: "#3f8f2e", outline: false });
    else text(`${ladder.length} critters to beat`, W / 2, 56, { size: 6, color: "#7d5ad4", outline: false });
    const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 250) * 1.5);
    portrait(hero, 86, 112 + bob, 2, false);
    text("VS", W / 2, 96, { font: "logo", size: 24, color: "#ff8cc6", outline: "#2b1a52", ow: 5 });
    portrait(opp, 234, 112 - bob, 2, false);
    text(CHARS[hero].name.toUpperCase(), 86, 120, { size: 5, color: "#2b1a52", outline: false });
    text(CHARS[opp].name.toUpperCase(), 234, 120, { size: 5, color: "#2b1a52", outline: false });
    text(`STAGE: ${STAGES[opp].name.toUpperCase()}`, W / 2, 132, { size: 5, color: "#ff5a3c", outline: false });
    // The ladder: who's beaten, who's next
    const x0 = W / 2 - (ladder.length * 30) / 2 + 3;
    ladder.forEach((id, i) => {
      const x = x0 + i * 30, y = 142;
      ctx.globalAlpha = i < level ? 0.35 : 1;
      mini(id, x, y, 2, true);
      ctx.globalAlpha = 1;
      if (i < level) text("✓", x + 12, y + 12, { size: 10, color: "#3f8f2e" });
      if (i === level) {
        const a = reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 200) * 2));
        ctx.fillStyle = "#ff5a3c";
        ctx.beginPath(); ctx.moveTo(x + 8, y - 6 - a); ctx.lineTo(x + 16, y - 6 - a); ctx.lineTo(x + 12, y - 1 - a); ctx.fill();
      }
    });
  }

  function drawCenter() {
    if (state === "intro") {
      if (stateT < 1100) text(`Round ${round}`, W / 2, 84, { font: "logo", size: 34, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
      else text("FIGHT!", W / 2, 84, { font: "logo", size: 46, color: "#ff5a3c", outline: "#2b1a52", ow: 7 });
    } else if (state === "ko" && roundResult) {
      const r = roundResult;
      if (r.how === "double") {
        text("Double K.O.!", W / 2, 84, { font: "logo", size: 40, color: "#ff4d6d", outline: "#2b1a52", ow: 7 });
        if (r.celebrated) text("BOTH GET THE ROUND", W / 2, 110, { size: 8, color: "#fff8e4" });
      } else if (!r.celebrated) {
        text(r.how === "ko" ? "K.O.!" : "TIME!", W / 2, 84, { font: "logo", size: 50, color: "#ff4d6d", outline: "#2b1a52", ow: 7 });
        if (r.perfect && r.how === "ko" && stateT > 1700) text("PERFECT!", W / 2, 116, { font: "logo", size: 22, color: "#ff8cc6", outline: "#2b1a52", ow: 5 });
      } else if (r.winner) {
        text(`${r.winner.C.name} wins!`, W / 2, 80, { font: "logo", size: 30, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
        if (r.perfect) text("PERFECT!", W / 2, 104, { size: 10, color: "#ff8cc6" });
        if (r.points) text(`+${r.points} PTS`, W / 2, r.perfect ? 120 : 104, { size: 8, color: "#ffd23f" });
      } else {
        text("Draw!", W / 2, 84, { font: "logo", size: 34, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      }
    } else if (state === "paused") {
      ctx.fillStyle = "rgba(43, 26, 82, .55)";
      ctx.fillRect(0, 0, W, H);
      text("Paused", W / 2, H / 2 - 12, { font: "logo", size: 40, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
      text("CLICK OR SPACE TO KEEP BRAWLING", W / 2, H / 2 + 22, { size: 6 });
    }
  }

  // Split a line into rows that fit the speech box
  function wrap(str, maxW) {
    ctx.font = '6px "Press Start 2P", monospace';
    const rows = [];
    let row = "";
    str.split(" ").forEach((word) => {
      const tryRow = row ? row + " " + word : word;
      if (ctx.measureText(tryRow).width > maxW && row) { rows.push(row); row = word; } else row = tryRow;
    });
    if (row) rows.push(row);
    return rows;
  }

  // Animal Crossing style speech box with a nameplate and a portrait that shows how they feel
  function speechBox(id, happy, line, shown, y, right, now) {
    const C = CHARS[id];
    const x = 14, w = 292, h = 66;
    panel(x, y, w, h);
    // Portrait
    const px = right ? x + w - 60 : x + 8, py = y + 7, ps = 52;
    ctx.fillStyle = "#2b1a52"; ctx.fillRect(px - 2, py - 2, ps + 4, ps + 4);
    ctx.fillStyle = happy ? "#ffd6ec" : "#c9d6f2"; ctx.fillRect(px, py, ps, ps);
    const pet = C.kind === "pet", sh = SHEET[pet ? id : C.side];
    const sc = Math.floor(Math.min(42 / sh.w, 38 / sh.h) * 2) / 2;
    const iw = sh.w * sc, ih = sh.h * sc;
    const put2 = () => put(pet ? id : C.side, pet ? (happy ? "happy" : "hurt") : (happy ? "calmup" : "hurtrest"), 0, 0, iw);
    const bob = reduceMotion ? 0 : happy ? Math.abs(Math.round(Math.sin(now / 150) * 2)) : 0;
    const ix = Math.round(px + ps / 2 - iw / 2), iy = Math.round(py + ps - ih - 3 - bob + (happy ? 0 : 2));
    const flip = C.kind === "bird" && right;   // chickens face into the box
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, ps, ps); ctx.clip();
    ctx.save();
    ctx.translate(flip ? ix + iw : ix, iy);
    if (flip) ctx.scale(-1, 1);
    put2();
    ctx.restore();
    const faceX = C.kind === "pet" ? px + ps / 2 : (flip ? ix + iw * 0.2 : ix + iw * 0.8);
    if (happy) {
      partyHat(Math.round(faceX), iy + (pet ? 4 : -6), 10, 12);
    } else {
      // Gloomy lines and tears
      ctx.fillStyle = "rgba(90, 110, 190, .35)"; ctx.fillRect(px, py, ps, 18);
      ctx.fillStyle = "#5a6ebe";
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 8 + i * 11, py + 3 + (i % 2) * 3, 1, 9);
      const drop = reduceMotion ? 4 : (now / 9) % 14;
      ctx.fillStyle = "#7cc6ff";
      const tears = C.kind === "pet" ? [px + ps / 2 - iw * 0.24, px + ps / 2 + iw * 0.24] : [faceX];
      tears.forEach((tx) => { const ty = Math.round(iy + ih * 0.45 + drop); ctx.fillRect(Math.round(tx), ty, 2, 3); ctx.fillRect(Math.round(tx), ty + 3, 1, 1); });
    }
    ctx.restore();
    if (happy) [[px - 4, py - 6], [px + ps - 6, py + ps - 8]].forEach(([sx, sy], i) => {
      if (reduceMotion || Math.floor(now / 250 + i) % 2) sprite(FX["✨"], sx, sy, 1);
    });
    // Nameplate
    ctx.font = '7px "Press Start 2P", monospace';
    const nw = ctx.measureText(C.name).width + 16;
    const nx = right ? px - nw + 20 : px + 30;
    ctx.fillStyle = "#2b1a52"; ctx.fillRect(nx - 1, y - 9, nw + 2, 15);
    ctx.fillStyle = happy ? "#ff8cc6" : "#9fb4e8"; ctx.fillRect(nx, y - 8, nw, 13);
    text(C.name, nx + nw / 2, y - 1, { size: 7, color: "#fff8e4" });
    // What they say, typed out
    const tx = right ? x + 12 : px + ps + 10;
    const rows = wrap(line, w - ps - 34);
    let left = shown;
    rows.forEach((r, i) => {
      if (left <= 0) return;
      text(r.slice(0, left), tx, y + 22 + i * 12, { size: 6, align: "left", color: "#2b1a52", outline: false });
      left -= r.length + 1;
    });
  }

  function drawTalk(now) {
    ctx.fillStyle = "rgba(43, 26, 82, .45)";
    ctx.fillRect(0, 0, W, H);
    const typed = (line, t) => (t <= 0 ? 0 : Math.min(line.length, Math.floor(t / TYPE_MS) + 1));
    speechBox(talk.loser, false, talk.loseLine, typed(talk.loseLine, talk.t - 350), 22, false, now);
    if (talk.t >= talk.winAt - 250) speechBox(talk.winner, true, talk.winLine, typed(talk.winLine, talk.t - talk.winAt), 110, true, now);
    if (talk.t >= talk.endAt && (reduceMotion || Math.floor(now / 400) % 2)) {
      ctx.fillStyle = "#ff5a3c";
      ctx.beginPath(); ctx.moveTo(196, 166); ctx.lineTo(204, 166); ctx.lineTo(200, 171); ctx.fill();
    }
  }

  function drawLose(now) {
    panel(30, 30, 260, 150);
    text("Continue?", W / 2, 52, { font: "logo", size: 30, color: "#ff8cc6", outline: "#2b1a52", ow: 5 });
    const n = Math.max(0, 9 - Math.floor(stateT / 1000));
    text(String(n), W / 2, 92, { font: "logo", size: 46, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    const opp = opponent();
    portrait(opp, 70, 120 + (reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 160) * 3))), 2, true);
    text(`"${CHARS[opp].win}"`, 182, 128, { size: 5, color: "#2b1a52", outline: false });
    text(CHARS[hero].lose, 182, 144, { size: 5, color: "#7d5ad4", outline: false });
    text(`LEVEL ${level + 1} OF ${ladder.length}`, W / 2, 166, { size: 6, color: "#ff5a3c", outline: false });
  }

  function drawChamp(now) {
    panel(26, 24, 268, 156);
    text("Champion!", W / 2, 46, { font: "logo", size: 34, color: "#ffd23f", outline: "#2b1a52", ow: 6 });
    portrait(hero, 76, 126 - (reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 160) * 4))), 3, true);
    text(`You beat all ${ladder.length} critters!`, 194, 82, { size: 6, color: "#2b1a52", outline: false });
    text(`"${CHARS[hero].win}"`, 194, 104, { size: 5, color: "#7d5ad4", outline: false });
    const r = record[hero] || { champ: 1 };
    text(`${CHARS[hero].name.toUpperCase()} CHAMPION x${r.champ}`, 194, 126, { size: 6, color: "#ff5a3c", outline: false });
    text(`SCORE ${score}`, 194, 146, { size: 8, color: "#2b1a52", outline: false });
  }

  function drawWorld(now) {
    // Whoever is attacking draws on top
    const busy = (f) => f.state === "attack" || f.state === "special";
    const order = busy(p2) ? [p1, p2] : [p2, p1];
    p1.lookX = p2.x; p2.lookX = p1.x;
    order.forEach((f) => drawFighter(f, now));
    shots.forEach((s) => drawShot(s, now));
  }

  // The camera zooms in on the last hit, then drifts back out as time speeds up again
  function camera() {
    if (!slow) return null;
    const e = freezeT > 0 ? 0 : slowEase();
    const z = 1 + 0.8 * (1 - e);
    const vw = W / z, vh = H / z;
    return { z, x: clamp(lerp(slow.x, W / 2, e), vw / 2, W - vw / 2), y: clamp(lerp(slow.y, H / 2, e), vh / 2, H - vh / 2) };
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    drawScene(now);
    if (fade) {
      ctx.setTransform(K, 0, 0, K, 0, 0);
      ctx.fillStyle = "#2b1a52";
      ctx.globalAlpha = clamp(fade.out ? fade.t / fade.dur : 1 - fade.t / fade.dur, 0, 1);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  function drawScene(now) {
    if (shakeT > 0) ctx.translate(Math.round(rand(-3, 3)), Math.round(rand(-2, 2)));

    const stageId = state === "title" ? "peaches" : state === "select" ? preview : opponent();
    const cam = camera();
    if (state === "story") { drawStory(now); return; }
    ctx.save();
    if (cam) { ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y); }
    drawStage(stageId, now);
    if (state === "title") { ctx.restore(); drawTitle(now); return; }
    if (state === "select") { ctx.restore(); drawSelect(now); return; }
    if (state === "ladder") { ctx.restore(); drawLadder(now); return; }
    if (state === "talk") { ctx.restore(); drawTalk(now); return; }

    if (p1) drawWorld(now);
    bits.forEach((b) => {
      ctx.globalAlpha = 1 - b.life / b.max;
      ctx.fillStyle = b.color;
      if (b.streak) ctx.fillRect(Math.round(b.x) - 4, Math.round(b.y), 8, 1);
      else ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
    });
    fxBits.forEach((b) => {
      ctx.globalAlpha = Math.min(1, 2.2 - (b.life / b.max) * 2.2);
      sprite(b.img, b.x - 6, b.y - 6, 1);
    });
    ctx.globalAlpha = 1;
    popups.forEach((p) => {
      ctx.globalAlpha = Math.min(1, 2 - (p.t / 800) * 2);
      const y = p.y - (p.t / 800) * 14;
      if (p.logo) text(p.text, clamp(p.x, 34, W - 34), y, { font: "logo", size: p.size, color: p.color, ow: 4 });
      else text(p.text, clamp(p.x, 20, W - 20), y, { size: p.size, color: p.color });
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    if (state === "lose") { drawLose(now); return; }
    if (state === "champ") { drawChamp(now); return; }
    drawHud(now);
    drawCenter();
    if (flashT > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${(flashT / 120) * 0.6})`;
      ctx.fillRect(0, 0, W, H);
    }
  }


  /* ---------- Story scenes ---------- */
  // Each panel is a little picture plus a caption. Pictures are drawn in "stage" space,
  // shifted up so the ground sits just above the caption box.
  const STORY_SHIFT = 44;
  function storyBg(id, dim) {
    ctx.drawImage(stageImg(id), 0, 0, W, H);
    if (dim) { ctx.fillStyle = `rgba(43, 26, 82, ${dim})`; ctx.fillRect(0, 0, W, H + STORY_SHIFT); }
  }
  function mini(id, x, y, s, faceRight, hop) {
    const m = MINI[id], k = s / 3, w = m.img.width * k, h = m.img.height * k;
    ctx.save();
    ctx.translate(Math.round(x + 6 * s), Math.round(y + 12 * s - (hop || 0)));
    if (Boolean(m.right) !== Boolean(faceRight)) ctx.scale(-1, 1);
    ctx.drawImage(m.img, -Math.round(w / 2), -h, w, h);
    ctx.restore();
  }
  const cheer = (now, i) => (reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 160 + i) * 4)));
  function crown(cx, bottom, s) { sprite(CROWN, cx - (11 * s) / 2, bottom - 8 * s, s / 3); }
  function thought(x, y, emoji) {
    ctx.fillStyle = "#2b1a52";
    ctx.beginPath(); ctx.ellipse(x, y, 11, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 3, y + 10, 4, 3); ctx.fillRect(x - 6, y + 14, 3, 2);
    ctx.fillStyle = "#fff8e4";
    ctx.beginPath(); ctx.ellipse(x, y, 10, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x - 2, y + 11, 2, 1);
    sprite(FX[emoji], x - 6, y - 6, 1);
  }
  // A critter standing in a scene; crown: wearing the crown; pose: a card move ("spin", "hug", "roll")
  function critter(id, x, now, o) {
    o = o || {};
    const f = makeFighter(id, x, o.face || 1, makeInput(), 5);
    if (o.y !== undefined) f.y = o.y;
    if (o.pose) { f.state = "special"; f.sp = { kind: o.pose, startup: 0, dur: 900 }; f.t = o.pose === "spin" ? now % 900 : now; }
    drawFighter(f, now);
    if (o.crown) {
      const C = CHARS[id];
      const top = C.kind === "pet" ? f.y - f.bh - f.hh + C.headDrop + 7 : f.y - 54;
      crown(C.kind === "pet" ? f.x : f.x + f.face * 14, o.pose === "roll" ? f.y - 14 : top, 2);
    }
    return f;
  }
  function sparkleField(now, n, y0, y1) {
    for (let i = 0; i < n; i++) {
      if (!reduceMotion && Math.floor(now / 300 + i) % 3 === 0) continue;
      sprite(FX["✨"], 20 + ((i * 97) % 280), y0 + ((i * 53) % (y1 - y0)), 1);
    }
  }

  const INTRO = [
    {
      text: "It was a lazy, sunny afternoon in Yvy's backyard. The whole crew was napping in the warm grass...",
      draw(now) {
        storyBg("peaches");
        ROSTER.forEach((id, i) => {
          const x = 22 + i * 40;
          mini(id, x, FLOOR_Y - 24 + (i % 2) * 4, 2, i % 2 === 0);
          const drift = reduceMotion ? 0 : (now / 40 + i * 17) % 30;
          ctx.globalAlpha = 1 - drift / 30;
          sprite(FX["💤"], x + 14, FLOOR_Y - 40 - drift, 1);
          ctx.globalAlpha = 1;
        });
      },
    },
    {
      text: "Then Yvy set something shiny on the picnic table: the Critter of the Month Crown! Whoever wins it gets to wear it... FOREVER.",
      draw(now) {
        storyBg("peaches", 0.15);
        // Picnic table with the crown on a pink cushion
        ctx.fillStyle = "#a5643a"; ctx.fillRect(110, 160, 100, 8);
        ctx.fillStyle = "#7a4526"; ctx.fillRect(118, 168, 6, 22); ctx.fillRect(196, 168, 6, 22);
        ctx.fillStyle = "#ff8cc6"; ctx.fillRect(140, 152, 40, 8);
        ctx.fillStyle = "#ff4d8d"; ctx.fillRect(140, 158, 40, 2);
        const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 300) * 2);
        crown(160, 152 - bob, 3);
        sparkleField(now, 8, 110, 150);
        ROSTER.forEach((id, i) => {
          const x = i < 4 ? 14 + i * 24 : 216 + (i - 4) * 30;
          mini(id, x, FLOOR_Y - 24, 2, i < 4);
          text("!", x + 12, FLOOR_Y - 32, { font: "logo", size: 14, color: "#ff5a3c" });
        });
      },
    },
    {
      text: "Peaches wanted to wear it. Bojjii wanted to trade it for pancakes. Lychee wanted to nap in it. Beyonce said it was already hers.",
      draw(now) {
        storyBg("peaches", 0.3);
        const wants = { peaches: "🎀", bojjii: "🥞", lychee: "💤", penny: "💖", riot: "✨", beyonce: "⚡", snow: "💕" };
        ROSTER.forEach((id, i) => {
          const x = 30 + i * 43;
          critter(id, x, now + i * 150, { face: x < W / 2 ? 1 : -1 });
          const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 250 + i) * 2);
          thought(x + 6, FLOOR_Y - 70 + bob, wants[id]);
        });
      },
    },
    {
      text: "There was only one way to settle it. Everybody into the yard... it's time for the BACKYARD BRAWL!",
      draw(now) {
        ctx.fillStyle = "#ff8cc6"; ctx.fillRect(0, 0, W, H + STORY_SHIFT);
        ctx.fillStyle = "#ffd23f";
        ctx.beginPath(); ctx.moveTo(190, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H + STORY_SHIFT); ctx.lineTo(130, H + STORY_SHIFT); ctx.fill();
        sparkleField(now, 10, 50, 140);
        critter("peaches", 70, now, { face: 1, y: FLOOR_Y - 4 });
        critter("beyonce", 250, now, { face: -1, y: FLOOR_Y - 4 });
        const pulse = reduceMotion ? 0 : Math.round(Math.sin(now / 200) * 2);
        crown(160, 118, 3 + (pulse > 0 ? 0 : 0));
        text("VS", W / 2, 148 + pulse, { font: "logo", size: 34, color: "#fff8e4", outline: "#2b1a52", ow: 6 });
        text("THE BACKYARD BRAWL", W / 2, 70, { size: 9, color: "#fff8e4" });
      },
    },
  ];

  // Each champion's ending (two panels), then everyone gets "The End"
  const ENDINGS = {
    peaches: [
      {
        text: "Peaches won the Critter of the Month Crown! She tried it on with seven different outfits. All of them were perfect.",
        draw(now) {
          storyBg("peaches");
          ["bojjii", "lychee", "penny"].forEach((id, i) => mini(id, 14 + i * 26, FLOOR_Y - 24, 2, true, cheer(now, i)));
          ["riot", "beyonce", "snow"].forEach((id, i) => mini(id, 230 + i * 26, FLOOR_Y - 24, 2, false, cheer(now, i + 3)));
          critter("peaches", 160, now, { crown: true });
          for (let i = 0; i < 4; i++) {
            const a = (reduceMotion ? 0 : now / 500) + (i * Math.PI) / 2;
            sprite(FX["🎀"], 160 + Math.cos(a) * 34 - 6, FLOOR_Y - 26 + Math.sin(a) * 18 - 6, 1);
          }
        },
      },
      {
        text: "Now she's the most fashionable champion the backyard has ever seen. The crowd still hasn't stopped cheering.",
        draw(now) {
          ctx.fillStyle = "#2b1a52"; ctx.fillRect(0, 0, W, H + STORY_SHIFT);
          // Spotlights and a pink runway
          ctx.fillStyle = "rgba(255, 246, 194, .25)";
          [[90, 1], [230, -1]].forEach(([x, d]) => { ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(160 - d * 30, FLOOR_Y + 6); ctx.lineTo(160 + d * 10, FLOOR_Y + 6); ctx.fill(); });
          ctx.fillStyle = "#ff8cc6"; ctx.fillRect(100, FLOOR_Y - 2, 120, 10);
          ctx.fillStyle = "#ff4d8d"; ctx.fillRect(100, FLOOR_Y + 6, 120, 3);
          critter("peaches", 160, now, { crown: true });
          // Camera flashes
          for (let i = 0; i < 6; i++) if (!reduceMotion && Math.floor(now / 180 + i * 7) % 5 === 0) sprite(FX["✨"], 20 + i * 50, 70 + (i % 3) * 30, 2);
          text("PEACHES!", 52, 60, { font: "logo", size: 14, color: "#ff8cc6" });
          text("SO CUTE!", 268, 80, { font: "logo", size: 14, color: "#ffd23f" });
        },
      },
    ],
    bojjii: [
      {
        text: "Bojjii won the crown! He wore it proudly for about a minute... then traded it to Yvy for a stack of pancakes taller than he is.",
        draw(now) {
          storyBg("bojjii");
          critter("bojjii", 120, now, { crown: true });
          for (let i = 0; i < 6; i++) sprite(FX["🥞"], 196, FLOOR_Y - 26 - i * 12, 2);
          sparkleField(now, 4, 100, 130);
        },
      },
      {
        text: "Then he shared every single pancake with his friends, because he's the goodest boy in the whole backyard.",
        draw(now) {
          storyBg("bojjii");
          critter("bojjii", 160, now, { crown: true });
          ["peaches", "lychee", "penny"].forEach((id, i) => { mini(id, 30 + i * 30, FLOOR_Y - 24, 2, true, cheer(now, i)); sprite(FX["🥞"], 36 + i * 30, FLOOR_Y - 6, 1); });
          ["riot", "beyonce", "snow"].forEach((id, i) => { mini(id, 210 + i * 30, FLOOR_Y - 24, 2, false, cheer(now, i + 3)); sprite(FX["🥞"], 216 + i * 30, FLOOR_Y - 6, 1); });
          sprite(FX["💕"], 168, FLOOR_Y - 76 - (reduceMotion ? 0 : (now / 50) % 10), 1);
        },
      },
    ],
    lychee: [
      {
        text: "Lychee won the crown. He looked at it. He looked at everyone. Then he curled up inside it and fell fast asleep.",
        draw(now) {
          storyBg("lychee");
          crown(160, FLOOR_Y + 2, 5);
          critter("lychee", 160, now, { pose: "roll", y: FLOOR_Y - 8 });
          const drift = reduceMotion ? 0 : (now / 40) % 30;
          ctx.globalAlpha = 1 - drift / 30;
          sprite(FX["💤"], 178, FLOOR_Y - 46 - drift, 2);
          ctx.globalAlpha = 1;
        },
      },
      {
        text: "Nobody dared to wake the champion. The crown is his now. So is the cucumber.",
        draw(now) {
          storyBg("lychee", 0.2);
          crown(160, FLOOR_Y + 2, 5);
          critter("lychee", 160, now, { pose: "roll", y: FLOOR_Y - 8 });
          sprite(FX["🥒"], 196, FLOOR_Y - 18, 2);
          const tip = reduceMotion ? 0 : Math.round(Math.sin(now / 400) * 6);
          mini("peaches", 50 + tip, FLOOR_Y - 24, 2, true);
          mini("bojjii", 250 - tip, FLOOR_Y - 24, 2, false);
          thought(76 + tip, FLOOR_Y - 50, "💤");
          text("Shh!", 270 - tip, FLOOR_Y - 46, { font: "logo", size: 14, color: "#fff8e4" });
        },
      },
    ],
    penny: [
      {
        text: "Penny won the crown! She spun in the happiest circles anyone has ever seen, until everyone was smiling.",
        draw(now) {
          storyBg("penny");
          critter("penny", 160, now, { pose: "spin" });
          for (let i = 0; i < 6; i++) {
            const a = (reduceMotion ? 0 : now / 400) + (i * Math.PI) / 3;
            sprite(FX["💖"], 160 + Math.cos(a) * 42 - 6, FLOOR_Y - 24 + Math.sin(a) * 22 - 6, 1);
          }
          crown(160, FLOOR_Y - 58, 2);
          ["bojjii", "lychee"].forEach((id, i) => mini(id, 30 + i * 30, FLOOR_Y - 24, 2, true, cheer(now, i)));
          ["riot", "snow"].forEach((id, i) => mini(id, 240 + i * 30, FLOOR_Y - 24, 2, false, cheer(now, i + 2)));
        },
      },
      {
        text: "Then she tucked the crown under the blankets, a surprise for her momma. The sweetest champion there ever was. Forever loved.",
        draw(now) {
          storyBg("penny", 0.2);
          // A blanket lump with the crown peeking out
          ctx.fillStyle = "#2b1a52"; ctx.beginPath(); ctx.ellipse(160, FLOOR_Y - 10, 34, 20, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(126, FLOOR_Y - 10, 68, 12);
          ctx.fillStyle = "#ff8cc6"; ctx.beginPath(); ctx.ellipse(160, FLOOR_Y - 10, 32, 18, 0, Math.PI, Math.PI * 2); ctx.fill(); ctx.fillRect(128, FLOOR_Y - 10, 64, 10);
          crown(176, FLOOR_Y - 24, 2);
          sprite(FX["💖"], 146, FLOOR_Y - 22, 1);
          const drift = reduceMotion ? 0 : (now / 50) % 20;
          ctx.globalAlpha = 1 - drift / 20;
          sprite(FX["💕"], 152, FLOOR_Y - 44 - drift, 1);
          ctx.globalAlpha = 1;
        },
      },
    ],
    riot: [
      {
        text: "Riot won the crown! At least, she thinks she did. She can't actually see it. She's pretty sure it looks amazing.",
        draw(now) {
          storyBg("riot");
          critter("riot", 160, now, { crown: true });
          sparkleField(now, 6, 90, 140);
          ["peaches", "bojjii", "penny"].forEach((id, i) => mini(id, 20 + i * 28, FLOOR_Y - 24, 2, true, cheer(now, i)));
        },
      },
      {
        text: "She wears it everywhere now, and walks into slightly fewer fences. Pom-pom power!",
        draw(now) {
          storyBg("riot");
          const x = reduceMotion ? 150 : 60 + ((now / 20) % 200);
          critter("riot", x, now, { crown: true });
          text("POM-POM POWER!", W / 2, 96, { font: "logo", size: 22, color: "#ffd23f", outline: "#2b1a52", ow: 5 });
        },
      },
    ],
    beyonce: [
      {
        text: "Beyonce won the crown, and told everyone she'd had it the whole time.",
        draw(now) {
          storyBg("beyonce");
          critter("beyonce", 160, now, { crown: true });
          ["peaches", "bojjii", "lychee"].forEach((id, i) => mini(id, 24 + i * 28, FLOOR_Y - 20, 2, true));
          ["riot", "penny", "snow"].forEach((id, i) => mini(id, 222 + i * 28, FLOOR_Y - 20, 2, false));
          for (let i = 0; i < 3; i++) if (reduceMotion || Math.floor(now / 200 + i) % 2) sprite(FX["⚡"], 130 + i * 24, FLOOR_Y - 76, 1);
        },
      },
      {
        text: "New coop rule: Beyonce is Critter of the Month. Forever. No recounts. The coop knows better than to argue.",
        draw(now) {
          storyBg("beyonce");
          // The new rule, posted on a sign
          ctx.fillStyle = "#7a4526"; ctx.fillRect(64, 120, 4, 70); ctx.fillRect(142, 120, 4, 70);
          ctx.fillStyle = "#2b1a52"; ctx.fillRect(40, 92, 130, 62);
          ctx.fillStyle = "#c98a4a"; ctx.fillRect(42, 94, 126, 58);
          ["COOP RULE #1:", "BEYONCE IS", "CRITTER OF THE", "MONTH. FOREVER."].forEach((l, i) => text(l, 105, 104 + i * 13, { size: 6, color: "#2b1a52", outline: false }));
          critter("beyonce", 230, now, { crown: true, face: -1 });
        },
      },
    ],
    snow: [
      {
        text: "Snow won the crown... and gave everyone a big, soft marshmallow hug. Even the ones she beat.",
        draw(now) {
          storyBg("snow");
          critter("snow", 160, now, { crown: true, pose: "hug" });
          ["peaches", "bojjii", "lychee"].forEach((id, i) => mini(id, 60 + i * 24, FLOOR_Y - 24, 2, true));
          ["riot", "beyonce", "penny"].forEach((id, i) => mini(id, 190 + i * 24, FLOOR_Y - 24, 2, false));
          for (let i = 0; i < 5; i++) {
            const drift = reduceMotion ? 0 : (now / 40 + i * 13) % 30;
            ctx.globalAlpha = 1 - drift / 30;
            sprite(FX["💕"], 110 + i * 24, FLOOR_Y - 60 - drift, 1);
          }
          ctx.globalAlpha = 1;
        },
      },
      {
        text: "Now she watches over the backyard from her fluffy cloud, keeping the crown warm for everyone. Forever loved.",
        draw(now) {
          storyBg("snow");
          const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 500) * 3);
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.ellipse(160, 136 + bob, 36, 10, 0, 0, Math.PI * 2); ctx.fill();
          [[-22, -4], [0, -8], [22, -4]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(160 + dx, 136 + dy + bob, 10, 0, Math.PI * 2); ctx.fill(); });
          critter("snow", 160, now, { crown: true, y: 132 + bob });
          sparkleField(now, 10, 50, 120);
        },
      },
    ],
  };
  const THE_END = {
    get text() { return `${CHARS[hero].name} is the backyard champion! Thanks for playing Street Fluffers!`; },
    draw(now) {
      storyBg(hero, 0.25);
      critter(hero, 160, now, { crown: true });
      if (!reduceMotion && Math.random() < 0.2) emitFx(pick(["🎉", "✨", "💖"]), rand(30, 290), rand(90, 170), 1, "pop");
      fxBits.forEach((b) => { ctx.globalAlpha = Math.min(1, 2.2 - (b.life / b.max) * 2.2); sprite(b.img, b.x - 6, b.y - 6, 1); });
      ctx.globalAlpha = 1;
      text("The End", W / 2, 84, { font: "logo", size: 38, color: "#ffd23f", outline: "#2b1a52", ow: 7 });
      text(`SCORE ${score}`, W / 2, 110, { size: 9, color: "#fff8e4" });
    },
  };

  function drawStory(now) {
    const pnl = story.panels[story.i];
    ctx.fillStyle = "#2b1a52";                       // letterbox under the picture
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(0, -STORY_SHIFT);
    pnl.draw(now);
    ctx.restore();
    // Caption box, typed out
    panel(10, 150, 300, 58);
    const shown = Math.max(0, Math.min(pnl.text.length, Math.floor((story.t - 300) / STORY_MS) + 1));
    let left = shown;
    wrap(pnl.text, 278).forEach((r, i) => {
      if (left <= 0) return;
      text(r.slice(0, left), 20, 164 + i * 12, { size: 6, align: "left", color: "#2b1a52", outline: false });
      left -= r.length + 1;
    });
    // Page dots
    story.panels.forEach((_, i) => {
      ctx.fillStyle = i === story.i ? "#ff5a3c" : "#c9b8f2";
      ctx.fillRect(300 - (story.panels.length - i) * 8, 154, 5, 5);
    });
  }

  /* ---------- Input ---------- */
  function syncMenus() {
    titleMenu.hidden = state !== "title";
    storyMenu.hidden = state !== "story";
    selectMenu.hidden = state !== "select";
    ladderMenu.hidden = state !== "ladder";
    talkMenu.hidden = state !== "talk";
    if (state !== "lose" && state !== "champ") overMenu.hidden = true;
    if (state === "lose") { overA.textContent = "Continue (9)"; overA.dataset.n = "9"; overB.textContent = "New critter"; }
    if (state === "champ") { overA.textContent = "Play again"; overA.dataset.n = ""; overB.textContent = "New critter"; }
    pad.hidden = !(touchUI && (state === "intro" || state === "fight" || state === "ko"));
    if (!pad.hidden && p1) {
      pad.querySelectorAll("[data-press^='sp']").forEach((b, i) => {
        const m = p1.C.specials[i];
        b.textContent = m.fx === "💨" ? "💨" : m.fx;
        b.setAttribute("aria-label", m.name);
      });
    }
  }

  function primary() {
    if (state === "paused") resume();
    else if (state === "ladder") startMatch();
    else if (state === "title") { audio(); startStory("intro"); }
    else if (state === "story") advanceStory();
    else if (state === "talk") advanceTalk();
  }

  // Special moves the old way: ↓ then → (toward the opponent), then BAP or KICK
  function motionSpecial() {
    const f = p1;
    if (!f) return false;
    const n = motion.length;
    return n >= 2 && motion[n - 2].d === "down" && motion[n - 1].d === (f.face > 0 ? "right" : "left") && clock - motion[n - 2].t < 450;
  }

  function press(action) {
    if (state === "paused") { resume(); return; }
    if ((action === "bap" || action === "kick") && motionSpecial()) { motion.length = 0; pin[action === "bap" ? "sp1" : "sp2"] = clock; return; }
    pin[action] = clock;
  }

  selectMenu.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-pick]");
    if (btn) startRun(btn.dataset.pick);
  });
  selectMenu.querySelectorAll("button").forEach((b) => {
    b.addEventListener("focus", () => setPreview(b.dataset.pick));
    b.addEventListener("pointerenter", () => setPreview(b.dataset.pick));
  });
  document.getElementById("fight").addEventListener("click", startMatch);
  document.getElementById("talkNext").addEventListener("click", advanceTalk);
  overA.addEventListener("click", () => { if (state === "lose") startMatch(); else startRun(hero); });
  overB.addEventListener("click", showSelect);

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touchUI) { touchUI = true; syncMenus(); }
    primary();
  });

  // Touch pad: hold buttons for walking/jumping, tap buttons for attacks
  pad.querySelectorAll("button").forEach((btn) => {
    const hold = btn.dataset.hold, act = btn.dataset.press;
    const down = (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      btn.classList.add("is-down");
      audio();
      if (hold) { if (state === "paused") resume(); pin[hold] = true; }
      else press(act);
    };
    const up = () => {
      btn.classList.remove("is-down");
      if (hold) pin[hold] = false;
    };
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("lostpointercapture", up);
    btn.addEventListener("contextmenu", (e) => e.preventDefault());
  });

  // Arrow keys move around the character select
  function selectNav(key) {
    const btns = [...selectMenu.querySelectorAll("button")];
    let i = btns.findIndex((b) => b.dataset.pick === preview);
    if (key === "arrowleft" || key === "a") i = (i + btns.length - 1) % btns.length;
    else if (key === "arrowright" || key === "d") i = (i + 1) % btns.length;
    else if (key === "arrowup" || key === "w") i = (i + btns.length - 4) % btns.length;
    else i = (i + 4) % btns.length;
    btns[i].focus({ preventScroll: true });
  }

  const DIRS = { arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" };
  const ATTACKS = { j: "bap", z: "bap", k: "kick", x: "kick", l: "sp1", c: "sp1", i: "sp2", v: "sp2" };
  const fightStates = ["intro", "fight", "ko", "paused"];
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab" || e.key === "Shift") return;
    if (window.YvyScores && YvyScores.isOpen()) return;   // typing initials
    if (!volPanel.hidden) {
      if (e.key === "Escape") { e.preventDefault(); showVolume(false); }
      return;                                             // arrow keys move the sliders
    }
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (state === "select" && key in DIRS) selectNav(key);
    else if (key in DIRS) {
      const d = DIRS[key];
      if (d !== "down") pin[d] = true;
      if (!e.repeat) { motion.push({ d, t: clock }); if (motion.length > 4) motion.shift(); }
    } else if (key in ATTACKS) {
      if (!e.repeat && fightStates.includes(state)) press(ATTACKS[key]);
    } else if (key === " " || key === "enter") { if (!e.repeat) { if (state === "select") startRun(preview); else primary(); } }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (state === "intro" || state === "fight" || state === "ko") pause();
      else if (state === "select") showTitle();   // back to the title screen
      else if (state === "story") skipStory();
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    const d = DIRS[e.key.toLowerCase()];
    if (d && d !== "down") pin[d] = false;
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
  syncMenus();
  setPreview(preview);
  requestAnimationFrame(frame);
  document.getElementById("startBtn").addEventListener("click", () => { audio(); startStory("intro"); });
  document.getElementById("storyNext").addEventListener("click", advanceStory);
  document.getElementById("storySkip").addEventListener("click", skipStory);
  if (!embedded) document.getElementById("startBtn").focus({ preventScroll: true });
})();
