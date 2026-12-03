/* ============================================================
   Scenes: show silhouettes, switch with ← →, auto-advance timer
   ============================================================ */
const SCENE_SECONDS = 15;
const COUNTDOWN = 5;      // the last seconds of each scene count down to a webcam photo
const PHOTO_SECONDS = 6;  // how long the photo stays up before the next scene
// When the countdown ends, the timer, countdown and preview are hidden first, and the photo is taken
// this long after, so they're off the wall by the time the camera grabs its frame (cameras lag a bit)
const SNAP_DELAY = 0.4;   // seconds
const UPDATE_CHECK_SECONDS = 60; // how often to check whether a newer version is live
const VERSION = new URL(document.currentScript.src).searchParams.get("v"); // the ?v= this page loaded

const SVG_NS = "http://www.w3.org/2000/svg";
const GAP = 12;     // space between neighbouring figures in a group (0 = touching)
const ICON_H = 210; // default height of an icon, in scene units
const BAND = 6;     // height of the slices used to pack figures together

const stage = document.getElementById("stage");
const timerEl = document.getElementById("timer");
const timerText = document.getElementById("timerText");
const timerRing = document.getElementById("timerRing");
const RING_LEN = 2 * Math.PI * 27;

function el(tag, attrs, parent) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
}

/* ---------- Icons (icons.js) ---------- */
// Measure each icon once: draw it on a small hidden canvas and record, for every pixel row,
// the leftmost and rightmost filled pixel. Groups use these spans to pack tightly.
const RASTER = 400; // canvas size (pixels) for the icon's longer side
const iconCache = {};
function iconData(name) {
  if (iconCache[name]) return iconCache[name];
  if (!ICONS[name]) throw new Error(`No icon called "${name}" in icons.js`);
  // An icon is path data, or { d, evenodd: true } when its holes are cut with the even-odd fill rule
  const entry = ICONS[name];
  const d = typeof entry === "string" ? entry : entry.d;
  const rule = entry.evenodd ? "evenodd" : "nonzero";
  const svg = el("svg", { width: 0, height: 0, style: "position:absolute;visibility:hidden" }, document.body);
  const box = el("path", { d }, svg).getBBox();
  svg.remove();

  const R = RASTER / Math.max(box.width, box.height); // pixels per icon unit
  const w = Math.ceil(box.width * R) + 2, h = Math.ceil(box.height * R) + 2;
  const ctx = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d", { willReadFrequently: true });
  ctx.setTransform(R, 0, 0, R, 1 - box.x * R, 1 - box.y * R);
  ctx.fill(new Path2D(d), rule);
  const px = ctx.getImageData(0, 0, w, h).data;
  const rows = []; // [y, xLeft, xRight] in icon units
  for (let r = 0; r < h; r++) {
    let lo = -1, hi = -1;
    for (let c = 0; c < w; c++) if (px[(r * w + c) * 4 + 3] > 64) { if (lo < 0) lo = c; hi = c; }
    if (lo >= 0) {
      const toX = (c) => box.x + (c - 1) / R;
      rows.push([box.y + (r - 0.5) / R, toX(lo), toX(hi + 1)]);
    }
  }
  return (iconCache[name] = { d, rule, box, rows });
}

// Scale an icon so its top-to-floor span is h, centre it on x = 0 and stand it on y = 0.
// fig.floor / fig.top (in the icon's own units) move those lines in, so anything below the
// floor or above the top goes off screen.
function placeIcon(fig) {
  const { d, rule, box, rows } = iconData(fig.icon);
  const floor = fig.floor ?? box.y + box.height;
  const top = fig.top ?? box.y;
  const s = (fig.h || ICON_H) / (floor - top);
  const sx = fig.flip ? -s : s;
  const m = [sx, 0, 0, s, -sx * (box.x + box.width / 2), -s * floor];
  const spans = rows.map(([y, a, b]) => {
    const xa = sx * a + m[4], xb = sx * b + m[4];
    return [s * y + m[5], Math.min(xa, xb), Math.max(xa, xb)];
  });
  return { d, rule, m, spans };
}

