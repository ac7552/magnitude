// Lengths for people: the unit that suits the size, and a round length for a scale bar.

export const AU = 1.495978707e11; // m
export const LY = 9.4607304725808e15; // m
export const PC = 3.0856775814913673e16; // m

const SCALE = [
  [1e-18, "am"], [1e-15, "fm"], [1e-12, "pm"], [1e-9, "nm"], [1e-6, "µm"], [1e-3, "mm"], [1e-2, "cm"], [1, "m"], [1e3, "km"],
];

// The unit that suits a length: [metres per unit, name].
export function unitFor(m) {
  if (m < 1e9) {
    let i = SCALE.length - 1;
    while (i > 0 && m < SCALE[i][0]) i--;
    if (SCALE[i][1] === "cm" && m >= 0.1) i++; // 10 cm and up in metres
    if (SCALE[i][1] === "am" && m >= 1e-16) i++; // a tenth of a femtometre and up in femtometres
    return SCALE[i];
  }
  if (m < 0.1 * LY) return [AU, "AU"];
  if (m < 1e4 * LY) return [LY, "ly"];
  if (m < 1e6 * PC) return [1e3 * PC, "kpc"];
  if (m < 1e9 * PC) return [1e6 * PC, "Mpc"];
  return [1e9 * PC, "Gpc"];
}

// "0.84 fm", "300 µm", "380,000 km", "1 AU", "60 ly", "30 kpc", "14 Gpc".
export function formatLength(m) {
  if (!(m > 0)) return "0 m";
  const [k, unit] = unitFor(m);
  return `${round(m / k)} ${unit}`;
}

function round(v) {
  const r = v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100;
  return r.toLocaleString("en-US", { maximumFractionDigits: 2 });
}

// "10⁻¹⁵ m" style powers of ten.
const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export const powerOfTen = (z) => `10${String(Math.round(z)).replace(/[-0-9]/g, (c) => SUP[c])} m`;

// A round length (1, 2 or 5 × a power of ten, in the unit that suits it) about `targetPx` pixels long, given
// metres per pixel.
export function scaleBar(metresPerPixel, targetPx = 140) {
  const want = metresPerPixel * targetPx, [k, unit] = unitFor(want), v = want / k, base = 10 ** Math.floor(Math.log10(v) + 1e-9);
  let best = base;
  for (const f of [1, 2, 5, 10]) if (f * base <= v * 1.0000001) best = f * base;
  const metres = best * k;
  return { metres, unit, px: metres / metresPerPixel, label: `${round(best)} ${unit}` };
}
