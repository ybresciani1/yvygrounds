// Everybody's voice: little chirps, buzzes and croaks instead of words, made out of simple tones like the rest of the
// sounds. To change one, edit its line below, then listen to it on tools/voices.html.
//   wave: the kind of tone (sine is softest, then triangle, square, sawtooth)   note: how high (12 more is an octave up)
//   gap, len: seconds from one syllable to the next, and how long each lasts   range: how much the pitch wanders in talking
//   bend: how far each syllable slides   sway: [times a second, how far] the pitch wobbles   growl: rattles a second
//   muffle: hides the sharp part of the sound above this many hertz   puff: some breath or scratchiness   vol: loudness
//   happy, upset: tunes, as [how far from its note, when, how long, slide]
const VOICES = {
  suny: { wave: 'triangle', note: 76, gap: 0.085, len: 0.08, range: 5, bend: 3, vol: 0.101,
    happy: [[0, 0, 0.09, 3], [4, 0.1, 0.09, 3], [7, 0.2, 0.09, 3], [12, 0.3, 0.26, 4]], upset: [[3, 0, 0.16, -3], [-2, 0.18, 0.34, -6]] },
  fresita: { wave: 'square', note: 89, gap: 0.055, len: 0.045, range: 5, bend: 2, muffle: 5000, vol: 0.065,
    happy: [[0, 0, 0.05, 2], [5, 0.06, 0.05, 2], [0, 0.12, 0.05, 2], [5, 0.18, 0.05, 2], [9, 0.24, 0.16, 3]], upset: [[4, 0, 0.07, -2], [2, 0.08, 0.07, -2], [0, 0.16, 0.07, -2], [-3, 0.24, 0.2, -5]] },
  pepita: { wave: 'triangle', note: 60, gap: 0.12, len: 0.12, range: 3, bend: 1, muffle: 2200, vol: 0.111,
    happy: [[0, 0, 0.13, 2], [5, 0.15, 0.13, 2], [9, 0.3, 0.36, 1]], upset: [[0, 0, 0.22, -2], [-5, 0.25, 0.42, -4]] },
  spider: { wave: 'sine', note: 70, gap: 0.11, len: 0.13, range: 4, bend: -1, sway: [6, 0.35], puff: 0.12, vol: 0.086,
    happy: [[0, 0, 0.14, 1], [3, 0.11, 0.14, 1], [7, 0.22, 0.14, 1], [12, 0.33, 0.42, 0]], upset: [[5, 0, 0.26, -2], [0, 0.26, 0.46, -4]] },
  worm: { wave: 'triangle', note: 66, gap: 0.12, len: 0.13, range: 4, bend: 2, sway: [13, 1.6], vol: 0.101,
    happy: [[0, 0, 0.16, 5], [4, 0.17, 0.16, 5], [7, 0.34, 0.34, 6]], upset: [[4, 0, 0.55, -10]] },
  snail: { wave: 'triangle', note: 58, gap: 0.3, len: 0.34, range: 3, bend: -1.5, muffle: 1600, vol: 0.1,
    happy: [[0, 0, 0.4, 3], [7, 0.42, 0.7, 2]], upset: [[2, 0, 0.45, -3], [-3, 0.46, 0.7, -5]] },
  toad: { wave: 'square', note: 48, gap: 0.17, len: 0.14, range: 2, bend: 4, growl: 30, muffle: 1500, vol: 0.163,
    happy: [[0, 0, 0.12, 5], [5, 0.14, 0.2, 6], [0, 0.42, 0.12, 5], [7, 0.56, 0.26, 7]], upset: [[0, 0, 0.5, -7]] },
  bee: { wave: 'sawtooth', note: 62, gap: 0.12, len: 0.12, range: 3, bend: 1, sway: [28, 0.9], muffle: 2600, vol: 0.116,
    happy: [[0, 0, 0.2, 7], [7, 0.2, 0.2, -4], [4, 0.4, 0.36, 8]], upset: [[5, 0, 0.2, -3], [0, 0.22, 0.42, -6]] },
  crow: { wave: 'sawtooth', note: 67, gap: 0.2, len: 0.17, range: 2, bend: -5, growl: 55, puff: 0.35, muffle: 3200, vol: 0.161,
    happy: [[2, 0, 0.14, -3], [2, 0.18, 0.14, -3], [5, 0.36, 0.3, -5]], upset: [[0, 0, 0.6, -11]] },
  lola: { wave: 'triangle', note: 82, gap: 0.07, len: 0.06, range: 4, bend: -1, sway: [20, 0.5], vol: 0.101,
    happy: [[0, 0, 0.06, 0], [2, 0.07, 0.06, 0], [0, 0.14, 0.06, 0], [2, 0.21, 0.06, 0], [5, 0.28, 0.06, 0], [9, 0.35, 0.24, 1]], upset: [[4, 0, 0.12, -1], [1, 0.13, 0.12, -1], [-3, 0.26, 0.3, -4]] },
  plant: { wave: 'sine', note: 79, gap: 0.12, len: 0.2, range: 7, bend: 0, vol: 0.072,
    happy: [[0, 0, 0.25, 0], [4, 0.09, 0.25, 0], [7, 0.18, 0.25, 0], [12, 0.27, 0.25, 0], [16, 0.36, 0.5, 0]], upset: [[4, 0, 0.3, -1], [0, 0.24, 0.3, -1], [-5, 0.48, 0.6, -5]] },
  nico: { wave: 'square', note: 84, gap: 0.045, len: 0.035, range: 7, bend: -2, muffle: 4500, vol: 0.069,
    happy: [[0, 0, 0.04, 0], [4, 0.05, 0.04, 0], [0, 0.1, 0.04, 0], [4, 0.15, 0.04, 0], [7, 0.2, 0.04, 0], [4, 0.25, 0.04, 0], [7, 0.3, 0.04, 0], [12, 0.35, 0.14, 2]], upset: [[7, 0, 0.05, -4], [5, 0.07, 0.05, -4], [3, 0.14, 0.05, -4], [1, 0.21, 0.05, -4], [-2, 0.28, 0.22, -8]] },
  monty: { wave: 'sawtooth', note: 51, gap: 0.14, len: 0.13, range: 3, bend: -1, muffle: 900, vol: 0.153,
    happy: [[0, 0, 0.16, 1], [4, 0.18, 0.16, 1], [7, 0.36, 0.32, 0]], upset: [[0, 0, 0.2, -2], [0, 0.24, 0.2, -2], [-4, 0.48, 0.4, -4]] },
  skipper: { wave: 'square', note: 69, gap: 0.12, len: 0.1, range: 5, bend: 0, muffle: 1800, vol: 0.068,
    happy: [[0, 0, 0.09, 0], [0, 0.12, 0.05, 0], [5, 0.19, 0.12, 0], [7, 0.33, 0.12, 0], [12, 0.47, 0.34, 0]], upset: [[0, 0, 0.3, 0], [-5, 0.32, 0.55, -1]] },
  merry: { wave: 'triangle', note: 80, gap: 0.1, len: 0.11, range: 6, bend: 1, sway: [7, 0.4], vol: 0.099,
    happy: [[0, 0, 0.12, 0], [7, 0.12, 0.12, 0], [4, 0.24, 0.12, 0], [12, 0.36, 0.4, 0]], upset: [[7, 0, 0.2, -2], [3, 0.2, 0.2, -2], [0, 0.4, 0.42, -4]] },
  pop: { wave: 'sine', note: 70, gap: 0.09, len: 0.045, range: 5, bend: 12, vol: 0.116,
    happy: [[0, 0, 0.04, 12], [3, 0.09, 0.04, 12], [6, 0.18, 0.04, 12], [9, 0.24, 0.04, 12], [14, 0.34, 0.08, 14]], upset: [[4, 0, 0.09, -9], [0, 0.14, 0.09, -9], [-4, 0.3, 0.2, -10]] },
  burt: { wave: 'sawtooth', note: 57, gap: 0.09, len: 0.07, range: 3, bend: 1, growl: 42, puff: 0.25, muffle: 2200, vol: 0.201,
    happy: [[0, 0, 0.07, 2], [3, 0.09, 0.07, 2], [0, 0.18, 0.07, 2], [3, 0.27, 0.07, 2], [8, 0.36, 0.22, 3]], upset: [[2, 0, 0.2, -3], [-3, 0.22, 0.38, -5]] },
  fluff: { wave: 'sine', note: 84, gap: 0.14, len: 0.2, range: 5, bend: 2, sway: [5, 0.5], puff: 0.3, vol: 0.071,
    happy: [[0, 0, 0.3, 4], [5, 0.24, 0.3, 4], [10, 0.48, 0.55, 5]], upset: [[7, 0, 0.4, -4], [2, 0.36, 0.6, -7]] },
  gramps: { wave: 'sawtooth', note: 47, gap: 0.16, len: 0.17, range: 3, bend: -1.5, sway: [7, 0.7], muffle: 1000, puff: 0.12, vol: 0.13,
    happy: [[0, 0, 0.2, 2], [4, 0.2, 0.2, 2], [7, 0.4, 0.2, 1], [12, 0.6, 0.4, -1]], upset: [[2, 0, 0.18, -3], [2, 0.22, 0.18, -3], [-3, 0.44, 0.45, -4]] },
  amanda: { wave: 'triangle', note: 74, gap: 0.13, len: 0.15, range: 5, bend: -2, sway: [6, 0.5], vol: 0.1,
    happy: [[0, 0, 0.14, 1], [4, 0.13, 0.14, 1], [7, 0.26, 0.14, 1], [12, 0.39, 0.55, -3]], upset: [[7, 0, 0.35, -5], [2, 0.34, 0.5, -7]] },
  gus: { wave: 'triangle', note: 56, gap: 0.13, len: 0.12, range: 3, bend: 1, puff: 0.45, vol: 0.11,
    happy: [[0, 0, 0.16, 3], [3, 0.2, 0.18, 3], [7, 0.42, 0.22, 4], [14, 0.7, 0.3, -14]], upset: [[0, 0, 0.2, 2], [3, 0.24, 0.2, 2], [-2, 0.5, 0.4, -4]] },
  doug: { wave: 'triangle', note: 54, gap: 0.25, len: 0.28, range: 2, bend: -2, sway: [3, 0.6], muffle: 1500, vol: 0.14,
    happy: [[0, 0, 0.3, 3], [5, 0.32, 0.3, 3], [9, 0.64, 0.45, 2]], upset: [[0, 0, 0.8, -8]] },
  lou: { wave: 'square', note: 71, gap: 0.1, len: 0.08, range: 9, bend: 0, muffle: 2400, vol: 0.05,
    happy: [[-5, 0, 0.09, 0], [7, 0.1, 0.09, 0], [-2, 0.2, 0.09, 0], [10, 0.3, 0.09, 0], [0, 0.42, 0.28, 0], [12, 0.42, 0.28, 0]], upset: [[0, 0, 0.14, -2], [7, 0.15, 0.14, -2], [-4, 0.32, 0.4, -3], [3, 0.32, 0.4, -3]] },
  hilda: { wave: 'sine', note: 81, gap: 0.075, len: 0.07, range: 3, bend: 0, sway: [22, 1.2], vol: 0.11,
    happy: [[0, 0, 0.22, 0], [5, 0.26, 0.22, 0], [0, 0.52, 0.12, 0], [5, 0.65, 0.12, 0], [9, 0.78, 0.25, 0]], upset: [[0, 0, 0.3, 0], [0, 0.38, 0.3, 0], [-7, 0.76, 0.3, -1]] },
};

