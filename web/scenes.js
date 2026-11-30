// The pictures for each layer. Each builder returns a group drawn in the layer's own unit (10^unit metres, see
// src/layers.js), with the shared point of every layer at the origin, plus labels and an update for motion.
//
// These are placeholders: pictures at the right sizes, not physics. The quarks wander, the electrons are clouds
// at their shells' radii, the orbits are circles and the galaxy is a drawing. The engine that will replace them
// is described in the README.
import * as THREE from "three";
import { AU, LY } from "../src/units.js";
import { STAR, PLANETS, HOME, MOON, GALAXY, planetPosition } from "../src/bodies.js";

// ---- Helpers ------------------------------------------------------------------------------------------------
function rng(seed) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.gauss = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  r.dir = (out = new THREE.Vector3()) => { const z = 2 * r() - 1, a = 2 * Math.PI * r(), k = Math.sqrt(1 - z * z); return out.set(k * Math.cos(a), z, k * Math.sin(a)); };
  return r;
}

let glowTex;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.25, "rgba(255,255,255,0.7)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// Points with a soft round sprite. `px`: a fixed size on screen in pixels; otherwise `size` is in the layer's
// units and is kept in step with the layer's scale by the app.
function cloud(positions, colours, { px, size, opacity = 1, additive = true, maxPx = 28 } = {}) {
  const geom = new THREE.BufferGeometry(), f32 = (a) => (a instanceof Float32Array ? a : new Float32Array(a));
  geom.setAttribute("position", new THREE.BufferAttribute(f32(positions), 3)); // shared, so updates show
  geom.setAttribute("color", new THREE.BufferAttribute(f32(colours), 3));
  const mat = new THREE.PointsMaterial({
    size: px ?? size, sizeAttenuation: !px, map: glow(), vertexColors: true, transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  if (!px) {
    mat.userData.localSize = size;
    mat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <fog_vertex>", `gl_PointSize = clamp(gl_PointSize, 1.0, ${maxPx.toFixed(1)});\n#include <fog_vertex>`); };
  }
  const p = new THREE.Points(geom, mat);
  p.frustumCulled = false;
  return p;
}

function marker(colour, px, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: colour, sizeAttenuation: false, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(px / 1000); // the app turns this into pixels each frame
  s.userData.px = px;
  return s;
}

const col = (hex) => new THREE.Color(hex);

// Colour of a star of a given surface temperature, roughly.
function starColour(T) {
  const stops = [[2500, "#ff9a52"], [3500, "#ffb877"], [4500, "#ffd3a1"], [5500, "#fff1df"], [6500, "#f6f4ff"], [8000, "#d5dcff"], [12000, "#b0c2ff"], [30000, "#9bb0ff"]];
  for (let i = 1; i < stops.length; i++) if (T <= stops[i][0]) return col(stops[i - 1][1]).lerp(col(stops[i][1]), (T - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return col(stops[stops.length - 1][1]);
}

// 3D value noise for textures that wrap round a sphere without seams.
function noise3(seed) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ seed; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = s(x - xi), yf = s(y - yi), zf = s(z - zi);
    const l = (a, b, t) => a + (b - a) * t;
    return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), xf), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), xf), yf),
      l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), xf), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), xf), yf), zf);
  };
}
function fbm(n, x, y, z, octaves = 5) {
  let v = 0, a = 0.5, f = 1;
  for (let o = 0; o < octaves; o++) { v += a * n(x * f, y * f, z * f); a *= 0.5; f *= 2.03; }
  return v / (1 - 0.5 ** octaves);
}

