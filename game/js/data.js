// data.js — the Semburat Veil: every world, site and name in this game is invented here.
// Nothing is borrowed from any commercial game.

'use strict';

// Seeded RNG so the sky is the same every run (and every screenshot).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORLD = { width: 4200, height: 3200 };

const STAR = { name: 'Semburat', x: 0, y: 0, r: 96 };

const STATION = {
  id: 'halimun', name: 'Halimun Station', x: -300, y: 160, r: 52,
  blurb: 'Home berth. Dock here to refuel and repair the hull.',
};

// Five worlds to survey. Each yields its own resource mix when scanned.
const PLANETS = [
  {
    id: 'vireo', name: 'Vireo', x: 760, y: -480, r: 66,
    base: '#c98a4b', dark: '#7a4a22', light: '#f0c07a', atmo: 'rgba(240,170,90,0.55)',
    bands: ['#a8662f', '#e0a55e', '#8f5226'], feature: 'dunes',
    yield: { ferrum: 26, helium: 0, bio: 0, relic: 0 },
    survey: 'Vireo surveyed: rust-red dune seas, ferrum ore veins under every ridge.',
    mine: 'Ferrum seam stripped from Vireo\'s dunes.',
  },
  {
    id: 'tirta', name: 'Tirta', x: 1150, y: 420, r: 78,
    base: '#2e7fb8', dark: '#123f63', light: '#7fd0f0', atmo: 'rgba(90,180,255,0.6)',
    bands: ['#1d5c8a', '#4aa8d8', '#2e7fb8'], feature: 'clouds',
    yield: { ferrum: 0, helium: 0, bio: 30, relic: 0 },
    survey: 'Tirta surveyed: one endless ocean — plankton blooms glow at night.',
    mine: 'Bio samples netted from Tirta\'s glowing shallows.',
  },
  {
    id: 'kala', name: 'Kala', x: -1050, y: -620, r: 72,
    base: '#bcd6e8', dark: '#5d7f9c', light: '#ffffff', atmo: 'rgba(180,220,255,0.65)',
    bands: ['#8fb2cc', '#d6e9f5', '#6f93ad'], feature: 'craters', ring: true,
    yield: { ferrum: 0, helium: 28, bio: 0, relic: 0 },
    survey: 'Kala surveyed: a ringed ice giant — helium-3 frost in the crevasses.',
    mine: 'Helium-3 frost chipped from Kala\'s ring shadow.',
  },
  {
    id: 'nusa', name: 'Nusa', x: -1250, y: 780, r: 82,
    base: '#3f8f4f', dark: '#1d4d29', light: '#8fd07a', atmo: 'rgba(120,230,140,0.5)',
    bands: ['#2c6b38', '#57a85e', '#1d4d29'], feature: 'clouds',
    yield: { ferrum: 0, helium: 0, bio: 22, relic: 1 },
    survey: 'Nusa surveyed: jungle canopy hides a relic — a carved stone that hums.',
    mine: 'Bio samples gathered under Nusa\'s canopy.',
  },
  {
    id: 'ember', name: 'Ember', x: 420, y: 1080, r: 58,
    base: '#a83a20', dark: '#4d1308', light: '#ff9a4d', atmo: 'rgba(255,110,40,0.55)',
    bands: ['#7a2410', '#d85a28', '#571505'], feature: 'craters',
    yield: { ferrum: 18, helium: 14, bio: 0, relic: 0 },
    survey: 'Ember surveyed: volcanoes bleed lava rivers — rich ore, hotter risk.',
    mine: 'Ferrum and helium-3 scooped from Ember\'s cooling flows.',
  },
];

// The Rinjani Belt: mineable asteroids between the inner worlds and the far dark.
const ASTEROID_FIELD = { name: 'Rinjani Belt', cx: -620, cy: -260, rx: 520, ry: 300, count: 26 };

// The Senja Signal: it only answers once three worlds are charted.
const ANOMALY = {
  id: 'senja', name: 'Senja Signal', x: 1560, y: -980, r: 34,
  reveal: 'A faint signal blooms at the chart\'s edge — the Senja Signal repeats a name.',
  found: 'Senja Signal decoded: it is a beacon, and it has been calling for 400 years.',
};

const MISSION = {
  title: 'LAYANG',
  subtitle: 'Charting the Semburat Veil',
  winTitle: 'THE CHART IS FULL',
  winStory: 'Every world surveyed, every signal answered. The Layang turns for home with a chart no one has ever held — and a beacon that finally stopped calling, because someone finally came.',
  loseFuel: 'OUT OF FUEL',
  loseFuelStory: 'The tanks run dry far from any berth. The Layang drifts on, a lantern with no flame, while the Veil keeps its worlds.',
  loseHull: 'HULL BREACH',
  loseHullStory: 'The Rinjani Belt claims another hull. The Layang\'s chart ends here — half-finished, half-lit.',
};

// Pre-seeded starfield: three parallax layers over the whole sky.
function buildStars() {
  const rng = mulberry32(2187);
  const layers = [];
  const counts = [170, 120, 70];
  const sizes = [1.1, 1.7, 2.6];
  for (let l = 0; l < 3; l++) {
    const stars = [];
    for (let i = 0; i < counts[l]; i++) {
      stars.push({
        x: rng(), y: rng(),
        r: sizes[l] * (0.6 + rng() * 0.8),
        tw: rng() * Math.PI * 2,
        warm: rng() < 0.22,
      });
    }
    layers.push(stars);
  }
  return layers;
}

// Pre-seeded asteroids inside the Rinjani Belt ellipse.
function buildAsteroids() {
  const rng = mulberry32(4091);
  const rocks = [];
  for (let i = 0; i < ASTEROID_FIELD.count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng());
    rocks.push({
      x: ASTEROID_FIELD.cx + Math.cos(a) * d * ASTEROID_FIELD.rx,
      y: ASTEROID_FIELD.cy + Math.sin(a) * d * ASTEROID_FIELD.ry,
      r: 10 + rng() * 22,
      rot: rng() * Math.PI * 2,
      spin: (rng() - 0.5) * 0.25,
      mined: false,
    });
  }
  return rocks;
}

// Pre-seeded nebula clouds, fixed in world space.
function buildNebulae() {
  const rng = mulberry32(777);
  const clouds = [];
  const hues = [
    ['rgba(88,60,180,0.20)', 'rgba(40,20,90,0)'],
    ['rgba(20,120,140,0.16)', 'rgba(10,40,60,0)'],
    ['rgba(200,90,60,0.13)', 'rgba(90,30,20,0)'],
    ['rgba(140,60,160,0.15)', 'rgba(50,20,70,0)'],
  ];
  for (let i = 0; i < 9; i++) {
    clouds.push({
      x: (rng() - 0.5) * WORLD.width,
      y: (rng() - 0.5) * WORLD.height,
      r: 420 + rng() * 520,
      colors: hues[i % hues.length],
    });
  }
  return clouds;
}