// Horizontal extent of a figure in thin height bands, so neighbours can tuck together
function profileOf(spans) {
  const bands = new Map();
  let x0 = Infinity, x1 = -Infinity;
  for (const [y, a, b] of spans) {
    x0 = Math.min(x0, a); x1 = Math.max(x1, b);
    const k = Math.floor(y / BAND), e = bands.get(k);
    if (e) { e[0] = Math.min(e[0], a); e[1] = Math.max(e[1], b); }
    else bands.set(k, [a, b]);
  }
  return { bands, x0, x1 };
}

// Slide each figure right up against the ones already placed (GAP apart at the closest
// height), so arms and equipment at different heights can tuck past each other.
function layoutPacked(scene) {
  const sky = new Map(); // band -> rightmost x so far
  const placed = scene.figures.map((fig) => {
    const icon = placeIcon(fig);
    const prof = profileOf(icon.spans);
    let x = sky.size ? -Infinity : 0;
    for (const [b, [lo]] of prof.bands) {
      if (sky.has(b)) x = Math.max(x, sky.get(b) - lo + GAP);
    }
    if (x === -Infinity) x = Math.max(...sky.values()) - prof.x0 + GAP;
    for (const [b, [, hi]] of prof.bands) sky.set(b, Math.max(sky.get(b) ?? -Infinity, hi + x));
    return { d: icon.d, rule: icon.rule, m: icon.m, x, x0: prof.x0 + x, x1: prof.x1 + x };
  });
  return {
    placed,
    x0: Math.min(...placed.map((p) => p.x0)),
    x1: Math.max(...placed.map((p) => p.x1)),
    h: Math.max(...scene.figures.map((f) => f.h || ICON_H)),
  };
}

// Keep the figures where the artwork put them, all at one scale. scene.floor / scene.top
// (in the artwork's own units) work like a figure's floor / top; by default the lowest foot is the floor.
// scene.spacing below 1 slides the figures closer together (they may overlap), so the group fits bigger.
function layoutAsDrawn(scene) {
  const icons = scene.figures.map((f) => iconData(f.icon));
  const floor = scene.floor ?? Math.max(...icons.map((i) => i.box.y + i.box.height));
  // A figure can have its own floor (fig.floor, in the artwork's units); it's shifted up or down
  // so that line lands on the scene's floor. Handy when figures in one artwork stand at different heights.
  const dys = scene.figures.map((f) => (f.floor != null ? floor - f.floor : 0));
  const top = scene.top ?? Math.min(...icons.map((i, n) => i.box.y + dys[n]));
  // scene.stretch above 1 draws the figures that much taller without making them wider
  const stretch = scene.stretch ?? 1;
  const h = (scene.h || ICON_H) * stretch;
  const s = (scene.h || ICON_H) / (floor - top), sy = s * stretch;
  const k = scene.spacing ?? 1;
  // fig.dx slides a figure sideways (artwork units), e.g. to close the gap left by a removed figure
  const shifts = scene.figures.map((f) => f.dx ?? 0);
  const mid = (Math.min(...icons.map((i, n) => i.box.x + shifts[n])) +
               Math.max(...icons.map((i, n) => i.box.x + i.box.width + shifts[n]))) / 2;
  const placed = icons.map((i, n) => {
    const cx = i.box.x + i.box.width / 2 + shifts[n];
    const dx = shifts[n] + (cx - mid) * (k - 1); // own shift, then move the centre toward the middle
    const m = [s, 0, 0, sy, 0, sy * (dys[n] - floor)];
    return { d: i.d, rule: i.rule, m, x: s * dx, x0: s * (i.box.x + dx), x1: s * (i.box.x + i.box.width + dx) };
  });
  return {
    placed,
    x0: Math.min(...placed.map((p) => p.x0)),
    x1: Math.max(...placed.map((p) => p.x1)),
    h,
  };
}

const sceneTitle = document.getElementById("sceneTitle");