function canvasTexture(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  paint(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---- 1. A proton (unit: fm) ---------------------------------------------------------------------------------
function proton() {
  const g = new THREE.Group(), r = rng(1);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.84, 48, 32), new THREE.MeshLambertMaterial({ color: 0xff9a6a, transparent: true, opacity: 0.14, depthWrite: false })));
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xff9a6a, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
  haze.scale.setScalar(2.1);
  g.add(haze);
  const colours = [0xff4a3d, 0x45e36a, 0x4a86ff];
  const quarks = colours.map((c) => {
    const q = new THREE.Group();
    q.add(new THREE.Mesh(new THREE.SphereGeometry(0.025, 20, 12), new THREE.MeshBasicMaterial({ color: c, transparent: true })));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: c, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(0.2);
    q.add(s);
    g.add(q);
    return q;
  });
  // Gluons: a wriggling string of light between each pair of quarks.
  const N = 90, pos = new Float32Array(3 * N * 3), cl = [];
  for (let k = 0; k < 3 * N; k++) cl.push(1, 0.85, 0.55);
  const strings = cloud(pos, cl, { size: 0.03, opacity: 0.6 });
  g.add(strings);
  // Short-lived quark-antiquark pairs.
  const sea = new Float32Array(3 * 80), seaC = [];
  for (let k = 0; k < 80; k++) seaC.push(...[[1, 0.4, 0.4], [0.4, 1, 0.5], [0.5, 0.6, 1]][k % 3]);
  const seaPts = cloud(sea, seaC, { size: 0.025, opacity: 0.6 });
  g.add(seaPts);
  const phase = Array.from({ length: 9 }, () => r.range(0, 6.28)), A = new THREE.Vector3(), B = new THREE.Vector3(), d = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3();
  let seaAt = -1;
  return {
    group: g,
    labels: [{ text: "up quark", obj: quarks[0], offsetPx: 14 }, { text: "up quark", obj: quarks[1], offsetPx: 14 }, { text: "down quark", obj: quarks[2], offsetPx: 14 }, { text: "proton", at: new THREE.Vector3(0, 0.95, 0) }],
    update(t) {
      quarks.forEach((q, i) => q.position.set(0.4 * Math.sin(1.3 * t + phase[3 * i]), 0.4 * Math.sin(1.1 * t + phase[3 * i + 1]), 0.4 * Math.sin(0.9 * t + phase[3 * i + 2])));
      let k = 0;
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
        A.copy(quarks[i].position); B.copy(quarks[j].position); d.subVectors(B, A);
        n1.set(-d.y, d.x, 0.3).cross(d).normalize(); n2.crossVectors(d, n1).normalize();
        for (let m = 0; m < N; m++, k++) {
          const s = m / (N - 1), w = 0.05 * Math.sin(Math.PI * s), a = 30 * s + 9 * t + i;
          pos[3 * k] = A.x + d.x * s + w * (n1.x * Math.cos(a) + n2.x * Math.sin(a));
          pos[3 * k + 1] = A.y + d.y * s + w * (n1.y * Math.cos(a) + n2.y * Math.sin(a));
          pos[3 * k + 2] = A.z + d.z * s + w * (n1.z * Math.cos(a) + n2.z * Math.sin(a));
        }
      }
      strings.geometry.attributes.position.needsUpdate = true;
      if (Math.floor(t * 4) !== seaAt) { // new pairs four times a second
        seaAt = Math.floor(t * 4);
        for (let m = 0; m < 80; m += 2) { r.dir(A).multiplyScalar(0.75 * Math.cbrt(r())); r.dir(B).multiplyScalar(0.04); sea.set([A.x + B.x, A.y + B.y, A.z + B.z, A.x - B.x, A.y - B.y, A.z - B.z], 3 * m); }
        seaPts.geometry.attributes.position.needsUpdate = true;
      }
    },
  };
}

