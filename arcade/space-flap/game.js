/*
 * 🚀 Riot's Space Flap: a YvyGrounds arcade game.
 * Riot (the Buff Laced Polish with the pom-pom over her eyes) flaps through
 * outer space with a rainbow behind her, past the garden planets. Steer up and
 * down, gobble mealworms, corn and passion fruit, and dodge the space rocks.
 * The farther she flies, the wilder the garden gets: every zone brings
 * something new (crumbling compost clods, rotten tomatoes to pluck, slippery
 * sprinkler mist, snack-stealing squirrels, prickly thistles, dust baths,
 * flowerpot saucers), plus power-ups and power-downs. Snacks build a
 * multiplier with no top; bumps cut it in half. And yes, Beyonce followed
 * her all the way up here.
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
  const padPluck = document.getElementById("padPluck");
  const startBtn = document.getElementById("start");
  const sideMenu = document.getElementById("sideMenu");
  const achBtn = document.getElementById("achBtn");
  const wardBtn = document.getElementById("wardBtn");
  const overWard = document.getElementById("overWard");
  const stage = canvas.parentElement;
  const skipBtn = document.getElementById("skipIntro");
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
  /* ---------- Riot's wardrobe: outfits she earns with achievements ---------- */
  const HEAD_UP = 16;   // room above her 72 x 64 sprite for hats and antennae
  // Paint on Riot's own sprite grid (y can go up to -16 for hats)
  function gear(paint) {
    return pix(72, 64 + HEAD_UP, (p) => {
      const g = p.g;
      g.translate(0, HEAD_UP);
      p.poly = (pts, color) => {
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
        g.fillStyle = color;
        for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
          let inside = false;
          for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i], [xj, yj] = pts[j];
            if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
          }
          if (inside) g.fillRect(x, y, 1, 1);
        }
      };
      p.star = (cx, cy, R, color) => p.poly([...Array(10)].map((_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.45 : R; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; }), color);
      p.dome = (cx, cy, rx, ry, color) => {
        g.fillStyle = color;
        for (let y = Math.floor(cy - ry); y <= cy; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1); }
      };
      paint(p);
    });
  }
  const RB = ["#ff5a8a", "#ffa24a", "#ffe27c", "#7ed957", "#5cc8f2", "#9f7ae6"];
  // Each piece sits on Riot's head, face (over the pom-pom, where her eyes are), neck or back.
  // "under" is painted behind her, "over" in front.
  const GEAR = {
    starclip: { slot: "head", name: "Star Clip", over: ({ star, r }) => { star(58, 9, 7, "#c98a1a"); star(58, 9, 5.4, "#ffd23f"); r(56, 6, 2, 2, "#fff6c2"); } },
    beanie: { slot: "head", name: "Tomato Beanie", over: ({ dome, oval, r, tri, line }) => {
      dome(50, 6, 13.5, 11.5, "#9a1e26"); dome(50, 6, 12.5, 10.5, "#e0383e"); oval(44, -1, 3.4, 2, "#ff7a6a");
      r(36, 4, 29, 4, "#b8262c"); r(36, 4, 29, 1, "#ff6a5a");
      line(50, -4, 51, -9, 2, "#3f7a2a"); tri([[50, -5], [41, -8], [45, -2]], "#6cc04a"); tri([[51, -5], [60, -8], [56, -2]], "#6cc04a"); tri([[50, -5], [47, -11], [53, -10]], "#4f9a3a");
    } },
    flowers: { slot: "head", name: "Flower Crown", over: ({ oval, r }) => {
      const F = [[38, 12, "#ff8cc6"], [42, 4, "#fff6c2"], [49, 0, "#c9b8f2"], [56, 1, "#ff8cc6"], [61, 8, "#9fd8f2"]];
      F.forEach(([x, y], i) => { if (i) { const [px, py] = F[i - 1]; oval((x + px) / 2, (y + py) / 2 + 1, 2.6, 1.6, "#4f9a3a"); } });
      F.forEach(([x, y, c]) => { [[-2.2, 0], [2.2, 0], [0, -2.2], [0, 2.2]].forEach(([dx, dy]) => oval(x + dx, y + dy, 2.2, 2.2, c)); oval(x, y, 1.6, 1.6, "#ffb627"); r(x - 1, y - 1, 1, 1, "#fff6c2"); });
    } },
    antennae: { slot: "head", name: "Alien Antennae", over: ({ line, oval, r }) => {
      r(38, 4, 25, 3, "#2f7a2a"); r(38, 4, 25, 1, "#8ee04a");
      line(44, 4, 39, -9, 1, "#2f7a2a"); line(56, 4, 61, -9, 1, "#2f7a2a");
      [[39, -10], [61, -10]].forEach(([x, y]) => { oval(x, y, 3.6, 3.6, "#2f7a2a"); oval(x, y, 2.9, 2.9, "#8ee04a"); r(x - 2, y - 2, 2, 1, "#e8ffd0"); });
    } },
    helmet: { slot: "head", name: "Space Helmet", over: ({ g, oval, r }) => {
      oval(52, 15, 19.5, 19.5, "rgba(190, 228, 255, .26)");
      for (let a = 0; a < Math.PI * 2; a += 0.03) { g.fillStyle = "rgba(240, 250, 255, .9)"; g.fillRect(Math.round(52 + Math.cos(a) * 19), Math.round(15 + Math.sin(a) * 19), 1, 1); }
      for (let a = 3.5; a < 4.7; a += 0.03) { g.fillStyle = "#ffffff"; g.fillRect(Math.round(52 + Math.cos(a) * 15), Math.round(15 + Math.sin(a) * 15), 2, 1); }
      g.fillStyle = "rgba(255, 255, 255, .8)"; g.fillRect(62, 2, 2, 2);
      oval(48, 35, 11, 3.6, "#8a94aa"); oval(48, 34.5, 10, 2.8, "#dfe6f2"); r(39, 34, 2, 2, "#ff5a8a"); r(55, 34, 2, 2, "#5cc8f2");
    } },
    crown: { slot: "head", name: "Golden Crown", over: ({ poly, r, oval }) => {
      poly([[39, 5], [40, -7], [45, -1], [50, -10], [55, -1], [60, -7], [61, 5]], "#9a6a10");
      poly([[40, 4], [41, -5], [45, 1], [50, -8], [55, 1], [59, -5], [60, 4]], "#ffd23f");
      r(39, 1, 23, 4, "#e0a020"); r(39, 1, 23, 1, "#fff0a0");
      oval(44.5, 3, 1.5, 1.5, "#e8352e"); oval(50.5, 3, 1.7, 1.7, "#5cc8f2"); oval(56.5, 3, 1.5, 1.5, "#7ed957");
      [[40.5, -7], [50.5, -10], [60, -7]].forEach(([x, y]) => oval(x, y, 1.6, 1.6, "#fff6c2"));
    } },
    shades: { slot: "face", name: "Heart Shades", over: ({ oval, tri, line, r }) => {
      const heart = (x, y, s, c) => { oval(x - s * 0.5, y - s * 0.35, s * 0.62, s * 0.62, c); oval(x + s * 0.5, y - s * 0.35, s * 0.62, s * 0.62, c); tri([[x - s * 1.1, y - 0.15 * s], [x + s * 1.1, y - 0.15 * s], [x, y + s * 1.05]], c); };
      line(39, 20, 51, 21, 1, "#5a1a3a");
      heart(55, 21, 4.6, "#5a1a3a"); heart(55, 21, 3.4, "#ff4f9a"); r(53, 19, 2, 1, "#ffd6ec");
      line(59, 21, 61, 21, 1, "#5a1a3a"); heart(63.5, 21, 2.8, "#5a1a3a"); heart(63.5, 21, 1.8, "#ff4f9a");
    } },
    goggles: { slot: "face", name: "Star Goggles", over: ({ oval, line, r, star }) => {
      line(37, 17, 50, 20, 3, "#6a3a1a"); line(37, 17, 50, 20, 1, "#a8703a");
      oval(55, 21, 5.4, 5.4, "#9a6a10"); oval(55, 21, 4.2, 4.2, "#ffd23f"); oval(55, 21, 3.2, 3.2, "#5cc8f2"); star(55, 21, 2.4, "#e8f8ff");
      oval(62.5, 21, 2.8, 3.4, "#9a6a10"); oval(62.5, 21, 1.8, 2.4, "#5cc8f2");
    } },
    corn: { slot: "neck", name: "Corn Necklace", over: ({ oval, line }) => {
      const P = [[42, 31], [43.5, 34.5], [46, 37], [49, 38.5], [52.5, 38], [55.5, 36]];
      P.forEach(([x, y], i) => { if (i) line(P[i - 1][0], P[i - 1][1], x, y, 1, "#7a4a1a"); });
      P.forEach(([x, y]) => { oval(x, y, 2, 2.4, "#c98a1a"); oval(x, y - 0.4, 1.4, 1.7, "#ffd23f"); });
    } },
    scarf: { slot: "neck", name: "Rainbow Scarf", over: ({ line, r }) => {
      RB.forEach((c, i) => line(44, 31 + i, 22, 25 + i, 1, c));      // a tail, blowing back over her shoulders
      [22, 24, 26, 28, 30].forEach((y) => r(19, y, 3, 1, "#fff6c2"));
      RB.forEach((c, i) => line(40, 28 + i, 56, 31 + i, 1, c));      // the wrap
      RB.forEach((c, i) => line(46, 33 + i, 42, 41 + i, 1, c));      // the short end
    } },
    bowtie: { slot: "neck", name: "Bow Tie", over: ({ tri, oval, r }) => {
      tri([[52, 38], [45, 33], [45, 43]], "#a0206a"); tri([[52, 38], [59, 33], [59, 43]], "#a0206a");
      tri([[52, 38], [46, 34.5], [46, 41.5]], "#ff6ab8"); tri([[52, 38], [58, 34.5], [58, 41.5]], "#ff6ab8");
      oval(52, 38, 2.4, 2.4, "#a0206a"); oval(52, 38, 1.6, 1.6, "#ff9ad0");
      r(47, 36, 1, 1, "#ffd6ec"); r(56, 36, 1, 1, "#ffd6ec"); r(48, 40, 1, 1, "#ffd6ec"); r(56, 40, 1, 1, "#ffd6ec");
    } },
    cape: { slot: "back", name: "Star Cape",
      under: ({ poly, star }) => {
        poly([[48, 25], [36, 21], [12, 22], [0, 34], [0, 63], [22, 62], [40, 55]], "#2e1466");
        poly([[46, 26], [36, 23], [13, 24], [2, 35], [2, 61], [21, 60], [38, 54]], "#6a3ab8");
        star(8, 50, 3.4, "#ffe27c"); star(18, 57, 2.6, "#fff6c2"); star(5, 40, 2.4, "#fff6c2"); star(30, 56, 2.4, "#ffe27c");
      },
      over: ({ oval }) => { oval(46, 30, 2.6, 2.6, "#9a6a10"); oval(46, 30, 1.8, 1.8, "#ffd23f"); } },
    jetpack: { slot: "back", name: "Jetpack", flame: true, over: ({ oval, r, line }) => {
      oval(29, 15, 5.6, 3.6, "#5a6480"); r(23, 15, 12, 16, "#5a6480");
      oval(29, 15, 4.6, 2.8, "#e4eaf4"); r(24, 15, 10, 15, "#e4eaf4"); r(24, 20, 10, 3, "#ff5a8a"); r(25, 15, 2, 14, "#ffffff");
      r(19, 22, 5, 6, "#5a6480"); r(20, 23, 4, 4, "#aab4cc");
      line(34, 18, 42, 30, 1, "#5a6480");   // a strap
    } },
  };
  const SLOT_ORDER = ["back", "neck", "face", "head"];
  Object.values(GEAR).forEach((G) => { if (G.under) G.underC = gear(G.under); if (G.over) G.overC = gear(G.over); });
  // The achievements, and the outfit each one unlocks
  const ACH = [
    { id: "first", name: "First Flight", desc: "Finish your first flight", gear: "starclip", test: (t) => t.over },
    { id: "snacks", name: "Snack Attack", desc: "Eat 50 mealworms and corn in one flight", gear: "corn", test: (t) => t.worms + t.corn >= 50 },
    { id: "pluck", name: "Tomato Plucker", desc: "Pluck 10 rotten tomatoes in one flight", gear: "beanie", test: (t) => t.plucked >= 10 },
    { id: "mult", name: "Snack Streak", desc: "Reach a x10 snack multiplier", gear: "shades", test: (t) => t.topMult >= 10 },
    { id: "fruit", name: "Passion Picker", desc: "Eat 5 passion fruits in one flight", gear: "flowers", test: (t) => t.fruit >= 5 },
    { id: "smash", name: "Rainbow Wrecker", desc: "Smash 12 things as Rainbow Riot in one flight", gear: "scarf", test: (t) => t.smashed >= 12 },
    { id: "bey", name: "Bye, Beyonce!", desc: "Bounce Beyonce away as Rainbow Riot", gear: "cape", test: (t) => t.beyBonks >= 1 },
    { id: "beam", name: "Close Encounter", desc: "Get beamed up by a flowerpot saucer", gear: "antennae", test: (t) => t.beamed >= 1 },
    { id: "gold", name: "Golden Touch", desc: "Grab 3 golden pumpkins in one flight", gear: "jetpack", test: (t) => t.golds >= 3 },
    { id: "clean", name: "Untouchable", desc: "Fly 1,000 LY without losing a feather", gear: "goggles", test: (t) => t.clean >= 1000 },
    { id: "bow", name: "Big Score", desc: "Score 10,000 in one flight", gear: "bowtie", test: (t) => t.score >= 10000 },
    { id: "far", name: "Deep Space", desc: "Fly 2,000 LY in one flight", gear: "helmet", test: (t) => t.dist >= 2000 },
    { id: "cosmic", name: "Cosmic Gardener", desc: "Reach the Cosmic Garden", gear: "crown", test: (t) => t.zone >= ZONES.length - 1 },
  ];
  const BADGE_KEY = "yvy-spaceflap-badges", OUTFIT_KEY = "yvy-spaceflap-outfit", SEEN_KEY = "yvy-spaceflap-seen";
  const readJSON = (k, d) => { try { const v = JSON.parse(store.get(k)); return v && typeof v === "object" ? v : d; } catch (e) { return d; } };
  const SHOW_ALL = /[?&]outfits=all\b/.test(location.search);   // preview every outfit (nothing gets saved)
  const badges = new Set(readJSON(BADGE_KEY, []));
  const seen = new Set(readJSON(SEEN_KEY, []));
  let outfit = readJSON(OUTFIT_KEY, {});
  const unlocked = (id) => Boolean(GEAR[id]) && (SHOW_ALL || ACH.some((a) => a.gear === id && badges.has(a.id)));
  const wearing = () => SLOT_ORDER.filter((sl) => GEAR[outfit[sl]] && GEAR[outfit[sl]].slot === sl && unlocked(outfit[sl])).map((sl) => outfit[sl]);
  const hasNew = () => Object.keys(GEAR).some((id) => unlocked(id) && !seen.has(id));
  // Riot dressed up: one picture per wing pose and outfit, made the first time it's needed
  const dressed = new Map();
  function shade(c) {
    const o = document.createElement("canvas");
    o.width = c.width; o.height = c.height;
    const g = o.getContext("2d");
    g.drawImage(c, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#3c2c74"; g.fillRect(0, 0, o.width, o.height);
    return o;
  }
  function outfitImg(key, ids, dark) {
    const sig = key + "|" + ids.join(",") + (dark ? "|dark" : "");
    let c = dressed.get(sig);
    if (c) return c;
    c = document.createElement("canvas");
    c.width = 72; c.height = 64 + HEAD_UP;
    const g = c.getContext("2d");
    const lay = (id, side) => { const G = GEAR[id], L = G[side + "C"]; if (!L) return; if (dark && !G[side + "D"]) G[side + "D"] = shade(L); g.drawImage(dark ? G[side + "D"] : L, 0, 0); };
    ids.forEach((id) => lay(id, "under"));
    g.drawImage(RIOT[key], 0, HEAD_UP);
    ids.forEach((id) => lay(id, "over"));
    dressed.set(sig, c);
    return c;
  }
  // The jetpack's flame, on Riot's sprite grid
  function jetFlame(g, x, y, s, now) {
    const f = reduceMotion ? 1 : Math.floor(now / 50) % 3, n = 6 + f * 2;
    [[n, 5, "#ff5a8a"], [n - 2, 3, "#ffa24a"], [n - 4, 1, "#fff6c2"]].forEach(([len, h, c]) => { g.fillStyle = c; g.fillRect(x + (19 - len) * s, y + (25 - h / 2) * s, len * s, h * s); });
  }
  // Draw Riot (in her outfit) with the top left of her 72 x 64 sprite at x, y
  function riotAt(key, x, y, s, now, g) {
    g = g || ctx;
    const ids = wearing();
    if (!ids.length) { g.drawImage(RIOT[key], x, y, 72 * s, 64 * s); return; }
    g.drawImage(outfitImg(key, ids), x, y - HEAD_UP * s, 72 * s, (64 + HEAD_UP) * s);
    if (ids.some((id) => GEAR[id].flame)) jetFlame(g, x, y, s, now);
  }
  const CROP = { head: [28, 0, 44, 44], face: [38, 24, 32, 32], neck: [26, 34, 38, 38], back: [0, 12, 68, 68] };
  function thumbFor(id, dark, slot) {
    const [sx, sy, sw, sh] = CROP[id ? GEAR[id].slot : slot || "back"];
    const c = document.createElement("canvas");
    c.width = sw; c.height = sh;
    c.getContext("2d").drawImage(outfitImg("calmrest", id ? [id] : [], dark), sx, sy, sw, sh, 0, 0, sw, sh);
    return c;
  }
  const TROPHY = pix(14, 14, ({ r }) => {
    r(1, 2, 3, 4, "#9a6a10"); r(10, 2, 3, 4, "#9a6a10"); r(2, 3, 1, 2, "#ffd23f"); r(11, 3, 1, 2, "#ffd23f");
    r(3, 1, 8, 7, "#9a6a10"); r(4, 1, 6, 6, "#ffd23f"); r(5, 2, 1, 4, "#fff6c2"); r(5, 8, 4, 2, "#9a6a10"); r(6, 8, 2, 2, "#e0a020"); r(3, 10, 8, 3, "#9a6a10"); r(4, 10, 6, 2, "#ffd23f");
  });
  // Riot's rocket, nose to the right
  const ROCKET = pix(70, 28, ({ r, oval, tri }) => {
    tri([[13, 8], [24, 8], [5, 0]], "#5a2aa8"); tri([[13, 20], [24, 20], [5, 28]], "#5a2aa8");
    tri([[14, 9], [22, 9], [8, 2]], "#9f7ae6"); tri([[14, 19], [22, 19], [8, 26]], "#9f7ae6");
    r(3, 9, 8, 10, "#5a6480"); r(4, 10, 7, 8, "#aab4cc");
    oval(34, 14, 26, 9, "#8a7ab8"); oval(34, 14, 25, 8, "#f6f2ff"); r(12, 9, 2, 10, "#8a7ab8");
    tri([[52, 6], [52, 22], [69, 14]], "#c0123e"); tri([[52, 7.5], [52, 20.5], [66.5, 14]], "#ff5a8a"); r(54, 9, 6, 2, "#ffb8d0");
    r(26, 6, 4, 16, "#ff8cc6"); r(31, 6, 2, 16, "#ffe27c");
    oval(43, 14, 4.6, 4.6, "#8a7ab8"); oval(43, 14, 3.4, 3.4, "#5cc8f2"); r(41, 12, 2, 2, "#e8f8ff");
    r(16, 8, 34, 1, "#ffffff");
  });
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
    // Compost clods: a big one that crumbles into small ones (with eggshell bits and a leaf)
    clod: [6, 13].map((R, n) => pix(R * 2 + 4, R * 2 + 4, ({ g, r, oval }) => {
      const c = R + 2;
      for (let y = 0; y < R * 2 + 4; y++) for (let x = 0; x < R * 2 + 4; x++) {
        const dx = x + 0.5 - c, dy = y + 0.5 - c, a = Math.atan2(dy, dx), rr = R * (0.9 + 0.06 * Math.sin(a * 3 + n * 2) + 0.04 * Math.sin(a * 7 + 1) + 0.025 * Math.sin(a * 13)), d = Math.hypot(dx, dy);
        if (d < rr) { g.fillStyle = d > rr - 1.3 ? "#3a2414" : (x * 7 + y * 13) % 11 === 0 ? "#c9a070" : dx + dy < -R * 0.3 ? "#a8774a" : dx + dy > R * 0.5 ? "#5a3820" : "#7a5030"; g.fillRect(x, y, 1, 1); }
      }
      r(Math.round(c - R * 0.35), Math.round(c - R * 0.1), 2, 1, "#fff6e0"); r(Math.round(c + R * 0.3), Math.round(c + R * 0.25), 1, 2, "#f6e6c8");
      if (n) { oval(c + R * 0.25, c - R * 0.62, 2.6, 1.3, "#3c8a3a"); oval(c + R * 0.25, c - R * 0.66, 2, 0.9, "#6cc04a"); }
    })),
    // A rotten tomato, swelling up (two frames)
    tomato: [0, 1].map((n) => pix(18, 18, ({ oval, r, tri }) => {
      const s = n ? 0.7 : 0;
      oval(9, 10.5, 7.4 + s, 6.6 + s, "#6a1414"); oval(9, 10, 6.8 + s, 6 + s, "#c9352e"); oval(6.5, 8, 2.4, 1.8, "#ff7a6a"); r(5, 7, 1, 1, "#ffc4b8");
      oval(11.5, 12.5, 2.2, 1.7, "#5a4a1a"); oval(11.5, 12.2, 1.4, 1, "#7a6a2a"); oval(6.5, 13.5, 1.4, 1, "#5a4a1a"); r(13, 8, 1, 1, "#5a4a1a");
      tri([[9, 4.5], [4.5, 3], [8, 6]], "#3c6a2a"); tri([[9, 4.5], [13.5, 3], [10, 6]], "#3c6a2a"); tri([[9, 4.5], [9, 6.5], [6, 6.5]], "#4f8a3a"); r(8, 1, 2, 3, "#4f8a3a");
    })),
    // A space squirrel zooming left, tail streaming behind (two frames)
    squirrel: [0, 1].map((n) => pix(28, 20, ({ oval, r, tri }) => {
      oval(21, 8 - n, 5.6, 6.8, "#4a4058"); oval(21, 8 - n, 4.6, 5.8, "#8a809a"); oval(20, 6 - n, 2.4, 3, "#b4acc4");
      oval(12, 12, 6.4, 4.6, "#4a4058"); oval(12, 11.6, 5.6, 3.9, "#8a809a"); oval(11, 13.6, 3.2, 1.8, "#efe6d6");
      oval(6, 9, 4.4, 3.9, "#4a4058"); oval(6, 8.7, 3.7, 3.2, "#8a809a"); oval(4, 10, 1.8, 1.3, "#efe6d6");
      tri([[6, 6.2], [7.5, 1.5], [9.2, 6]], "#4a4058"); tri([[6.8, 5.8], [7.6, 3], [8.5, 5.8]], "#d8a0b0");
      r(4, 7, 2, 2, "#2b1a52"); r(4, 7, 1, 1, "#ffffff"); r(1, 9, 2, 1, "#2b1a52");
      r(7 - n, 15, 4, 2, "#4a4058"); r(14 + n, 15, 4, 2, "#4a4058");
      oval(3, 13.5, 1.9, 2.1, "#b07a3c"); r(1, 11, 4, 1, "#5a3a20"); r(3, 10, 1, 1, "#5a3a20");
    })),
    // A prickly thistle head (two frames, the spikes twinkle)
    thistle: [0, 1].map((n) => pix(24, 24, ({ oval, line, r }) => {
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + n * (Math.PI / 12); line(12 + Math.cos(a) * 6, 13 + Math.sin(a) * 6, 12 + Math.cos(a) * 11, 13 + Math.sin(a) * 10.5, 1, i % 2 ? "#e6f0c8" : "#a8c878"); }
      oval(12, 13.5, 7, 6.4, "#24522a"); oval(12, 13, 6.2, 5.6, "#4f9a4a");
      [[9, 12], [13, 11], [11, 15], [15, 14], [8, 16], [14, 17]].forEach(([x, y]) => r(x, y, 1, 1, "#a8d88a"));
      for (let i = -3; i <= 3; i++) line(12, 8.5, 12 + i * 1.5, 2 + Math.abs(i) * 0.7, 1, i % 2 ? "#b04ad0" : "#e08af8");
      oval(12, 8, 4.2, 1.7, "#7a2a98");
    })),
    // Power-ups: a dandelion puff (a shield), a worm charm (a garden fork that calls the snacks), a golden pumpkin (x3)
    puff: pix(20, 22, ({ oval, line, r }) => {
      line(10, 21, 10, 13, 1, "#4fa64a");
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; line(10, 9, 10 + Math.cos(a) * 6.5, 9 + Math.sin(a) * 6.5, 1, "#dfe6f4"); r(Math.round(10 + Math.cos(a) * 7.5), Math.round(9 + Math.sin(a) * 7.5), 1, 1, "#ffffff"); }
      oval(10, 9, 2, 2, "#c8b070");
    }),
    charm: pix(16, 22, ({ r }) => {
      [3, 6, 9, 12].forEach((x) => { r(x, 1, 1, 8, "#c8d0e0"); r(x, 1, 1, 1, "#ffffff"); });
      r(3, 9, 10, 2, "#a0a8c0"); r(7, 11, 2, 2, "#a0a8c0");
      r(6, 13, 4, 8, "#c9284e"); r(7, 13, 1, 8, "#ff5a8a"); r(6, 20, 4, 1, "#8a1a38");
    }),
    gold: pix(26, 20, ({ oval, r, line }) => {
      oval(13, 12, 12, 7.4, "#a86a10");
      oval(6, 12, 5, 6.4, "#f0a820"); oval(20, 12, 5, 6.4, "#f0a820");
      oval(10.5, 12, 4.6, 7, "#ffc83a"); oval(15.5, 12, 4.6, 7, "#ffc83a"); oval(13, 12, 2.6, 7.2, "#ffe27c");
      line(8.2, 7, 8.2, 17, 1, "#d08a18"); line(17.8, 7, 17.8, 17, 1, "#d08a18");
      oval(10, 8.4, 2, 1.3, "#fff6c2"); r(5, 10, 1, 3, "#ffe27c");
      r(12, 2, 3, 4, "#5a6a2a"); r(13, 1, 2, 1, "#5a6a2a"); oval(17.5, 4, 2.8, 1.3, "#6cc04a"); line(15, 3, 18, 2, 1, "#4fa64a");
    }),
    // Power-downs: a dust-bath cloud (can't see) and a chamomile flower (so sleepy)
    dust: pix(24, 18, ({ oval, r }) => {
      [[8, 11, 6, 5], [14, 9, 7, 6], [18, 12, 5, 4], [11, 6, 4, 3.5]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#6a4a2a"));
      [[8, 11, 5, 4], [14, 9, 6, 5], [18, 12, 4, 3], [11, 6, 3, 2.6]].forEach(([x, y, a, b]) => oval(x, y, a, b, "#a8804e"));
      oval(12, 7, 3, 1.4, "#d0b080");
      [[3, 15], [21, 4], [22, 16], [2, 6]].forEach(([x, y]) => r(x, y, 1, 1, "#a8804e"));
    }),
    snooze: pix(20, 20, ({ oval }) => {
      for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5; oval(10 + Math.cos(a) * 5.6, 10 + Math.sin(a) * 5.6, 2.7, 2.7, "#c8c0dc"); oval(10 + Math.cos(a) * 5.6, 10 + Math.sin(a) * 5.6, 2.1, 2.1, "#ffffff"); }
      oval(10, 10, 3.7, 3.7, "#e0a020"); oval(10, 9.6, 3, 3, "#ffd23f");
    }),
    // A flying saucer made from a terracotta plant saucer, with a glass cloche and a sprout inside
    saucer: pix(46, 24, ({ oval, r }) => {
      oval(23, 10, 10, 8.5, "#6ab0d8"); oval(23, 10, 9, 7.5, "#d6f2ff"); r(18, 5, 2, 3, "#ffffff");
      r(23, 8, 1, 8, "#4fa64a"); oval(20.5, 9, 2.6, 1.4, "#6cc04a"); oval(25.5, 7.5, 2.6, 1.4, "#6cc04a");
      oval(23, 16, 22, 5.4, "#6a2a14"); oval(23, 15.5, 21, 4.6, "#c8643a"); oval(23, 14.4, 17, 2.4, "#e8946a");
      [[7, 17], [15, 19], [22, 20], [29, 19], [37, 17]].forEach(([x, y]) => r(x, y, 2, 1, "#ffe27c"));
    }),
  };
  const ROCK_R = [7, 10.5, 15];   // hit sizes (a little smaller than they look)
  const CLOD_R = [4.5, 10.5];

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
    pluck: () => { tone(420, 1500, 0.08, "square", 0.05); hiss(0.05, 0.12, 3000, "bandpass", 0.02); cry(950, 1250, 0.06, 0.1, 0.2); },   // pop! bok
    pluckMiss: () => tone(300, 220, 0.06, "square", 0.025),
    splat: () => { hiss(0.28, 0.35, 650); tone(200, 60, 0.2, "sine", 0.3); squawk(0.12); },
    poof: () => { hiss(0.35, 0.2, 2500, "highpass"); [880, 1320].forEach((f, i) => tone(f, 0, 0.08, "triangle", 0.05, i * 0.06)); },
    puff: () => [784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0, 0.1, "sine", 0.07, i * 0.05)),
    charm: () => [523, 784, 659, 988, 784, 1175].forEach((f, i) => tone(f, 0, 0.07, "square", 0.03, i * 0.045)),
    gold: () => { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0, 0.14, "triangle", 0.06, i * 0.07)); cry(800, 1150, 0.1, 0.3, 0.25); },
    dust: () => { hiss(0.5, 0.22, 500); cry(600, 900, 0.08, 0.15, 0.2); cry(650, 950, 0.08, 0.28, 0.2); },   // happy dust-bath bok boks
    snooze: () => { tone(500, 250, 0.5, "triangle", 0.07); tone(380, 190, 0.6, "triangle", 0.05, 0.3); },
    beamWarn: () => tone(200, 260, 0.25, "square", 0.025),
    beam: () => { tone(300, 900, 0.6, "sine", 0.08); tone(305, 910, 0.6, "triangle", 0.05); },
    squirrel: () => [0, 0.07, 0.14].forEach((d) => tone(1800, 2400, 0.04, "square", 0.022, d)),
    crumble: () => { hiss(0.2, 0.15, 600); tone(140, 70, 0.12, "sine", 0.15); },
    wet: () => [0, 0.06, 0.12].forEach((d, i) => tone(1400 - i * 200, 700, 0.05, "sine", 0.05, d)),
    zone: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0, 0.16, "triangle", 0.045, i * 0.1)),
    badge: () => { [784, 988, 1175, 1568, 2093].forEach((f, i) => tone(f, 0, 0.18, "triangle", 0.06, i * 0.08)); tone(2093, 0, 0.4, "sine", 0.04, 0.42); },
    dress: () => { tone(880, 1320, 0.08, "triangle", 0.06); tone(1320, 0, 0.1, "sine", 0.05, 0.08); },
    rumble: () => { hiss(1.5, 0.12, 260); tone(60, 90, 1.4, "sawtooth", 0.05); },
    blast: () => { hiss(1.1, 0.3, 1800); tone(180, 1500, 0.8, "square", 0.045); cry(800, 1250, 0.1, 0.25, 0.25); cry(1100, 1500, 0.2, 0.35, 0.25); },   // whoosh! BAWK!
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
  setMuted = (on) => { muteOnly(on); song(!on && (state === "title" || state === "intro" || playing()) && heard); };
  let heard = false;   // browsers only allow sound after the first tap or key
  const firstTouch = () => { if (heard) return; heard = true; audio(); if (state === "title" || state === "intro") song(true); };
  window.addEventListener("pointerdown", firstTouch, true);
  window.addEventListener("keydown", firstTouch, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) song(false); else if (state !== "paused" && state !== "over") song(heard); });
  /* ---------- Game state ---------- */
  const RANKS = [
    [0, "Barnyard Hopper"], [1500, "Sky Chicken"], [4000, "Moon Pecker"], [8000, "Comet Clucker"],
    [14000, "Star Hen"], [22000, "Galaxy Pom-Pom"], [35000, "Queen of the Cosmos"],
  ];
  // The farther Riot flies, the wilder the garden gets: each zone brings something new
  const ZONES = [
    { at: 0, name: "Seedling Sky", adds: "", neb: ["#7a3a8f", "#2a5fb0", "#c9284e"] },
    { at: 300, name: "Compost Belt", adds: "clod", tip: "Compost clods crumble apart!", neb: ["#8a5a2a", "#5a3a8f", "#c9702e"] },
    { at: 650, name: "Dandelion Drift", adds: "powers", tip: "Puffs pop to save you. Forks call the snacks!", neb: ["#b8a83a", "#5a7ad8", "#e0e0ff"] },
    { at: 1000, name: "Tomato Patch", adds: "tomato", tip: "Press X (or click) to pluck rotten tomatoes!", tipTouch: "Tap rotten tomatoes to pluck them!", neb: ["#c9284e", "#7a3a8f", "#e8602e"] },
    { at: 1400, name: "Sprinkler Nebula", adds: "mist", tip: "Wet mist is slippery! Golden pumpkins: x3!", neb: ["#2a8ad8", "#3fc8d8", "#5a5ad8"] },
    { at: 1850, name: "Squirrel Moons", adds: "squirrel", tip: "Space squirrels zigzag in fast!", neb: ["#c98a3a", "#7a5a8f", "#e0b060"] },
    { at: 2300, name: "Thistle Thicket", adds: "thistle", tip: "Thistles prick even a Rainbow Riot!", neb: ["#8a3aa8", "#3c8a3a", "#d878f0"] },
    { at: 2800, name: "Dust Bath Drift", adds: "downs", tip: "Skip the dust and the sleepy chamomile!", neb: ["#a8804a", "#6a5a4a", "#d0b080"] },
    { at: 3400, name: "Saucer Space", adds: "saucer", tip: "Flowerpot saucers beam you up!", neb: ["#2aa88a", "#4a3aa8", "#8ae0c0"] },
    { at: 4200, name: "The Cosmic Garden", adds: "", tip: "Everything at once. Go, Riot, go!", neb: ["#ff5a8a", "#5cc8f2", "#7ed957"] },
  ];
  const STAR_MS = 5500, PUFF_MS = 12000, CHARM_MS = 8000, DUST_MS = 6000, SNOOZE_MS = 5000;
  let state = /[?&]intro=0\b/.test(location.search) ? "title" : "intro";   // intro, title, launch, ready, play, down, paused, over
  let scene = 0, sceneT = 0, titleFlash = 0;
  let titleStep = 0, boomed = false, toasts = [], newGear = [], lastHitAt = 0;
  const LAUNCH_MS = 2700;
  let pausedFrom = "play", pausedT = 0, stateT = 0;
  let score = 0, dist = 0, tries = TRIES, speed = 130, worldX = 0, nextSpawn = 0;
  let multV = 1, multP = 0, zone = 0, zoneT = 0, zoneAge = 1e9, forceNext = "";
  let starT = 0, puffT = 0, charmT = 0, dustT = 0, snoozeT = 0, heartT = 0, shakeT = 0, beyT = 0;
  let best = parseInt(store.get(BEST_KEY), 10) || 0, newBest = false, quip = "";
  const newStats = () => ({ worms: 0, corn: 0, fruit: 0, smashed: 0, topMult: 1, beyBonks: 0, hits: 0, plucked: 0, golds: 0, beamed: 0, clean: 0 });
  let stats = newStats();
  const riot = { y: 130, vy: 0, dx: 0, safe: 0, flapT: 0 };
  const things = [], trail = [], bits = [], popups = [], planets = [], stars = [], tossed = [];
  let bey = null;               // Beyonce, when she shows up
  let saucer = null, abduct = null;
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
    syncMenus();
  }
  function syncMenus() {
    const t = state === "title";
    skipBtn.hidden = state !== "intro";
    menu.hidden = !t;
    sideMenu.hidden = !t || titleStep !== 0;
    startBtn.textContent = titleStep ? "🚀 Blast off!" : "✨ Click to play! ✨";
    achBtn.textContent = `🏆 Achievements ${ACH.filter((a) => badges.has(a.id)).length}/${ACH.length}`;
    wardBtn.textContent = hasNew() ? "👗 Wardrobe ✨NEW" : "👗 Wardrobe";
    overWard.textContent = hasNew() ? "👗 NEW outfit!" : "👗 Wardrobe";
  }
  // Achievements: checked as Riot flies, and once more when she lands
  function checkAch(over) {
    const t = Object.assign({}, stats, { dist, score, zone, over });
    ACH.forEach((a) => {
      if (badges.has(a.id) || !a.test(t)) return;
      badges.add(a.id);
      if (!SHOW_ALL) store.set(BADGE_KEY, JSON.stringify([...badges]));
      newGear.push(a.gear);
      toasts.push({ a, t: 0 });
      SFX.badge();
    });
  }
  const rankFor = (s) => RANKS.filter((r) => s >= r[0]).pop()[1];
  const hard = () => clamp(dist / 4000, 0, 1);
  const mult = () => multV;
  const multNeed = () => 6 + multV * 2;   // snacks to the next multiplier: a little more each time
  const has = (k) => ZONES.some((z, i) => i <= zone && z.adds === k);
  const zoneTip = (z) => (touch && z.tipTouch) || z.tip || "";
  function snack(n, x, y) {
    multP += n;
    while (multP >= multNeed()) {
      multP -= multNeed(); multV++;
      stats.topMult = Math.max(stats.topMult, multV);
      popup(`x${multV}!`, x, y - 16, "#ffe27c");
    }
  }
  function loseMult() { multV = Math.max(1, Math.ceil(multV / 2)); multP = 0; }

  // Star field: three layers drifting at different speeds
  for (let i = 0; i < 90; i++) stars.push({ x: rand(0, W), y: rand(22, H), z: pick([0.08, 0.2, 0.45]), tw: rand(0, 6) });

  /* ---------- What's coming ---------- */
  const SNACKS = { worm: 1, corn: 1, fruit: 1, gold: 1 };
  const hazR = (q) => (q.kind === "rock" ? ROCK_R[q.s] : q.kind === "clod" ? CLOD_R[q.s] : q.kind === "thistle" ? 8 : q.kind === "tomato" ? 7 : q.kind === "squirrel" ? 9 : 0);
  function add(kind, x, y, extra) { things.push(Object.assign({ kind, x, y, t: rand(0, 1000) }, extra || {})); }
  function snackRow(x, n, y0, amp, kind) { for (let i = 0; i < n; i++) add(kind, x + i * 18, clamp(y0 + Math.sin(i * 0.55) * amp, TOP + 6, BOT - 6)); return n * 18; }
  const PATTERNS = {
    snacks: (x) => snackRow(x, 7 + Math.floor(rand(0, 5)), rand(60, 200), rand(0, 40), Math.random() < 0.6 ? "worm" : "corn"),
    // A wall of rocks with a gap (and a snack in the gap)
    wall: (x, h) => {
      const gap = rand(60, 200), half = lerp(42, 26, h);
      for (let y = TOP + 8; y < BOT; y += rand(24, 34)) if (Math.abs(y - gap) > half + 10) add("rock", x + rand(-8, 8), y, { s: Math.random() < 0.6 ? 1 : 0 });
      add(Math.random() < 0.2 ? "fruit" : "worm", x, gap);
      return 60;
    },
    // A rock field with snacks in between
    field: (x, h) => {
      const len = lerp(200, 320, h), n = Math.round(lerp(3, 9, h));
      for (let i = 0; i < n; i++) add("rock", x + rand(0, len), rand(TOP + 10, BOT - 10), { s: Math.random() < 0.25 + h * 0.2 ? 2 : Math.random() < 0.5 ? 1 : 0, vy: Math.random() < 0.3 + h * 0.3 ? rand(-25, 25) : 0 });
      for (let i = 0; i < 6; i++) add("corn", x + 20 + i * (len / 6), rand(TOP + 10, BOT - 10));
      return len;
    },
    // A big rock with a passion fruit tucked behind it
    bigrock: (x) => {
      const y = rand(70, 190);
      add("rock", x, y, { s: 2 });
      add("fruit", x + 46, y + (Math.random() < 0.5 ? -1 : 1) * 30);
      return 80;
    },
    // Big compost clods that crumble into three as they come close
    clods: (x, h) => {
      const n = Math.random() < 0.2 + h * 0.4 ? 3 : 2;
      for (let i = 0; i < n; i++) add("clod", x + i * rand(95, 125), rand(TOP + 26, BOT - 26), { s: 1, at: rand(225, 275) });
      snackRow(x + 40, 8, rand(70, 190), 30, "corn");
      return n * 100;
    },
    // Rotten tomatoes drift toward Riot: pluck them before they splat
    tomatoes: (x, h) => {
      const n = 1 + Math.floor(rand(0, 1.5 + h * 1.5));
      for (let i = 0; i < n; i++) add("tomato", x + i * rand(60, 90), rand(TOP + 20, BOT - 20));
      snackRow(x + 20, 6, rand(70, 190), 20, "worm");
      return 60 + n * 75;
    },
    // Sprinkler mist: slippery steering the whole way through
    mist: (x, h) => {
      const w = rand(240, 340);
      add("mist", x, 0, { w });
      snackRow(x + 30, Math.floor((w - 60) / 18), rand(80, 180), 50, Math.random() < 0.5 ? "worm" : "corn");
      for (let i = 0; i < 2 + Math.round(h * 2); i++) add("rock", x + rand(40, w - 20), rand(TOP + 10, BOT - 10), { s: 0 });
      return w;
    },
    // Space squirrels zigzag in faster than everything else
    squirrels: (x, h) => {
      const n = Math.random() < 0.3 + h * 0.4 ? 2 : 1;
      for (let i = 0; i < n; i++) add("squirrel", x + i * 120, 130, { base: rand(60, 190), vx: -rand(55, 85) - h * 30, ph: rand(0, 6), amp: rand(18, 34) });
      snackRow(x + 60, 6, rand(60, 200), 30, "corn");
      return n * 120 + 60;
    },
    // Thistles bob up and down
    thistles: (x, h) => {
      const n = 2 + Math.round(rand(0, 1 + h * 2)), len = 220;
      for (let i = 0; i < n; i++) add("thistle", x + rand(0, len), rand(TOP + 12, BOT - 12), { vy: rand(-30, 30) });
      for (let i = 0; i < 5; i++) add("corn", x + 20 + i * 44, rand(TOP + 10, BOT - 10));
      return len;
    },
    // A flowerpot saucer comes to visit (with a line of worms as bait)
    saucer: (x) => {
      saucer = { x: W + 40, y: riot.y, t: 0, last: -1, warn: false, beam: false };
      SFX.beam();
      return snackRow(x, 10, rand(80, 180), 40, "worm");
    },
  };
  // Which patterns can show up by now, and how often
  function pool() {
    const h = hard(), p = [["snacks", 1 - h * 0.3], ["wall", 1], ["field", 0.9], ["bigrock", 0.35]];
    if (has("clod")) p.push(["clods", 0.8]);
    if (has("tomato")) p.push(["tomatoes", 0.75]);
    if (has("mist")) p.push(["mist", 0.4]);
    if (has("squirrel")) p.push(["squirrels", 0.55]);
    if (has("thistle")) p.push(["thistles", 0.55]);
    if (has("saucer") && !saucer) p.push(["saucer", 0.25]);
    return p;
  }
  const FIRST = { clod: "clods", tomato: "tomatoes", mist: "mist", squirrel: "squirrels", thistle: "thistles", saucer: "saucer" };
  const FIRST_ITEM = { powers: "puff", mist: "gold", downs: "dust" };
  function spawn() {
    const x = worldX + W + 30, h = hard(), fresh = forceNext;
    forceNext = "";
    let kind = FIRST[fresh];
    if (!kind || (kind === "saucer" && saucer)) {
      const p = pool();
      let r = rand(0, p.reduce((a, e) => a + e[1], 0));
      kind = (p.find((e) => (r -= e[1]) <= 0) || p[0])[0];
    }
    const len = PATTERNS[kind](x, h);
    // Remove snacks stuck inside rocks, clods and thistles
    for (let i = things.length - 1; i >= 0; i--) {
      const q = things[i];
      if (!SNACKS[q.kind] || q.x < x - 40) continue;
      if (things.some((o) => (o.kind === "rock" || o.kind === "clod" || o.kind === "thistle") && Math.hypot(o.x - q.x, o.y - q.y) < hazR(o) + 9)) things.splice(i, 1);
    }
    // Power-ups (and power-downs) now and then; a new zone shows off its new one first
    const r = Math.random(), px = x + len + 30, py = rand(70, 190);
    if (FIRST_ITEM[fresh]) add(FIRST_ITEM[fresh], px, py);
    else if (r < 0.06) add("star", px, py);
    else if (has("powers") && r < 0.11) add("puff", px, py);
    else if (has("powers") && r < 0.16) add("charm", px, py);
    else if (has("mist") && r < 0.185) add("gold", px, py);
    else if (has("downs") && r < 0.25) add(Math.random() < 0.5 ? "dust" : "snooze", px, py);
    else if (tries < TRIES && r < 0.29) add("heart", px, py);
    nextSpawn = worldX + len + lerp(170, 90, h) + rand(0, 60);
  }

  function startGame() {
    audio();
    score = 0; dist = 0; tries = TRIES; speed = 130; worldX = 0; newBest = false;
    multV = 1; multP = 0; zone = 0; zoneT = 0; zoneAge = 1e9; forceNext = "";
    starT = 0; puffT = 0; charmT = 0; dustT = 0; snoozeT = 0; heartT = 0; shakeT = 0; beyT = 30000;
    bey = null; saucer = null; abduct = null; aimY = null;
    stats = newStats();
    things.length = trail.length = bits.length = popups.length = planets.length = tossed.length = 0;
    Object.assign(riot, { y: 130, vy: 0, dx: 0, safe: 0, flapT: 0 });
    nextSpawn = 260;
    planets.push({ n: 0, x: 250, y: 60, k: 0.05 });
    titleStep = 0; boomed = false; toasts = []; newGear = []; lastHitAt = 0;
    menu.hidden = true;
    overMenu.hidden = true;
    canvas.focus({ preventScroll: true });
    setState("launch");
    SFX.rumble();
    heard = true;
    songStep = 0; songAt = 0;
    song(true);
  }

  // spiky: thistles prick even a Rainbow Riot. A dandelion puff takes the hit instead.
  function gotHit(why, spiky) {
    if (riot.safe > 0 || abduct || state !== "play") return;
    if (starT > 0 && !spiky) return;
    if (puffT > 0) {
      puffT = 0; riot.safe = 1000; SFX.poof();
      popup("POOF! SAVED!", RIOT_X + 30, riot.y - 24, "#ffffff");
      burst(RIOT_X, riot.y, 22, ["#ffffff", "#dfe6f4", "#c8b070"], 0.16);
      return;
    }
    tries--;
    stats.hits++;
    lastHitAt = dist;
    loseMult();
    SFX.hit();
    if (!reduceMotion) shakeT = 300;
    burst(RIOT_X, riot.y, 22, ["#f9ead0", "#e2c596", "#fbeed6", "#c99a62"], 0.16);
    popup(why, RIOT_X + 30, riot.y - 24, "#ffd6ec");
    riot.safe = 1800;
    if (tries <= 0) { riot.vy = 60; setState("down"); }
  }

  // Pluck a rotten tomato: the one under a tap or click, or (keys) the next one coming
  function pluck(sx, sy) {
    let got = null, gd = sx == null ? W + 10 : 24;
    things.forEach((q) => {
      if (q.kind !== "tomato") return;
      const x = q.x - worldX;
      if (x < RIOT_X - 10 || x > W + 4) return;
      const d = sx == null ? x : Math.hypot(x - sx, q.y - sy);
      if (d < gd) { gd = d; got = q; }
    });
    if (!got) { if (sx == null) SFX.pluckMiss(); return false; }
    things.splice(things.indexOf(got), 1);
    stats.plucked++;
    const x = got.x - worldX, pts = 75 * mult();
    score += pts;
    SFX.pluck();
    popup(`PLUCKED! +${pts}`, x, got.y - 16, "#ff9a8a");
    burst(x, got.y, 10, ["#c9352e", "#ff7a6a", "#4f8a3a"], 0.1);
    tossed.push({ x, y: got.y, vx: 0.09, vy: -0.22, rot: 0 });   // flung far away
    return true;
  }

  const SMASH = { rock: 50, clod: 40, tomato: 60, squirrel: 150 };
  const SMASH_COLS = {
    rock: ["#7b6da2", "#a597c4", "#5d4f84", "#ffd23f"], clod: ["#7a5030", "#a8774a", "#fff6e0", "#ffd23f"],
    tomato: ["#c9352e", "#ff7a6a", "#5a4a1a", "#ffd23f"], squirrel: ["#8a809a", "#b4acc4", "#ffd23f", "#ffffff"],
    thistle: ["#4f9a4a", "#e08af8", "#a8c878"],
  };
  const OUCH = { rock: "BONK!", clod: "BONK!", tomato: "SPLAT!", squirrel: "SNACK THIEF!", thistle: "PRICKLY!" };

  function updatePlay(dt) {
    const s = dt / 1000;
    speed = Math.min(330, 130 + dist * 0.05) * (starT > 0 ? 1.5 : 1);
    worldX += speed * s;
    dist += (speed * s) / 10;
    score += (speed * s) / 10;
    stats.clean = Math.max(stats.clean, dist - lastHitAt);
    // A new zone
    if (zone + 1 < ZONES.length && dist >= ZONES[zone + 1].at) { zone++; zoneT = 3400; zoneAge = 0; forceNext = ZONES[zone].adds; SFX.zone(); }
    zoneAge += dt;
    if (zoneT > 0) zoneT -= dt;
    if (riot.safe > 0) riot.safe -= dt;
    if (starT > 0 && (starT -= dt) <= 0) SFX.starEnd();
    if (puffT > 0) puffT -= dt;
    if (charmT > 0) charmT -= dt;
    if (dustT > 0) dustT -= dt;
    if (snoozeT > 0) snoozeT -= dt;
    const wx = worldX + RIOT_X;
    // Steering: keys push, a finger pulls her toward it. Sprinkler mist is slippery; chamomile makes her slow.
    const wet = things.some((q) => q.kind === "mist" && wx > q.x && wx < q.x + q.w);
    if (abduct) {
      // In the saucer's beam: pulled along, then dropped back
      abduct.t += dt;
      const pull = abduct.t < 900 ? abduct.t / 900 : Math.max(0, 1 - (abduct.t - 900) / 500);
      riot.dx = Math.round(pull * 70);
      if (saucer && abduct.t < 900) riot.y += (saucer.y - riot.y) * Math.min(1, dt / 250);
      riot.vy = 0;
      if (abduct.t > 1400) { abduct = null; riot.dx = 0; riot.safe = 900; }
    } else {
      const slow = snoozeT > 0 ? 0.5 : 1;
      const want = (aimY != null ? clamp((aimY - riot.y) * 7, -230, 230) : (keys.down - keys.up) * 190) * slow;
      riot.vy += (want - riot.vy) * Math.min(1, dt / (wet ? 600 : snoozeT > 0 ? 260 : 90));
      riot.y += riot.vy * s;
      if (riot.y < TOP + 4 || riot.y > BOT - 4) { riot.y = clamp(riot.y, TOP + 4, BOT - 4); if (wet) riot.vy *= -0.4; }
    }
    if ((riot.flapT -= dt) <= 0) { riot.flapT = riot.vy < -40 ? 160 : 300; SFX.flap(); }
    trail.unshift({ wx: wx + riot.dx, y: riot.y });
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
    // The flowerpot saucer: hovers at the right, follows Riot slowly, and now and then
    // shoots a tractor beam across the sky (after a flicker that warns you)
    if (saucer) {
      saucer.t += dt;
      const leaving = saucer.t > 9500, ph = saucer.t % 2400, cyc = Math.floor(saucer.t / 2400);
      saucer.warn = !leaving && saucer.t > 1600 && ph < 700;
      saucer.beam = !leaving && saucer.t > 1600 && ph >= 700 && ph < 1400;
      saucer.x += ((leaving ? W + 80 : 262) - saucer.x) * Math.min(1, dt / 700);
      if (!saucer.warn && !saucer.beam) saucer.y += clamp(riot.y - saucer.y, -1, 1) * Math.min(Math.abs(riot.y - saucer.y) * 3, 38) * s;
      if (saucer.warn && saucer.last !== cyc) { saucer.last = cyc; SFX.beamWarn(); }
      if (saucer.beam && !abduct && riot.safe <= 0 && starT <= 0 && Math.abs(riot.y - saucer.y) < 13) {
        abduct = { t: 0 }; riot.safe = 1600; stats.beamed++; loseMult(); SFX.beam();
        popup("BEAMED UP!", RIOT_X + 40, riot.y - 22, "#8ae0c0");
      }
      if (leaving && saucer.x > W + 60) saucer = null;
    }
    // Everything else
    for (let i = things.length - 1; i >= 0; i--) {
      const q = things[i];
      if (q.vy) { q.y += q.vy * s; if (q.y < TOP + 8 || q.y > BOT - 8) { q.vy = -q.vy; q.y = clamp(q.y, TOP + 8, BOT - 8); } }
      if (q.vx) q.x += q.vx * s;
      if ((q.kind === "mist" ? q.x + q.w : q.x) < worldX - 40) { things.splice(i, 1); continue; }
      const sx = q.x - worldX;
      if (q.kind === "mist") { if (!q.seen && q.x < wx) { q.seen = 1; popup("SLIPPERY!", RIOT_X + 30, riot.y - 22, "#9fd8f2"); SFX.wet(); } continue; }
      if (q.kind === "clod" && q.s === 1 && sx < q.at) {
        // A compost clod crumbles into three
        things.splice(i, 1);
        [-38, 0, 38].forEach((v) => add("clod", q.x, q.y, { s: 0, vy: v, vx: v ? 0 : -15 }));
        burst(sx, q.y, 10, SMASH_COLS.clod, 0.1);
        SFX.crumble();
        continue;
      }
      if (q.kind === "tomato" && sx > RIOT_X + 16) q.y += clamp(riot.y - q.y, -1, 1) * Math.min(Math.abs(riot.y - q.y) * 2, 26 + hard() * 18) * s;
      if (q.kind === "squirrel") {
        q.t += dt;
        q.y = clamp(q.base + Math.sin(q.ph + q.t / 260) * q.amp, TOP + 8, BOT - 8);
        if (!q.seen && sx < W) { q.seen = 1; SFX.squirrel(); }
      }
      let dx = q.x - wx, dy = q.y - riot.y;
      // The worm charm calls nearby snacks over
      if (charmT > 0 && SNACKS[q.kind] && Math.hypot(dx, dy) < 90 && sx > RIOT_X - 20) { const k = Math.min(1, dt / 160); q.x -= dx * k; q.y -= dy * k; dx = q.x - wx; dy = q.y - riot.y; }
      const hr = hazR(q);
      if (hr) {
        if (Math.hypot(dx, dy) < hr + 8 && !abduct) {
          const spiky = q.kind === "thistle";
          if (starT > 0 && !spiky) {
            things.splice(i, 1); stats.smashed++;
            const pts = SMASH[q.kind] * mult(); score += pts;
            SFX.smash(); popup(`+${pts}`, sx, q.y - 14, "#c9b8f2");
            burst(sx, q.y, 16, SMASH_COLS[q.kind], 0.16);
          } else if (riot.safe <= 0) {
            things.splice(i, 1);
            burst(sx, q.y, 12, SMASH_COLS[q.kind], 0.12);
            if (q.kind === "tomato") SFX.splat();
            gotHit(OUCH[q.kind], spiky);
            if (state !== "play") return;
          }
        }
        continue;
      }
      if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
        things.splice(i, 1);
        if (q.kind === "worm" || q.kind === "corn") {
          stats[q.kind === "worm" ? "worms" : "corn"]++;
          const pts = (q.kind === "worm" ? 10 : 5) * mult(); score += pts;
          SFX.munch(multP + multV * 3);
          burst(sx, q.y, 4, q.kind === "worm" ? ["#e8b46a", "#b07a3c"] : ["#ffd23f", "#fff6c2"], 0.06);
          snack(1, sx, q.y);
        } else if (q.kind === "fruit") {
          stats.fruit++; const pts = 200 * mult(); score += pts;
          SFX.fruit(); popup(`PASSION FRUIT! +${pts}`, sx, q.y - 18, "#e6a8ff"); burst(sx, q.y, 14, ["#7a3a8f", "#c99ad8", "#ffd23f"], 0.12);
          snack(3, sx, q.y - 12);
        } else if (q.kind === "gold") {
          stats.golds++; multV += 3; stats.topMult = Math.max(stats.topMult, multV);
          const pts = 100 * mult(); score += pts;
          SFX.gold(); popup(`GOLDEN PUMPKIN! x${multV}`, sx, q.y - 18, "#ffe27c"); burst(sx, q.y, 18, ["#ffcf3f", "#ffe27c", "#fff6c2", "#6cc04a"], 0.14);
        } else if (q.kind === "star") {
          starT = STAR_MS; SFX.star(); popup("RAINBOW RIOT!", W / 2, 90, "#fff6c2"); burst(sx, q.y, 20, ["#ff8cc6", "#ffe27c", "#a8e384", "#9fd8f2"], 0.16);
        } else if (q.kind === "puff") {
          puffT = PUFF_MS; SFX.puff(); popup("DANDELION SHIELD!", sx, q.y - 18, "#ffffff"); burst(sx, q.y, 12, ["#ffffff", "#dfe6f4"], 0.1);
        } else if (q.kind === "charm") {
          charmT = CHARM_MS; SFX.charm(); popup("WORM CHARM!", sx, q.y - 18, "#ff8cc6");
        } else if (q.kind === "dust") {
          dustT = DUST_MS; SFX.dust(); popup("DUST BATH! CAN'T SEE!", sx, q.y - 18, "#d0b080"); burst(sx, q.y, 18, ["#a8804e", "#6a4a2a", "#d0b080"], 0.14);
        } else if (q.kind === "snooze") {
          snoozeT = SNOOZE_MS; SFX.snooze(); popup("SO SLEEPY...", sx, q.y - 18, "#d8d0e8");
        } else {
          heartT = 900; SFX.heart();
          if (tries < TRIES) { tries++; popup("+1 FEATHER", sx, q.y - 16, "#ff8cc6"); } else { score += 250; popup("+250", sx, q.y - 16, "#ff8cc6"); }
        }
      }
    }
  }

  function endGame() {
    score = Math.floor(score);
    checkAch(true);
    if (score > best) { best = score; newBest = score > 0; store.set(BEST_KEY, String(best)); }
    if (stats.beyBonks >= 2) quip = "Beyonce has been bounced. Twice. In space.";
    else if (zone >= ZONES.length - 1) quip = "Riot found the Cosmic Garden!";
    else if (stats.plucked >= 12) quip = "Not one rotten tomato got past Riot.";
    else if (stats.beamed >= 2) quip = "The saucer folks just wanted to say hi.";
    else if (stats.topMult >= 10) quip = "That was one long, beautiful snack.";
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
    if (titleFlash > 0) titleFlash -= dt;
    if (state === "intro") updateIntro(dt);
    if (state === "title") updatePeek(dt);
    else if (state === "launch") {
      if (!boomed && stateT > LAUNCH_MS * 0.58) { boomed = true; SFX.blast(); }
      if (stateT >= LAUNCH_MS) { setState("ready"); riot.dx = -120; }
    } else if (state === "ready") {
      // Riot flaps in from the left after the rocket zooms off
      worldX += 60 * s;
      riot.dx = Math.round(-120 * Math.pow(Math.max(0, 1 - stateT / 700), 2));
      trail.unshift({ wx: worldX + RIOT_X + riot.dx, y: riot.y }); if (trail.length > 80) trail.pop();
      if (stateT > 1500) { setState("play"); SFX.go(); }
    } else if (state === "play") { updatePlay(dt); if (state === "play") checkAch(false); }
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
    const drift = state === "title" || state === "over" ? 40 : state === "paused" ? 0 : state === "launch" ? (stateT > LAUNCH_MS * 0.58 ? 900 : 60) : speed;
    stars.forEach((st) => { st.x -= drift * st.z * s; if (st.x < -2) { st.x = W + 2; st.y = rand(22, H); } });
    planets.forEach((p) => { p.x -= drift * p.k * s; });
    for (let i = planets.length - 1; i >= 0; i--) if (planets[i].x < -80) planets.splice(i, 1);
    if (heartT > 0) heartT -= dt;
    if (toasts.length && (toasts[0].t += dt) > 2800) toasts.shift();
    if (state !== "paused") for (let i = tossed.length - 1; i >= 0; i--) { const p = tossed[i]; p.vy += 0.0008 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 0.02; if (p.y > H + 20) tossed.splice(i, 1); }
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
    // A soft nebula band, tinted for each zone (fading from the last one)
    const neb = (cols, a) => { ctx.globalAlpha = a; [[cols[0], 70, 60], [cols[1], 170, 46], [cols[2], 120, 30]].forEach(([c, y, rr]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(W / 2, y, W * 0.7, rr, -0.15, 0, Math.PI * 2); ctx.fill(); }); };
    const k = state === "title" ? 1 : Math.min(1, zoneAge / 2500);
    if (k < 1) neb(ZONES[Math.max(0, zone - 1)].neb, 0.18 * (1 - k));
    neb(ZONES[state === "title" ? 0 : zone].neb, 0.18 * k);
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
  // Sprinkler mist: a wet band with sprinkler heads along the top and drops falling through it
  function drawMist(now) {
    things.forEach((q) => {
      if (q.kind !== "mist") return;
      const x0 = Math.round(q.x - worldX), w = Math.round(q.w);
      if (x0 > W || x0 + w < 0) return;
      ctx.fillStyle = "rgba(95, 200, 240, .16)"; ctx.fillRect(x0, 22, w, H - 22);
      ctx.fillStyle = "rgba(191, 230, 255, .35)"; ctx.fillRect(x0, 22, 2, H - 22); ctx.fillRect(x0 + w - 2, 22, 2, H - 22);
      for (let i = 0; i < w / 8; i++) {
        const dx = (i * 37) % w, sp = 50 + ((i * 13) % 40), y = 24 + ((reduceMotion ? 0 : now / 1000) * sp + i * 53) % (H - 26);
        ctx.fillStyle = i % 3 ? "#9fd8f2" : "#ffffff"; ctx.fillRect(x0 + dx, Math.round(y), 1, 3);
      }
      for (let hx = x0 + 24; hx < x0 + w - 10; hx += 70) { ctx.fillStyle = "#6a7a90"; ctx.fillRect(hx - 3, 22, 7, 3); ctx.fillStyle = "#c8d0e0"; ctx.fillRect(hx - 1, 25, 3, 2); }
    });
  }
  function drawTrail(now) {
    if (trail.length < 2) return;
    const bright = starT > 0, len = Math.min(trail.length, 34 + Math.min(40, (multV - 1) * 4));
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
    const key = (hurt ? "hurt" : "calm") + wing, k = 2 / 3;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (flip) ctx.scale(-1, 1);
    if (set === RIOT) riotAt(key, -38 * k, -38 * k, k, now);
    else ctx.drawImage(set[key], -38 * k, -38 * k, 72 * k, 64 * k);
    ctx.restore();
  }
  function drawRiot(now) {
    const rx = RIOT_X + riot.dx;
    if (riot.safe > 0 && state === "play" && !abduct && !reduceMotion && Math.floor(now / 80) % 2) return;
    const tilt = clamp(riot.vy / 900, -0.25, 0.25) + (state === "down" ? stateT / 400 : 0) + (abduct && !reduceMotion ? Math.sin(abduct.t / 60) * 0.3 : 0);
    if (starT > 0) { ctx.fillStyle = `rgba(255, 246, 194, ${0.25 + (reduceMotion ? 0 : Math.sin(now / 60) * 0.1)})`; ctx.beginPath(); ctx.arc(rx, riot.y, 20, 0, Math.PI * 2); ctx.fill(); }
    ctx.save();
    ctx.translate(rx, riot.y);
    ctx.rotate(tilt);
    ctx.translate(-rx, -riot.y);
    drawHen(RIOT, rx, riot.y, false, snoozeT > 0 ? now / 2 : now, state === "down" || (riot.safe > 1300 && !abduct));
    ctx.restore();
    if (starT > 0) sparkles(rx, riot.y, 22, now, RAINBOW[Math.floor(now / 100) % 6]);
    // Dandelion shield: a ring of seeds around her (blinks when it's about to blow away)
    if (puffT > 0 && (puffT > 2000 || reduceMotion || Math.floor(now / 120) % 2)) {
      const spin = reduceMotion ? 0 : now / 900;
      for (let i = 0; i < 14; i++) { const a = spin + (i * Math.PI) / 7, px = Math.round(rx + Math.cos(a) * 21), py = Math.round(riot.y + Math.sin(a) * 19); ctx.fillStyle = i % 2 ? "#ffffff" : "#dfe6f4"; ctx.fillRect(px, py, 2, 2); ctx.fillStyle = "#c8b070"; ctx.fillRect(Math.round(rx + Math.cos(a) * 18), Math.round(riot.y + Math.sin(a) * 16), 1, 1); }
    }
    if (charmT > 0) sparkles(rx, riot.y, 28, now * 1.6, "#ff8cc6");
    if (snoozeT > 0) for (let i = 0; i < 3; i++) { const p = reduceMotion ? i / 3 : ((now / 900 + i / 3) % 1); ctx.globalAlpha = 1 - p; text("z", rx + 18 + p * 10, riot.y - 22 - p * 14, { size: 5 + i, color: "#e6dcff", outline: INK, ow: 2 }); }
    ctx.globalAlpha = 1;
  }
  function drawThings(now) {
    drawMist(now);
    things.forEach((q) => {
      if (q.kind === "mist") return;
      const x = q.x - worldX;
      if (x < -30 || x > W + 30) return;
      const bob = reduceMotion ? 0 : Math.round(Math.sin(now / 260 + q.t) * 2), f2 = (ms) => (reduceMotion ? 0 : Math.floor(now / ms + q.t) % 2);
      switch (q.kind) {
        case "rock": centered(IMG.rock[q.s], x, q.y); break;
        case "clod": centered(IMG.clod[q.s], x + (q.s && !reduceMotion && x < q.at + 40 ? Math.round(Math.sin(now / 30)) : 0), q.y); break;
        case "thistle": centered(IMG.thistle[f2(220)], x, q.y); break;
        case "squirrel": centered(IMG.squirrel[f2(110)], x, q.y); break;
        case "tomato": {
          const close = clamp(1 - (x - RIOT_X) / 200, 0, 1);
          centered(IMG.tomato[reduceMotion ? 0 : Math.floor(now / (260 - close * 180)) % 2], x, q.y);
          if (!reduceMotion) { ctx.fillStyle = "#9ac040"; for (let k = 0; k < 3; k++) { const p = (now / 700 + k / 3 + q.t) % 1; ctx.globalAlpha = 1 - p; ctx.fillRect(Math.round(x - 4 + k * 4 + Math.sin(p * 6 + k) * 1.5), Math.round(q.y - 9 - p * 9), 1, 2); } ctx.globalAlpha = 1; }
          // A dashed ring that says "pluck me!"
          if (x > RIOT_X - 4 && x < W) { ctx.strokeStyle = reduceMotion || Math.floor(now / 200) % 2 ? "#ffffff" : "#ffe27c"; ctx.lineWidth = 1; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(Math.round(x) + 0.5, Math.round(q.y) + 0.5, 12, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
          break;
        }
        case "worm": centered(IMG.worm[f2(200)], x, q.y + bob); break;
        case "corn": centered(IMG.corn, x, q.y + bob); break;
        case "fruit": centered(IMG.fruit, x, q.y + bob); sparkles(x, q.y + bob, 12, now, "#e6a8ff"); break;
        case "gold": centered(IMG.gold, x, q.y + bob); sparkles(x, q.y + bob, 13, now, "#ffe27c"); break;
        case "star": ctx.fillStyle = "rgba(255, 246, 194, .25)"; ctx.beginPath(); ctx.arc(x, q.y + bob, 13, 0, Math.PI * 2); ctx.fill(); centered(IMG.star[reduceMotion ? 0 : Math.floor(now / 150) % 2], x, q.y + bob); break;
        case "puff": centered(IMG.puff, x, q.y + bob); sparkles(x, q.y + bob, 13, now, "#ffffff"); break;
        case "charm": centered(IMG.charm, x + (reduceMotion ? 0 : Math.round(Math.sin(now / 40))), q.y + bob); sparkles(x, q.y + bob, 13, now, "#ff8cc6"); break;
        case "dust": centered(IMG.dust, x, q.y + bob); break;
        case "snooze": centered(IMG.snooze, x, q.y + bob); break;
        default: centered(IMG.heart, x, q.y + bob); sparkles(x, q.y + bob, 12, now, "#ffd6e6");
      }
    });
    tossed.forEach((p) => { ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y)); ctx.rotate(reduceMotion ? 0 : p.rot); ctx.drawImage(IMG.tomato[0], -9, -9); ctx.restore(); });
  }
  function drawSaucer(now) {
    if (!saucer) return;
    const x = Math.round(saucer.x), y = Math.round(saucer.y + (reduceMotion ? 0 : Math.sin(now / 300) * 2));
    if (saucer.warn && (reduceMotion || Math.floor(now / 120) % 2)) { ctx.fillStyle = "rgba(138, 224, 192, .6)"; for (let bx = x - 26; bx > 0; bx -= 6) ctx.fillRect(bx, y + 3, 3, 1); }
    if (saucer.beam) {
      ctx.fillStyle = "rgba(138, 224, 192, .3)"; ctx.fillRect(0, y - 10, x - 20, 22);
      ctx.fillStyle = "rgba(214, 255, 240, .55)";
      for (let bx = x - 22 - (reduceMotion ? 0 : (now / 6) % 10); bx > 0; bx -= 10) ctx.fillRect(Math.round(bx), y - 10, 2, 22);
    }
    centered(IMG.saucer, x, y);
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
  // A dust bath: Riot is happy, but she can only see a little circle around her
  function drawDust(now) {
    if (dustT <= 0) return;
    const k = Math.min(1, (DUST_MS - dustT) / 300, dustT / 500);
    ctx.save();
    ctx.globalAlpha = 0.86 * k;
    ctx.fillStyle = "#4a3420";
    ctx.beginPath();
    ctx.rect(0, 22, W, H - 22);
    ctx.arc(RIOT_X + riot.dx + 14, riot.y, 50 + (reduceMotion ? 0 : Math.sin(now / 200) * 2), 0, Math.PI * 2);
    ctx.fill("evenodd");
    ctx.restore();
    for (let i = 0; i < 30; i++) { const px = (i * 71 + (reduceMotion ? 0 : now / 20)) % W, py = 24 + ((i * 47) % (H - 26)); ctx.fillStyle = i % 2 ? "#a8804e" : "#6a4a2a"; ctx.globalAlpha = 0.6 * k; ctx.fillRect(Math.round(W - px), py, 2, 2); }
    ctx.globalAlpha = 1;
  }
  function drawZone() {
    if (zoneT <= 0 || zone === 0) return;
    const z = ZONES[zone];
    ctx.globalAlpha = Math.min(1, (3400 - zoneT) / 250, zoneT / 400);
    ctx.fillStyle = "rgba(43, 26, 82, .85)"; ctx.fillRect(0, 34, W, 38);
    ctx.fillStyle = "#ff8cc6"; ctx.fillRect(0, 34, W, 1); ctx.fillRect(0, 71, W, 1);
    text(`ZONE ${zone + 1}: ${z.name.toUpperCase()}`, W / 2, 46, { size: 8, color: "#ffe27c" });
    text(zoneTip(z), W / 2, 61, { size: 5, color: "#ffffff", outline: false });
    ctx.globalAlpha = 1;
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
    text(`${Math.floor(dist)} LY`, 110, 10, { size: 7, outline: false, color: "#bfe6ff" });
    // The snack multiplier, and how close the next one is
    text(`x${multV}`, 158, 9, { size: 7, outline: false, color: multV > 1 ? "#ffe27c" : "#a898d8" });
    bar(146, 16, 24, 2, multP / multNeed(), "#ffe27c", "#4a3a72");
    // What's working on Riot right now
    [[starT, STAR_MS, IMG.star[0]], [puffT, PUFF_MS, IMG.puff], [charmT, CHARM_MS, IMG.charm], [dustT, DUST_MS, IMG.dust], [snoozeT, SNOOZE_MS, IMG.snooze]]
      .filter((p) => p[0] > 0).slice(0, 4)
      .forEach(([t, max, img], i) => { const x = 188 + i * 20; centered(img, x, 8, 0.5); bar(x - 7, 16, 14, 2, t / max, "#fff6c2", "#4a3a72"); });
    for (let i = 0; i < TRIES; i++) { const hot = heartT > 0 && !reduceMotion && Math.floor(now / 90) % 2; sprite(i < tries ? IMG.feather : IMG.plucked, 272 + i * 14, 4 + (hot ? -1 : 0), 1); }
  }

  /* ---------- Title screen: Riot in front of a ringed planet, way out in space ---------- */
  const PASTELS = [["#ffc4d4", "#ff7c9e"], ["#ffdcb4", "#ffa060"], ["#fff2b0", "#f2c440"], ["#c8f4c4", "#6cc878"], ["#c0f2ee", "#52c4c0"], ["#c8e0ff", "#74a4f0"], ["#e0d0ff", "#a482ea"], ["#ffd0f0", "#f070cc"]];
  function rainbowWord(str, cx, y, size, start) {
    ctx.font = `${size}px "Chewy", "Comic Sans MS", cursive`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const chars = [...str], gap = size * 0.03, widths = chars.map((ch) => ctx.measureText(ch).width);
    let x = cx - widths.reduce((p, q) => p + q + gap, -gap) / 2, n = start || 0;
    chars.forEach((ch, i) => {
      if (ch !== " ") {
        const [lite, dark] = PASTELS[n++ % PASTELS.length];
        const g = ctx.createLinearGradient(0, y - size * 0.42, 0, y + size * 0.38);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.32, lite); g.addColorStop(1, dark);
        ctx.shadowColor = "#ffb8f0"; ctx.shadowBlur = 12;
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = "#3a2080"; ctx.strokeText(ch, x, y);
        ctx.shadowBlur = 0;
        ctx.fillStyle = g; ctx.fillText(ch, x, y);
      }
      x += widths[i] + gap;
    });
  }
  function pill(x, y, w, h, fill, edge) {
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, w, h, h / 2) : ctx.rect(x, y, w, h);
    ctx.fillStyle = fill; ctx.fill();
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
  }
  // A wavy pastel rainbow ribbon from x0 to x1 (it fades out toward x0)
  const RB6 = ["#ff8cc6", "#ffb27c", "#ffe27c", "#a8e384", "#9fd8f2", "#c9b8f2"];
  function ribbon(x0, x1, yAt, band, fade) {
    for (let x = Math.floor(x0); x < x1; x += 2) {
      ctx.globalAlpha = clamp((x - x0) / (fade || 60), 0, 1);
      const y = Math.round(yAt(x));
      RB6.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, y + i * band, 2, band); });
    }
    ctx.globalAlpha = 1;
  }
  // The sky behind the title, painted once: deep space fading to a pink glow, and a pastel planet underfoot
  const TITLE_BG = (() => {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#160e40"); sky.addColorStop(0.42, "#3a2486"); sky.addColorStop(0.7, "#8e54c4"); sky.addColorStop(0.86, "#e8a2dc"); sky.addColorStop(1, "#ffd6ee");
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    [["#ff8cc6", 52, 58, 96, 24, -0.25], ["#7ad8ff", 262, 44, 84, 20, 0.3], ["#c9a8ff", 170, 116, 150, 22, -0.06]].forEach(([col, x, y, rx, ry, a]) => {
      g.fillStyle = col;
      g.globalAlpha = 0.14; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 0.12; g.beginPath(); g.ellipse(x + 8, y + 3, rx * 0.55, ry * 0.55, a, 0, Math.PI * 2); g.fill();
    });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 120; i++) { g.fillStyle = i % 4 ? "#d8c8ff" : "#ffffff"; g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * 176), 1, 1); }
    g.globalAlpha = 1;
    // The planet: a huge curve along the bottom, with craters and a glowing rim
    const pr = 440, pcx = 160, pcy = 182 + pr;
    const glow = g.createRadialGradient(pcx, pcy, pr, pcx, pcy, pr + 18);
    glow.addColorStop(0, "rgba(255, 240, 252, .9)"); glow.addColorStop(1, "rgba(255, 214, 246, 0)");
    g.fillStyle = glow; g.beginPath(); g.arc(pcx, pcy, pr + 18, 0, Math.PI * 2); g.fill();
    const land = g.createLinearGradient(0, 182, 0, H);
    land.addColorStop(0, "#f6e2ff"); land.addColorStop(0.3, "#d8c0f4"); land.addColorStop(1, "#a690e0");
    g.fillStyle = land; g.beginPath(); g.arc(pcx, pcy, pr, 0, Math.PI * 2); g.fill();
    g.save(); g.beginPath(); g.arc(pcx, pcy, pr, 0, Math.PI * 2); g.clip();
    [[40, 214, 16, 4], [118, 196, 10, 2.6], [212, 204, 18, 4.4], [286, 226, 14, 4], [170, 228, 22, 5], [74, 234, 12, 3]].forEach(([x, y, rx, ry]) => {
      g.fillStyle = "#b8a0e8"; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#c9b4f0"; g.beginPath(); g.ellipse(x, y + ry * 0.35, rx * 0.8, ry * 0.6, 0, 0, Math.PI * 2); g.fill();
    });
    g.restore();
    g.strokeStyle = "#ffffff"; g.lineWidth = 1.5; g.beginPath(); g.arc(pcx, pcy, pr, Math.PI * 1.2, Math.PI * 1.8); g.stroke();
    return c;
  })();
  const TWINKLES = [[22, 18, 0], [66, 36, 1], [104, 10, 2], [236, 16, 3], [300, 60, 4], [276, 98, 5], [34, 92, 6], [196, 26, 7], [124, 46, 8], [10, 140, 9], [306, 150, 10], [88, 120, 11]];
  function twinkles(now) {
    TWINKLES.forEach(([x, y, n]) => {
      const p = reduceMotion ? 0.6 : (Math.sin(now / 320 + n * 1.7) + 1) / 2, sz = Math.round(1 + p * 4);
      ctx.globalAlpha = 0.35 + p * 0.65;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x - sz, y, sz * 2 + 1, 1); ctx.fillRect(x, y - sz, 1, sz * 2 + 1);
      if (sz > 2) { ctx.fillStyle = "#fff6ff"; ctx.fillRect(x - 1, y - 1, 3, 3); }
    });
    ctx.globalAlpha = 1;
  }
  function ringedPlanet(cx, cy, r) {
    const glow = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 2);
    glow.addColorStop(0, "rgba(255, 200, 240, .5)"); glow.addColorStop(1, "rgba(255, 200, 240, 0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, r * 2, 0, Math.PI * 2); ctx.fill();
    const ring = (front) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.26);
      [[r * 1.78, r * 0.36, "rgba(159, 216, 242, .9)", 3], [r * 1.57, r * 0.31, "rgba(255, 246, 194, .9)", 2], [r * 1.4, r * 0.27, "rgba(255, 140, 198, .75)", 2]].forEach(([rx, ry, c, w]) => {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2); ctx.stroke();
      });
      ctx.restore();
    };
    ring(false);
    const body = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    body.addColorStop(0, "#fff4fa"); body.addColorStop(0.5, "#ffc6e4"); body.addColorStop(1, "#c88ce0");
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
    ctx.globalAlpha = 0.3; ctx.fillStyle = "#ffffff"; ctx.fillRect(cx - r, cy - r * 0.3, r * 2, r * 0.12);
    ctx.fillStyle = "#b060c8"; ctx.fillRect(cx - r, cy + r * 0.28, r * 2, r * 0.16); ctx.fillRect(cx - r, cy + r * 0.6, r * 2, r * 0.08);
    ctx.restore();
    ring(true);
  }
  // Snacks floating around the title, like little moons
  const FLOATERS = [[() => IMG.corn, 40, 44, 1.5, "#fff6c2"], [() => IMG.worm[0], 270, 56, 1.3, "#ffd6a0"], [() => IMG.fruit, 52, 118, 1, "#e6a8ff"], [() => IMG.gold, 262, 124, 0.9, "#ffe27c"], [() => IMG.heart, 92, 18, 0.8, "#ffd6e6"], [() => IMG.puff, 226, 18, 0.8, "#ffffff"]];
  // Beyonce sneaks a peek at the title now and then, just her head, from a side or from below the planet
  const PEEK = { sx: 32, sw: 34, sh: 40, s: 1.2 };
  let peek = { phase: "wait", t: 0, wait: 2500 }, shooed = [];
  function newPeek(wait) {
    const side = pick(["left", "right", "bottom"]);
    peek = { phase: "wait", t: 0, wait, side, flip: side === "right" || (side === "bottom" && Math.random() < 0.5),
      x: side === "bottom" ? pick([rand(10, 30), rand(254, 270)]) : 0, y: side === "left" ? rand(44, 120) : rand(96, 132), stay: rand(1600, 2600), k: 0 };
  }
  newPeek(2500);
  // Where her head is, with k of it showing (0 hidden, 1 all the way in)
  function peekBox(k) {
    const w = PEEK.sw * PEEK.s, h = PEEK.sh * PEEK.s;
    if (peek.side === "left") return { x: -w + k * w * 0.86, y: peek.y, w, h };
    if (peek.side === "right") return { x: W - k * w * 0.86, y: peek.y, w, h };
    return { x: peek.x, y: H - k * h * 0.8, w, h };
  }
  function updatePeek(dt) {
    for (let i = shooed.length - 1; i >= 0; i--) { const q = shooed[i]; q.t += dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.kind === "feather") q.vy = Math.min(q.vy + 0.00004 * dt, 0.03); if (q.t > q.life) shooed.splice(i, 1); }
    peek.t += dt;
    const p = peek;
    if (p.phase === "wait") { p.k = 0; if (p.t > p.wait) { p.phase = "in"; p.t = 0; } }
    else if (p.phase === "in") { p.k = reduceMotion ? 1 : 1 - Math.pow(1 - Math.min(1, p.t / 700), 2); if (p.t > 700) { p.phase = "stay"; p.t = 0; } }
    else if (p.phase === "stay") { p.k = 1; if (p.t > p.stay) { p.phase = "out"; p.t = 0; } }
    else if (p.phase === "out") { p.k = reduceMotion ? 0 : 1 - Math.min(1, p.t / 500); if (p.t > 500) newPeek(rand(3000, 7000)); }
    else if (p.phase === "run") { p.k = reduceMotion ? 0 : Math.max(0, p.from * (1 - p.t / 160)); if (p.t > 160) newPeek(rand(5000, 9000)); }
  }
  // Tapped! BAWK, a puff of dust, a couple of feathers, and she's gone
  function shooPeek(x, y) {
    const p = peek;
    if (p.phase !== "in" && p.phase !== "stay" && p.phase !== "out") return false;
    const b = peekBox(p.k);
    if (p.k < 0.25 || x < b.x - 6 || x > b.x + b.w + 6 || y < b.y - 6 || y > b.y + b.h + 6) return false;
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    for (let i = 0; i < 10; i++) { const a = rand(0, Math.PI * 2), v = rand(0.02, 0.06); shooed.push({ kind: "dust", x: cx + Math.cos(a) * 8, y: cy + Math.sin(a) * 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.01, r: rand(3, 7), t: 0, life: rand(400, 700) }); }
    for (let i = 0; i < 3; i++) shooed.push({ kind: "feather", x: cx + rand(-8, 8), y: cy + rand(-10, 4), vx: rand(-0.02, 0.02), vy: rand(-0.03, -0.01), t: 0, life: 1400, n: i });
    shooed.push({ kind: "bawk", x: clamp(cx, 30, W - 30), y: clamp(cy - 18, 20, 180), vx: 0, vy: -0.015, t: 0, life: 900 });
    p.from = p.k; p.phase = "run"; p.t = 0;
    if (heard) SFX.bey();
    return true;
  }
  function drawPeek(now) {
    const p = peek;
    if (p.k > 0) {
      const b = peekBox(p.k), run = p.phase === "run";
      ctx.save();
      ctx.translate(Math.round(b.x + b.w / 2 + (run && !reduceMotion ? rand(-1, 1) : 0)), Math.round(b.y + b.h / 2));
      if (p.flip) ctx.scale(-1, 1);
      // A little head tilt while she watches
      const tilt = p.phase === "stay" && !reduceMotion ? Math.sin(p.t / 260) * 0.08 : 0;
      ctx.rotate((p.side === "bottom" ? 0 : 0.12) + tilt);
      ctx.drawImage(BEY[run ? "hurtrest" : "calmrest"], PEEK.sx, 0, PEEK.sw, PEEK.sh, -b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    shooed.forEach((q) => {
      const f = 1 - q.t / q.life;
      ctx.globalAlpha = Math.max(0, f);
      if (q.kind === "dust") { ctx.fillStyle = "#e6d6c0"; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (1.3 - f * 0.5), 0, Math.PI * 2); ctx.fill(); }
      else if (q.kind === "feather") {
        ctx.save(); ctx.translate(Math.round(q.x + Math.sin(q.t / 200 + q.n) * 5), Math.round(q.y)); ctx.rotate(Math.sin(q.t / 200 + q.n) * 0.6);
        ctx.fillStyle = q.n % 2 ? "#3a2418" : "#8a5428"; ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c88a48"; ctx.fillRect(0, -4, 1, 8); ctx.restore();
      } else text("BAWK!", q.x, q.y, { font: "logo", size: 14, color: "#ff5a6a", outline: "#3a2080", ow: 3 });
    });
    ctx.globalAlpha = 1;
  }
  function drawTitle(now) {
    ctx.drawImage(TITLE_BG, 0, 0);
    twinkles(now);
    // Now and then a shooting star
    const sh = (now % 5200) / 5200;
    if (!reduceMotion && sh < 0.14) { const k = sh / 0.14, x = 300 - k * 150, y = 10 + k * 50; for (let i = 0; i < 18; i++) { ctx.globalAlpha = (1 - i / 18) * (1 - k * 0.6); ctx.fillStyle = i < 3 ? "#ffffff" : "#ffd6f4"; ctx.fillRect(Math.round(x + i * 3), Math.round(y - i), 2, 1); } ctx.globalAlpha = 1; }
    ringedPlanet(160, 66, 36);
    // Riot, flying in front of it with her rainbow behind her
    const S = 1.3, bob = reduceMotion ? 0 : Math.sin(now / 420) * 3, rx = 160 - 36 * S, ry = 18 + bob;
    const tx = rx + 9 * S, ty = ry + 26 * S, wv = reduceMotion ? 0 : now / 240;
    ribbon(-10, tx + 4, (x) => ty - 6 + (tx - x) * 0.16 + Math.sin(x / 14 + wv) * 3 * ((tx - x) / 170), 3, 90);
    const wing = reduceMotion ? "back" : ["up", "back", "down", "back"][Math.floor(now / 120) % 4];
    ctx.save();
    ctx.translate(160, ry + 40 * S); ctx.rotate(reduceMotion ? 0 : Math.sin(now / 900) * 0.04); ctx.translate(-160, -(ry + 40 * S));
    riotAt("calm" + wing, rx, ry, S, now);
    ctx.restore();
    FLOATERS.forEach(([img, x, y, sc, col], i) => { const yy = y + (reduceMotion ? 0 : Math.sin(now / 560 + i * 1.3) * 3); centered(img(), x, yy, sc); sparkles(x, yy, 11 + sc * 3, now + i * 300, col); });
    drawPeek(now);
    rainbowWord("Riot's", 160, 126, 22, 6);
    rainbowWord("SPACE FLAP", 160, 155, 40, 0);
    if (best) text(`BEST ${best}`, 8, 10, { size: 5, align: "left", color: "#ffffff", outline: "#3a2080", ow: 2 });
    if (titleStep === 1) {
      text(touch ? "Drag up and down to steer.  Tap tomatoes to pluck!" : "UP / DOWN (or W / S): steer      X or click: pluck tomatoes", 160, 184, { font: "logo", size: 12, color: "#ffffff", outline: "#3a2080", ow: 3 });
      text("SNACKS BUILD YOUR MULTIPLIER. DODGE ROCKS (AND BEYONCE)!", 160, 197, { size: 5, color: "#fff2b0", outline: "#3a2080", ow: 2 });
    }
    if (titleFlash > 0) { ctx.fillStyle = `rgba(255, 250, 255, ${Math.min(1, titleFlash / 700)})`; ctx.fillRect(0, 0, W, H); }
  }
  /* ---------- The story intro: how Riot ended up in space ---------- */
  const TYPE_MS = 30;
  const STORY = [
    { text: "One starry night in the garden, the whole coop was fast asleep... except Riot." },
    { text: "Way up high, something sparkled. Mealworms! Corn! Passion fruit! A whole trail of snacks, floating between the stars!", cue: [[300, () => SFX.puff()]] },
    { text: "So Riot borrowed the rocket from the garden shed. (Nobody knows why there was a rocket in the garden shed.)", cue: [[500, () => SFX.mile()]] },
    { text: "Beyonce saw the whole thing. And the top hen of the coop does NOT like being left out.", cue: [[450, () => SFX.bey()]] },
    { text: "3... 2... 1... Up, up and away! Next stop: the snacks of outer space!", min: 3200, cue: [[0, () => SFX.rumble()], [1100, () => SFX.blast()]] },
    { text: "Beyonce got to work: a forked stick, Yvy's stretchy garden hose, and one VERY determined hen.", min: 3000, cue: [[1250, () => SFX.pluckMiss()], [1600, () => tone(300, 160, 1.1, "triangle", 0.05)]] },
    { text: "BOING! Beyonce was already top hen of the coop. Now she was going to be top hen of the ENTIRE universe!", min: 2600, cue: [[200, () => SFX.beyBonk()], [700, () => SFX.bey()]] },
  ];
  // Where Riot's rocket is, ms after the blast-off page starts
  const launchAt = (ms) => { const l = Math.max(0, ms - 1100) / 1000, r = l * l * 160; return { x: 64 + r * 0.42, y: 161 - r }; };
  // The slingshot: a forked stick stuck in the grass, with the garden hose for a band
  const SLING = { x: 150, base: 160, l: [136, 94], r: [166, 94], rest: [151, 100], pulled: [122, 134] };
  function slingshot(pocket, front) {
    const band = (arm) => { ctx.strokeStyle = "#2f8a46"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(arm[0], arm[1]); ctx.lineTo(pocket[0], pocket[1]); ctx.stroke(); ctx.strokeStyle = "#6cd07a"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(arm[0], arm[1] - 1); ctx.lineTo(pocket[0], pocket[1] - 1); ctx.stroke(); };
    if (front) { band(SLING.l); return; }
    ctx.lineCap = "round";
    ctx.strokeStyle = "#5a3a22"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(SLING.x, SLING.base); ctx.lineTo(SLING.x, 122); ctx.lineTo(SLING.l[0], SLING.l[1]); ctx.moveTo(SLING.x, 122); ctx.lineTo(SLING.r[0], SLING.r[1]); ctx.stroke();
    ctx.strokeStyle = "#8a6038"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(SLING.x - 1, SLING.base); ctx.lineTo(SLING.x - 1, 122); ctx.lineTo(SLING.l[0] - 1, SLING.l[1]); ctx.stroke();
    ctx.lineCap = "butt";
    band(SLING.r);
  }
  // Riot's rainbow, still fading in the sky where the rocket went
  function rocketTrail() {
    for (let q = 1100; q < 2600; q += 16) { const p = launchAt(q); ctx.globalAlpha = 0.06 + 0.12 * Math.min(1, (q - 1100) / 700); RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.round(p.x - 9 + i * 3), Math.round(p.y), 3, 6); }); }
    ctx.globalAlpha = 1;
  }
  function updateIntro(dt) {
    const sc = STORY[scene], prev = sceneT, done = sc.text.length * TYPE_MS;
    sceneT += dt;
    if (heard) (sc.cue || []).forEach(([at, fn]) => { if (prev <= at && sceneT > at) fn(); });
    // A soft blip as the words type out
    if (heard && !reduceMotion && sceneT < done) {
      const a = Math.floor(prev / TYPE_MS), b = Math.floor(sceneT / TYPE_MS);
      if (b > a && b % 2 === 0 && sc.text[b] && sc.text[b] !== " ") tone(1100 + (b % 5) * 70, 0, 0.025, "square", 0.012);
    }
    if (sceneT > Math.max(done, sc.min || 0) + 2600) introNext();
  }
  // Click, tap, Space or Enter: finish the line, then go to the next page
  function introNext() {
    const done = STORY[scene].text.length * TYPE_MS;
    if (!reduceMotion && sceneT < done) { sceneT = done; return; }
    if (scene < STORY.length - 1) { scene++; sceneT = 0; } else endIntro();
  }
  function endIntro() {
    if (state !== "intro") return;
    const focused = document.activeElement === skipBtn;
    titleStep = 0;
    titleFlash = reduceMotion ? 0 : 700;
    setState("title");
    if (focused) startBtn.focus({ preventScroll: true });
  }
  skipBtn.addEventListener("click", endIntro);

  // The garden at night, painted once: sky, moon, hills, fence, grass and a veggie bed
  function paintGarden(g, withCoop) {
    const sky = g.createLinearGradient(0, 0, 0, 156);
    sky.addColorStop(0, "#120c3a"); sky.addColorStop(0.6, "#2e2278"); sky.addColorStop(1, "#6a4aa8");
    g.fillStyle = sky; g.fillRect(0, 0, W, 160);
    let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) { g.fillStyle = i % 4 ? "#d8c8ff" : "#ffffff"; g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * 128), 1, 1); }
    g.globalAlpha = 0.16; g.fillStyle = "#fff6c2"; g.beginPath(); g.arc(262, 36, 24, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(262, 36, 13, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#ece0b4"; [[258, 32, 3], [266, 40, 2], [265, 30, 1.5]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = "#3a2a6e"; [[50, 152, 110, 24], [250, 154, 140, 22]].forEach(([x, y, rx, ry]) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); });
    // The fence
    g.fillStyle = "#4e4080"; g.fillRect(0, 130, W, 3); g.fillRect(0, 142, W, 3);
    for (let x = 2; x < W; x += 14) {
      g.fillStyle = "#5a4a8e"; g.fillRect(x, 126, 8, 28); g.beginPath(); g.moveTo(x, 126); g.lineTo(x + 4, 121); g.lineTo(x + 8, 126); g.fill();
      g.fillStyle = "#7a6ab4"; g.fillRect(x, 126, 2, 28);
    }
    // Grass
    g.fillStyle = "#1f4a3e"; g.fillRect(0, 152, W, H - 152);
    g.fillStyle = "#2c6450"; g.fillRect(0, 152, W, 2);
    for (let i = 0; i < 70; i++) { g.fillStyle = i % 3 ? "#2c6450" : "#3a7a5a"; const x = Math.floor(rnd() * W), y = 156 + Math.floor(rnd() * 80); g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y + 1, 1, 2); }
    // A veggie bed: leaves, tomatoes and a sleepy sunflower
    g.fillStyle = "#5a3a2a"; g.fillRect(8, 160, 84, 12); g.fillStyle = "#7a5038"; g.fillRect(8, 160, 84, 2);
    for (let x = 14; x < 88; x += 11) { g.fillStyle = "#2f7a46"; g.beginPath(); g.ellipse(x, 156, 6, 4, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = "#3f9a56"; g.beginPath(); g.ellipse(x - 1, 155, 3, 2, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = "#d8483a"; [[20, 152], [42, 154], [64, 151]].forEach(([x, y]) => g.fillRect(x, y, 3, 3));
    g.fillStyle = "#2f7a46"; g.fillRect(14, 124, 2, 34);
    g.fillStyle = "#c8a030"; g.beginPath(); g.arc(15, 122, 6, 0, Math.PI * 2); g.fill(); g.fillStyle = "#6a4020"; g.beginPath(); g.arc(15, 122, 3, 0, Math.PI * 2); g.fill();
    if (!withCoop) return;
    // The coop, everyone asleep inside
    g.fillStyle = "#7a3458"; g.fillRect(220, 96, 80, 58);
    g.fillStyle = "#6a2a4c"; for (let y = 104; y < 154; y += 8) g.fillRect(220, y, 80, 1);
    g.fillStyle = "#43265e"; g.beginPath(); g.moveTo(212, 98); g.lineTo(260, 66); g.lineTo(308, 98); g.fill();
    g.fillStyle = "#5a3a7a"; g.fillRect(212, 96, 96, 3);
    g.fillStyle = "#2a1638"; g.fillRect(250, 120, 22, 34); g.fillRect(230, 106, 14, 10);
    g.fillStyle = "#9a5478"; g.fillRect(248, 118, 26, 2); g.fillRect(248, 118, 2, 36); g.fillRect(272, 118, 2, 36); g.fillRect(228, 104, 18, 2);
    g.fillStyle = "#6a4a3a"; g.beginPath(); g.moveTo(250, 154); g.lineTo(272, 154); g.lineTo(282, 164); g.lineTo(240, 164); g.fill();
  }
  const GARDEN = [false, true].map((coop) => { const c = document.createElement("canvas"); c.width = W; c.height = H; paintGarden(c.getContext("2d"), coop); return c; });
  // The rocket standing on its tail, with Riot perched on the nose
  function uprightRocket(cx, baseY, s, now, flame, riotKey) {
    ctx.save();
    ctx.translate(cx, baseY - 35 * s);
    ctx.scale(s, s);
    if (flame) {
      const f = reduceMotion ? 1 : Math.floor(now / 45) % 3, n = flame * (1 + f * 0.2);
      [[n, 12, "#ff5a8a"], [n * 0.75, 8, "#ffa24a"], [n * 0.5, 4, "#fff6c2"]].forEach(([len, w, c]) => { ctx.fillStyle = c; ctx.fillRect(-w / 2, 33, w, Math.round(len)); });
    }
    ctx.save(); ctx.rotate(-Math.PI / 2); ctx.drawImage(ROCKET, -35, -14); ctx.restore();
    if (riotKey) riotAt(riotKey, -21, -35 - 27, 0.55, now);
    ctx.restore();
  }
  // Beyonce peeking out of the coop door
  function beyPeek(now, mad) {
    ctx.save();
    ctx.beginPath(); ctx.rect(232, 118, 40, 36); ctx.clip();
    ctx.translate(262, 155); ctx.scale(-1, 1);
    const k = 0.5, wing = mad && !reduceMotion ? ["up", "back", "down", "back"][Math.floor(now / 110) % 4] : "rest";
    ctx.drawImage(BEY["calm" + wing] || BEY.calmrest, -12, -64 * k, 72 * k, 64 * k);
    ctx.restore();
    ctx.fillStyle = "#9a5478"; ctx.fillRect(272, 118, 2, 36);
  }
  function bubble(x, y, str, col) {
    pill(x - 7, y - 7, 14, 14, "#ffffff", INK);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(x - 2, y + 6); ctx.lineTo(x + 3, y + 6); ctx.lineTo(x - 3, y + 11); ctx.fill();
    text(str, x, y + 1, { font: "logo", size: 12, color: col || "#ff5a8a", outline: false });
  }
  function wrapLines(str, maxW) {
    const lines = []; let line = "";
    str.split(" ").forEach((w) => { const t = line ? line + " " + w : w; if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = w; } else line = t; });
    if (line) lines.push(line);
    return lines;
  }
  // The story box, like a picture book page
  function storyBox(str, shown, now) {
    pill(10, 186, 300, 50, "rgba(255, 248, 228, .97)", INK);
    ctx.font = '12px "Chewy", "Comic Sans MS", cursive';
    const lines = wrapLines(str, 272);
    let left = shown;
    const top = 198 + Math.max(0, 3 - lines.length) * 6.5;
    lines.forEach((ln, i) => {
      if (left <= 0) return;
      text(ln.slice(0, left), 24, Math.round(top + i * 13), { font: "logo", size: 12, align: "left", color: INK, outline: false });
      left -= ln.length + 1;
    });
    if (shown >= str.length) {
      const b = reduceMotion ? 0 : Math.round(Math.abs(Math.sin(now / 220)) * 2);
      ctx.fillStyle = "#ff5a8a"; ctx.beginPath(); ctx.moveTo(292, 224 + b); ctx.lineTo(300, 224 + b); ctx.lineTo(296, 229 + b); ctx.fill();
    }
    // Which page it is
    STORY.forEach((q, i) => { ctx.fillStyle = i === scene ? "#ff5a8a" : "#d8c8f0"; ctx.fillRect(140 + i * 8, 232, 5, 2); });
  }
  function drawIntro(now) {
    const sc = STORY[scene], t = sceneT, T = reduceMotion ? 1e9 : t;
    ctx.save();
    if (scene === 0) {
      // Everyone's asleep... except Riot, looking up at the stars
      ctx.drawImage(GARDEN[1], 0, 0);
      TWINKLES.filter(([, y]) => y < 110).forEach(([x, y, n]) => { const p = reduceMotion ? 0.6 : (Math.sin(now / 320 + n * 1.7) + 1) / 2; ctx.globalAlpha = 0.3 + p * 0.7; ctx.fillStyle = "#ffffff"; ctx.fillRect(x - 1 - Math.round(p * 2), y, 3 + Math.round(p * 4), 1); ctx.fillRect(x, y - 1 - Math.round(p * 2), 1, 3 + Math.round(p * 4)); });
      ctx.globalAlpha = 1;
      for (let i = 0; i < 3; i++) { const p = reduceMotion ? i / 3 : (now / 1800 + i / 3) % 1; ctx.globalAlpha = 1 - p; text("z", 240 + p * 16, 102 - p * 30, { font: "logo", size: Math.round(7 + p * 6), color: "#d8c8ff", outline: false }); }
      ctx.globalAlpha = 1;
      if (T > 2200 && T < 3000) { const k = (T - 2200) / 800, x = 200 - k * 150, y = 14 + k * 30; for (let i = 0; i < 16; i++) { ctx.globalAlpha = (1 - i / 16) * (1 - k * 0.5); ctx.fillStyle = i < 3 ? "#ffffff" : "#ffd6f4"; ctx.fillRect(Math.round(x + i * 3), Math.round(y - i), 2, 1); } ctx.globalAlpha = 1; }
      riotAt("calmrest", 104, 112 + (reduceMotion ? 0 : Math.round(Math.sin(now / 700))), 0.8, now);
    } else if (scene === 1) {
      // A trail of snacks way up in the sky
      ctx.fillStyle = "#120c3a"; ctx.fillRect(0, 0, W, 40);
      ctx.drawImage(GARDEN[1], 0, 34);
      const yAt = (x) => 122 - (x - 70) * 0.5 + Math.sin(x / 26 + (reduceMotion ? 0 : now / 500)) * 4;
      ribbon(60, 330, yAt, 2, 120);
      const SN = [() => IMG.worm[0], () => IMG.corn, () => IMG.fruit, () => IMG.corn, () => IMG.worm[1], () => IMG.gold, () => IMG.corn, () => IMG.fruit];
      SN.forEach((img, i) => {
        const x = 96 + i * 29, on = Math.min(1, Math.max(0, (T - i * 120) / 300));
        if (on <= 0) return;
        const y = yAt(x) - 3 + (reduceMotion ? 0 : Math.sin(now / 400 + i) * 2);
        ctx.globalAlpha = on; centered(img(), x, y, i === 5 ? 0.7 : 1); sparkles(x, y, 12, now + i * 200, "#fff6c2");
      });
      ctx.globalAlpha = 1;
      const wing = reduceMotion ? "back" : ["up", "back", "down", "back"][Math.floor(now / 100) % 4];
      riotAt("calm" + wing, 8, 116, 0.7, now);
      if (T > 250) bubble(48, 106, "!");
    } else if (scene === 2) {
      // The garden shed, with something shiny inside
      ctx.drawImage(GARDEN[0], 0, 0);
      ctx.fillStyle = "rgba(255, 216, 138, .18)"; ctx.beginPath(); ctx.moveTo(148, 154); ctx.lineTo(192, 154); ctx.lineTo(222, 186); ctx.lineTo(118, 186); ctx.fill();
      ctx.fillStyle = "#5e4234"; ctx.fillRect(124, 84, 92, 70);
      ctx.fillStyle = "#4e3428"; for (let x = 128; x < 216; x += 8) ctx.fillRect(x, 84, 1, 70);
      ctx.fillStyle = "#3a2a4e"; ctx.beginPath(); ctx.moveTo(116, 88); ctx.lineTo(170, 58); ctx.lineTo(224, 88); ctx.fill();
      ctx.fillStyle = "#54406e"; ctx.fillRect(116, 86, 108, 3);
      const glow = ctx.createLinearGradient(0, 100, 0, 154); glow.addColorStop(0, "#ffe7a8"); glow.addColorStop(1, "#e8a04a");
      ctx.fillStyle = glow; ctx.fillRect(148, 100, 44, 54);
      ctx.fillStyle = "#b07a3a"; ctx.fillRect(150, 112, 10, 2); ctx.fillRect(180, 112, 10, 2);
      ctx.fillStyle = "#c8603a"; ctx.fillRect(152, 107, 5, 5); ctx.fillRect(183, 107, 5, 5);
      ctx.fillStyle = "#7a5644"; ctx.fillRect(134, 100, 14, 54); ctx.fillRect(192, 100, 14, 54);
      ctx.fillStyle = "#6a4838"; ctx.fillRect(140, 126, 2, 4); ctx.fillRect(198, 126, 2, 4);
      uprightRocket(170, 153, 0.72, now, 0, null);
      if (T > 500) sparkles(176, 116, 16, now, "#ffffff");
      ctx.strokeStyle = "#8a7a6a"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(224, 154); ctx.lineTo(232, 108); ctx.stroke();
      ctx.fillStyle = "#8a7a6a"; ctx.fillRect(227, 104, 10, 3);
      const walk = Math.min(1, T / 1400), wing = reduceMotion ? "back" : ["up", "back", "down", "back"][Math.floor(now / 120) % 4];
      riotAt("calm" + (walk < 1 ? "rest" : wing), 30 + walk * 46, 114 + (walk < 1 && !reduceMotion ? -Math.abs(Math.round(Math.sin(now / 90) * 2)) : 0), 0.72, now);
    } else if (scene === 3) {
      // Up close at the coop: Beyonce is watching
      const z = 2;
      ctx.scale(z, z); ctx.translate(-150, -66);
      ctx.drawImage(GARDEN[1], 0, 0);
      beyPeek(now, T > 450);
      if (T > 450) {
        bubble(240, 108, "!", "#e8352e");
        ctx.fillStyle = "#ff4a5a"; [[251, 121, 3, 1], [251, 125, 3, 1], [250, 122, 1, 3], [254, 122, 1, 3]].forEach(([x, y, w, h]) => ctx.fillRect(x, y, w, h));
      }
    } else if (scene === 4) {
      // Blast off! Up out of the garden, with a rainbow behind her
      const lift = Math.max(0, (reduceMotion ? 1500 : t) - 1100) / 1000, rise = lift * lift * 160, tilt = Math.min(0.32, lift * 0.28);
      if (!reduceMotion && t < 1400) ctx.translate(Math.round(rand(-1, 1)), Math.round(rand(-1, 1)));
      ctx.drawImage(GARDEN[1], 0, 0);
      beyPeek(now, true);
      const posAt = launchAt;
      // The rainbow she leaves behind
      if (lift > 0) for (let q = (reduceMotion ? 1500 : t); q > 1100; q -= 16) {
        const p = posAt(q), age = ((reduceMotion ? 1500 : t) - q) / 1600;
        ctx.globalAlpha = Math.max(0, 1 - age);
        RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(Math.round(p.x - 9 + i * 3), Math.round(p.y), 3, 6); });
      }
      ctx.globalAlpha = 1;
      // Puffs of smoke rolling out along the grass
      const grow = Math.min(1, (reduceMotion ? 1500 : t) / 1200);
      for (let i = 0; i < 8; i++) {
        const side = i % 2 ? 1 : -1, d = 6 + Math.floor(i / 2) * 10 * grow;
        ctx.globalAlpha = 0.85 * (1 - Math.min(1, lift * 0.8));
        ctx.fillStyle = i % 3 ? "#ffffff" : "#e6dcff";
        ctx.beginPath(); ctx.arc(64 + side * d, 160 - (i % 3), 4 + grow * 5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      const p = posAt(reduceMotion ? 1500 : t);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(tilt);
      uprightRocket(0, 0, 1, now, lift > 0 ? 24 : 8, lift > 0 ? "calmback" : "calmrest");
      ctx.restore();
      if (!reduceMotion && t > 2300 && t < 3100) { const k = (t - 2300) / 800; ctx.globalAlpha = 1 - k; sparkles(170, 12, 10 + k * 20, now, "#ffffff"); ctx.globalAlpha = 1; }
    } else if (scene === 5) {
      // Beyonce marches out of the coop, hops into her slingshot and pulls it waaay back
      ctx.drawImage(GARDEN[1], 0, 0);
      rocketTrail();
      const walk = Math.min(1, T / 1200), hop = clamp((T - 1200) / 300, 0, 1), pull = clamp((T - 1600) / 1100, 0, 1);
      const ease = 1 - Math.pow(1 - pull, 2), pocket = [SLING.rest[0] + (SLING.pulled[0] - SLING.rest[0]) * ease, SLING.rest[1] + (SLING.pulled[1] - SLING.rest[1]) * ease];
      slingshot(hop < 1 ? SLING.rest : pocket, false);
      const k = 0.55, step = walk < 1 && !reduceMotion ? -Math.abs(Math.round(Math.sin(now / 90) * 2)) : 0;
      let bx, by;
      if (hop < 1) { bx = 250 - walk * 70 + (hop * (pocket[0] - 180)); by = 158 - hop * (158 - pocket[1]) - Math.sin(hop * Math.PI) * 18 + step; }
      else { bx = pocket[0]; by = pocket[1] + 6; }
      const wing = hop > 0 && hop < 1 && !reduceMotion ? "up" : "rest";
      if (hop <= 0) { ctx.save(); ctx.translate(Math.round(bx), 0); ctx.scale(-1, 1); ctx.drawImage(BEY.calmrest, -20, Math.round(by - 33), 72 * k, 64 * k); ctx.restore(); }   // marching over
      else ctx.drawImage(BEY["calm" + wing] || BEY.calmrest, Math.round(bx - 20), Math.round(by - 33), 72 * k, 64 * k);
      if (hop >= 1) slingshot(pocket, true);
      if (pull >= 1) { bubble(bx + 4, by - 44, "!", "#e8352e"); if (!reduceMotion) { ctx.fillStyle = "#9fd8f2"; ctx.fillRect(Math.round(bx + 16), Math.round(by - 30 + (now / 60) % 6), 2, 3); } }
    } else if (scene === 6) {
      // BOING! Off she goes, spinning, after Riot
      ctx.drawImage(GARDEN[1], 0, 0);
      rocketTrail();
      const snap = clamp((T - 150) / 120, 0, 1), u = clamp((T - 200) / 1000, 0, 1);
      const wob = snap >= 1 && T < 900 && !reduceMotion ? Math.sin(T / 30) * 6 * (1 - (T - 270) / 630) : 0;
      const pocket = snap < 1 ? [SLING.pulled[0] + (SLING.rest[0] - SLING.pulled[0]) * snap, SLING.pulled[1] + (SLING.rest[1] - SLING.pulled[1]) * snap] : [SLING.rest[0] + wob, SLING.rest[1] - wob * 0.4];
      slingshot(pocket, false); slingshot(pocket, true);
      const path = (v) => ({ x: 122 + v * 230, y: 128 - v * 170 + v * v * 10 });
      // Feathers she leaves behind, drifting down
      for (let i = 0; i < 6; i++) {
        const at = 0.08 + i * 0.12; if (u < at) continue;
        const p = path(at), age = (T - 200 - at * 1000) / 1000;
        ctx.globalAlpha = Math.max(0, 1 - age / 2.2);
        const fx = Math.round(p.x + Math.sin(age * 3 + i) * 6), fy = Math.round(p.y + age * 22);
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(age * 3 + i) * 0.6);
        ctx.fillStyle = i % 2 ? "#3a2418" : "#8a5428"; ctx.beginPath(); ctx.ellipse(0, 0, 2.2, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#c88a48"; ctx.fillRect(0, -4, 1, 8);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (u > 0 && u < 1) {
        const p = path(u);
        ctx.strokeStyle = "rgba(255, 255, 255, .7)"; ctx.lineWidth = 1;
        [[-6, 4], [-2, 9], [-9, -1]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.moveTo(p.x + dx - 4, p.y + dy + 6); ctx.lineTo(p.x + dx - 16, p.y + dy + 15); ctx.stroke(); });
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(reduceMotion ? -0.5 : u * 9);
        ctx.drawImage(BEY.calmup || BEY.calmrest, -20, -18, 72 * 0.55, 64 * 0.55);
        ctx.restore();
      } else if (u <= 0) ctx.drawImage(BEY.calmrest, SLING.pulled[0] - 20, SLING.pulled[1] - 27, 72 * 0.55, 64 * 0.55);
      if (!reduceMotion && T > 1250 && T < 2000) { const k = (T - 1250) / 750; ctx.globalAlpha = 1 - k; sparkles(304, 10, 8 + k * 18, now, "#ffd6e6"); ctx.globalAlpha = 1; }
      if (reduceMotion) { const p = path(0.5); ctx.drawImage(BEY.calmup || BEY.calmrest, p.x - 20, p.y - 18, 72 * 0.55, 64 * 0.55); }
    }
    ctx.restore();
    // A quick fade in on each new page
    if (!reduceMotion && t < 300) { ctx.fillStyle = `rgba(10, 6, 32, ${1 - t / 300})`; ctx.fillRect(0, 0, W, 186); }
    storyBox(sc.text, reduceMotion ? sc.text.length : Math.floor(t / TYPE_MS), now);
    if (scene === STORY.length - 1 && !reduceMotion && t > Math.max(sc.text.length * TYPE_MS, sc.min) + 2000) { ctx.fillStyle = `rgba(255, 250, 255, ${Math.min(1, (t - Math.max(sc.text.length * TYPE_MS, sc.min) - 2000) / 600)})`; ctx.fillRect(0, 0, W, H); }
  }

  // The blast-off: Riot rides her rocket in, revs up, and zooms across the stars
  function rocketAt(ms) {
    const t = clamp(ms / LAUNCH_MS, 0, 1);
    if (t < 0.36) { const k = 1 - Math.pow(1 - t / 0.36, 2); return { x: -70 + k * 180, y: 215 - k * 87, a: -0.4 * (1 - k) }; }
    if (t < 0.58) return { x: 110, y: 128, a: 0 };
    const k = (t - 0.58) / 0.42;
    return { x: 110 + k * k * 420, y: 128 - k * 8, a: 0 };
  }
  function drawLaunch(now) {
    const ms = reduceMotion ? LAUNCH_MS * 0.5 : stateT, t = ms / LAUNCH_MS, blast = t > 0.58, v = blast ? (t - 0.58) / 0.42 : 0;
    drawSpace(now);
    // Warp speed: the stars stretch into streaks
    if (blast) { stars.forEach((st) => { if (st.z < 0.1) return; ctx.globalAlpha = 0.3 + v * 0.6; ctx.fillStyle = st.z > 0.3 ? "#ffffff" : "#c9b8f2"; ctx.fillRect(Math.round(st.x), Math.round(st.y), Math.round(3 + v * 90 * st.z), 1); }); ctx.globalAlpha = 1; }
    const p = rocketAt(ms), rev = t > 0.3 && t < 0.62 && !reduceMotion, sx = rev ? Math.round(Math.sin(now / 18) * 1.5) : 0;
    // A rainbow out the back once she's going, and puffs of smoke
    if (blast) for (let x = -10; x < p.x - 50; x += 2) { ctx.globalAlpha = clamp((x + 10) / 120, 0, 1); RAINBOW.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x, Math.round(p.y - 12 + i * 4 + Math.sin(x / 12 + now / 70) * 1.5), 2, 4); }); }
    ctx.globalAlpha = 1;
    for (let i = 16; i >= 1; i--) {
      const q = ms - i * 60;
      if (q < 0) continue;
      const pp = rocketAt(q), age = i / 16;
      ctx.globalAlpha = (1 - age) * 0.75;
      ctx.fillStyle = i % 2 ? "#ffffff" : "#e6dcff";
      ctx.beginPath(); ctx.arc(pp.x - 54 - age * 14, pp.y + 2 + age * 8 + Math.sin(i * 2.3) * 4, 4 + age * 13, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(Math.round(p.x) + sx, Math.round(p.y));
    ctx.rotate(p.a);
    ctx.scale(1.6, 1.6);
    // The flame: little while she revs, huge when she goes
    const f = reduceMotion ? 1 : Math.floor(now / 45) % 3, n = blast ? 22 + f * 5 : rev ? 10 + f * 3 : 6 + f * 2;
    [[n, 12, "#ff5a8a"], [n * 0.75, 8, "#ffa24a"], [n * 0.5, 4, "#fff6c2"]].forEach(([len, h, c]) => { ctx.fillStyle = c; ctx.fillRect(Math.round(-32 - len), Math.round(-h / 2), Math.round(len), h); });
    // Riot rides on top, holding on tight
    const wing = reduceMotion ? "back" : blast ? "back" : ["up", "back", "down", "back"][Math.floor(now / 110) % 4];
    riotAt("calm" + wing, -30, -38, 0.5, now);
    ctx.drawImage(ROCKET, -35, -14);
    ctx.restore();
    if (t > 0.26 && t < 0.58) text("Hold on, Riot!", 160, 196, { font: "logo", size: 16, color: "#ffffff", outline: "#3a2080", ow: 3 });
    if (blast && t < 0.92) { const pop = Math.min(1, v * 6); ctx.save(); ctx.translate(160, 64); ctx.scale(pop, pop); rainbowWord("BLAST OFF!", 0, 0, 38, 2); ctx.restore(); }
    if (t > 0.84 && !reduceMotion) { ctx.fillStyle = `rgba(255, 250, 255, ${Math.min(1, (t - 0.84) / 0.16)})`; ctx.fillRect(0, 0, W, H); }
    if (stateT > 500) text(touch ? "TAP TO SKIP" : "SPACE TO SKIP", 314, 8, { size: 4, align: "right", color: "#c9b8f2", outline: false });
  }
  // An achievement pops up while Riot flies
  function drawToast() {
    const q = toasts[0];
    if (!q) return;
    const y = state === "over" ? 1 : zoneT > 0 ? 76 : 25, k = clamp(Math.min(q.t / 200, (2800 - q.t) / 300), 0, 1);
    ctx.globalAlpha = k;
    pill(52, y, 216, 24, "rgba(43, 26, 82, .95)", "#ffe27c");
    centered(TROPHY, 68, y + 12);
    text("ACHIEVEMENT!", 80, y + 7, { size: 5, align: "left", color: "#ffe27c", outline: false });
    text(q.a.name.toUpperCase(), 80, y + 17, { size: 6, align: "left", color: "#ffffff", outline: false });
    const th = GEAR[q.a.gear].toast || (GEAR[q.a.gear].toast = thumbFor(q.a.gear));
    text("NEW!", 240, y + 6, { size: 4, color: "#ff8cc6", outline: false });
    ctx.drawImage(th, 244, y + 3, 18, 18);
    ctx.globalAlpha = 1;
  }
  function drawOver(now) {
    panel(26, 34, 268, 198);
    text("Touchdown!", W / 2, 58, { font: "logo", size: 34, color: "#ffe27c", outline: INK, ow: 5 });
    text(`SCORE ${score}`, W / 2, 84, { size: 10, color: INK, outline: false });
    if (newBest) { if (reduceMotion || Math.floor(now / 300) % 2 === 0) text("NEW BEST!", W / 2, 99, { size: 7, color: "#ff5a3c", outline: false }); }
    else text(`BEST ${best}`, W / 2, 99, { size: 7, color: "#7d5ad4", outline: false });
    text(`FLEW ${Math.floor(dist)} LY   SNACKS ${stats.worms + stats.corn}`, W / 2, 113, { size: 7, color: INK, outline: false });
    text(`PLUCKED ${stats.plucked}   TOP MULTIPLIER x${stats.topMult}`, W / 2, 125, { size: 6, color: INK, outline: false });
    text(`MADE IT TO: ${ZONES[zone].name.toUpperCase()}`, W / 2, 138, { size: 6, color: "#2a8a5a", outline: false });
    if (newGear.length) {
      const names = newGear.map((id) => GEAR[id].name.toUpperCase());
      if (reduceMotion || Math.floor(now / 400) % 2 === 0) text(`NEW OUTFIT: ${names[0]}${names.length > 1 ? ` + ${names.length - 1} MORE` : ""}!`, W / 2, 151, { size: 5, color: "#d4377f", outline: false });
    } else text(quip, W / 2, 151, { size: 5, color: "#7d5ad4", outline: false });
    text(`RANK: ${rankFor(score).toUpperCase()}`, W / 2, 164, { size: 7, color: "#ff5a3c", outline: false });
    riotAt("calmrest", 40, 168, 2 / 3, now);
  }

  function draw(now) {
    if (dlg && dlg.paint) dlg.paint(now);
    ctx.setTransform(K, 0, 0, K, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (state === "intro") { drawIntro(now); return; }
    if (state === "title") { drawTitle(now); return; }
    if (state === "launch") { drawLaunch(now); return; }
    if (shakeT > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
    drawSpace(now);
    drawThings(now);
    drawSaucer(now);
    drawTrail(now);
    drawRiot(now);
    drawBey(now);
    drawDust(now);
    drawFx();
    drawHud(now);
    if (state === "ready") text(stateT < 1000 ? "Ready?" : "FLAP!", W / 2, 84, { font: "logo", size: 44, color: "#ffd23f", outline: INK, ow: 6 });
    else if (state === "paused") drawPaused();
    else if (state === "over") drawOver(now);
    else drawZone();
    if (state === "ready" && stateT < 450 && !reduceMotion) { ctx.fillStyle = `rgba(255, 250, 255, ${1 - stateT / 450})`; ctx.fillRect(0, 0, W, H); }
    drawToast();
  }

  /* ---------- Input ---------- */
  function releaseAll() {
    keys.up = keys.down = 0;
    aimY = null;
    [padUp, padDown, padPluck].forEach((b) => b.classList.remove("is-down"));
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
    if (scoresOpen() || dialogOpen()) return;
    if (state === "intro") introNext();
    else if (state === "title") titleNext();
    else if (state === "launch") { if (stateT < LAUNCH_MS - 250) stateT = LAUNCH_MS - 250; }
    else if (state === "paused") resume();
    else if (state === "over" && stateT > 900) startGame();
  }
  // The title: click to play, then the controls, then blast off
  function titleNext() {
    if (titleStep === 0) { titleStep = 1; SFX.go(); syncMenus(); startBtn.focus({ preventScroll: true }); }
    else startGame();
  }
  startBtn.addEventListener("click", titleNext);
  document.getElementById("again").addEventListener("click", startGame);

  /* ---------- Achievements and the wardrobe: real buttons over the game ---------- */
  let dlg = null;
  const dialogOpen = () => Boolean(dlg);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const btn = (label, cls, onClick) => { const b = el("button", cls, label); b.type = "button"; b.addEventListener("click", onClick); return b; };
  function closeDialog() {
    if (!dlg) return;
    const back = dlg.back;
    dlg.box.remove();
    dlg = null;
    syncMenus();
    if (back && !back.hidden && back.offsetParent) back.focus({ preventScroll: true }); else canvas.focus({ preventScroll: true });
  }
  function openDialog(title, back, cls) {
    if (dlg) dlg.box.remove();
    const box = el("div", "sf-dlg " + cls);
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", title);
    // Keys here belong to the buttons, not the game; Esc closes
    box.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); closeDialog(); } });
    box.addEventListener("pointerdown", (e) => e.stopPropagation());
    box.addEventListener("click", (e) => { if (e.target === box) closeDialog(); });
    const panel = el("div", "sf-panel");
    const head = el("div", "sf-head");
    head.appendChild(el("h2", "", title));
    const x = btn("✕", "sf-x", closeDialog);
    x.setAttribute("aria-label", "Close");
    head.appendChild(x);
    panel.appendChild(head);
    box.appendChild(panel);
    stage.appendChild(box);
    dlg = { box, back, panel };
    return panel;
  }
  function openAchievements(back) {
    const got = ACH.filter((a) => badges.has(a.id)).length;
    const panel = openDialog("🏆 Achievements", back, "sf-ach");
    panel.appendChild(el("p", "sf-sub", `${got} of ${ACH.length} done. Each one unlocks something new for Riot to wear!`));
    const list = el("ul", "sf-list");
    ACH.forEach((a) => {
      const done = badges.has(a.id), li = el("li", done ? "is-done" : "");
      const pic = thumbFor(a.gear, !done);
      pic.className = "sf-thumb";
      li.appendChild(pic);
      const words = el("div", "sf-words");
      words.appendChild(el("b", "", a.name));
      words.appendChild(el("span", "", a.desc + "."));
      words.appendChild(el("small", "", (done ? "Unlocked: " : "Unlocks: ") + GEAR[a.gear].name));
      li.appendChild(words);
      li.appendChild(el("span", "sf-mark", done ? "✓" : "🔒"));
      list.appendChild(li);
    });
    panel.appendChild(list);
    const row = el("div", "sf-buttons");
    const w = btn("👗 Wardrobe", "", () => openWardrobe(back));
    row.appendChild(w);
    row.appendChild(btn("Close", "alt", closeDialog));
    panel.appendChild(row);
    w.focus({ preventScroll: true });
  }
  const SHELVES = [["head", "Hats"], ["face", "Glasses"], ["neck", "Neck"], ["back", "Back"]];
  function openWardrobe(back) {
    const panel = openDialog("👗 Riot's Wardrobe", back, "sf-ward");
    const fresh = new Set(Object.keys(GEAR).filter((id) => unlocked(id) && !seen.has(id)));
    Object.keys(GEAR).forEach((id) => { if (unlocked(id)) seen.add(id); });
    if (!SHOW_ALL) store.set(SEEN_KEY, JSON.stringify([...seen]));
    const body = el("div", "sf-ward-body");
    const view = el("canvas", "sf-preview");
    view.width = 72; view.height = 64 + HEAD_UP;
    body.appendChild(view);
    const shelves = el("div", "sf-shelves");
    const note = el("p", "sf-note", "Pick something for Riot to wear! Locked ones unlock with achievements.");
    let first = null;
    SHELVES.forEach(([slot, label]) => {
      const sec = el("div", "sf-shelf");
      sec.appendChild(el("h3", "", label));
      const row = el("div", "sf-items");
      [null].concat(Object.keys(GEAR).filter((id) => GEAR[id].slot === slot)).forEach((id) => {
        const open = !id || unlocked(id), ach = id && ACH.find((a) => a.gear === id);
        const b = el("button", "sf-item" + (open ? "" : " is-locked"));
        b.type = "button";
        b.appendChild(thumbFor(id, !open, slot));
        b.appendChild(el("span", "", id ? (open ? GEAR[id].name : "???") : "None"));
        if (fresh.has(id)) b.appendChild(el("i", "sf-new", "NEW"));
        if (!open) { b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-label", `Locked. ${ach.desc} to unlock it.`); }
        const on = () => (outfit[slot] || null) === id || (!id && !wearing().some((w) => GEAR[w].slot === slot));
        b.setAttribute("aria-pressed", String(open && on()));
        const tip = () => { note.textContent = open ? (id ? `${GEAR[id].name}: from "${ach.name}"` : `Nothing on her ${slot === "face" ? "face" : slot}.`) : `🔒 Unlock it: ${ach.desc}.`; };
        b.addEventListener("focus", tip);
        b.addEventListener("mouseenter", tip);
        b.addEventListener("click", () => {
          tip();
          if (!open) { SFX.pluckMiss(); return; }
          if (id) outfit[slot] = id; else delete outfit[slot];
          if (!SHOW_ALL) store.set(OUTFIT_KEY, JSON.stringify(outfit));
          SFX.dress();
          row.querySelectorAll("button").forEach((o) => { if (o.getAttribute("aria-disabled") !== "true") o.setAttribute("aria-pressed", String(o === b)); });
        });
        if (!first && open && id) first = b;
        row.appendChild(b);
      });
      sec.appendChild(row);
      shelves.appendChild(sec);
    });
    body.appendChild(shelves);
    panel.appendChild(body);
    panel.appendChild(note);
    const row = el("div", "sf-buttons");
    row.appendChild(btn("🏆 Achievements", "alt2", () => openAchievements(back)));
    const done = btn("Done!", "", closeDialog);
    row.appendChild(done);
    panel.appendChild(row);
    dlg.paint = (now) => {
      const g = view.getContext("2d");
      g.clearRect(0, 0, view.width, view.height);
      g.imageSmoothingEnabled = false;
      riotAt("calm" + (reduceMotion ? "back" : ["up", "back", "down", "back"][Math.floor(now / 140) % 4]), 0, HEAD_UP, 1, now, g);
    };
    dlg.paint(performance.now());
    (first || done).focus({ preventScroll: true });
  }
  achBtn.addEventListener("click", () => openAchievements(achBtn));
  wardBtn.addEventListener("click", () => openWardrobe(wardBtn));
  overWard.addEventListener("click", () => openWardrobe(overWard));

  // Touch or mouse: hold and drag, and Riot flies toward your finger
  const toY = (e) => { const r = canvas.getBoundingClientRect(); return ((e.clientY - r.top) / r.height) * H; };
  const toX = (e) => { const r = canvas.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * W; };
  let dragId = null;
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    if (e.pointerType === "touch" && !touch) { touch = true; if (playing()) pad.hidden = false; }
    if (state === "title" && !dialogOpen() && shooPeek(toX(e), toY(e))) return;   // shoo, Beyonce!
    if (!playing()) { primary(); return; }
    if (state === "play" && pluck(toX(e), toY(e))) return;   // tapped a rotten tomato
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
  padPluck.addEventListener("pointerdown", (e) => { e.preventDefault(); padPluck.classList.add("is-down"); if (state === "play") pluck(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach((t) => padPluck.addEventListener(t, () => padPluck.classList.remove("is-down")));
  pad.addEventListener("contextmenu", (e) => e.preventDefault());

  const MOVES = { arrowup: "up", w: "up", arrowdown: "down", s: "down" };
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === "Tab") return;
    if (scoresOpen() || dialogOpen()) return; // typing initials, or picking an outfit
    if (e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return; // let buttons work
    const key = e.key.toLowerCase();
    let handled = true;
    if (playing() && MOVES[key]) { keys[MOVES[key]] = 1; aimY = null; }
    else if (state === "play" && (key === "x" || key === " " || key === "enter")) { if (!e.repeat) pluck(); }
    else if (key === " " || key === "enter") { if (!e.repeat) primary(); }
    else if (key === "m") setMuted(!muted);
    else if (key === "p") (state === "paused" ? resume() : pause());
    else if (key === "escape") {
      if (playing()) pause();
      else if (state === "intro") endIntro();
      else if (state === "title" && titleStep) { titleStep = 0; syncMenus(); startBtn.focus({ preventScroll: true }); }
      else if (embedded) { try { window.parent.postMessage({ yvyArcade: "close" }, location.origin); } catch (err) { /* ignore */ } }
    } else handled = false;
    if (handled) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => { const m = MOVES[e.key.toLowerCase()]; if (m) keys[m] = 0; });

  syncMenus();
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