// Long titles shrink until they fit on one line, so a second line doesn't push the figures down
function fitTitle() {
  sceneTitle.style.fontSize = "";
  let size = parseFloat(getComputedStyle(sceneTitle).fontSize);
  const lineHeight = () => parseFloat(getComputedStyle(sceneTitle).lineHeight);
  while (sceneTitle.offsetHeight > lineHeight() * 1.5 && size > 16) {
    size *= 0.95;
    sceneTitle.style.fontSize = size + "px";
  }
}
window.addEventListener("resize", fitTitle);
document.fonts?.ready.then(fitTitle); // the title font can load after the first scene is drawn

function renderScene(scene) {
  sceneTitle.textContent = scene.name;
  fitTitle();
  sceneTitle.classList.remove("pop");
  void sceneTitle.offsetWidth; // restart the pop for each new scene
  sceneTitle.classList.add("pop");
  const svg = el("svg", { role: "img", "aria-label": scene.name, preserveAspectRatio: "xMidYMax meet" });
  const laid = scene.asDrawn ? layoutAsDrawn(scene) : layoutPacked(scene);
  const { placed, h } = laid;
  // scene.bleed lets the outer ends of the group run off the left and right edges (a fraction of
  // its width on each side), the way the horses' legs run off the bottom. It makes wide scenes bigger.
  const trim = (laid.x1 - laid.x0) * (scene.bleed ?? 0);
  const x0 = laid.x0 + trim, x1 = laid.x1 - trim;

  // Centre the group and frame it tightly: top of the tallest figure to the floor (the screen's bottom edge)
  const shift = -(x0 + x1) / 2;
  const boil = el("g", { filter: "url(#boil-fig)" }, svg); // hand-drawn wobble (see index.html)
  placed.forEach(({ d, rule, m, x }, i) => {
    // Outer group positions the figure; inner group animates (a CSS transform would override the position)
    const pos = el("g", { transform: `translate(${x + shift} 0)` }, boil);
    const g = el("g", { class: "figure", style: `--i:${i}` }, pos);
    el("path", { d, "fill-rule": rule, transform: `matrix(${m.join(" ")})` }, g);
  });

  const w = x1 - x0;
  svg.setAttribute("viewBox", `${-w / 2} ${-h} ${w} ${h}`);
  stage.classList.toggle("full-width", !!scene.fullWidth);
  stage.replaceChildren(svg);
}

/* ---------- Scene sounds ---------- */
// Each scene's sound (scenes.js "sound") plays once when the scene starts. M mutes and unmutes.
// Browsers block sound until someone clicks or presses a key on the page, so if the first sound is
// blocked it plays as soon as that happens.
const SOUND_VOLUME = 0.8; // 0 to 1, for every sound; a scene's own "volume" scales its sound on top
let muted = false;
let playing = []; // the sounds playing now for this scene
let soundTimers = [];
let soundBlocked = false;
const soundCache = {};

function soundFile(name) {
  return (soundCache[name] ??= Object.assign(new Audio(`assets/sounds/${name}.mp3`), { preload: "auto" }));
}
// A scene's "sound" is one name or a list played back to back. A list item can also be
// { name, at, from }: start "at" that many seconds into the scene (instead of when the one before it
// ends), skipping the first "from" seconds of the file (e.g. silence at its start).
function sceneSounds(scene) {
  return [].concat(scene.sound ?? []).map((s) => (typeof s === "string" ? { name: s } : s));
}
function stopSound() {
  soundTimers.forEach(clearTimeout);
  soundTimers = [];
  playing.forEach((a) => { a.onended = null; a.pause(); });
  playing = [];
}
function playSceneSound(scene) {
  stopSound();
  const list = sceneSounds(scene);
  if (!list.length || muted) return; // plays even while paused, e.g. when flipping scenes with the arrow keys
  const volume = Math.min(1, SOUND_VOLUME * (scene.volume ?? 1));
  const start = (i) => {
    const item = list[i];
    if (!item) return;
    const audio = soundFile(item.name);
    audio.volume = volume;
    audio.currentTime = item.from ?? 0;
    playing.push(audio);
    const next = list[i + 1];
    if (next && next.at === undefined) audio.onended = () => start(i + 1);
    audio.play().then(() => { if (i === 0) soundBlocked = false; }).catch(() => { if (i === 0) soundBlocked = true; });
  };
  start(0);
  list.forEach((item, i) => { if (i > 0 && item.at !== undefined) soundTimers.push(setTimeout(() => !soundBlocked && start(i), item.at * 1000)); });
}
// The first click or key press unlocks sound: play the current scene's sound then
["pointerdown", "keydown"].forEach((type) => document.addEventListener(type, () => {
  if (soundBlocked) { soundBlocked = false; playSceneSound(SCENES[current]); }
}, true));
SCENES.forEach((scene) => sceneSounds(scene).forEach((s) => soundFile(s.name))); // load every sound up front so each starts right away

