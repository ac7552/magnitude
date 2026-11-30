// Magnitude: zoom from inside a proton out to the edge of the observable universe.
//
// The zoom is one number, z: the height of the view as a power of ten in metres. Each layer is drawn in its own
// unit and scaled by 10^(unit - z), so nothing is ever far from 1 in the numbers the GPU sees. Layers cross-fade
// where their bands meet, and every layer shares the point at the origin, so you zoom in and out of one place.
import * as THREE from "three";
import { LAYERS, MIN, MAX, weights, layerAt } from "../src/layers.js";
import { formatLength, powerOfTen, scaleBar } from "../src/units.js";
import { BUILDERS } from "./scenes.js";

const $ = (id) => document.getElementById(id);
const canvas = $("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
scene.background = new THREE.Color();
const ambient = new THREE.HemisphereLight(0xffffff, 0x3a4250, 1.1);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
sun.position.set(1, 0.7, 0.45);
scene.add(sun);
const FOV = 50, DIST = 3, VIEW = 2 * DIST * Math.tan(((FOV / 2) * Math.PI) / 180); // world units the view spans
const camera = new THREE.PerspectiveCamera(FOV, 1, 1e-4, 1e10);

const AMBIENT = { proton: 1.1, nucleus: 1.1, atom: 1.1, crystal: 1.1, grain: 0.9, flat: 1.1, planet: 0.12, system: 0.3, stars: 0.3, galaxy: 0.3, web: 0.3 };
const BG = { proton: 0x070912, nucleus: 0x070912, atom: 0x05070e, crystal: 0x080a12, grain: 0x15181e, flat: 0xa9c9e8, planet: 0x020308, system: 0x010206, stars: 0x010206, galaxy: 0x010105, web: 0x000003 };
const state = { z: -14.9, goal: null, tour: false, yaw: 0.7, pitch: 0.5, t: 0, scale: 1, frames: [], layers: [] };
window.magnitude = state;

// ---- Layers ----------------------------------------------------------------------------------------------------
const labelBox = $("labels");
state.buildMs = {};
function build(L) {
  const t0 = performance.now(), b = BUILDERS[L.id](), mats = [], points = [], markers = [];
  state.buildMs[L.id] = Math.round(performance.now() - t0);
  b.group.traverse((o) => {
    if (o.isSprite && o.material.sizeAttenuation === false) markers.push(o);
    if (o.isPoints && o.material.userData.localSize) points.push(o.material);
    for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
      if (mats.some((x) => x.m === m)) continue;
      m.transparent = true;
      mats.push({ m, base: m.uniforms?.opacity ? 1 : m.opacity });
    }
  });
  const labels = (b.labels || []).map((l) => {
    const el = document.createElement("div");
    el.className = "label";
    el.textContent = l.text;
    labelBox.appendChild(el);
    return { ...l, el };
  });
  b.group.visible = false;
  scene.add(b.group);
  return { ...L, ...b, mats, points, markers, labels, bg: new THREE.Color(BG[L.id]) };
}
// The first layer now, the rest one per frame so the page comes up at once.
state.layers = LAYERS.map(() => null);
state.layers[0] = build(LAYERS[0]);
let pending = LAYERS.map((_, i) => i).slice(1);
function buildNext() {
  if (!pending.length) return;
  pending.sort((a, b) => Math.abs((LAYERS[a].from + LAYERS[a].to) / 2 - state.z) - Math.abs((LAYERS[b].from + LAYERS[b].to) / 2 - state.z));
  const i = pending.shift();
  state.layers[i] = build(LAYERS[i]);
  if (!pending.length) $("loading").remove();
}