/* Hopping, for the four who can be played: the spring, and the landing. */
const HOPS = {
  suny: { up: [[0, 0, 0.24, 13]], sway: [16, 0.8], land: [[70, 0.05, 0.07]] },
  fresita: { up: [[0, 0, 0.1, 9]], land: [[84, 0, 0.05, 1.2]] },
  pepita: { up: [[-5, 0, 0.26, 7]], land: [[58, 0, 0.16, 2], [46, 0.02, 0.22, 2]] },
  spider: { up: [[0, 0, 0.26, 8]], land: Array.from({ length: 8 }, (_, i) => [84 - (i % 3) * 2, i * 0.03, 0.035, 1.3]) },
};

const Voices = (() => {
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  let hiss = null;
  /** One syllable. */
  function syllable(ac, out, v, note, when, len, bend = 0, loud = 1) {
    const o = ac.createOscillator(), g = ac.createGain(), end = when + len, peak = v.vol * loud, off = [];
    let from = o;
    o.type = v.wave;
    o.frequency.setValueAtTime(hz(note), when);
    o.frequency.exponentialRampToValueAtTime(hz(note + bend), end);
    const wobble = (rate, by, target) => { const w = ac.createOscillator(), a = ac.createGain(); w.frequency.value = rate; a.gain.value = by; w.connect(a).connect(target); off.push(w); };
    if (v.sway) wobble(v.sway[0], v.sway[1] * 100, o.detune);
    if (v.muffle) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = v.muffle; from.connect(f); from = f; }
    if (v.growl) { const r = ac.createGain(); r.gain.value = 0.6; wobble(v.growl, 0.4, r.gain); from.connect(r); from = r; }
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(peak, when + Math.min(0.012, len * 0.25));
    g.gain.setValueAtTime(peak, when + len * 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    from.connect(g).connect(out);
    if (v.puff) {
      if (!hiss) { hiss = new AudioBuffer({ length: 22050, sampleRate: 44100 }); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain();
      s.buffer = hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = Math.min(6000, hz(note) * 2.5); a.gain.value = v.puff * 2;
      s.connect(f).connect(a).connect(g);
      off.push(s);
    }
    [o, ...off].forEach((n) => { n.start(when); n.stop(end + 0.03); });
  }
  /** Say something. mood: talk, happy, upset, hop or land; text sets how long the talking goes on. */
  function speak(ac, out, who, mood, when, text = '') {
    const v = VOICES[who], h = HOPS[who];
    if (!v) return;
    if (mood === 'hop') return h?.up.forEach(([n, d, len, bend]) => syllable(ac, out, { ...v, sway: h.sway ?? v.sway }, v.note + n, when + d, len, bend, 0.8));
    if (mood === 'land') return h?.land.forEach(([n, d, len, loud = 1]) => syllable(ac, out, { wave: 'triangle', vol: 0.07 }, n, when + d, len, -10, loud));
    if (mood !== 'talk') return v[mood].forEach(([n, d, len, bend]) => syllable(ac, out, v, v.note + n, when + d, len, bend, 0.9));
    // (longer sentences get more syllables, up to about a second; questions end high, and shouts are higher and louder)
    const many = Math.max(2, Math.min(Math.round(text.length / 9), Math.floor(1.1 / v.gap))), asks = /\?\W*$/.test(text), shouts = /!\W*$/.test(text);
    for (let i = 0, n = 0; i < many; i++) {
      const last = i === many - 1;
      n = last ? (asks ? v.range : shouts ? v.range * 0.7 : -2) : n * 0.4 + (Math.random() - 0.5) * 2 * v.range * 0.8;
      syllable(ac, out, v, v.note + n + (shouts ? 1 : 0), when + i * v.gap, v.len * (last ? 1.5 : 1), last && asks ? Math.abs(v.bend) + 2 : v.bend, (shouts ? 0.75 : 0.6) * (0.85 + Math.random() * 0.3));
    }
  }
  return { speak };
})();
