// The layers you zoom through, smallest first. Each covers a band of view sizes, given as powers of ten in metres
// (the width of what you see): `from` and `to`. Each layer's picture is built in its own unit, 10^`unit` metres,
// so its numbers stay near 1 whatever its scale. Every layer is drawn round the same point, so zooming out of one
// lands you inside the next: one proton in one sodium nucleus in one atom on the surface of one grain of salt, on a
// salt flat on a planet, round a star, in a galaxy, in the cosmic web.
//
// The proton, the nucleus, the atom and the crystal are real physics' sizes. The planet, its star, the
// neighbouring stars and the galaxy are made up, at sizes typical of their kind. There is no biology.

export const MIN = -18, MAX = 27; // view sizes, as powers of ten in metres

export const LAYERS = [
  {
    id: "proton", short: "proton", name: "A proton", from: MIN, to: -14.5, unit: -15,
    blurb: "Three quarks, two up and one down, held together by gluons.",
    facts: ["Radius about 0.84 fm (femtometres, 10⁻¹⁵ m)", "Quarks carry colour charge: red, green, blue", "Most of a proton's mass is the energy of the gluon field, not the quarks"],
  },
  {
    id: "nucleus", short: "nucleus", name: "A sodium nucleus", from: -14.5, to: -12.3, unit: -15,
    blurb: "Sodium-23: 11 protons and 12 neutrons, packed about as tightly as they go.",
    facts: ["Radius about 3.4 fm: 1.2 fm × 23^⅓", "Protons repel each other; the strong force holds them in", "Binding energy about 8.1 MeV per nucleon"],
  },
  {
    id: "atom", short: "atom", name: "A sodium atom", from: -12.3, to: -9.4, unit: -10,
    blurb: "The nucleus is a speck; the atom is its electrons, in shells of 2, 8 and 1.",
    facts: ["The nucleus is about 1/50,000 of the atom's width", "The lone outer electron sits about 200 pm out", "In salt, sodium gives that electron to chlorine"],
  },
  {
    id: "crystal", short: "crystal", name: "A salt crystal", from: -9.4, to: -7.6, unit: -9,
    blurb: "Sodium and chloride ions alternating in a cube lattice, the rock-salt structure.",
    facts: ["Lattice constant 564 pm", "Na⁺ ion radius 102 pm, Cl⁻ ion radius 181 pm", "Each ion has six neighbours of the other kind"],
  },
  {
    id: "grain", short: "grain", name: "A grain of salt", from: -7.6, to: -2.5, unit: -4,
    blurb: "A cube about 0.3 mm on a side: some 10¹⁸ ions, all in the same lattice.",
    facts: ["About 0.3 mm across", "Salt crystals break along the lattice, so grains come out as cubes", "Our grain sits on a salt flat"],
  },
  {
    id: "flat", short: "salt flat", name: "A salt flat", from: -2.5, to: 4.5, unit: 0,
    blurb: "A dry lake bed of salt crust, cracked into plates, on the made-up planet Saltmere.",
    facts: ["The crust cracks into plates a metre or two across", "Flat to within a few centimetres over kilometres", "Mountains ring the basin"],
  },
  {
    id: "planet", short: "planet", name: "Saltmere", from: 4.5, to: 8.5, unit: 6,
    blurb: "A made-up rocky planet a little smaller than Earth, with shallow seas and one moon.",
    facts: ["Radius 6,100 km", "One moon, 1,700 km in radius, 380,000 km out", "Ice at both poles"],
  },
  {
    id: "system", short: "star system", name: "The Ondrel system", from: 8.5, to: 13.5, unit: 11,
    blurb: "Saltmere is the third of eight planets round a made-up star a little cooler than the Sun.",
    facts: ["Saltmere orbits at 1 AU (150 million km)", "The outermost planet is 33 AU out", "Placeholder orbits: circles at made-up speeds"],
  },
  {
    id: "stars", short: "neighbours", name: "Ondrel's neighbours", from: 13.5, to: 18.5, unit: 16,
    blurb: "The stars within about 60 light years: mostly small red dwarfs, a few like Ondrel, one or two bright ones.",
    facts: ["The nearest star is about 4 light years away", "A light year is about 9.46 × 10¹⁵ m", "Star colours follow their surface temperature"],
  },
  {
    id: "galaxy", short: "galaxy", name: "The Lantern Galaxy", from: 18.5, to: 22.5, unit: 20,
    blurb: "A made-up spiral galaxy of a few hundred billion stars, 100,000 light years across.",
    facts: ["Ondrel is about 27,000 light years from the centre", "Two main arms and a central bar", "One turn of the galaxy takes about 230 million years"],
  },
  {
    id: "web", short: "cosmic web", name: "The cosmic web", from: 22.5, to: MAX, unit: 24,
    blurb: "Galaxies gather in groups and clusters along filaments, round huge empty voids.",
    facts: ["Clusters are a few megaparsecs across; voids tens", "The observable universe is about 93 billion light years across", "Beyond that, light hasn't had time to reach us"],
  },
];

// How much of each layer to show at a view size: fully inside its band, fading over `fade` decades at each end
// so neighbours cross over.
export function weights(z, fade = 0.35) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return LAYERS.map((L) => {
    const fadeIn = L.from === MIN ? 1 : s(L.from - fade, L.from + fade, z);
    const fadeOut = L.to === MAX ? 1 : 1 - s(L.to - fade, L.to + fade, z);
    return fadeIn * fadeOut;
  });
}

export const layerAt = (z) => LAYERS.find((L) => z >= L.from && z < L.to) || (z >= MAX ? LAYERS[LAYERS.length - 1] : LAYERS[0]);