// ---- Panel and track ------------------------------------------------------------------------------------------
const track = $("track");
for (const L of LAYERS) {
  const b = document.createElement("button");
  b.className = "tick";
  b.textContent = L.short;
  b.style.left = `${(100 * ((L.from + L.to) / 2 - MIN)) / (MAX - MIN)}%`;
  b.onclick = () => goTo((L.from + L.to) / 2);
  track.appendChild(b);
}
const slider = $("zoom");
slider.min = MIN; slider.max = MAX; slider.step = 0.01;
slider.addEventListener("input", () => { state.z = Number(slider.value); state.goal = null; stopTour(); });
function goTo(z) { state.goal = Math.max(MIN, Math.min(MAX, z)); stopTour(); }
function stopTour() { state.tour = false; $("tour").textContent = "Tour"; $("tour").classList.remove("on"); }
$("tour").onclick = () => {
  if (state.tour) return stopTour();
  if (state.z > MAX - 0.5) state.z = MIN + 2.5;
  state.tour = true; state.goal = null;
  $("tour").textContent = "Pause"; $("tour").classList.add("on");
};
let shown = null;
function showLayer(L) {
  if (shown === L) return;
  shown = L;
  $("name").textContent = L.name;
  $("blurb").textContent = L.blurb;
  $("facts").innerHTML = L.facts.map((f) => `<li>${f}</li>`).join("");
}

// ---- Input ------------------------------------------------------------------------------------------------------
const keys = new Set();
let held = 0; // +1 zooming out, -1 zooming in, from the on-screen buttons
addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "Space") { e.preventDefault(); $("tour").onclick(); }
  if (e.code === "Home" || e.code === "Digit0") goTo(-14.9);
  if (e.code === "KeyH") $("help").classList.toggle("show");
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  state.z = Math.max(MIN, Math.min(MAX, state.z + e.deltaY * (e.deltaMode ? 0.08 : 0.0025)));
  state.goal = null; stopTour();
}, { passive: false });
let drag = null;
canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerup", () => (drag = null));
canvas.addEventListener("pointermove", (e) => {
  if (!drag) return;
  state.yaw -= (e.clientX - drag.x) * 0.005;
  state.pitch = Math.max(-1.45, Math.min(1.45, state.pitch + (e.clientY - drag.y) * 0.005));
  drag = { x: e.clientX, y: e.clientY };
});
for (const [id, dir] of [["in", -1], ["out", 1]]) {
  const b = $(id);
  b.addEventListener("pointerdown", () => { held = dir; stopTour(); state.goal = null; });
  for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, () => (held = 0));
}