// Timer tick: a soft blip on each of the last 5 seconds before the photo. tick.mp3 holds four long,
// flat beeps a second apart, so only the start of the first is played, faded out quickly so it
// sounds like a gentle blip rather than an alarm.
const tickSound = Object.assign(new Audio("assets/sounds/tick.mp3"), { preload: "auto" });
const TICK_VOLUME = 0.08; // relative to SOUND_VOLUME; the beep is much louder than the other sounds
const TICK_LENGTH = 0.18; // seconds of beep per tick
const TICK_FADE = 0.08;   // the last part of that, faded to silence
let tickFade;
let lastTickSecs = null;
function playTick() {
  if (muted) return;
  clearInterval(tickFade);
  const full = SOUND_VOLUME * TICK_VOLUME;
  tickSound.volume = full;
  tickSound.currentTime = 0;
  tickSound.play().catch(() => {});
  const start = performance.now();
  tickFade = setInterval(() => {
    const t = (performance.now() - start) / 1000;
    if (t >= TICK_LENGTH) { tickSound.pause(); clearInterval(tickFade); return; }
    const fadeFrom = TICK_LENGTH - TICK_FADE;
    tickSound.volume = t <= fadeFrom ? full : full * (1 - (t - fadeFrom) / TICK_FADE);
  }, 15);
}

/* ---------- Scene switching + timer ---------- */
let current = 0;
let remaining = SCENE_SECONDS * 1000;
let paused = false;
let last = performance.now();
let photoUntil = 0; // while a photo is showing: when to move on
let snapAt = 0;     // after the countdown: when to take the photo

function goTo(i) {
  // A newer version is live: load it now, between scenes (see Auto-update below)
  const next = (i + SCENES.length) % SCENES.length;
  if (updateReady && !fsElement()) {
    // Asking for the new ?v= skips any old copy cached along the way; ?scene= carries on where we were
    location.replace(`${location.pathname}?v=${updateReady}&scene=${next}`);
    return;
  }
  current = next;
  remaining = SCENE_SECONDS * 1000;
  photoUntil = 0;
  snapAt = 0;
  document.body.classList.remove("snapping");
  photoEl.hidden = true;
  renderScene(SCENES[current]);
  playSceneSound(SCENES[current]);
  updateTimer();
}

function updateTimer() {
  const secs = Math.ceil(remaining / 1000);
  timerText.textContent = paused ? "paused" : secs;
  timerEl.classList.toggle("paused", paused);
  timerEl.classList.toggle("urgent", !paused && secs <= 5);
  timerRing.style.strokeDashoffset = RING_LEN * (1 - remaining / (SCENE_SECONDS * 1000));
  showCountdown(!paused && camReady && remaining > 0 && secs <= COUNTDOWN ? secs : null);
  // Beep on each of the last 5 seconds (5, 4, 3, 2, 1) as the number changes; at 0 the shutter plays instead
  if (!paused && remaining > 0 && secs !== lastTickSecs) {
    if (lastTickSecs !== null && secs <= COUNTDOWN) playTick();
    lastTickSecs = secs;
  }
}

