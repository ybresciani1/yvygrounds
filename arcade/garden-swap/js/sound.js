// All the sound effects and the music are made here, out of simple tones (there are no sound files).
const Sound = (() => {
  let ac = null, out = null, on = localStorage.getItem('garden-swap-sound') !== 'off', timer = 0, step = 0, at = 0, mouth = null;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  function tone(note, when, length, { type = 'square', vol = 0.05, slide = 0 } = {}) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(hz(note), when);
    if (slide) o.frequency.linearRampToValueAtTime(hz(note + slide), when + length);
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(g).connect(out);
    o.start(when);
    o.stop(when + length + 0.02);
  }
  // (a sunny little tune: 8 bars of 8 steps; 0 is a rest)
  let which = 1;
  const TUNE2 = [67, 0, 0, 71, 74, 0, 71, 0, 72, 0, 76, 0, 74, 72, 71, 0, 69, 0, 0, 72, 76, 0, 72, 0, 74, 0, 71, 0, 67, 0, 0, 0,
    67, 0, 0, 71, 74, 0, 79, 0, 78, 0, 76, 0, 74, 0, 72, 0, 71, 0, 72, 74, 76, 74, 72, 71, 69, 0, 66, 0, 67, 0, 0, 0];
  // (chapter 3: tiptoeing through the mushrooms)
  const TUNE3 = [69, 0, 72, 0, 76, 0, 0, 75, 76, 0, 72, 0, 69, 0, 0, 0, 67, 0, 71, 0, 74, 0, 0, 73, 74, 0, 71, 0, 67, 0, 0, 0,
    65, 0, 69, 0, 72, 0, 76, 0, 74, 0, 72, 0, 69, 0, 72, 0, 71, 0, 0, 68, 71, 0, 76, 0, 69, 0, 0, 72, 69, 0, 0, 0];
  const BASS3 = [45, 45, 43, 43, 41, 41, 40, 45];
  const BASS2 = [43, 48, 45, 43, 43, 50, 48, 43];
  const TUNE = [72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 81, 79, 77, 0, 74, 0, 76, 0, 79, 0, 84, 0, 79, 0, 81, 79, 77, 76, 74, 0, 0, 0,
    72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 81, 79, 77, 0, 81, 0, 79, 0, 84, 83, 81, 79, 77, 74, 72, 0, 76, 0, 72, 0, 0, 0];
  const BASS = [48, 53, 48, 55, 48, 53, 55, 48];
  function play() {
    while (at < ac.currentTime + 0.4) {
      const n = [TUNE, TUNE2, TUNE3][which - 1][step % 64], root = [BASS, BASS2, BASS3][which - 1][Math.floor((step % 64) / 8)];
      if (n) tone(n, at, 0.24, { type: 'triangle', vol: 0.06 });
      if (step % 4 === 0) tone(root, at, 0.3, { type: 'triangle', vol: 0.08 });
      if (step % 4 === 2) { tone(root + 12, at, 0.1, { type: 'triangle', vol: 0.035 }); tone(root + (which === 3 && step % 64 < 16 || which === 3 && step % 64 > 55 ? 15 : 16), at, 0.1, { type: 'triangle', vol: 0.03 }); }
      step++;
      at += 0.2;
    }
  }
  const music = (go) => { clearInterval(timer); if (go && ac) { at = ac.currentTime + 0.1; timer = setInterval(play, 150); } };
  const fx = (list, opts) => { if (!ac || !on) return; list.forEach(([n, d, len = 0.12]) => tone(n, ac.currentTime + d, len, opts)); };
  document.addEventListener('visibilitychange', () => music(on && !document.hidden));
  return {
    /** Browsers only allow sound after a tap or a key, so this runs on the first one. */
    wake() {
      if (ac) return;
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
      out = ac.createGain();
      out.connect(ac.destination);
      music(on);
    },
    get on() { return on; },
    toggle() { on = !on; localStorage.setItem('garden-swap-sound', on ? 'on' : 'off'); music(on); return on; },
    /** Each chapter has its own tune. */
    tune(n) { which = n; step = 0; },
    /** A character's own voice (see voices.js). Whoever was speaking before stops. */
    voice(who, mood = 'talk', text = '', wait = 0) {
      if (!ac || !on) return;
      if (mood !== 'land') { mouth?.gain.setTargetAtTime(0, ac.currentTime, 0.015); mouth = ac.createGain(); mouth.connect(out); }
      Voices.speak(ac, mouth ?? out, who, mood, ac.currentTime + 0.01 + wait, text);
    },
    bonk: () => fx([[45, 0, 0.12]], { vol: 0.07, slide: -9 }),
    get: () => fx([[72, 0], [76, 0.08], [79, 0.16], [84, 0.24, 0.25]], { vol: 0.05 }),
    no: () => fx([[58, 0, 0.14], [54, 0.14, 0.22]], { vol: 0.045 }),
    grow: () => fx([[60, 0], [64, 0.1], [67, 0.2], [72, 0.3], [76, 0.4], [79, 0.5], [84, 0.6, 0.5]], { type: 'triangle', vol: 0.12 }),
    water: () => fx([[84, 0, 0.07], [80, 0.08, 0.07], [86, 0.16, 0.07], [79, 0.24, 0.07], [83, 0.32, 0.07]], { type: 'sine', vol: 0.09, slide: 5 }),
    page: () => fx([[79, 0, 0.05], [83, 0.05, 0.05]], { vol: 0.025 }),
  };
})();