// ---- 2. A sodium-23 nucleus (unit: fm) ----------------------------------------------------------------------
function nucleus() {
  const g = new THREE.Group(), r = rng(23), n = 23, R = 0.84;
  // Pack 23 balls: start them scattered and push overlapping pairs apart while pulling all inward.
  const p = Array.from({ length: n }, () => r.dir().multiplyScalar(3 * Math.cbrt(r())));
  for (let it = 0; it < 400; it++) {
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = new THREE.Vector3().subVectors(p[j], p[i]), L = d.length() || 1e-6, over = 2 * R * 0.97 - L;
      if (over > 0) { d.multiplyScalar(over / (2 * L)); p[i].sub(d); p[j].add(d); }
    }
    for (const v of p) v.multiplyScalar(0.985);
  }
  const centre = p.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(n);
  // Ball 0, nearest the surface facing the camera, is "our" proton: put it at the origin.
  let ours = 0;
  p.forEach((v, i) => { if (v.y > p[ours].y) ours = i; });
  [p[0], p[ours]] = [p[ours], p[0]];
  const shift = p[0].clone();
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 32, 20), new THREE.MeshLambertMaterial({ transparent: true }), n);
  const kinds = Array.from({ length: n }, (_, i) => (i === 0 || (i % 2 === 1 && i < 21) ? "p" : "n")); // 11 protons, 12 neutrons
  kinds.forEach((k, i) => balls.setColorAt(i, col(k === "p" ? 0xe0634e : 0x95a8bd)));
  g.add(balls);
  const M = new THREE.Matrix4(), phase = p.map(() => r.range(0, 6.28));
  return {
    group: g,
    focus: centre.clone().sub(shift),
    labels: [{ text: "11 protons (red), 12 neutrons", at: centre.clone().sub(shift).add(new THREE.Vector3(0, -5.2, 0)), range: [-13.6, -12] }, { text: "our proton", at: new THREE.Vector3(0, 1.1, 0), range: [-15, -13.6] }],
    protons: kinds.filter((k) => k === "p").length,
    update(t) {
      p.forEach((v, i) => {
        const j = i === 0 ? 0 : 0.06;
        M.makeTranslation(v.x - shift.x + j * Math.sin(3 * t + phase[i]), v.y - shift.y + j * Math.sin(2.7 * t + phase[i] * 2), v.z - shift.z + j * Math.sin(3.3 * t + phase[i] * 3));
        balls.setMatrixAt(i, M);
      });
      balls.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- 3. A sodium atom (unit: 100 pm) ------------------------------------------------------------------------
function atom() {
  const g = new THREE.Group(), r = rng(11);
  // Electron shells 1, 2, 3 (2, 8 and 1 electrons) as clouds round their radii: 5, 30 and 170 pm.
  const shells = [{ peak: 0.05, count: 1500, colour: [1, 0.82, 0.55], size: 0.006 }, { peak: 0.3, count: 5000, colour: [0.55, 0.72, 1], size: 0.025 }, { peak: 1.7, count: 5000, colour: [0.45, 0.95, 1], size: 0.09 }];
  for (const s of shells) {
    const pos = [], c = [], v = new THREE.Vector3();
    for (let k = 0; k < s.count; k++) {
      // Radii spread like r² e^(-2r/a), which peaks at a.
      const rad = (s.peak / 2) * -Math.log(r() * r() * r() + 1e-9);
      r.dir(v).multiplyScalar(rad);
      pos.push(v.x, v.y, v.z); c.push(...s.colour);
    }
    g.add(cloud(pos, c, { size: s.size, opacity: 0.3, maxPx: 18 }));
  }
  g.add(marker(0xffb27a, 10));
  return {
    group: g,
    labels: [{ text: "nucleus", at: new THREE.Vector3(0, 0, 0), offsetPx: 10 }, { text: "inner shells: 10 electrons", at: new THREE.Vector3(0, 0.42, 0), range: [-11.2, -9.8] }, { text: "outer shell: 1 electron", at: new THREE.Vector3(0, 2.3, 0), range: [-10.2, -9] }],
    update() {},
  };
}

// ---- 4. The salt crystal (unit: nm) -------------------------------------------------------------------------
function crystal() {
  const g = new THREE.Group(), h = 0.282, nx = 30, ny = 16; // half the lattice constant
  const na = [], cl = [];
  for (let i = -nx / 2; i < nx / 2; i++) for (let j = 0; j > -ny; j--) for (let k = -nx / 2; k < nx / 2; k++) ((i + j + k) % 2 === 0 ? na : cl).push([i * h, j * h, k * h]);
  const M = new THREE.Matrix4();
  const ions = (list, radius, colour) => {
    const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(radius, 2), new THREE.MeshLambertMaterial({ color: colour, transparent: true }), list.length);
    list.forEach(([x, y, z], i) => { M.makeTranslation(x, y, z); m.setMatrixAt(i, M); });
    g.add(m);
  };
  ions(na, 0.102, 0xa88cf2);
  ions(cl, 0.181, 0x6fd38a);
  return {
    group: g,
    labels: [{ text: "Na⁺", at: new THREE.Vector3(0, 0.16, 0) }, { text: "Cl⁻", at: new THREE.Vector3(h, 0.24, 0) }],
    counts: { na: na.length, cl: cl.length },
    update() {},
  };
}

// ---- 5. A grain of salt (unit: 100 µm) ----------------------------------------------------------------------
function grain() {
  const g = new THREE.Group(), r = rng(5);
  const face = canvasTexture(1024, 1024, (c, w, h) => {
    c.fillStyle = "#f1efe9"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(150,145,140,0.18)"; c.lineWidth = 1;
    for (let k = 0; k < 40; k++) { // growth steps: terraces one lattice layer high, square like the lattice
      const x = r.range(0, w), y = r.range(0, h), L = r.range(60, 420);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + L, y); c.lineTo(x + L, y + L * r.range(0.4, 1)); c.stroke();
    }
  });
  const mat = new THREE.MeshPhongMaterial({ color: 0xffffff, map: face, specular: 0x666666, shininess: 60, transparent: true, opacity: 0.95 });
  const cube = (s, x, z, rot) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), mat);
    m.position.set(x, -3 + s / 2, z);
    m.rotation.y = rot;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0xc8c0b0, transparent: true }));
    m.add(e);
    g.add(m);
    return m;
  };
  cube(3, 0, 0, 0); // ours, with its top face at the origin
  for (let k = 0; k < 14; k++) { const a = r.range(0, 6.28), d = r.range(6, 30); cube(r.range(1.2, 4), Math.cos(a) * d, Math.sin(a) * d, r.range(0, 1.5)); }
  const ground = new THREE.Mesh(new THREE.CircleGeometry(400, 64), new THREE.MeshLambertMaterial({ color: 0xe4ddcf, transparent: true }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -3.001;
  g.add(ground);
  return { group: g, focus: new THREE.Vector3(0, -1.5, 0), labels: [{ text: "our grain: 0.3 mm", at: new THREE.Vector3(0, 0.5, 0) }], update() {} };
}

// ---- 6. The salt flat (unit: m) -----------------------------------------------------------------------------
function flat() {
  const g = new THREE.Group(), r = rng(6);
  // Crust plates: a Voronoi pattern that tiles, one jittered point per cell of an 8 × 8 grid, drawn once.
  const crust = canvasTexture(512, 512, (c, w, h) => {
    const G = 8, cell = w / G, pts = [];
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) pts.push([(i + r.range(0.15, 0.85)) * cell, (j + r.range(0.15, 0.85)) * cell]);
    const img = c.createImageData(w, h), d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ci = Math.floor(x / cell), cj = Math.floor(y / cell);
      let a = Infinity, b = Infinity;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = ci + di, jj = cj + dj, wi = ((ii % G) + G) % G, wj = ((jj % G) + G) % G, [px, py] = pts[wj * G + wi];
        const dd = (x - (px + (ii - wi) * cell)) ** 2 + (y - (py + (jj - wj) * cell)) ** 2;
        if (dd < a) { b = a; a = dd; } else if (dd < b) b = dd;
      }
      const edge = Math.sqrt(b) - Math.sqrt(a), ridge = Math.max(0, 1 - edge / 5), k = 4 * (y * w + x);
      const tone = 238 - 10 * (Math.sqrt(a) / cell) - 46 * ridge * ridge * (edge < 1.5 ? 1 : 0.6); // plates a little darker to their rims, a dark crack between
      d[k] = tone + 4; d[k + 1] = tone; d[k + 2] = tone - 10; d[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  crust.wrapS = crust.wrapT = THREE.RepeatWrapping;
  crust.repeat.set(6000, 6000); // the texture spans 10 m: plates about 1.2 m across (8 to a side)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), new THREE.MeshLambertMaterial({ map: crust, transparent: true }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.0003;
  g.add(ground);
  // Loose grains near ours.
  const grains = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xf6f3ec, transparent: true }), 500), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3();
  for (let k = 0; k < 500; k++) {
    const s = k === 0 ? 0.0003 : r.range(0.0001, 0.0007), a = r.range(0, 6.28), d = k === 0 ? 0 : 0.0015 + 0.06 * r() ** 2;
    M.compose(P.set(Math.cos(a) * d, -0.0003 + s / 2, Math.sin(a) * d), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), k === 0 ? 0 : a), S.setScalar(s));
    grains.setMatrixAt(k, M);
  }
  g.add(grains);
  // Mountains round the basin.
  const peaks = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), new THREE.MeshLambertMaterial({ color: 0x8b6d5c, transparent: true, flatShading: true }), 90);
  for (let k = 0; k < 90; k++) {
    const a = (k / 90) * 6.28 + r.range(-0.03, 0.03), d = r.range(16000, 26000), hgt = r.range(300, 1600);
    M.compose(P.set(Math.cos(a) * d, hgt / 2 - 0.0003, Math.sin(a) * d), Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r.range(0, 6)), S.set(hgt * r.range(2, 3.5), hgt, hgt * r.range(2, 3.5)));
    peaks.setMatrixAt(k, M);
  }
  g.add(peaks);
  return { group: g, labels: [{ text: "crust plates", at: new THREE.Vector3(2, 0.3, -2) }, { text: "mountains", at: new THREE.Vector3(0, 1800, -21000) }], update() {} };
}