function tick(now) {
  const dt = now - last;
  last = now;
  if (!started) { requestAnimationFrame(tick); return; } // waiting on the title page
  if (paused) {
    if (photoUntil) photoUntil += dt; // hold the photo on screen while paused
    if (snapAt) snapAt += dt;
  } else if (photoUntil) {
    if (now >= photoUntil) goTo(current + 1);
  } else if (snapAt) {
    if (now >= snapAt) {
      snapAt = 0;
      takePhoto();
      photoUntil = now + PHOTO_SECONDS * 1000;
    }
  } else {
    remaining -= dt;
    if (remaining <= 0) {
      remaining = 0;
      updateTimer();
      if (camReady) {
        document.body.classList.add("snapping"); // clear the timer etc. off the screen first
        snapAt = now + SNAP_DELAY * 1000;
      } else goTo(current + 1);
    } else updateTimer();
  }
  requestAnimationFrame(tick);
}

/* ---------- Webcam photo ---------- */
// Uses the browser's built-in camera API (no extra library). The browser asks for camera
// permission once; if it's refused or there's no camera, scenes just advance without photos.
const cam = document.getElementById("cam");
const countdownEl = document.getElementById("countdown");
const flashEl = document.getElementById("flash");
const photoEl = document.getElementById("photo");
let camReady = false;

// Which camera to use: a plugged-in webcam (USB) first, then the laptop's own camera. Phones
// (Continuity Camera) and virtual cameras from apps like Zoom or OBS are only used if nothing else is there.
const BUILT_IN_CAMERA = /facetime|built-?in|integrated|macbook|imac/i;
const AVOID_CAMERA = /iphone|ipad|continuity|desk view|virtual|obs|zoom|snap camera|teams/i;
function pickCamera(cameras) {
  const usable = cameras.filter((d) => !AVOID_CAMERA.test(d.label));
  return usable.find((d) => !BUILT_IN_CAMERA.test(d.label)) // external webcam
    ?? usable.find((d) => BUILT_IN_CAMERA.test(d.label))    // laptop camera
    ?? cameras[0];
}

async function startCamera() {
  const media = navigator.mediaDevices;
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  let stream = await media.getUserMedia({ video: size, audio: false });
  // Camera names are only visible after permission is granted, so check them now
  const cameras = (await media.enumerateDevices()).filter((d) => d.kind === "videoinput");
  console.info("Cameras found:", cameras.map((d) => d.label).join(", "));
  const best = pickCamera(cameras);
  const using = stream.getVideoTracks()[0];
  if (best && using.getSettings().deviceId !== best.deviceId) {
    using.stop();
    stream = await media.getUserMedia({ video: { ...size, deviceId: { exact: best.deviceId } }, audio: false });
  }
  if (paused) { stream.getTracks().forEach((t) => t.stop()); return; } // paused while it was starting
  cam.srcObject = stream;
  await cam.play();
  camReady = true;
  console.info("Camera:", stream.getVideoTracks()[0].label);
}

function cameraOn() {
  if (!navigator.mediaDevices?.getUserMedia) return;
  startCamera().catch((err) => console.warn("Camera not available, photos are off:", err));
}

// Fully release the camera, so the Mac's green camera light goes off
function cameraOff() {
  camReady = false;
  cam.srcObject?.getTracks().forEach((t) => t.stop());
  cam.srcObject = null;
}

/* ---------- Mute (button or M): turns every sound off and on ---------- */
const muteBtn = document.getElementById("muteBtn");
function toggleMute() {
  muted = !muted;
  if (muted) stopSound();
  document.body.classList.toggle("is-muted", muted);
  muteBtn.setAttribute("aria-pressed", muted);
  muteBtn.setAttribute("aria-label", muted ? "Unmute sounds" : "Mute sounds");
  muteBtn.title = muted ? "Unmute (M)" : "Mute (M)";
}
muteBtn.addEventListener("click", () => { toggleMute(); muteBtn.blur(); });

