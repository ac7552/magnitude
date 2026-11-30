// The made-up bodies in the big layers: the planet Saltmere and its moon, its star Ondrel and the star's other
// planets, and where Ondrel sits in its galaxy. Sizes and distances are typical of their kinds.
import { AU, LY } from "./units.js";

export const STAR = { name: "Ondrel", radius: 6.4e8, temperature: 5400 }; // m, K

// Semi-major axis (AU), radius (km), colour.
export const PLANETS = [
  { name: "Ilm", a: 0.31, radius: 2400, colour: "#a89f94" },
  { name: "Vesh", a: 0.58, radius: 5900, colour: "#d8c38f" },
  { name: "Saltmere", a: 1.0, radius: 6100, colour: "#c9b48a" },
  { name: "Rhun", a: 1.9, radius: 3300, colour: "#b5694a" },
  { name: "Brael", a: 4.4, radius: 64000, colour: "#d6b48a" },
  { name: "Oster", a: 8.7, radius: 52000, colour: "#e3d6a8" },
  { name: "Quill", a: 17, radius: 24000, colour: "#9cc8d8" },
  { name: "Morrow", a: 33, radius: 23000, colour: "#6f8fd0" },
];
export const HOME = PLANETS.findIndex((p) => p.name === "Saltmere");

export const MOON = { radius: 1.7e6, distance: 3.8e8 }; // m
export const GALAXY = { name: "the Lantern Galaxy", radius: 50000 * LY, starFromCentre: 27000 * LY };

// Placeholder orbits: circles, one Saltmere year every `yearSeconds` of page time, each planet taking a^1.5
// years. Real orbits (ellipses, and the planets pulling on each other) are for the engine.
export function planetAngle(i, t, yearSeconds = 40) {
  const p = PLANETS[i];
  const start = i === HOME ? 0 : 1.7 * i * i; // spread round their orbits; Saltmere starts at angle 0
  return start + (2 * Math.PI * t) / (yearSeconds * p.a ** 1.5);
}
export function planetPosition(i, t, out = { x: 0, y: 0 }) {
  const a = PLANETS[i].a * AU, th = planetAngle(i, t);
  out.x = a * Math.cos(th);
  out.y = a * Math.sin(th);
  return out;
}