// ---- 7. Saltmere (unit: 1000 km) ----------------------------------------------------------------------------
function planet() {
  const g = new THREE.Group(), R = 6.1, n = noise3(77), m = noise3(91);
  // Surface: seas, barren land, salt pans and ice, worked out on the sphere so the texture has no seam. Our salt
  // flat is at the middle of the texture (longitude 0, latitude 0), turned to face up.
  const W = 1024, H = 512;
  const surface = canvasTexture(W, H, (c) => {
    const img = c.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const lon = (x / W) * 2 * Math.PI - Math.PI, lat = Math.PI / 2 - (y / H) * Math.PI;
      const dx = Math.cos(lat) * Math.cos(lon), dy = Math.sin(lat), dz = Math.cos(lat) * Math.sin(lon);
      const pan = Math.exp(-((lon * lon + lat * lat) / 0.012));
      let h = fbm(n, dx * 2.2 + 5, dy * 2.2 + 5, dz * 2.2 + 5) + 0.25 * pan;
      const detail = fbm(m, dx * 9, dy * 9, dz * 9, 3);
      let rgb;
      if (h < 0.5) rgb = h < 0.42 ? [29, 63, 102] : [47, 104, 140];
      else if (pan > 0.35) rgb = [236, 230, 218];
      else { const t = Math.min(1, (h - 0.5) / 0.25); rgb = [185 - 60 * t + 20 * detail, 150 - 50 * t + 10 * detail, 110 - 30 * t]; }
      if (Math.abs(lat) > 1.2 + 0.1 * detail) rgb = [240, 244, 248];
      const k = 4 * (y * W + x);
      d[k] = rgb[0]; d[k + 1] = rgb[1]; d[k + 2] = rgb[2]; d[k + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  const clouds = canvasTexture(512, 256, (c) => {
    const img = c.createImageData(512, 256), d = img.data, q = noise3(5);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
      const lon = (x / 512) * 2 * Math.PI - Math.PI, lat = Math.PI / 2 - (y / 256) * Math.PI;
      const v = fbm(q, Math.cos(lat) * Math.cos(lon) * 3, Math.sin(lat) * 3 + 2, Math.cos(lat) * Math.sin(lon) * 3, 5), k = 4 * (y * 512 + x);
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = Math.max(0, Math.min(255, (v - 0.55) * 900));
    }
    c.putImageData(img, 0, 0);
  });
  const world = new THREE.Group();
  world.position.set(0, -R, 0);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), new THREE.MeshLambertMaterial({ map: surface, transparent: true }));
  ball.rotation.z = Math.PI / 2; // the texture's middle (+x) to the top
  world.add(ball);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 96, 48), new THREE.MeshLambertMaterial({ map: clouds, transparent: true, depthWrite: false }));
  sky.rotation.z = Math.PI / 2;
  world.add(sky);
  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 96, 48), new THREE.ShaderMaterial({
    uniforms: { opacity: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
    fragmentShader: "uniform float opacity; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(vec3(0.45,0.7,1.0)*f*1.4, f*opacity); }",
  }));
  world.add(air);
  const moonDir = new THREE.Vector3(0.62, 0.25, -0.74).normalize(), moonAt = moonDir.clone().multiplyScalar(MOON.distance / 1e6);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(MOON.radius / 1e6, 48, 24), new THREE.MeshLambertMaterial({ color: 0x9a978f, transparent: true }));
  moon.position.copy(moonAt);
  world.add(moon);
  g.add(world);
  return {
    group: g,
    focus: new THREE.Vector3(0, -R, 0),
    labels: [{ text: "Saltmere", at: new THREE.Vector3(0, -R - R * 1.25, 0), range: [6.9, 9] }, { text: "the salt flat", at: new THREE.Vector3(0, 0.02, 0), range: [4, 6.9] }, { text: "moon", at: moonAt.clone().add(new THREE.Vector3(0, -R + 2.4, 0)), range: [7.5, 9] }],
    update(t) { sky.rotation.y = t * 0.01; },
  };
}

