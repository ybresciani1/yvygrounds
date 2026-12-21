/* Full-screen button for YvyGrounds arcade games (every arcade/<game>/index.html loads this).
   It sits right under the game's sound button (or right above it, when sound is at the bottom).
   Where the browser allows it (computers, Android, iPad, and inside the portal's pop-up player)
   the game goes truly full screen, turned sideways on phones. iPhones don't let web pages go
   full screen, so there the game fills the whole browser window instead (inside the pop-up,
   it asks the portal page to make the pop-up fill the window too). */
(function () {
  "use strict";
  const d = document, root = d.documentElement;
  const stage = d.querySelector(".stage");
  if (!stage) return;
  const mute = d.getElementById("mute"), canvas = stage.querySelector("canvas");
  const embedded = window.self !== window.top;
  const real = Boolean(d.fullscreenEnabled || d.webkitFullscreenEnabled);
  const fsEl = () => d.fullscreenElement || d.webkitFullscreenElement;
  let filled = false;   // the iPhone way: fill the window

  const ICON_IN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 6V1.5H6M10 1.5h4.5V6M14.5 10v4.5H10M6 14.5H1.5V10" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
  const ICON_OUT = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1v5H1M15 6h-5V1M10 15v-5h5M1 10h5v5" fill="none" stroke="currentColor" stroke-width="2.6"/></svg>';
  const btn = d.createElement("button");
  btn.type = "button";
  btn.className = "fs";
  btn.id = "fullscreen";
  stage.appendChild(btn);

  const isFull = () => Boolean(fsEl()) || filled;
  function place() {
    if (!mute || !mute.offsetWidth) { btn.style.top = "8px"; btn.style.left = "8px"; return; }
    const size = mute.offsetWidth, top = mute.offsetTop, low = top > stage.clientHeight / 2;
    btn.style.width = btn.style.height = size + "px";
    btn.style.left = mute.offsetLeft + "px";
    btn.style.top = (low ? top - size - 6 : top + size + 6) + "px";
  }
  function show() {
    const on = isFull();
    d.body.classList.toggle("is-full", on);
    btn.innerHTML = on ? ICON_OUT : ICON_IN;
    btn.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    btn.title = on ? "Leave full screen" : "Full screen";
    requestAnimationFrame(place);
  }
  function fill(on) {
    filled = on;
    if (embedded) { try { window.parent.postMessage({ yvyArcade: "fill", on }, location.origin); } catch (err) { /* ignore */ } }
    if (on) window.scrollTo(0, 0);
    show();
  }
  async function enter() {
    if (!real) { fill(true); return; }
    // Ask for full screen; if the browser says no (or never answers), fill the window instead
    let asked = null;
    try { asked = root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : (root.webkitRequestFullscreen(), null); } catch (err) { fill(true); return; }
    const ok = await Promise.race([
      asked ? asked.then(() => true, () => false) : new Promise(() => {}),
      new Promise((r) => setTimeout(() => r(Boolean(fsEl())), 1200)),
    ]);
    if (!ok && !fsEl()) { fill(true); return; }
    // Phones: turn it sideways (the games are wider than tall)
    try { await screen.orientation.lock("landscape"); } catch (err) { /* computers can't, and that's fine */ }
  }
  function leave() {
    if (fsEl()) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    if (filled) fill(false);
  }

  btn.addEventListener("click", () => {
    (isFull() ? leave : enter)();
    if (canvas) canvas.focus({ preventScroll: true });   // so the game keys keep working
  });
  ["fullscreenchange", "webkitfullscreenchange"].forEach((t) => d.addEventListener(t, () => {
    if (!fsEl()) { try { screen.orientation.unlock(); } catch (err) { /* ignore */ } }
    show();
  }));
  window.addEventListener("resize", place);
  window.addEventListener("load", place);
  show();
})();