/* ---------- Pause (button or Space): stops the timer and turns the camera off ---------- */
const pauseBtn = document.getElementById("pauseBtn");
function togglePause() {
  paused = !paused;
  if (paused) cameraOff();
  else cameraOn();
  // The pose sounds keep playing while paused (only M mutes them)
  document.body.classList.toggle("is-paused", paused);
  pauseBtn.setAttribute("aria-pressed", paused);
  pauseBtn.setAttribute("aria-label", paused ? "Resume timer and camera" : "Pause timer and camera");
  pauseBtn.title = paused ? "Resume (Space)" : "Pause (Space)";
  updateTimer();
}
pauseBtn.addEventListener("click", () => { togglePause(); pauseBtn.blur(); });

const countdownNum = document.getElementById("countdownNum");
function showCountdown(n) {
  document.body.classList.toggle("counting", n !== null); // shows the live preview
  if (n === null) { countdownEl.hidden = true; countdownNum.textContent = ""; return; }
  if (countdownNum.textContent === String(n)) return;
  countdownEl.hidden = false;
  countdownNum.textContent = n;
  countdownNum.classList.remove("tick");
  void countdownNum.offsetWidth; // restart the pop animation for each number
  countdownNum.classList.add("tick");
}

// Camera shutter sound, played with the flash (muted by M like the scene sounds)
const shutterSound = Object.assign(new Audio("assets/sounds/shutter.mp3"), { preload: "auto" });
const SHUTTER_START = 0.5; // seconds; the file opens with ~0.56s of silence, so skip it to click with the flash
// The shutter recording is very quiet, and a plain <audio> can't go past 100%, so it runs through the
// browser's audio mixer with this much extra gain (its loudest point is ~17% of full, so up to ~5 is safe).
// A scene's "boost" in scenes.js does the same for that scene's own sounds.
const SHUTTER_BOOST = 4;
let shutterMixer = null;
function boostThrough(audio, amount) {
  const gain = shutterMixer.createGain();
  gain.gain.value = amount;
  shutterMixer.createMediaElementSource(audio).connect(gain).connect(shutterMixer.destination);
}
function boostSounds() {
  if (shutterMixer) return;
  try {
    shutterMixer = new AudioContext();
    boostThrough(shutterSound, SHUTTER_BOOST);
    SCENES.forEach((scene) => {
      if (scene.boost) sceneSounds(scene).forEach((s) => boostThrough(soundFile(s.name), scene.boost));
    });
  } catch (err) {
    shutterMixer = null; // no audio mixer: the sounds just play at their normal level
  }
}
// The mixer may only start after a click or key press, so set it up on the first one
["pointerdown", "keydown"].forEach((type) => document.addEventListener(type, () => {
  boostSounds();
  shutterMixer?.resume();
}, true));

// Grab the current camera frame as the camera sees it (not mirrored, so writing reads the right way;
// only the live preview is mirrored, like a selfie)
function takePhoto() {
  if (!muted) {
    shutterMixer?.resume();
    shutterSound.volume = SOUND_VOLUME;
    shutterSound.currentTime = SHUTTER_START;
    shutterSound.play().catch(() => {});
  }
  const w = cam.videoWidth, h = cam.videoHeight;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d");
  ctx.drawImage(cam, 0, 0, w, h);
  photoEl.src = canvas.toDataURL("image/jpeg", 0.9);
  photoEl.hidden = false;
  // Keep a copy for gallery.html
  const scene = SCENES[current].name;
  canvas.toBlob((blob) => {
    if (blob) PhotoDB.add({ time: Date.now(), scene, blob }).catch((err) => console.warn("Couldn't save photo:", err));
  }, "image/jpeg", 0.9);
  flashEl.classList.remove("go");
  void flashEl.offsetWidth;
  flashEl.classList.add("go");
}

document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (!started) { // title page: Enter or Space starts; F and M still work
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); start(); }
    else if (e.key === "f" || e.key === "F") toggleFullscreen();
    else if (e.key === "m" || e.key === "M") toggleMute();
    return;
  }
  if (e.key === "ArrowRight") goTo(current + 1);
  else if (e.key === "ArrowLeft") goTo(current - 1);
  else if (e.key === " ") {
    e.preventDefault();
    togglePause();
  } else if (e.key === "f" || e.key === "F") toggleFullscreen();
  else if (e.key === "m" || e.key === "M") toggleMute();
});