// ---- 8. The Ondrel system (unit: 10^11 m) -------------------------------------------------------------------
function system() {
  const g = new THREE.Group(), sys = new THREE.Group(), u = 1e11;
  g.add(sys);
  const star = new THREE.Group();
  star.add(new THREE.Mesh(new THREE.SphereGeometry(STAR.radius / u, 32, 16), new THREE.MeshBasicMaterial({ color: 0xfff0d8, transparent: true })));
  star.add(marker(0xffe2b0, 60));
  sys.add(star);
  const bodies = PLANETS.map((p, i) => {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.SphereGeometry((p.radius * 1e3) / u, 24, 12), new THREE.MeshLambertMaterial({ color: p.colour, transparent: true })));
    b.add(marker(col(p.colour), i === HOME ? 12 : 8));
    sys.add(b);
    const pts = [];
    const n = i === HOME ? 4096 : 1024; // fine enough to stay smooth close up
    for (let k = 0; k <= n; k++) { const a = (k / n) * 2 * Math.PI; pts.push(new THREE.Vector3((Math.cos(a) * p.a * AU) / u, 0, (-Math.sin(a) * p.a * AU) / u)); }
    sys.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: i === HOME ? 0x9fc4ff : 0x5c6a85, transparent: true, opacity: 0.6 })));
    return b;
  });
  const P = { x: 0, y: 0 }, home = new THREE.Vector3();
  // The star and Saltmere first, so their labels win when labels crowd.
  const labels = [{ text: STAR.name, obj: star, offsetPx: 24 }, { text: PLANETS[HOME].name, obj: bodies[HOME], offsetPx: 14 }];
  PLANETS.forEach((p, i) => { if (i !== HOME) labels.push({ text: p.name, obj: bodies[i], offsetPx: 14 }); });
  return {
    group: g,
    labels,
    get focus() { return sys.position; }, // the star, as seen from Saltmere's frame
    update(t) {
      PLANETS.forEach((p, i) => { planetPosition(i, t, P); bodies[i].position.set(P.x / u, 0, -P.y / u); });
      home.copy(bodies[HOME].position);
      sys.position.copy(home).negate(); // keep Saltmere at the origin
    },
    bodies, sys,
  };
}

