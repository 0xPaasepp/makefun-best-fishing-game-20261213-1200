// The Duskwater fish: every species the lake holds, where it feeds,
// when it bites, and what the ledger pays for it. Pure data, no state.

// spot: 'reeds' | 'dock' | 'deep' | 'lantern' — where the bobber must land.
// hours: [from, to] on the day clock (0 dawn .. 1 deep night) it feeds.
// depth: 0 surface .. 1 lakebed; lure depth must come near it.
// fight: 0..1 how hard it runs; rarity drives value and the log's stars.
export const SPECIES = [
  { id: 'minnow', name: 'Ember Minnow', spot: 'reeds', hours: [0.0, 0.75],
    depth: 0.25, fight: 0.12, rarity: 1, kg: [0.05, 0.3], price: 4,
    body: '#e8873a', belly: '#ffd9a0', fin: '#b85a1e', pattern: 'stripe',
    note: 'Schools glitter like sparks in the shallows.' },
  { id: 'perch', name: 'Lantern Perch', spot: 'dock', hours: [0.05, 0.8],
    depth: 0.45, fight: 0.3, rarity: 1, kg: [0.3, 1.1], price: 9,
    body: '#d9a441', belly: '#f6e3b4', fin: '#8a5a1d', pattern: 'bars',
    note: 'Hangs under the dock boards, watching up.' },
  { id: 'carp', name: 'Mossback Carp', spot: 'reeds', hours: [0.1, 0.9],
    depth: 0.8, fight: 0.42, rarity: 2, kg: [1.2, 4.5], price: 18,
    body: '#7d8f4e', belly: '#d8dfae', fin: '#4c5c2c', pattern: 'scales',
    note: 'Old, slow, and stronger than it looks.' },
  { id: 'trout', name: 'Glass Trout', spot: 'deep', hours: [0.0, 0.45],
    depth: 0.35, fight: 0.55, rarity: 2, kg: [0.6, 2.2], price: 26,
    body: '#7fb6c9', belly: '#e8f4f6', fin: '#3d7186', pattern: 'spots',
    note: 'Only rises while the light is young.' },
  { id: 'pike', name: 'Reed Pike', spot: 'reeds', hours: [0.25, 0.85],
    depth: 0.5, fight: 0.68, rarity: 3, kg: [1.5, 5.5], price: 42,
    body: '#4e7a52', belly: '#cfdcb0', fin: '#2c4a30', pattern: 'speckle',
    note: 'A green knife waiting in the stems.' },
  { id: 'catfish', name: 'Dusk Catfish', spot: 'deep', hours: [0.55, 1.0],
    depth: 0.95, fight: 0.74, rarity: 3, kg: [2.5, 9.0], price: 58,
    body: '#4a4a68', belly: '#9a97b8', fin: '#2e2e46', pattern: 'plain',
    note: 'Whiskers taste the dark before it falls.' },
  { id: 'eel', name: 'Silver Eel', spot: 'lantern', hours: [0.7, 1.0],
    depth: 0.7, fight: 0.62, rarity: 4, kg: [0.8, 3.0], price: 85,
    body: '#b9c4cc', belly: '#eef3f5', fin: '#77828c', pattern: 'ribbon',
    note: 'Comes to the lantern light like a rumour.' },
  { id: 'koi', name: 'Hollow-Crown Koi', spot: 'lantern', hours: [0.78, 1.0],
    depth: 0.4, fight: 0.85, rarity: 5, kg: [2.0, 7.5], price: 220,
    body: '#f2ede2', belly: '#ffffff', fin: '#d8542e', pattern: 'crown',
    note: 'One per lake, the ledger says. Maybe.' },
];

export const SPOTS = [
  { id: 'reeds', name: 'The Reeds', x: [0.30, 0.46],
    hint: 'Shallow, weedy, generous at dawn.' },
  { id: 'dock', name: 'Under the Dock', x: [0.46, 0.60],
    hint: 'Shade and boards; perch hold here.' },
  { id: 'deep', name: 'The Deep Hole', x: [0.60, 0.78],
    hint: 'Cold water. Trout early, catfish late.' },
  { id: 'lantern', name: 'Lantern Water', x: [0.78, 0.97],
    hint: 'Far cast. Only wakes after dark.' },
];

export function spotAt(frac) {
  return SPOTS.find((s) => frac >= s.x[0] && frac < s.x[1]) || null;
}

// Which species could bite here, now, at this lure depth — weighted so
// common fish dominate and the koi stays a story you tell.
export function biteTable(spotId, dayFrac, depth, lureTier) {
  const rows = [];
  for (const sp of SPECIES) {
    if (sp.spot !== spotId) continue;
    if (dayFrac < sp.hours[0] || dayFrac > sp.hours[1]) continue;
    const depthFit = Math.max(0, 1 - Math.abs(sp.depth - depth) * 1.7);
    if (depthFit <= 0.05) continue;
    const lureBonus = 1 + lureTier * 0.35 * (sp.rarity - 1);
    rows.push({ sp, weight: depthFit * lureBonus / (sp.rarity * sp.rarity) });
  }
  return rows;
}

export function rollSpecies(rows, rand) {
  const total = rows.reduce((a, r) => a + r.weight, 0);
  let pick = rand() * total;
  for (const row of rows) {
    pick -= row.weight;
    if (pick <= 0) return row.sp;
  }
  return rows.length ? rows[rows.length - 1].sp : null;
}
