# Magnitude

Zoom from inside a proton out to the edge of the observable universe, 45 powers of ten, in the browser. No AI,
no photographs, nothing learned, and nothing living: the trip goes from quarks to a nucleus, an atom, a salt
crystal, a grain of salt, a salt flat, a planet, its star, the stars round it, its galaxy and the cosmic web.

Every layer is drawn round the same point, so you zoom in and out of one place: one proton in one sodium nucleus,
in one atom on the surface of one grain of salt, lying on a salt flat on the made-up planet Saltmere, round the
made-up star Ondrel, in the made-up Lantern Galaxy. The proton, nucleus, atom and crystal are at their real sizes;
the planet, its star, the neighbouring stars and the galaxy are made up, at sizes typical of their kinds.

**Where it is now.** The eleven layers, the zoom, the cameras, the labels, the scale bar and the tour are here.
What's in each layer is a placeholder (`web/scenes.js`): pictures at the right sizes, not physics. The quarks
wander at random, the electrons are clouds round their shells' radii, the crystal is a block of balls, the orbits
are circles at made-up speeds, and the galaxy and the cosmic web are drawings. Layers cross-fade where they meet
instead of one turning into the next. Making each layer come out of its physics, and the zoom seamless, is the
work ahead.

**Where it's going.** Each layer will be computed rather than drawn: electron clouds from the Schrödinger equation
(hydrogen's energy levels exact, sodium's shells with screening), the nucleus from the nuclear forces with its
binding energy from the semi-empirical mass formula, the crystal's binding from its ions' charges (the Madelung
constant, 1.7476 for rock salt), real orbits for the planets, a galaxy whose stars move under its gravity, and the
cosmic web grown from small ripples as the universe expands by the Friedmann equations. The zoom will be one
continuous scene with no cross-fades, kept exact from 10⁻¹⁸ m to 10²⁷ m. Each will be checked against known
values with stated tolerances.

**Scale.** 45 powers of ten, in eleven layers. The biggest are the cosmic web (about 200,000 points), the galaxy
(77,000) and the crystal (14,400 ions). The planet's surface and the salt crust are generated when the page loads;
building everything takes under a second.

## Run it

```bash
python3 -m http.server 8797
```

Open <http://localhost:8797/web/>. It starts inside a proton. Scroll out, or press **Tour** (Space) to go all the
way, a power of ten every 1.7 seconds.

| | |
|---|---|
| zoom | wheel, W S or + −, the slider (Shift for faster) |
| turn | drag, A D |
| tour from here outward | Space, or **Tour** |
| jump to a layer | click its name above the slider |
| back to the proton | 0 |

It needs no graphics card. Without one, the browser draws in software, so the page draws fewer pixels when frames
come slowly.

Tests need Node 22, and nothing else:

```bash
npm test
```

## What's here

1. **The layers** (`src/layers.js`): each layer's band of view sizes, the unit it's drawn in, its name, a line
   about it and three facts. Neighbouring bands meet exactly and cross-fade over 0.7 of a power of ten.
2. **Lengths for people** (`src/units.js`): the unit that suits a length, from attometres to gigaparsecs by way
   of AU and light years, and a scale bar that always shows a round number in that unit.
3. **The made-up bodies** (`src/bodies.js`): Ondrel and its eight planets, Saltmere and its moon, and where Ondrel
   sits in its galaxy.
4. **The page** (`web/`). The zoom is one number, the height of the view as a power of ten in metres. Each layer
   is drawn in its own unit (femtometres for the proton, 10²⁴ m for the cosmic web) and scaled by the difference,
   so the numbers the graphics card sees always stay near 1. As you zoom out through a layer the view moves from
   the shared point to the layer's own centre: the planet's middle, the star. Labels follow their points and
   keep out of each other's way.

`npm test` checks that the layers run end to end with no gaps, that the cross-fades never show more than two
layers at once, the length units and scale bar, and that the made-up system hangs together.

## Not done yet

- **Quarks and gluons**: the proton's quarks and gluon field from a real model, its size and mass coming out
  right.
- **The nucleus**: nucleons placed by the nuclear forces; binding energies for the nuclei along the way checked
  against the semi-empirical mass formula.
- **Atoms**: orbitals from the Schrödinger equation, hydrogen's levels exact (−13.6 eV / n²), sodium's shells with
  screening.
- **The crystal**: ions placed by their attractions and repulsions, with the lattice constant and the Madelung
  constant (1.7476) coming out of it; the crystal's surface with steps, and the grain's edges.
- **Orbits**: the planets on ellipses pulling on each other, checked against Kepler's laws.
- **The galaxy**: stars moving under its gravity, with a rotation curve.
- **The cosmic web**: grown from small ripples as the universe expands, with the expansion from the Friedmann
  equations.
- **One continuous zoom**: no cross-fades, exact positions all the way down, and enough precision for 45 powers
  of ten.

## Layout

- `src/` the layers, length units and the made-up bodies, plain ES modules shared by the page and Node
- `web/` the page: `index.html`, `app.js` (zoom, camera, cross-fades, labels), `scenes.js` (the pictures for each
  layer), `style.css`, vendored three.js
- `test/` `node --test`

Licence: MIT ([LICENSE](LICENSE)). Credits: [CREDITS.md](CREDITS.md).