// ---- 9. Ondrel's neighbours (unit: 10^16 m) -----------------------------------------------------------------
function stars() {
  const g = new THREE.Group(), r = rng(9), u = 1e16, n = 2600, R = (60 * LY) / u;
  const pos = [0, 0, 0], c = [...starColour(STAR.temperature).toArray()], v = new THREE.Vector3(), named = [];
  for (let k = 1; k < n; k++) {
    const kind = r(), T = kind < 0.72 ? r.range(2600, 3800) : kind < 0.88 ? r.range(3800, 5200) : kind < 0.95 ? r.range(5200, 6000) : kind < 0.985 ? r.range(6000, 7500) : r.range(7500, 20000);
    r.dir(v).multiplyScalar(Math.max(3.9 * LY / u, R * Math.cbrt(r())));
    pos.push(v.x, v.y, v.z);
    // Brighter (hotter) stars drawn brighter.
    const b = Math.min(1, 0.35 + 0.65 * ((T - 2600) / 9000) ** 0.5);
    c.push(...starColour(T).multiplyScalar(b).toArray());
    named.push([v.length(), v.clone()]);
  }
  g.add(cloud(pos, c, { px: 4, opacity: 1 }));
  g.add(marker(0xfff1df, 18));
  named.sort((a, b) => a[0] - b[0]);
  const names = ["Tavi", "Korrin", "Lysel"];
  return {
    group: g,
    labels: [{ text: STAR.name, at: new THREE.Vector3(), offsetPx: 16 }, ...names.map((t, i) => ({ text: t, at: named[i][1], offsetPx: 10 }))],
    update() {},
  };
}