// Swipe left/right on touch screens
let touchX = null;
document.addEventListener("touchstart", (e) => { touchX = e.touches[0].clientX; }, { passive: true });
document.addEventListener("touchend", (e) => {
  if (touchX === null || !started) return;
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) goTo(current + (dx < 0 ? 1 : -1));
  touchX = null;
});

/* ---------- Fullscreen ---------- */
const btn = document.getElementById("fsBtn");
const root = document.documentElement;
const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;

function toggleFullscreen() {
  if (fsElement()) {
    (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } else {
    const req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req) req.call(root);
  }
}

function syncState() {
  const on = !!fsElement();
  document.body.classList.toggle("is-fullscreen", on);
  btn.setAttribute("aria-label", on ? "Exit fullscreen" : "Enter fullscreen");
}

btn.addEventListener("click", () => { toggleFullscreen(); btn.blur(); });
document.addEventListener("fullscreenchange", syncState);
document.addEventListener("webkitfullscreenchange", syncState);

// Hide button, hint and cursor after 2.5s of no movement (only while fullscreen)
let idleTimer;
function wake() {
  document.body.classList.remove("idle");
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => document.body.classList.add("idle"), 2500);
}
["mousemove", "touchstart", "keydown"].forEach((ev) => document.addEventListener(ev, wake));
wake();

if (!(root.requestFullscreen || root.webkitRequestFullscreen)) btn.hidden = true;

/* ---------- Line boil ---------- */
// Step through a few noise patterns, like redrawing the frame (skipped if the viewer prefers less motion)
const BOIL_FPS = 3; // redraws per second
const BOIL_SEEDS = [1, 2, 3, 4];
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const noise = document.querySelectorAll(".boil-noise");
  let step = 0;
  setInterval(() => {
    step = (step + 1) % BOIL_SEEDS.length;
    noise.forEach((n) => n.setAttribute("seed", BOIL_SEEDS[step]));
  }, 1000 / BOIL_FPS);
}

/* ---------- Auto-update ---------- */
// Every minute, check the live page's ?v= number. If it's newer than this page's, reload at the
// next scene change so the installation never runs an old copy. A reload would exit fullscreen
// started with the button or F key, so in that case it waits until fullscreen ends. (Chrome's
// own full screen, View > Enter Full Screen or Cmd+Ctrl+F, survives a reload.)
let updateReady = false; // becomes the live version number once a newer one is found
async function checkForUpdate() {
  try {
    const res = await fetch(`${location.pathname}?update-check=${Date.now()}`, { cache: "no-store" });
    const live = (await res.text()).match(/script\.js\?v=(\d+)/)?.[1];
    if (live && live !== VERSION) updateReady = live;
  } catch { /* offline or opened as a file: keep running this version */ }
  return updateReady;
}
setInterval(checkForUpdate, UPDATE_CHECK_SECONDS * 1000);

/* ---------- Start ---------- */
// The title page shows first. Start (or Enter / Space) turns the camera on and begins the first scene;
// that click also lets the browser play sound right away. After an auto-update reload (?scene=),
// the title page is skipped so the installation carries on where it was.
const introEl = document.getElementById("intro");
const startBtn = document.getElementById("startBtn");
let started = false;
function start(scene = 0) {
  if (started) return;
  started = true;
  introEl.hidden = true;
  document.body.classList.remove("on-intro");
  cameraOn();
  goTo(scene);
}
startBtn.addEventListener("click", () => start());
const resumeScene = new URLSearchParams(location.search).get("scene");
if (resumeScene !== null) start(Number(resumeScene) || 0);
requestAnimationFrame(tick);
// Measure the remaining icons now, a few at a time, so the first visit to each scene is instant
const toMeasure = Object.keys(ICONS);
(function warm() {
  const until = performance.now() + 8;
  while (toMeasure.length && performance.now() < until) iconData(toMeasure.pop());
  if (toMeasure.length) setTimeout(warm, 0);
})();
