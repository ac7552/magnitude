import test from "node:test";
import assert from "node:assert/strict";
import { LAYERS, MIN, MAX, weights, layerAt } from "../src/layers.js";
import { formatLength, powerOfTen, scaleBar, unitFor, AU, LY, PC } from "../src/units.js";
import { PLANETS, HOME, STAR, MOON, GALAXY, planetPosition } from "../src/bodies.js";

test("the layers run end to end, from 10^-18 m to 10^27 m, with no gaps", () => {
  assert.equal(LAYERS[0].from, MIN);
  assert.equal(LAYERS[LAYERS.length - 1].to, MAX);
  for (let i = 1; i < LAYERS.length; i++) assert.equal(LAYERS[i].from, LAYERS[i - 1].to, LAYERS[i].id);
  for (const L of LAYERS) {
    assert.ok(L.to > L.from, L.id);
    // Each layer's unit sits inside its band, so its numbers stay near 1.
    assert.ok(L.unit >= L.from - 1.5 && L.unit <= L.to + 1.5, L.id);
    assert.ok(L.name && L.short && L.blurb && L.facts.length >= 3, L.id);
  }
  assert.equal(new Set(LAYERS.map((L) => L.id)).size, LAYERS.length);
});

test("no biology", () => {
  const text = LAYERS.map((L) => [L.name, L.blurb, ...L.facts].join(" ")).join(" ").toLowerCase();
  for (const word of ["cell", "dna", "protein", "virus", "bacteri", "skin", "hand", "human", "body", "life", "plant", "tree", "animal"]) assert.ok(!text.includes(word), word);
});

test("cross-fades: one layer in the middle of its band, two at most where bands meet", () => {
  for (let z = MIN; z <= MAX; z += 0.05) {
    const w = weights(z), on = w.filter((x) => x > 0.001);
    assert.ok(on.length >= 1 && on.length <= 2, `z = ${z.toFixed(2)}`);
    assert.ok(Math.max(...w) >= 0.5, `something is mostly showing at z = ${z.toFixed(2)}`);
  }
  for (const [i, L] of LAYERS.entries()) {
    const mid = (L.from + L.to) / 2, w = weights(mid);
    assert.equal(w[i], 1, L.id);
    assert.equal(layerAt(mid), L);
  }
  assert.equal(layerAt(MAX), LAYERS[LAYERS.length - 1]);
});

test("lengths read the way people say them", () => {
  assert.equal(formatLength(0.84e-15), "0.84 fm");
  assert.equal(formatLength(564e-12), "564 pm");
  assert.equal(formatLength(3e-4), "300 µm");
  assert.equal(formatLength(0.05), "5 cm");
  assert.equal(formatLength(0.3), "0.3 m");
  assert.equal(formatLength(3.8e8), "380,000 km");
  assert.equal(formatLength(AU), "1 AU");
  assert.equal(formatLength(60 * LY), "60 ly");
  assert.equal(formatLength(30e3 * PC), "30 kpc");
  assert.equal(formatLength(14.3e9 * PC), "14.3 Gpc");
  assert.equal(powerOfTen(-15), "10⁻¹⁵ m");
  assert.equal(powerOfTen(26), "10²⁶ m");
  assert.deepEqual(unitFor(1e-10), [1e-12, "pm"]);
});

test("the scale bar is always a round number in the unit shown, and about the size asked for", () => {
  for (let z = MIN; z <= MAX; z += 0.37) {
    const mpp = 10 ** z / 800, bar = scaleBar(mpp, 140);
    assert.ok(bar.px > 140 / 5.01 && bar.px <= 140.001, `z = ${z}: ${bar.px}`);
    const v = parseFloat(bar.label.replace(/,/g, "")), lead = v / 10 ** Math.floor(Math.log10(v) + 1e-9);
    assert.equal(bar.label.split(" ")[1], bar.unit);
    assert.ok([1, 2, 5].some((x) => Math.abs(lead - x) < 1e-6), `z = ${z}: ${bar.label}`);
  }
});

test("the made-up system hangs together", () => {
  assert.equal(PLANETS[HOME].name, "Saltmere");
  assert.equal(PLANETS[HOME].a, 1);
  for (let i = 1; i < PLANETS.length; i++) assert.ok(PLANETS[i].a > PLANETS[i - 1].a);
  assert.equal(new Set(PLANETS.map((p) => p.name)).size, PLANETS.length);
  // Saltmere starts at angle 0, one AU from the star, and stays one AU out.
  const p = planetPosition(HOME, 0);
  assert.ok(Math.abs(p.x - AU) < 1 && Math.abs(p.y) < 1);
  for (const t of [3, 17, 123]) PLANETS.forEach((pl, i) => { const q = planetPosition(i, t); assert.ok(Math.abs(Math.hypot(q.x, q.y) / (pl.a * AU) - 1) < 1e-12); });
  assert.ok(STAR.radius > 5e8 && STAR.radius < 8e8);
  assert.ok(MOON.distance > 50 * MOON.radius);
  assert.ok(GALAXY.starFromCentre < GALAXY.radius);
});