// ---- 10. The Lantern Galaxy (unit: 10^20 m) -----------------------------------------------------------------
function galaxy() {
  const g = new THREE.Group(), r = rng(10), u = 1e20, Rg = GALAXY.radius / u, here = GALAXY.starFromCentre / u;
  const disc = new THREE.Group();
  disc.position.set(-here, 0, 0); // Ondrel at the origin
  g.add(disc);
  const pos = [], c = [], push = (x, y, z, rgb) => { pos.push(x, y, z); c.push(...rgb); };
  const warm = [1, 0.85, 0.6], white = [0.9, 0.92, 1], blue = [0.6, 0.75, 1], pink = [1, 0.55, 0.7];
  for (let k = 0; k < 14000; k++) { const s = 0.33 * Math.abs(r.gauss()); const v = r.dir().multiplyScalar(s); push(v.x, v.y * 0.6, v.z, warm); } // bulge
  for (let k = 0; k < 5000; k++) { const x = r.range(-0.9, 0.9), j = 0.12 * r.gauss(); push(x * Math.cos(0.5) - j * Math.sin(0.5), 0.04 * r.gauss(), x * Math.sin(0.5) + j * Math.cos(0.5), warm); } // bar
  const pitch = Math.tan((14 * Math.PI) / 180);
  for (let k = 0; k < 42000; k++) { // two arms, logarithmic spirals from the ends of the bar
    const arm = k % 2, rad = 0.9 * Math.exp(r() * Math.log(Rg / 0.9)), th = 0.5 + arm * Math.PI + Math.log(rad / 0.9) / pitch, spread = 0.06 + 0.07 * rad;
    const x = rad * Math.cos(th) + spread * r.gauss(), z = rad * Math.sin(th) + spread * r.gauss(), young = r() < 0.35;
    push(x, 0.03 * r.gauss(), z, young ? (r() < 0.1 ? pink : blue) : white);
  }
  for (let k = 0; k < 16000; k++) { const rad = -1.4 * Math.log(1 - r() * 0.97), a = r.range(0, 6.28); push(rad * Math.cos(a), 0.05 * r.gauss(), rad * Math.sin(a), [0.75, 0.72, 0.65]); } // the disc between
  disc.add(cloud(pos, c, { px: 2, opacity: 0.55 }));
  g.add(marker(0xfff1df, 9));
  return {
    group: g,
    focus: disc.position,
    labels: [{ text: "Ondrel is here", at: new THREE.Vector3(), offsetPx: 12 }, { text: "the centre", at: new THREE.Vector3(-here, 0.25, 0) }],
    update() {},
  };
}