// ---- Loop -------------------------------------------------------------------------------------------------------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(Math.round(w * state.scale), Math.round(h * state.scale), false);
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const T = new THREE.Vector3(), F = new THREE.Vector3(), V = new THREE.Vector3(), bg = new THREE.Color();
let last = performance.now(), lastScale = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  state.t += dt;
  buildNext();

  // Zoom: keys and buttons at a decade a second (three with Shift), the tour, or easing to a chosen layer.
  const fast = keys.has("ShiftLeft") || keys.has("ShiftRight") ? 3 : 1;
  let dz = held;
  if (keys.has("KeyW") || keys.has("ArrowUp") || keys.has("Equal") || keys.has("NumpadAdd")) dz -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown") || keys.has("Minus") || keys.has("NumpadSubtract")) dz += 1;
  if (dz) { state.z += dz * fast * dt; state.goal = null; stopTour(); }
  if (state.tour) { state.z += 0.6 * dt; if (state.z >= MAX) { state.z = MAX; stopTour(); } }
  if (state.goal !== null) { state.z += (state.goal - state.z) * Math.min(1, 2.5 * dt); if (Math.abs(state.goal - state.z) < 0.002) state.goal = null; }
  state.z = Math.max(MIN, Math.min(MAX, state.z));
  if (keys.has("KeyA") || keys.has("ArrowLeft")) state.yaw += 1.2 * dt;
  if (keys.has("KeyD") || keys.has("ArrowRight")) state.yaw -= 1.2 * dt;
  if (!drag) state.yaw += 0.03 * dt; // a slow drift, so the view is never quite still

  const z = state.z, w = weights(z), H = canvas.clientHeight, P11 = camera.projectionMatrix.elements[5];
  T.set(0, 0, 0); bg.setRGB(0, 0, 0);
  let total = 0, amb = 0;
  state.layers.forEach((L, i) => {
    if (!L) return;
    const on = w[i] > 0.002;
    L.group.visible = on;
    if (!on) return;
    const s = VIEW * 10 ** (L.unit - z);
    L.group.scale.setScalar(s);
    L.update(state.t);
    const k = w[i] * (L.dim ? L.dim(z) : 1);
    for (const { m, base } of L.mats) { if (m.uniforms?.opacity) m.uniforms.opacity.value = k; else m.opacity = base * k; }
    for (const m of L.points) m.size = m.userData.localSize * s;
    for (const sp of L.markers) sp.scale.setScalar((2 * sp.userData.px) / (P11 * H) / s);
    // Look at the shared point while it's what you're looking at, and move over to the layer's own centre (the
    // planet's middle, the star) once the view is big enough to take that in.
    if (L.focus) {
      const away = F.copy(L.focus).length() * 10 ** L.unit; // metres from the shared point to the centre
      T.addScaledVector(F.multiplyScalar(s * smooth(-0.5, 0.7, z - Math.log10(away || 1))), w[i]);
    }
    amb += AMBIENT[L.id] * w[i];
    bg.r += L.bg.r * w[i]; bg.g += L.bg.g * w[i]; bg.b += L.bg.b * w[i];
    total += w[i];
  });
  if (total > 0) { T.divideScalar(total); bg.multiplyScalar(1 / total); ambient.intensity = amb / total; }
  scene.background.copy(bg);
  camera.position.set(T.x + DIST * Math.cos(state.pitch) * Math.sin(state.yaw), T.y + DIST * Math.sin(state.pitch), T.z + DIST * Math.cos(state.pitch) * Math.cos(state.yaw));
  camera.lookAt(T);
  camera.updateMatrixWorld();
  renderer.render(scene, camera);
  placeLabels(w);
  hud();

  // Draw fewer pixels when frames come slowly (no graphics card), more when there is room.
  state.frames.push(dt);
  if (state.frames.length > 40) state.frames.shift();
  if (now - lastScale > 1500 && state.frames.length === 40) {
    const fps = 40 / state.frames.reduce((a, b) => a + b, 0);
    const next = fps < 28 ? Math.max(0.5, state.scale - 0.15) : fps > 55 ? Math.min(1, state.scale + 0.1) : state.scale;
    if (next !== state.scale) { state.scale = next; resize(); state.frames.length = 0; }
    state.fps = fps;
    lastScale = now;
  }
}
requestAnimationFrame(frame);

// Labels follow their points on screen. Each shows only while its layer is mostly in view (and within its own
// zoom range, if it has one), and not on top of a label already placed.
function placeLabels(w) {
  const W = canvas.clientWidth, H = canvas.clientHeight, placed = [];
  state.layers.forEach((L, i) => {
    if (!L) return;
    const a = Math.max(0, Math.min(1, (w[i] - 0.55) * 3));
    for (const l of L.labels) {
      let show = a > 0 && (!l.range || (state.z >= l.range[0] && state.z <= l.range[1]));
      if (show) {
        if (l.obj) l.obj.getWorldPosition(V); else L.group.localToWorld(V.copy(l.at));
        V.project(camera);
        show = V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05;
      }
      if (show) {
        const x = ((V.x + 1) / 2) * W, y = ((1 - V.y) / 2) * H - (l.offsetPx || 0), bw = (l.w ??= l.el.offsetWidth || 80), bh = 18;
        const box = [x - bw / 2, y - bh, x + bw / 2, y];
        show = !placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1]);
        if (show) { placed.push(box); l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
      }
      l.el.style.opacity = show ? a : 0;
    }
  });
}

let hudAt = 0;
function hud() {
  const now = performance.now();
  if (now - hudAt < 100) return;
  hudAt = now;
  const z = state.z, H = canvas.clientHeight;
  showLayer(layerAt(z));
  $("size").textContent = `Screen height: ${formatLength(10 ** z)} (${powerOfTen(z)})`;
  const bar = scaleBar(10 ** z / H);
  $("bar").style.width = `${bar.px}px`;
  $("barlabel").textContent = bar.label;
  if (document.activeElement !== slider) slider.value = z;
  $("fps").textContent = state.fps ? `${state.fps.toFixed(0)} fps${state.scale < 1 ? ` · ${Math.round(state.scale * 100)}%` : ""}` : "";
}
