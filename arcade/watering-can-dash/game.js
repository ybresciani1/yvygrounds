/*
 * 💧 Watering Can Dash: a tiny YvyGrounds arcade game for spring planting.
 * Run around the garden and water the plants before they droop. Dashing is
 * fast, but it sloshes water out of the can. Harvest what's ripe, shoo the
 * chickens, and leave the cactus alone. Lose three plants and it's over.
 *
 * Plain canvas, no libraries. Everything is drawn on a 320x240 "pixel" grid
 * and scaled up K times so it stays crisp.
 */
(function () {
  "use strict";

  const W = 320, H = 240, K = 3;
  const HEARTS = 3;
  const BEST_KEY = "yvy-watering-best";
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
  const padPour = document.getElementById("padPour");
  const padDash = document.getElementById("padDash");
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
  const SKIN = "#f2c09c", SKIN_D = "#dc9c78", HAIR = "#3a2319", HAIR_L = "#6b4330";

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
  /* ---------- Riot and Beyonce, here for the snacks ---------- */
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
  /* ---------- Yvy in a sun hat: [front, back] x [stand, step, step] (facing right) ---------- */
  const YVY = ["front", "back"].map((way) => [0, 1, 2].map((n) => pix(30, 42, ({ r, oval, line, tri }) => {
    const back = way === "back";
    const JEAN = "#6f8fd8", JEAN_D = "#5470b6", TEE = "#ff8cc6", TEE_D = "#e0609c", BOOT = "#ffd23f", BOOT_D = "#e0a52a", HAT = "#f2d489", HAT_D = "#d9b25a", HAT_L = "#fff0bd";
    // Long hair down her back
    oval(14, 20, 8, 9, HAIR); line(8, 18, 8, 26, 3, HAIR); line(21, 18, 21, 25, 3, HAIR);
    // Legs and yellow rain boots
    const a = n === 1 ? 2 : 0, b = n === 2 ? 2 : 0;
    r(10, 31, 4, 6 - a, JEAN); r(16, 31, 4, 6 - b, JEAN_D);
    r(9, 36 - a, 5, 4, BOOT); r(16, 36 - b, 5, 4, BOOT_D); r(9, 39 - a, 6, 2, BOOT_D); r(16, 39 - b, 6, 2, "#c98a1e"); r(10, 36 - a, 1, 2, "#fff0a8");
    // Tee and overalls
    oval(15, 28, 6.5, 6, TEE); r(9, 27, 3, 5, TEE_D);
    r(11, 27, 9, 6, JEAN); r(11, 32, 9, 1, JEAN_D); r(11, 23, 2, 5, JEAN); r(18, 23, 2, 5, JEAN_D);
    if (!back) { r(13, 28, 5, 3, JEAN_D); r(11, 26, 2, 2, "#ffd23f"); r(18, 26, 2, 2, "#ffd23f"); }
    // Arms
    line(9, 26, 8, 31 - (n === 1 ? 1 : 0), 3, SKIN_D); line(20, 25, 24, 29, 3, SKIN); r(19, 23, 3, 3, TEE); r(8, 23, 3, 3, TEE_D);
    // Head
    if (back) { oval(15, 15, 8, 8, HAIR); line(11, 16, 10, 22, 1, HAIR_L); line(17, 15, 18, 23, 1, HAIR_L); line(14, 17, 14, 25, 1, HAIR_L); }
    else {
      oval(15, 15, 8, 7.6, HAIR);
      oval(16, 16, 6.8, 6.4, SKIN); oval(16, 19, 4.6, 3.4, SKIN);
      tri([[9, 10], [16, 10], [9, 18]], HAIR); tri([[16, 10], [23, 10], [23, 15]], HAIR); r(8, 14, 2, 7, HAIR); r(23, 14, 1, 6, HAIR);
      [[13], [19]].forEach(([x]) => { r(x, 14, 2, 4, "#ffffff"); r(x, 15, 2, 3, "#4a6f9c"); r(x + 1, 15, 1, 1, "#ffffff"); r(x, 14, 3, 1, "#26150f"); });
      r(11, 18, 2, 1, "#f59aa0"); r(20, 18, 2, 1, "#f59aa0"); r(17, 17, 1, 2, SKIN_D); r(15, 20, 4, 1, "#b03a56"); r(16, 21, 2, 1, "#d96a82"); r(20, 20, 1, 1, "#7a4632");
    }
    // Straw hat with a daisy
    oval(15, 10, 13, 3.6, HAT_D); oval(15, 9, 12.4, 3, HAT); oval(15, 5.5, 7, 4.8, HAT); r(9, 7, 13, 2, "#ff6fae"); r(11, 2, 6, 1, HAT_L); r(5, 8, 5, 1, HAT_L);
    [[4, 5], [26, 10], [11, 11], [20, 4]].forEach(([x, y]) => r(x, y > 9 ? 10 : y, 2, 1, HAT_D));
    if (!back) { r(19, 5, 3, 3, "#ffffff"); r(18, 6, 5, 1, "#ffffff"); r(20, 4, 1, 5, "#ffffff"); r(20, 6, 1, 1, "#ffb62e"); }
  })));
  // Her galvanized can, held out in front
  const CAN = [0, 1].map((tip) => pix(24, 22, ({ r, oval, line }) => {
    const B = "#3fb8b0", L = "#8ae8dc", D = "#2a8f90";
    if (!tip) {
      line(13, 12, 20, 5, 2, D); r(18, 3, 4, 2, L); r(19, 5, 3, 1, D);
      line(1, 8, 1, 14, 1, D); line(1, 8, 4, 6, 1, D); line(1, 14, 4, 16, 1, D);
      r(3, 7, 11, 11, B); r(3, 7, 2, 11, L); r(12, 7, 2, 11, D); oval(8.5, 7, 5.5, 2, D); r(6, 6, 5, 1, "#bff5ee"); r(4, 17, 9, 2, D); r(6, 11, 3, 3, "#ffffff"); r(7, 12, 1, 1, "#ffb62e");
    } else {
      line(11, 12, 20, 15, 2, D); line(20, 12, 20, 18, 2, L); line(22, 13, 22, 18, 1, D);
      for (let i = 0; i < 11; i++) { const o = Math.round(i * 0.5); r(1 + i, 1 + o, 1, 10, i < 2 ? L : i > 8 ? D : B); }
      line(2, 1, 11, 6, 1, "#bff5ee"); r(5, 6, 3, 3, "#ffffff"); r(6, 7, 1, 1, "#ffb62e"); line(3, 0, 8, 0, 1, D); line(8, 0, 11, 4, 1, D);
    }
  }));

  /* ---------- Things that grow: kind x stage (0 sprout, 1 leafy, 2 nearly, 3 ripe) x wilt (0 happy, 1 thirsty, 2 desperate, 3 crispy) ---------- */
  const GREENS = [["#4fa64a", "#7fd06a", "#2f7a38"], ["#8fae4a", "#b9cc6a", "#6c8a34"], ["#b3a04a", "#d0bd6e", "#8a7630"], ["#9a7448", "#b48f5e", "#735330"]];
  const PLANT = {
    lettuce: (p, s, w, [G, L, D]) => {
      const n = [6, 8, 9, 11][s], y = 25;
      p.oval(13, y - n * 0.45 + w, n, n * (0.62 - w * 0.1), D); p.oval(13, y - n * 0.6 + w, n * 0.82, n * (0.5 - w * 0.07), G); p.oval(13, y - n * 0.75 + w, n * 0.55, n * 0.36, L);
      if (s > 1) { p.line(13, y - n, 13, y - 2, 1, "#e6f6c2"); [[-0.6, -0.4], [0.6, -0.4], [-0.3, -0.8], [0.35, -0.8]].forEach(([a, b]) => p.r(13 + n * a, y + n * b + w, 2, 1, "#e6f6c2")); }
      if (s === 3) [[-0.8, -0.6], [0.8, -0.6], [0, -1]].forEach(([a, b]) => p.oval(13 + n * a * 0.9, y + n * b * 0.9 + w, 2.4, 2, L));
    },
    radish: (p, s, w, [G, L, D]) => {
      const n = [7, 9, 11, 12][s], y = s === 3 ? 18 : 25, bend = w * 2;
      [[-5, 0.8], [0, 1], [5, 0.8]].forEach(([dx, k], i) => {
        const tx = 13 + dx * (n / 11) + Math.sign(dx || 1) * bend, ty = y - n * k + bend * 1.6;
        p.line(13, y, tx, ty, 1, D); p.oval(tx, ty, n * 0.26 + 0.8, n * 0.36 + 0.8, i % 2 ? L : G); p.r(tx, ty, 1, 2, D);
      });
      if (s === 3) { p.oval(13, 22, 5.4, 4.6, "#c9284e"); p.oval(12.4, 21.4, 4.4, 3.6, "#ff4f7a"); p.r(10, 20, 2, 1, "#ffb3c8"); p.r(12, 25, 2, 2, "#ffe6ee"); }
      else if (s === 2) { p.oval(13, 25, 4, 1.8, "#ff4f7a"); }
    },
    strawberry: (p, s, w, [G, L, D]) => {
      const n = [6, 8, 10, 11][s], y = 25, b = w * 1.5;
      [[-1, 0.3], [1, 0.3], [-0.5, 0.75], [0.55, 0.8], [0, 0.45]].slice(0, s === 0 ? 2 : 5).forEach(([a, k], i) => { const x = 13 + a * n * 0.8, yy = y - n * k + b - 1; p.line(13, y, x, yy, 1, D); p.oval(x, yy, n * 0.34 + 0.6, n * 0.28 + 0.6, i % 2 ? L : G); p.r(x, yy, 1, 1, D); });
      if (s === 2) [[7, 18], [18, 15]].forEach(([x, yy]) => { p.r(x - 1, yy + b, 4, 2, "#fff"); p.r(x, yy - 1 + b, 2, 4, "#fff"); p.r(x, yy + b, 2, 2, "#ffd23f"); });
      if (s === 3) [[5, 20], [13, 22], [20, 19]].forEach(([x, yy]) => { p.oval(x, yy + b * 0.6, 3, 2.8, "#e0263e"); p.r(x - 1, yy + 2 + b * 0.6, 2, 2, "#e0263e"); p.r(x - 2, yy - 3 + b * 0.6, 5, 1, "#7fd06a"); p.r(x - 1, yy + b * 0.6, 1, 1, "#ffd08a"); p.r(x + 1, yy + 1 + b * 0.6, 1, 1, "#ffd08a"); });
    },
    tomato: (p, s, w, [G, L, D]) => {
      const n = [8, 13, 18, 21][s], y = 26, b = w * 2;
      if (s > 0) { p.r(13, y - n - 2, 1, n + 2, "#c98f5e"); p.r(12, y - n - 2, 1, n + 2, "#a8714a"); }
      p.line(14, y, 14 + b, y - n + b, 2, D);
      [[-5, 0.35], [5, 0.5], [-4, 0.7], [4, 0.88], [0, 1]].slice(0, s === 0 ? 2 : 5).forEach(([a, k], i) => p.oval(14 + a * (n / 16) + (a ? Math.sign(a) * b * 0.4 : b), y - n * k + b * 1.4, n * 0.2 + 1.2, n * 0.14 + 1.4, i % 2 ? L : G));
      if (s === 2) [[9, 15], [19, 12]].forEach(([x, yy]) => p.oval(x, yy + b, 2.4, 2.4, "#b9d45a"));
      if (s === 3) [[8, 17], [19, 14], [13, 9], [18, 21]].forEach(([x, yy]) => { p.oval(x, yy + b, 3.2, 3, "#c9281e"); p.oval(x - 0.4, yy - 0.4 + b, 2.4, 2.2, "#ff4a36"); p.r(x - 2, yy - 2 + b, 1, 1, "#ffc2b0"); p.r(x - 1, yy - 3 + b, 3, 1, "#4fa64a"); });
    },
    sunflower: (p, s, w, [G, L, D]) => {
      const n = [9, 14, 20, 23][s], y = 26, b = w * 2.2, hx = 13 + b, hy = y - n + b * 1.6;
      p.line(13, y, 13, y - n * 0.6, 2, D); p.line(13, y - n * 0.6, hx, hy, 2, D);
      p.oval(8 - w * 0.6, y - n * 0.35 + b, 4, 2.2, G); p.oval(19 + w * 0.6, y - n * 0.45 + b, 4, 2.2, L);
      if (s === 1) p.oval(hx, hy, 3, 3, L);
      if (s === 2) { p.oval(hx, hy, 4.4, 4.4, G); p.oval(hx, hy, 2.6, 2.6, "#ffd23f"); }
      if (s === 3) {
        const yel = w > 1 ? "#d9b45a" : "#ffd23f", or = w > 1 ? "#b8913a" : "#ffa31a";
        for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; p.oval(hx + Math.cos(a) * 5.4, hy + Math.sin(a) * 5.2, 2.2, 2.2, i % 2 ? yel : or); }
        p.oval(hx, hy, 4.2, 4, "#6b3d1e"); p.r(hx - 2, hy - 1, 1, 1, "#2b1418"); p.r(hx + 1, hy - 1, 1, 1, "#2b1418"); p.r(hx - 1, hy + 1, 2, 1, w > 1 ? "#2b1418" : "#ff9a8a");
      }
    },
    nopal: (p, s, w) => {
      const A = "#4f9a6a", B = "#7cc48c", C = "#347850", y = 26, k = [0.5, 0.75, 0.95, 1][s];
      p.oval(13, y - 7 * k, 5 * k + 0.5, 7 * k, C); p.oval(12.6, y - 7 * k, 4.4 * k, 6.4 * k, A); p.oval(11.6, y - 9 * k, 2 * k, 3 * k, B);
      if (s > 0) { p.oval(7, y - 15 * k, 4 * k, 5 * k, C); p.oval(6.7, y - 15 * k, 3.3 * k, 4.4 * k, A); }
      if (s > 1) { p.oval(19, y - 16, 4, 5.2, C); p.oval(18.7, y - 16, 3.3, 4.5, A); }
      [[11, 8], [15, 5], [14, 11]].forEach(([x, yy]) => p.r(x, y - yy * k, 1, 1, "#fff6c2"));
      if (s > 1) { p.r(7, y - 16, 1, 1, "#fff6c2"); p.r(19, y - 17, 1, 1, "#fff6c2"); }
      if (s === 3) [[6, 5], [19, 4]].forEach(([x, yy]) => { p.oval(x, yy, 3, 2.4, "#ff5a8a"); p.r(x - 1, yy - 2, 3, 2, "#ffd23f"); });
      if (s > 0) { p.r(11, y - 6, 1, 2, INK); p.r(15, y - 6, 1, 2, INK); if (w) p.r(12, y - 3, 3, 1, INK); else { p.r(12, y - 3, 1, 1, INK); p.r(13, y - 2, 1, 1, INK); p.r(14, y - 3, 1, 1, INK); } }
    },
  };
  const KINDS = {
    lettuce: { grow: 13, thirst: 1.2, pts: 40 },
    radish: { grow: 15, thirst: 0.95, pts: 50 },
    strawberry: { grow: 19, thirst: 1.05, pts: 70 },
    tomato: { grow: 23, thirst: 1, pts: 90 },
    sunflower: { grow: 26, thirst: 1.3, pts: 120 },
    nopal: { grow: 24, thirst: 0, pts: 150 },
  };
  const SPR = {};
  Object.keys(PLANT).forEach((k) => { SPR[k] = [0, 1, 2, 3].map((s) => [0, 1, 2, 3].map((w) => pix(27, 29, (p) => PLANT[k](p, s, w, GREENS[w])))); });

  /* ---------- Bits and bobs ---------- */
  const IMG = {
    drop: pix(7, 9, ({ r }) => { r(3, 0, 1, 2, "#7cc6ff"); r(2, 2, 3, 2, "#7cc6ff"); r(1, 4, 5, 3, "#4a9cf0"); r(2, 7, 3, 1, "#4a9cf0"); r(2, 4, 1, 2, "#ffffff"); }),
    flower: pix(9, 9, ({ r }) => { [[3, 0], [0, 3], [6, 3], [3, 6]].forEach(([x, y]) => r(x, y, 3, 3, "#ff8cc6")); [[1, 1], [6, 1], [1, 6], [6, 6]].forEach(([x, y]) => r(x, y, 2, 2, "#ff8cc6")); r(3, 3, 3, 3, "#ffd23f"); }),
    gone: pix(9, 9, ({ r }) => { [[3, 0], [0, 3], [6, 3], [3, 6]].forEach(([x, y]) => r(x, y, 3, 3, "#5a4a86")); r(3, 3, 3, 3, "#4a3a72"); }),
    mulch: pix(18, 20, ({ r, oval }) => { r(2, 4, 14, 15, "#b98a5a"); r(2, 4, 3, 15, "#d0a878"); r(13, 4, 3, 15, "#8f6238"); r(3, 1, 12, 4, "#e8c9a0"); r(5, 3, 8, 1, "#b98a5a"); r(5, 8, 8, 7, "#7cc85a"); r(8, 9, 2, 5, "#ffffff"); oval(7, 10, 2, 1.4, "#ffffff"); oval(11, 11, 2, 1.4, "#ffffff"); }),
    worm: pix(22, 14, ({ r, oval }) => { const P = "#ff9eb5", D = "#e0718f"; [[4, 10], [8, 8], [12, 9], [16, 7]].forEach(([x, y], i) => { oval(x, y, 3.6, 3.2, D); oval(x, y - 0.6, 3.2, 2.6, i === 1 ? "#ffd0da" : P); }); oval(18, 5, 3.4, 3.6, P); r(17, 3, 1, 2, INK); r(20, 3, 1, 2, INK); r(18, 6, 2, 1, "#b03a56"); r(15, 1, 6, 1, "#6b3d1e"); r(16, 0, 4, 1, "#6b3d1e"); }),
    bee: [0, 1].map((n) => pix(20, 16, ({ r, oval }) => { oval(8, n ? 4 : 5, 3, n ? 3.6 : 2, "#dff3ff"); oval(12, n ? 4 : 5, 3, n ? 3.6 : 2, "#ffffff"); oval(10, 10, 7, 4.6, "#ffc62e"); r(7, 6, 2, 9, INK); r(11, 6, 2, 9, INK); oval(15.5, 9.5, 3.2, 3.4, "#ffc62e"); r(15, 8, 1, 2, INK); r(17, 8, 1, 2, INK); r(16, 11, 2, 1, "#c9284e"); r(2, 10, 2, 1, INK); })),
    cloud: pix(64, 28, ({ r, oval }) => { oval(32, 18, 30, 9, "#b9d0e6"); oval(18, 13, 13, 9, "#d8e8f5"); oval(34, 10, 15, 10, "#e9f3fb"); oval(48, 15, 12, 8, "#d8e8f5"); oval(32, 17, 27, 7, "#e9f3fb"); r(26, 14, 2, 3, INK); r(37, 14, 2, 3, INK); r(30, 19, 5, 1, INK); r(23, 18, 3, 1, "#ff9ebb"); r(39, 18, 3, 1, "#ff9ebb"); }),
    fly: [0, 1].map((n) => pix(9, 8, ({ r, oval }) => { if (n) { r(3, 1, 1, 5, "#ff8cc6"); r(5, 1, 1, 5, "#ffb3d8"); } else { oval(2, 3, 2, 2.6, "#ff8cc6"); oval(7, 3, 2, 2.6, "#ffb3d8"); } r(4, 1, 1, 6, INK); })),
  };

  /* ---------- Garden layout ---------- */
  const BOX = { l: 12, r: W - 12, t: 74, b: 233 };
  const TAP = { x: 160, y: 72 };
  const BEDS = [
    { x: 28, y: 88, w: 112, h: 26 }, { x: 180, y: 88, w: 112, h: 26 },
    { x: 28, y: 138, w: 112, h: 26 }, { x: 180, y: 138, w: 112, h: 26 },
    { x: 91, y: 188, w: 138, h: 26 },
  ];
  const SPOTS = [];
  BEDS.forEach((b, bi) => { const n = bi === 4 ? 4 : 3; for (let i = 0; i < n; i++) SPOTS.push({ x: Math.round(b.x + (b.w / n) * (i + 0.5)), y: b.y + 13, bed: bi }); });
  // Which spots get planted first: the middle of the garden, then outwards
  const ORDER = [2, 3, 8, 9, 13, 14, 1, 10, 4, 7, 12, 15, 0, 5, 6, 11];
  const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const DAY_MS = 45000;
  const FULL = 4.2;                          // how many plants' worth of water the can holds
  const REACH_X = 28, REACH_Y = 27;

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
    pour: () => { noise(0.12, 0.035, 3200); tone(rand(900, 1300), rand(600, 800), 0.06, "sine", 0.02); },
    fill: (k) => { tone(300 + k * 500, 340 + k * 560, 0.08, "sine", 0.05); noise(0.1, 0.04, 1800); },
    full: () => [660, 990].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.06, i * 0.07)),
    slosh: () => noise(0.14, 0.06, 1100),
    empty: () => tone(200, 140, 0.1, "square", 0.035),
    harvest: (n) => [523, 659, 784].forEach((f, i) => tone(f * (1 + Math.min(6, n) * 0.06), 0, 0.08, "square", 0.045, i * 0.05)),
    saved: () => [784, 1047].forEach((f, i) => tone(f, 0, 0.07, "triangle", 0.06, i * 0.06)),
    glug: () => [260, 220, 180].forEach((f, i) => tone(f, f * 1.3, 0.06, "sine", 0.06, i * 0.07)),
    pout: () => tone(330, 180, 0.22, "triangle", 0.07),
    alarm: () => [880, 880].forEach((f, i) => tone(f, 0, 0.05, "square", 0.03, i * 0.1)),
    lost: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.9, 0.16, "triangle", 0.08, i * 0.14)),
    bawk: () => { tone(500, 700, 0.07, "sawtooth", 0.035); tone(620, 420, 0.13, "sawtooth", 0.035, 0.1); },
    item: () => [880, 1175, 1568].forEach((f, i) => tone(f, 0, 0.08, "square", 0.04, i * 0.05)),
    wind: () => noise(0.9, 0.07, 700),
    go: () => [523, 784].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.1)),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0, 0.12, "square", 0.05, i * 0.09)),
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
    [0, "Plastic Plant Owner"], [400, "Puddle Maker"], [1200, "Sprout Scout"], [2500, "Steady Waterer"],
    [4500, "Bed Captain"], [8000, "Garden Guardian"], [13000, "Rainmaker"],
  ];
  let state = "title";          // title, ready, play, day, paused, over
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let day = 1, score = 0, hearts = HEARTS, timeLeft = DAY_MS, picked = 0, goal = 0, chain = 0, chainT = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "", result = null;
  let stats = { picked: 0, saved: 0, shooed: 0, spilled: 0, pouts: 0 };
  let shakeT = 0, henT = 0, skyT = 0, itemT = 0, mulchT = 0, heatT = 0, heatWarn = 0, heartT = 0, alarmT = 0, pourT = 0, fillT = 0, sloshT = 0;
  const you = { x: 160, y: 122, vx: 0, vy: 0, face: 1, up: false, dx: 1, dy: 0, walk: 0, can: FULL, pour: 0, dash: false, dry: 0 };
  let plots = [], hens = [], cloud = null, item = null, target = null;
  const bits = [], popups = [], drops = [];
  const keys = { l: 0, r: 0, u: 0, d: 0, pour: 0, dash: 0 };
  const drag = { on: false, x: 0, y: 0 };

  const playing = () => state === "play" || state === "ready" || state === "day";
  function setState(s) {
    state = s;
    stateT = 0;
    const on = playing();
    pad.hidden = !(on && touch);
    pauseBtn.hidden = !on;
    if (!on) releaseAll();
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp((day - 1) / 8, 0, 1);
  const late = () => Math.max(0, day - 9);

  function startGame() {
    audio();
    day = 1; score = 0; hearts = HEARTS; newBest = false;
    stats = { picked: 0, saved: 0, shooed: 0, spilled: 0, pouts: 0 };
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    startDay();
  }
  function newKind() {
    const pool = day === 1 ? ["lettuce", "radish", "lettuce", "strawberry"] : day === 2 ? ["lettuce", "radish", "strawberry", "tomato"] : ["lettuce", "radish", "strawberry", "tomato", "sunflower", "nopal"];
    let k = pick(pool);
    if (k === "nopal" && plots.filter((p) => p.kind === "nopal").length >= 2) k = "tomato";
    return k;
  }
  function plant(p, water, grown) {
    p.kind = newKind();
    p.water = water;
    p.grown = grown || 0;
    p.low = 1;
    p.empty = 0;
    p.dead = 0;
    p.sulk = 0;
    p.warned = false;
    p.peck = 0;
    p.ripe = false;
    p.pop = 300;
  }
  function startDay() {
    plots = [];
    const n = Math.min(14, 5 + day);
    ORDER.slice(0, n).forEach((i) => { const p = { x: SPOTS[i].x, y: SPOTS[i].y, i }; plots.push(p); });
    plots.forEach((p, i) => plant(p, rand(0.45, 1), i % 3 === 0 ? rand(0.2, 0.5) : rand(0, 0.15)));
    plots.sort((a, b) => a.y - b.y || a.x - b.x);
    Object.assign(you, { x: 160, y: 122, vx: 0, vy: 0, face: 1, up: false, can: FULL, pour: 0, dash: false, dry: 0 });
    hens = [];
    cloud = item = target = null;
    bits.length = popups.length = drops.length = 0;
    timeLeft = DAY_MS;
    picked = 0; chain = 0; chainT = 0;
    goal = Math.min(22, 5 + day);
    henT = day === 1 ? 24000 : lerp(13000, 8000, hard());
    skyT = day === 1 ? 999999 : 14000;
    itemT = 12000;
    mulchT = heatT = heatWarn = 0;
    result = null;
    setState("ready");
  }

  const wiltOf = (p) => (p.kind === "nopal" ? (p.sulk > 0 ? 1 : 0) : p.water > 0.34 ? 0 : p.water > 0.14 ? 1 : 2);
  const stageOf = (p) => (p.ripe ? 3 : p.grown < 0.3 ? 0 : p.grown < 0.65 ? 1 : 2);
  const alive = (p) => !p.empty && !p.dead;

  function lose(p, why) {
    p.dead = 2600;
    hearts--;
    heartT = 900;
    chain = 0;
    SFX.lost();
    if (!reduceMotion) shakeT = 160;
    popup(why, p.x, p.y - 26, "#ff8c9a");
    burst(p.x, p.y - 8, 10, ["#9a7448", "#b48f5e", "#735330"], 0.08);
  }
  function harvest(p) {
    const k = KINDS[p.kind];
    chain++;
    chainT = 5000;
    let pts = k.pts;
    const perfect = p.kind === "nopal" ? p.low === 1 : p.low > 0.34;
    if (perfect) pts = Math.round(pts * 1.5);
    pts += Math.min(8, chain - 1) * 10;
    score += pts;
    picked++;
    stats.picked++;
    SFX.harvest(chain);
    popup(`${perfect ? "PERFECT " : ""}+${pts}`, p.x, p.y - 28, perfect ? "#ffd23f" : "#7dff9d");
    burst(p.x, p.y - 12, 12, ["#ffd23f", "#7dff9d", "#ff8cc6"], 0.1);
    if (picked === goal) { popup("GOAL!", you.x, you.y - 50, "#ffd23f"); SFX.win(); }
    p.empty = lerp(2200, 1200, hard());
  }

  function updatePlots(dt) {
    const s = dt / 1000;
    const rate = (lerp(1 / 29, 1 / 22, hard()) + late() * 0.002) * (heatT > 0 ? 1.5 : 1) * (mulchT > 0 ? 0.4 : 1);
    let worst = false;
    plots.forEach((p) => {
      if (p.pop > 0) p.pop -= dt;
      if (p.dead > 0) { if ((p.dead -= dt) <= 0) plant(p, 0.9); return; }
      if (p.empty > 0) { if ((p.empty -= dt) <= 0) plant(p, 0.75); return; }
      const k = KINDS[p.kind];
      if (p.sulk > 0) p.sulk -= dt;
      p.water = Math.max(0, p.water - rate * k.thirst * s);
      if (k.thirst) p.low = Math.min(p.low, p.water);
      const happy = k.thirst ? p.water > 0.14 : p.sulk <= 0;
      if (happy && !p.ripe && !p.peck) {
        p.grown += (s / k.grow) * (p.water > 0.34 || !k.thirst ? 1 : 0.6);
        if (p.grown >= 1) { p.grown = 1; p.ripe = true; p.pop = 300; }
      }
      if (k.thirst && p.water < 0.14) {
        worst = true;
        if (!p.warned) { p.warned = true; popup("THIRSTY!", p.x, p.y - 26, "#7cc6ff"); }
      }
      if (k.thirst && p.water <= 0) lose(p, "DROOPED!");
    });
    if (worst && (alarmT -= dt) <= 0) { alarmT = 1400; SFX.alarm(); }
  }

  /* ---------- You ---------- */
  const near = (p) => { const dx = (p.x - you.x) / REACH_X, dy = (p.y - you.y) / REACH_Y; return dx * dx + dy * dy < 1; };
  const solid = (x, y) => BEDS.some((b) => x > b.x - 5 && x < b.x + b.w + 5 && y > b.y - 1 && y < b.y + b.h + 5);
  function wish() {
    let x = keys.r - keys.l, y = keys.d - keys.u;
    if (drag.on) { x += drag.x; y += drag.y; }
    const d = Math.hypot(x, y);
    return d > 1 ? { x: x / d, y: y / d } : { x, y };
  }
  function pickTarget() {
    let bestS = Infinity, t = null;
    plots.forEach((p) => {
      if (!alive(p) || !near(p)) return;
      const dx = p.x - you.x, dy = p.y - you.y, d = Math.hypot(dx, dy) || 1;
      const s = d - ((dx * you.dx + dy * you.dy) / d) * 9 + (p.kind === "nopal" ? 40 : p.ripe ? 6 : p.water * 12);
      if (s < bestS) { bestS = s; t = p; }
    });
    return t;
  }
  function updateYou(dt) {
    const s = dt / 1000, w = wish();
    const atTap = Math.abs(you.x - TAP.x) < 22 && you.y < TAP.y + 14;
    const moving = Math.hypot(w.x, w.y) > 0.1;
    const pouring = keys.pour && you.can > 0 && target;
    you.dash = Boolean(keys.dash && moving && !pouring);
    const top = 92 * lerp(1.06, 0.84, you.can / FULL) * (you.dash ? 1.6 : 1) * (pouring ? 0.4 : 1);
    const k = Math.min(1, s * 14);
    you.vx += (w.x * top - you.vx) * k;
    you.vy += (w.y * top * 0.9 - you.vy) * k;
    const nx = clamp(you.x + you.vx * s, BOX.l, BOX.r), ny = clamp(you.y + you.vy * s, BOX.t, BOX.b);
    if (!solid(nx, you.y)) you.x = nx; else you.vx = 0;
    if (!solid(you.x, ny)) you.y = ny; else you.vy = 0;
    if (moving) {
      you.dx = w.x; you.dy = w.y;
      if (Math.abs(w.x) > 0.2) you.face = Math.sign(w.x);
      you.up = w.y < -0.5 && Math.abs(w.x) < 0.5;
    }
    you.walk = moving ? you.walk + dt * (you.dash ? 1.5 : 1) : 0;

    // Dashing sloshes
    if (you.dash && you.can > 0) {
      const spill = Math.min(you.can, 0.95 * s);
      you.can -= spill;
      stats.spilled += spill;
      if ((sloshT -= dt) <= 0) { sloshT = 150; SFX.slosh(); for (let i = 0; i < 3; i++) bits.push({ x: you.x + you.face * 12, y: you.y - 12, vx: rand(-0.05, 0.05) - you.face * 0.04, vy: rand(-0.12, -0.04), life: 0, max: 500, color: pick(["#7cc6ff", "#4a9cf0", "#d6f0ff"]), size: 2, g: 0.0006 }); }
    }
    // Fill up at the faucet
    if (atTap && you.can < FULL) {
      you.can = Math.min(FULL, you.can + (FULL / 1.5) * s);
      if ((fillT -= dt) <= 0) { fillT = 110; SFX.fill(you.can / FULL); bits.push({ x: TAP.x + rand(-2, 2), y: TAP.y - 14, vx: 0, vy: 0.05, life: 0, max: 220, color: "#7cc6ff", size: 2, g: 0.0004 }); }
      if (you.can >= FULL) { SFX.full(); popup("FULL!", you.x, you.y - 42, "#7cc6ff"); }
    }
    target = pickTarget();
    // Harvest whatever's ripe
    plots.forEach((p) => { if (alive(p) && p.ripe && near(p)) harvest(p); });
    if (target && (!alive(target) || target.ripe)) target = pickTarget();
    // Pour
    you.pour = 0;
    if (you.dry > 0) you.dry -= dt;
    if (keys.pour && target && you.can > 0) {
      const p = target;
      const give = Math.min(you.can, 1.15 * s);
      you.pour = 1;
      you.can -= give;
      if (Math.abs(p.x - you.x) > 4) you.face = Math.sign(p.x - you.x);
      if ((pourT -= dt) <= 0) { pourT = 90; SFX.pour(); }
      for (let i = 0; i < 2; i++) if (Math.random() < 0.6) drops.push({ x0: you.x + you.face * 20, y0: you.y - 18, x1: p.x + rand(-7, 7), y1: p.y - rand(0, 6), t: 0 });
      if (p.kind === "nopal") {
        if (p.sulk <= 0) { p.sulk = 3500; p.low = 0; p.grown = Math.max(0, p.grown - 0.25); stats.pouts++; SFX.pout(); popup("NO THANKS!", p.x, p.y - 28, "#b8ff7a"); }
        else p.sulk = 3500;
      } else {
        if (p.warned && p.water > 0.3) { p.warned = false; stats.saved++; score += 20; SFX.saved(); popup("SAVED! +20", p.x, p.y - 28, "#7cc6ff"); }
        if (p.water >= 1 && you.dry <= 0) { you.dry = 700; SFX.glug(); popup("SOGGY", p.x, p.y - 26, "#c9b8f2"); }
        p.water = Math.min(1, p.water + give);
      }
      if (you.can <= 0) { you.can = 0; SFX.empty(); popup("EMPTY! Faucet!", you.x, you.y - 44, "#ff8c9a"); }
    } else if (keys.pour && you.can <= 0 && you.dry <= 0) { you.dry = 900; SFX.empty(); popup("EMPTY!", you.x, you.y - 44, "#ff8c9a"); }
  }

  /* ---------- Chickens, weather, presents ---------- */
  function updateHens(dt) {
    const s = dt / 1000;
    if ((henT -= dt) <= 0 && timeLeft > 7000 && hens.length < (day > 5 ? 2 : 1)) {
      henT = lerp(13000, 7000, hard()) * rand(0.85, 1.2);
      const menu_ = plots.filter((p) => alive(p) && p.kind !== "nopal" && !p.peck);
      if (menu_.length) {
        const p = pick(menu_), side = p.x < 160 ? -1 : 1;
        hens.push({ who: hens.length && hens[0].who === "riot" ? "beyonce" : pick(["riot", "beyonce"]), p, side, x: side < 0 ? -18 : W + 18, y: p.y + 24, t: 0, mode: "walk", eat: 0 });
        SFX.bawk();
      }
    }
    for (let i = hens.length - 1; i >= 0; i--) {
      const h = hens[i];
      h.t += dt;
      const toYou = Math.hypot(h.x - you.x, (h.y - you.y) * 0.9);
      if (h.mode !== "flee" && toYou < (h.mode === "eat" ? 26 : 22)) {
        h.mode = "flee";
        h.p.peck = 0;
        stats.shooed++;
        score += 30;
        SFX.bawk();
        popup("SHOO! +30", h.x, h.y - 32, "#ffd23f");
        burst(h.x, h.y - 12, 8, ["#f9ead0", "#cda16a", "#ffffff"], 0.1);
      }
      if (h.mode === "walk") {
        const dx = h.p.x - h.x;
        if (!alive(h.p)) h.mode = "flee";
        else if (Math.abs(dx) > 2) h.x += Math.sign(dx) * lerp(40, 58, hard()) * s;
        else if ((h.y -= 60 * s) <= h.p.y + 4) { h.mode = "eat"; h.y = h.p.y + 4; h.p.peck = 1; }
      } else if (h.mode === "eat") {
        if (!alive(h.p)) { h.mode = "flee"; continue; }
        h.eat += dt;
        h.p.peck = 1;
        if (Math.floor(h.eat / 450) !== Math.floor((h.eat - dt) / 450)) burst(h.p.x, h.p.y - 6, 2, ["#7fd06a", "#6b4a30"], 0.06);
        if (h.eat > lerp(6500, 4200, hard())) { lose(h.p, "SNACKED!"); h.mode = "flee"; }
      } else {
        h.x += h.side * 190 * s;
        h.y -= 34 * s;
        if (h.x < -30 || h.x > W + 30) { h.p.peck = 0; hens.splice(i, 1); }
      }
    }
  }
  function updateSky(dt) {
    const s = dt / 1000;
    if (mulchT > 0) mulchT -= dt;
    if (heatWarn > 0 && (heatWarn -= dt) <= 0) { heatT = 7000; SFX.wind(); }
    if (heatT > 0) {
      heatT -= dt;
      if (!reduceMotion && Math.random() < 0.5) bits.push({ x: -4, y: rand(60, H), vx: rand(0.35, 0.55), vy: 0, life: 0, max: 900, color: pick(["#ffe0a8", "#f2c98a", "#8fbf5a"]), size: pick([1, 2]), g: 0 });
    }
    if (cloud) {
      cloud.x += 26 * s;
      plots.forEach((p) => {
        if (!alive(p) || Math.abs(p.x - cloud.x) > 30) return;
        if (p.kind === "nopal") return;             // a drizzle is fine by the cactus
        if (p.warned && p.water > 0.3) p.warned = false;
        p.water = Math.min(1, p.water + 0.22 * s);
      });
      if (Math.random() < 0.6) { const x = cloud.x + rand(-28, 28), y = rand(86, 214); drops.push({ x0: x, y0: y - 30, x1: x, y1: y, t: 0, rain: true }); }
      if (cloud.x > W + 44) cloud = null;
    }
    if ((skyT -= dt) <= 0 && timeLeft > 12000) {
      skyT = 18000 * rand(0.9, 1.2);
      if (day >= 3 && Math.random() < 0.55) { heatWarn = 2200; SFX.alarm(); }
      else { cloud = { x: -44 }; popup("A LITTLE RAIN!", 60, 70, "#d6f0ff"); }
    }
    // Presents on the path
    if (!item && (itemT -= dt) <= 0 && timeLeft > 6000) {
      itemT = 13000;
      const kind = hearts < HEARTS && Math.random() < 0.45 ? "worm" : pick(["mulch", "bee"]);
      const at = pick([{ x: 160, y: 150 }, { x: 60, y: 126 }, { x: 262, y: 126 }, { x: 100, y: 176 }, { x: 226, y: 176 }, { x: 160, y: 224 }].filter((q) => Math.hypot(q.x - you.x, q.y - you.y) > 50));
      item = { kind, x: at.x, y: at.y, t: 0 };
    }
    if (item) {
      item.t += dt;
      if (Math.hypot(item.x - you.x, item.y - you.y) < 16) {
        SFX.item();
        burst(item.x, item.y - 8, 12, ["#ffd23f", "#ffffff", "#ff8cc6"], 0.1);
        score += 25;
        if (item.kind === "mulch") { mulchT = 9000; popup("MULCH! Less thirsty", you.x, you.y - 44, "#e8c9a0"); }
        else if (item.kind === "bee") { plots.forEach((p) => { if (alive(p) && !p.ripe) p.grown = Math.min(1, p.grown + 0.22); if (alive(p) && p.grown >= 1 && !p.ripe) { p.ripe = true; p.pop = 300; } }); popup("POLLINATED!", you.x, you.y - 44, "#ffd23f"); }
        else { hearts = Math.min(HEARTS, hearts + 1); heartT = 900; popup("WALLACE FIXED IT!", you.x, you.y - 44, "#ff9eb5"); }
        item = null;
      } else if (item.t > 9000) item = null;
    }
  }

  function endDay() {
    const won = picked >= goal, spare = plots.filter(alive).length;
    result = { won, bonus: won ? 100 + day * 50 : 0, picked, left: spare * 5 };
    score += result.bonus + result.left;
    SFX.win();
    setState("day");
  }
  function endGame() {
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.pouts >= 3) quip = "The cactus would like to speak to a manager.";
    else if (stats.spilled > 14) quip = "The path is very well watered.";
    else if (stats.shooed >= 8) quip = "Riot and Beyonce say it was their lettuce first.";
    else quip = pick(["Wallace says they make lovely compost.", "Plants forgive. Eventually.", "Next time: more water, less wandering.", "The weeds are doing great, though."]);
    SFX.end();
    setState("over");
    if (score > 0 && window.YvyScores) {
      setTimeout(() => {
        if (state === "over") YvyScores.show({ game: "watering-can-dash", score, onPlayAgain: startGame, onClose: () => canvas.focus({ preventScroll: true }) });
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
    if (state === "ready" && stateT > 1500) { setState("play"); SFX.go(); }
    if (state === "play") {
      timeLeft -= dt;
      if (chainT > 0 && (chainT -= dt) <= 0) chain = 0;
      updateYou(dt);
      updatePlots(dt);
      updateHens(dt);
      updateSky(dt);
      if (hearts <= 0) endGame();
      else if (timeLeft <= 0) { timeLeft = 0; endDay(); }
    }
    if (state === "day" && stateT > 3000) { day++; startDay(); }
    if (state === "over" && stateT > 700 && overMenu.hidden) {
      overMenu.hidden = false;
      document.getElementById("again").focus({ preventScroll: true });
    }
    if (heartT > 0) heartT -= dt;
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      if ((d.t += dt) > 260) { if (bits.length < 90) bits.push({ x: d.x1, y: d.y1, vx: rand(-0.03, 0.03), vy: -0.05, life: 0, max: 220, color: "#d6f0ff", size: 1, g: 0.0005 }); drops.splice(i, 1); }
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
  // The garden never changes, so it's painted once and stamped each frame
  const GARDEN = (() => {
    const c = document.createElement("canvas");
    c.width = W * K;
    c.height = H * K;
    const g = c.getContext("2d");
    g.setTransform(K, 0, 0, K, 0, 0);
    const r = (x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
    const oval = (cx, cy, rx, ry, color) => { g.fillStyle = color; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1); } };
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Sky and far trees
    r(0, 0, W, 44, "#a8dcf5"); r(0, 34, W, 10, "#c9ecf7");
    [[0, 34, 26], [40, 36, 22], [84, 35, 24], [236, 35, 24], [276, 36, 22], [316, 34, 26]].forEach(([x, y, s]) => { oval(x, y, s, 14, "#8fcf92"); oval(x - 4, y - 4, s * 0.6, 8, "#a8dea0"); });
    // Painted fence: every board a different pastel
    const PAINT = ["#ffc2dd", "#ffe39a", "#b9e6c9", "#c9b8f2", "#a8dcf5", "#ffd0a8"];
    for (let x = 0, i = 0; x < W; x += 12, i++) { const col = PAINT[i % 6]; r(x, 40, 11, 24, col); r(x + 1, 38, 9, 2, col); r(x + 3, 36, 5, 2, col); r(x, 40, 2, 24, "rgba(255,255,255,.35)"); r(x + 10, 38, 1, 26, "rgba(43,26,82,.16)"); }
    r(0, 46, W, 2, "rgba(43,26,82,.14)"); r(0, 57, W, 2, "rgba(43,26,82,.14)");
    [[17, 50, "#ff5a8a"], [53, 52, "#7d5ad4"], [89, 50, "#ff8a1e"], [113, 52, "#ff5a8a"], [209, 51, "#4a9cf0"], [245, 52, "#ff5a8a"], [293, 50, "#7d5ad4"]].forEach(([x, y, col]) => { r(x - 2, y, 5, 1, col); r(x, y - 2, 1, 5, col); r(x - 1, y - 1, 3, 3, col); r(x, y, 1, 1, "#ffd23f"); });
    // Grass, then wood chip paths
    r(0, 62, W, H - 62, "#8ccf6a");
    for (let i = 0; i < 420; i++) { const x = Math.floor(rnd() * W), y = 63 + Math.floor(rnd() * (H - 64)); r(x, y, 1, 2, i % 2 ? "#79bd5a" : "#a3de80"); }
    g.fillStyle = "#d9b98a";
    const path = (x, y, w, h) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 8) : g.rect(x, y, w, h); g.fill(); };
    path(8, 66, 304, 152); path(80, 200, 160, 36);
    for (let i = 0; i < 900; i++) { const x = 10 + Math.floor(rnd() * 300), y = 68 + Math.floor(rnd() * 166); if (y > 215 && (x < 84 || x > 234)) continue; r(x, y, 2 + (i % 2), 1, ["#c9a274", "#e8cda2", "#b98f60"][i % 3]); }
    // Flowers in the grass
    [[20, 226, "#ff8cc6"], [40, 232, "#ffd23f"], [62, 224, "#ffffff"], [70, 236, "#ff8cc6"], [252, 226, "#ffffff"], [270, 234, "#ffd23f"], [288, 224, "#ff8cc6"], [308, 232, "#c9b8f2"]].forEach(([x, y, col]) => { r(x - 1, y, 3, 1, col); r(x, y - 1, 1, 3, col); r(x, y, 1, 1, "#ff8a1e"); r(x, y + 2, 1, 2, "#4fa64a"); });
    // Tool shed (left) and rain chain of pots (right)
    r(14, 33, 46, 31, "#c96a5a"); for (let y = 36; y < 64; y += 6) r(14, y, 46, 1, "#a8503f"); g.fillStyle = "#7d5ad4"; g.beginPath(); g.moveTo(8, 35); g.lineTo(37, 23); g.lineTo(66, 35); g.fill(); g.fillStyle = "#9a7ce6"; g.beginPath(); g.moveTo(16, 33); g.lineTo(37, 24); g.lineTo(43, 27); g.lineTo(26, 34); g.fill();
    r(28, 38, 18, 26, "#8a4a3a"); r(30, 40, 14, 24, "#e8b98a"); r(36, 40, 1, 24, "#c98f5e"); r(41, 52, 2, 2, "#ffd23f");
    [[262, "#e8805a"], [276, "#c9674a"], [290, "#e8805a"]].forEach(([x, col], i) => { r(x, 54, 11, 10, col); r(x - 1, 53, 13, 3, col); r(x - 1, 55, 13, 1, "rgba(43,26,82,.2)"); oval(x + 5.5, 49 - (i === 1 ? 3 : 0), 5, 5, "#4fa64a"); oval(x + 4, 47 - (i === 1 ? 3 : 0), 2.4, 2.4, ["#ff8cc6", "#ffd23f", "#c9b8f2"][i]); });
    // The faucet: a post with a spigot, over a stone basin
    r(154, 34, 12, 34, "#8f8aa8"); r(154, 34, 3, 34, "#b9b4cc"); r(152, 32, 16, 4, "#a8a3c0"); r(156, 44, 8, 6, "#e8c24a"); r(150, 46, 8, 3, "#e8c24a"); r(149, 48, 4, 5, "#c99a2e"); r(158, 38, 4, 6, "#c9284e"); r(155, 37, 10, 3, "#ff5a6e");
    oval(160, 69, 24, 6, "#8f8aa8"); oval(160, 68, 22, 5, "#b9b4cc"); oval(160, 68, 18, 3.6, "#4a9cf0"); r(150, 67, 8, 1, "#d6f0ff"); r(164, 69, 6, 1, "#d6f0ff");
    // Raised beds
    BEDS.forEach((b, i) => {
      r(b.x - 2, b.y + b.h + 1, b.w + 6, 3, "rgba(43,26,82,.22)");
      r(b.x, b.y, b.w, b.h, "#8f5f38"); r(b.x, b.y, b.w, 2, "#c98f5e"); r(b.x, b.y, 3, 20, "#c98f5e"); r(b.x + b.w - 3, b.y, 3, 20, "#a8714a");
      r(b.x + 3, b.y + 2, b.w - 6, 17, "#5f4030");
      for (let n = 0; n < b.w; n++) r(b.x + 4 + Math.floor(rnd() * (b.w - 8)), b.y + 3 + Math.floor(rnd() * 15), 2, 1, n % 2 ? "#6f4d3a" : "#523527");
      r(b.x, b.y + 19, b.w, 7, "#b57f4e"); r(b.x, b.y + 19, b.w, 1, "#d9a670"); r(b.x, b.y + 25, b.w, 1, "#8f5f38");
      for (let x = b.x + 14; x < b.x + b.w - 6; x += 24) r(x, b.y + 22, 9, 1, "#a06c3e");
      r(b.x, b.y + 18, 4, 8, "#8f5f38"); r(b.x + b.w - 4, b.y + 18, 4, 8, "#8f5f38");
    });
    r(0, 62, W, 3, "rgba(43,26,82,.16)");
    return c;
  })();

  function drawSoil(p) {
    // Wet soil is dark, thirsty soil goes pale
    const dry = p.kind === "nopal" ? 0.75 : 1 - clamp(p.water, 0, 1);
    ctx.fillStyle = p.empty || p.dead ? "#5f4030" : `rgb(${Math.round(lerp(58, 150, dry))},${Math.round(lerp(36, 112, dry))},${Math.round(lerp(30, 78, dry))})`;
    ctx.fillRect(p.x - 13, p.y - 4, 26, 9);
    ctx.fillRect(p.x - 11, p.y - 6, 22, 12);
    if (dry > 0.7 && !p.empty && !p.dead) { ctx.fillStyle = "#8a6a4c"; ctx.fillRect(p.x - 8, p.y - 1, 5, 1); ctx.fillRect(p.x + 3, p.y + 2, 5, 1); ctx.fillRect(p.x - 4, p.y, 1, 3); }
  }
  function drawPlant(p, now) {
    if (p.empty > 0) { ctx.fillStyle = "#e8c9a0"; ctx.fillRect(p.x - 1, p.y - 2, 3, 2); return; }
    const w = p.dead > 0 ? 3 : wiltOf(p);
    const img = SPR[p.kind][p.dead > 0 ? Math.max(1, stageOf(p)) : stageOf(p)][w];
    let x = p.x - 13, y = p.y - 24;
    if (p.peck && !reduceMotion) x += Math.round(Math.sin(now / 50));
    else if (w === 2 && !reduceMotion) x += Math.round(Math.sin(now / 60) * 0.7);
    const bob = p.ripe && !reduceMotion ? Math.abs(Math.round(Math.sin(now / 220 + p.x) * 2)) : 0;
    const grow = p.pop > 0 && !reduceMotion ? 1 + Math.sin((p.pop / 300) * Math.PI) * 0.25 : 1;
    ctx.save();
    ctx.translate(x + 13, y + 26 - bob);
    ctx.scale(1, grow);
    ctx.drawImage(img, -13, -26);
    ctx.restore();
    if (p.ripe && p.dead <= 0) sparkles(p.x, p.y - 12, 15, now + p.x * 50, "#fff6c2");
  }
  function drawGauge(p, now) {
    if (!alive(p)) return;
    if (p.kind === "nopal") return;
    const w = wiltOf(p), x = p.x - 10, y = p.y + 8;
    bar(x, y, 20, 2, p.water, w === 0 ? "#4ab0ff" : w === 1 ? "#ffd23f" : reduceMotion || Math.floor(now / 140) % 2 ? "#ff5a6e" : "#fff", "#4a3a72");
    if (w === 2) { const b = reduceMotion ? 0 : Math.abs(Math.round(Math.sin(now / 120) * 3)); centered(IMG.drop, p.x, p.y - 30 - b, 1); }
  }
  function drawYou(now) {
    const step = you.walk > 0 ? 1 + (Math.floor(you.walk / 110) % 2) : 0;
    const img = YVY[you.up && !you.pour ? 1 : 0][reduceMotion && step ? 1 : step];
    const hop = step === 1 && !reduceMotion ? 1 : 0;
    shadow(you.x, you.y, 9, 0.3);
    if (you.dash && !reduceMotion) { ctx.fillStyle = "rgba(255,255,255,.7)"; for (let i = 0; i < 3; i++) ctx.fillRect(Math.round(you.x - you.dx * (16 + i * 4) - 3), Math.round(you.y - 26 + i * 9 - you.dy * 10), 7, 1); }
    ctx.save();
    ctx.translate(Math.round(you.x), Math.round(you.y) - hop);
    ctx.scale(you.face, 1);
    const canImg = CAN[you.pour ? 1 : 0];
    if (you.up && !you.pour) ctx.drawImage(canImg, 3, -21);
    ctx.drawImage(img, -15, -40);
    if (!(you.up && !you.pour)) ctx.drawImage(canImg, you.pour ? 6 : 5, you.pour ? -24 : -20);
    ctx.restore();
    // How full the can is
    const k = you.can / FULL, low = k < 0.2;
    bar(you.x - 11, you.y - 48, 22, 3, k, low ? (reduceMotion || Math.floor(now / 160) % 2 ? "#ff5a6e" : "#ffd23f") : "#4ab0ff", "#e9f3fb");
  }
  function drawHen(h, now) {
    const flap = h.mode === "flee" && !reduceMotion;
    const peck = h.mode === "eat" && !reduceMotion && Math.floor(h.eat / 225) % 2;
    const img = flap ? (Math.floor(now / 70) % 2 ? HEN[h.who].up : HEN[h.who].down) : HEN[h.who].sit;
    const faceRight = h.mode === "flee" ? h.side > 0 : h.mode === "walk" ? h.p.x > h.x : false;
    shadow(h.x, h.y + 1, 10, 0.3);
    sprite(img, h.x - 18, h.y - 34 + (peck ? 3 : h.mode === "walk" && !reduceMotion ? -(Math.floor(now / 110) % 2) : 0), 1, faceRight);
  }

  function drawScene(now) {
    ctx.drawImage(GARDEN, 0, 0, W, H);
    plots.forEach(drawSoil);
    if (target && state === "play") {
      // Corners around the plant you'd water
      const c = target.kind === "nopal" ? "#ff5a6e" : "#ffffff", x = target.x - 15, y = target.y - 8;
      ctx.fillStyle = c;
      [[0, 0, 5, 1], [0, 0, 1, 4], [25, 0, 5, 1], [29, 0, 1, 4], [0, 15, 5, 1], [0, 12, 1, 4], [25, 15, 5, 1], [29, 12, 1, 4]].forEach(([a, b, w, h]) => ctx.fillRect(x + a, y + b, w, h));
    }
    const things = plots.map((p) => [p.y, () => drawPlant(p, now)]);
    things.push([you.y, () => drawYou(now)]);
    hens.forEach((h) => things.push([h.mode === "flee" ? 999 : h.y + 1, () => drawHen(h, now)]));
    if (item) things.push([item.y, () => {
      if (item.t > 7200 && !reduceMotion && Math.floor(item.t / 120) % 2) return;
      const img = item.kind === "bee" ? IMG.bee[reduceMotion ? 0 : Math.floor(now / 70) % 2] : IMG[item.kind];
      const b = reduceMotion ? 0 : Math.round(Math.sin(now / 180) * 2);
      shadow(item.x, item.y + 1, 9, 0.3);
      centered(img, item.x, item.y - 10 + b);
      sparkles(item.x, item.y - 9, 17, now);
    }]);
    things.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    plots.forEach((p) => drawGauge(p, now));
    ctx.fillStyle = "#4ab0ff";
    drops.forEach((d) => {
      const k = d.t / 260, x = lerp(d.x0, d.x1, k), y = lerp(d.y0, d.y1, k) - (d.rain ? 0 : Math.sin(k * Math.PI) * 5);
      ctx.fillStyle = d.rain ? "#9fd4ff" : k < 0.5 ? "#7cc6ff" : "#4ab0ff";
      ctx.fillRect(Math.round(x), Math.round(y), d.rain ? 1 : 2, d.rain ? 4 : 2);
    });
    if (cloud) { ctx.fillStyle = "rgba(43, 26, 82, .1)"; ctx.beginPath(); ctx.ellipse(Math.round(cloud.x), 148, 33, 76, 0, 0, Math.PI * 2); ctx.fill(); centered(IMG.cloud, cloud.x, 56 + (reduceMotion ? 0 : Math.round(Math.sin(now / 400) * 2))); }
    if (!reduceMotion) [[0, 0], [1, 2600]].forEach(([i, off]) => { const t = (now + off) / 1000, x = 160 + Math.sin(t * 0.5 + i * 3) * 130, y = 130 + Math.sin(t * 0.9 + i) * 60; centered(IMG.fly[Math.floor(now / 140) % 2], x, y); });
    // The light goes golden, then rosy, as the day ends
    const k = 1 - timeLeft / DAY_MS;
    if (k > 0.55) { ctx.fillStyle = `rgba(255, 120, 90, ${(0.24 * (k - 0.55)) / 0.45})`; ctx.fillRect(0, 22, W, H - 22); }
    if (heatT > 0) { ctx.fillStyle = "rgba(255, 150, 40, .16)"; ctx.fillRect(0, 22, W, H - 22); }
    if (heatWarn > 0 && (reduceMotion || Math.floor(now / 160) % 2)) text("HOT WIND COMING!", W / 2, 34, { size: 8, color: "#ffd23f" });
    else if (heatT > 0) text("HOT WIND: EXTRA THIRSTY", W / 2, 34, { size: 6, color: "#ffd23f" });
    else if (mulchT > 0) text("MULCHED", W / 2, 34, { size: 6, color: "#e8c9a0" });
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
    text(String(score), 6, 10, { align: "left", size: 8, color: "#fff", outline: false });
    // Sun crossing the sky
    const k = 1 - timeLeft / DAY_MS;
    bar(96, 13, 92, 3, k, "#ffa31a", "#7cc6ff");
    ctx.fillStyle = "#ffd23f";
    const sx = Math.round(96 + 92 * k);
    ctx.fillRect(sx - 3, 12, 7, 5); ctx.fillRect(sx - 2, 11, 5, 7);
    text(`${DAYS[(day - 1) % 7].slice(0, 3).toUpperCase()} ${day}`, 142, 6, { size: 5, outline: false, color: "#fff8e4" });
    centered(SPR.radish[3][0], 203, 11, 0.6);
    text(`${picked}/${goal}`, 230, 10, { size: 7, outline: false, color: picked >= goal ? "#7dff9d" : "#ffd23f" });
    for (let i = 0; i < HEARTS; i++) { const hot = heartT > 0 && !reduceMotion && Math.floor(now / 90) % 2; centered(i < hearts ? IMG.flower : IMG.gone, 270 + i * 18, 10 + (hot ? -1 : 0)); }
  }

  function drawTitle(now) {
    panel(14, 28, 292, 206);
    text("Watering Can Dash", W / 2, 52, { font: "logo", size: 34, color: "#4ab0ff", outline: INK, ow: 5 });
    text("Water them before they droop!", W / 2, 76, { size: 7, color: "#d4377f", outline: false });
    const rows = [
      [CAN[0], "STAND BY A PLANT AND POUR", 0.75],
      [IMG.drop, "REFILL AT THE FAUCET", 1.4],
      [SPR.tomato[3][0], "RIPE? WALK BY TO PICK IT", 0.62],
      [SPR.nopal[3][0], "DON'T WATER THE CACTUS", 0.62],
      [HEN.riot.sit, "SHOO THE SNACKERS", 0.5],
    ];
    rows.forEach(([img, label, s], i) => { const y = 95 + i * 18; centered(img, 42, y, s); text(label, 62, y, { size: 7, align: "left", color: INK, outline: false }); });
    text("DASH is fast, but it spills!", W / 2 - 6, 187, { size: 6, color: "#2f8f4e", outline: false });
    if (best) text(`BEST ${best}`, 296, 40, { size: 5, align: "right", color: "#7d5ad4", outline: false });
    const step = reduceMotion ? 0 : 1 + (Math.floor(now / 160) % 2);
    sprite(YVY[0][step], 254, 108, 1.5); sprite(CAN[0], 276, 138, 1.5);
  }

  function drawDay() {
    ctx.fillStyle = "rgba(43, 26, 82, .5)";
    ctx.fillRect(0, 22, W, H - 22);
    text(result.won ? "Garden goal!" : "Sunset!", W / 2, 78, { font: "logo", size: 38, color: "#ffd23f", outline: INK, ow: 6 });
    text(`PICKED ${result.picked} OF ${goal}`, W / 2, 112, { size: 9, color: "#fff" });
    if (result.bonus) text(`GOAL BONUS +${result.bonus}`, W / 2, 132, { size: 8, color: "#7dff9d" });
    else text("No goal bonus today", W / 2, 132, { size: 6, color: "#c9b8f2" });
    text(`HAPPY PLANTS +${result.left}`, W / 2, 150, { size: 8, color: "#7cc6ff" });
    const next = day + 1, hint = next === 2 ? "Tomorrow: more plants" : next === 3 ? "Tomorrow: cactus and hot wind" : "Tomorrow: even thirstier";
    text(hint, W / 2, 172, { size: 6, color: "#ffc2dd" });
  }

  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("Garden's closed!", W / 2, 58, { font: "logo", size: 32, color: "#ffa31a", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`DAY ${day}   PICKED ${stats.picked}`, W / 2, 117, { size: 7, color: INK, outline: false });
    text(`SAVED ${stats.saved}   SHOOED ${stats.shooed}`, W / 2, 130, { size: 7, color: INK, outline: false });
    text(quip, W / 2, 146, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 161, { size: 7, color: "#ff5a3c", outline: false });
    sprite(YVY[0][0], 44, 172); sprite(CAN[0], 60, 192); sprite(HEN.riot.wow, 238, 178); sprite(SPR.lettuce[3][2], 220, 186);
  }

  function draw(now) {
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "title") { ctx.drawImage(GARDEN, 0, 0, W, H); drawTitle(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawScene(now);
    drawFx();
    drawHud(now);
    if (state === "ready") {
      text(stateT < 1050 ? DAYS[(day - 1) % 7] : "GO!", W / 2, 110, { font: "logo", size: 42, color: "#ffd23f", outline: INK, ow: 6 });
      if (stateT < 1050) text(`GOAL: PICK ${goal}`, W / 2, 142, { size: 8 });
    } else if (state === "day") drawDay();
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    Object.keys(keys).forEach((k) => { keys[k] = 0; });
    endDrag();
    padPour.classList.remove("is-down");
    padDash.classList.remove("is-down");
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

  // Touch: a little joystick at the bottom left, and anywhere in the garden works as one too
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
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (!playing()) { primary(); return; }
    if (dragId === null) startDrag(e, e.clientX, e.clientY, canvas);
  });
  [[padPour, "pour"], [padDash, "dash"]].forEach(([el, k]) => {
    el.addEventListener("pointerdown", (e) => { e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } el.classList.add("is-down"); keys[k] = 1; });
    ["pointerup", "pointercancel"].forEach((t) => el.addEventListener(t, () => { el.classList.remove("is-down"); keys[k] = 0; }));
  });
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { a: "l", d: "r", w: "u", s: "d", arrowleft: "l", arrowright: "r", arrowup: "u", arrowdown: "d", " ": "pour", x: "dash", shift: "dash" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen()) return; // typing initials
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) keys[MOVES[key]] = 1;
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