// ---- 11. The cosmic web (unit: 10^24 m) ---------------------------------------------------------------------
function web() {
  const g = new THREE.Group(), r = rng(12), u = 1e24, edge = 4.4e26 / u, Mpc = 3.0857e22 / u;
  const nodes = [new THREE.Vector3()];
  for (let k = 1; k < 1400; k++) nodes.push(r.dir().multiplyScalar(edge * Math.cbrt(r())));
  const pos = [], c = [], v = new THREE.Vector3(), push = (p, rgb) => { pos.push(p.x, p.y, p.z); c.push(...rgb); };
  // Filaments: each node joined to its three nearest.
  const done = new Set();
  nodes.forEach((a, i) => {
    const near = nodes.map((b, j) => [a.distanceToSquared(b), j]).filter(([, j]) => j !== i).sort((x, y) => x[0] - y[0]).slice(0, 3);
    for (const [, j] of near) {
      const key = i < j ? `${i},${j}` : `${j},${i}`;
      if (done.has(key)) continue;
      done.add(key);
      const b = nodes[j], L = a.distanceTo(b), count = Math.min(120, Math.round(L * 1.2));
      for (let m = 0; m < count; m++) { v.lerpVectors(a, b, r()).add(r.dir().multiplyScalar(0.04 * L * Math.abs(r.gauss()))); push(v, [0.9, 0.7, 0.5]); }
    }
    for (let m = 0; m < 25; m++) push(v.copy(a).add(r.dir().multiplyScalar(1.5 * Math.abs(r.gauss()))), [1, 0.85, 0.7]); // a cluster
  });
  // Our neighbourhood: a few dozen galaxies within 3 Mpc.
  for (let m = 0; m < 40; m++) push(r.dir(v).multiplyScalar(3 * Mpc * Math.cbrt(r())), [0.95, 0.9, 1]);
  g.add(cloud(pos, c, { px: 2.5, opacity: 0.7 }));
  g.add(marker(0xfff1df, 9));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(edge, 64, 32), new THREE.MeshBasicMaterial({ color: 0x6b5bd6, transparent: true, opacity: 0.07, side: THREE.BackSide, depthWrite: false }));
  g.add(rim);
  return {
    group: g,
    labels: [{ text: "the Lantern Galaxy", at: new THREE.Vector3(), offsetPx: 12, range: [22, 25.5] }, { text: "edge of the observable universe", at: new THREE.Vector3(0, edge * 0.98, 0) }],
    dim: (z) => Math.max(0.3, Math.min(1, 1 - (z - 25) * 0.35)), // fainter as more of it piles into view
    update() {},
  };
}

export const BUILDERS = { proton, nucleus, atom, crystal, grain, flat, planet, system, stars, galaxy, web };
