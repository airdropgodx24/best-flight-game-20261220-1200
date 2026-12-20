// KESTREL POST world: a flooded mangrove delta at dawn.
// Tidal channels cut between low mangrove islands; stilt villages sit over
// the water, fishing boats ride the channels, and a lit strip waits on a
// sand spit to the north-east. Everything is deterministic: the same delta
// every flight, so the mail run can be learned and flown faster.

export const RINGS = [
  { x: -560, z: -420, alt: 130, name: "Channel Mouth" },
  { x: -330, z: -180, alt: 110, name: "Stilt Village" },
  { x: -60,  z: -260, alt: 150, name: "Heron Bend" },
  { x: 180,  z: -40,  alt: 120, name: "Boat Market" },
  { x: 90,   z: 230,  alt: 165, name: "Mangrove Crown" },
  { x: 360,  z: 330,  alt: 125, name: "Oyster Flats" },
  { x: 520,  z: 560,  alt: 145, name: "Lighthouse Reach" },
  { x: 610,  z: 720,  alt: 105, name: "Final Gate" },
];

// Sand-spit strip: centre, heading (radians, 0 = north), length, width.
export const RUNWAY = { x: 700, z: 980, heading: 0.62, length: 460, width: 38 };

export const VILLAGES = [
  { x: -360, z: -150, name: "Tidewater Village", houses: 14 },
  { x: 210,  z: -10,  name: "Boat Market", houses: 11 },
  { x: 470,  z: 430,  name: "Oyster Camp", houses: 9 },
  { x: -120, z: 420,  name: "Heron Roost", houses: 8 },
];

// Small deterministic hash so scatter never reshuffles between frames.
export function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

// Island blobs that raise the delta floor out of the water.
const ISLANDS = [
  [-620, -520, 340, 9], [-300, -260, 300, 11], [40, -380, 360, 8],
  [300, -140, 320, 10], [-80, 60, 300, 12], [240, 190, 340, 9],
  [-420, 180, 360, 8], [60, 470, 320, 11], [430, 470, 300, 8],
  [-220, 700, 380, 9], [250, 760, 340, 10], [760, 300, 320, 7],
  [-760, 60, 320, 8], [820, 760, 360, 8], [-60, -760, 400, 7],
  [560, -520, 360, 8],
];

function distToRunway(x, z) {
  const dx = x - RUNWAY.x, dz = z - RUNWAY.z;
  const fx = Math.sin(RUNWAY.heading), fz = Math.cos(RUNWAY.heading);
  const along = dx * fx + dz * fz;
  const across = dx * fz - dz * fx;
  const clamped = Math.max(-RUNWAY.length / 2 - 90, Math.min(RUNWAY.length / 2 + 90, along));
  return Math.hypot(along - clamped, across);
}

// Terrain height in metres. Water sits at 0; islands rise to ~12.
export function terrainHeight(x, z) {
  let h = -3.4;
  for (const [cx, cz, r, peak] of ISLANDS) {
    const d = Math.hypot(x - cx, z - cz) / r;
    if (d < 1.6) h += peak * 0.62 * Math.exp(-d * d * 2.6);
  }
  // Gentle mangrove lumpiness so island tops are never billiard-flat.
  h += Math.sin(x * 0.021) * Math.cos(z * 0.017) * 1.1;
  h += Math.sin((x + z) * 0.045) * 0.5;
  // The sand spit: a long low bar carrying the strip, flattened near it.
  const rd = distToRunway(x, z);
  if (rd < 170) {
    const spit = 3.4 * Math.exp(-((rd / 95) ** 2));
    h = Math.max(h, spit);
    if (rd < 46) h = h * (rd / 46) + 2.6 * (1 - rd / 46);
  }
  return h;
}

export function terrainKind(x, z) {
  const h = terrainHeight(x, z);
  if (distToRunway(x, z) < 52 && h > 1.2) return "sand";
  if (h < 0.4) return "water";
  if (h < 1.8) return "mud";
  if (h < 4.2) return "mangrove-low";
  if (h < 7.5) return "mangrove";
  return "canopy";
}

// Scatter placed once at load: mangrove trees on land, boats on water.
export const TREES = [];
export const BOATS = [];
export const HOUSES = [];

for (let i = 0; i < 900; i++) {
  const x = -1050 + hash(i * 3 + 1) * 2100;
  const z = -1050 + hash(i * 3 + 2) * 2100;
  const h = terrainHeight(x, z);
  if (h > 2.0 && distToRunway(x, z) > 70) {
    TREES.push({ x, z, h, s: 0.7 + hash(i * 7) * 0.9, tone: hash(i * 11) });
  } else if (h < -0.4 && i % 6 === 0) {
    BOATS.push({ x, z, a: hash(i * 13) * Math.PI * 2, tone: hash(i * 17) });
  }
}

for (const v of VILLAGES) {
  for (let i = 0; i < v.houses; i++) {
    const a = hash(v.x + i * 19) * Math.PI * 2;
    const r = 18 + hash(v.z + i * 23) * 85;
    HOUSES.push({
      x: v.x + Math.cos(a) * r,
      z: v.z + Math.sin(a) * r,
      a: hash(i * 29 + v.x) * Math.PI,
      roof: hash(i * 31 + v.z),
      lit: hash(i * 37) > 0.35,
    });
  }
}

// A lighthouse on the reach before the final gate: the dawn landmark.
export const LIGHTHOUSE = { x: 585, z: 615 };
