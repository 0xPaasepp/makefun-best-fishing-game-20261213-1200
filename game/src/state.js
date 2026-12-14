// Game state and the day's economy: gear, the creel, the ledger.
// Everything the render and input layers read lives on one object.

import { SPECIES } from './fishdex.js';

export const W = 1280;
export const H = 720;
export const WATER_Y = 430;      // surface line
export const DOCK_X = 250;       // where the angler stands
export const DAY_SECONDS = 420;  // one full dawn-to-night day

export const GEAR = [
  { id: 'rod', name: 'Rod', tiers: [
    { name: 'Willow Switch', cost: 0, power: 1.0, strength: 1.0 },
    { name: 'Split-Cane Rod', cost: 60, power: 1.18, strength: 1.35 },
    { name: 'Emberline Rod', cost: 180, power: 1.38, strength: 1.8 },
  ] },
  { id: 'lure', name: 'Lure', tiers: [
    { name: 'Bread Crust', cost: 0, tier: 0 },
    { name: 'Copper Spinner', cost: 45, tier: 1 },
    { name: 'Lantern Fly', cost: 140, tier: 2 },
  ] },
  { id: 'line', name: 'Line', tiers: [
    { name: 'Twine', cost: 0, slack: 1.0 },
    { name: 'Braided Silk', cost: 50, slack: 1.45 },
    { name: 'Moonthread', cost: 160, slack: 2.0 },
  ] },
];

export function newGame(seed = 7) {
  let s = seed >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  return {
    rand,
    time: 0,
    dayFrac: 0.06,          // just after dawn
    day: 1,
    coins: 25,
    gear: { rod: 0, lure: 0, line: 0 },
    creel: [],              // today's unsold catch
    ledger: {},             // speciesId -> {count, bestKg, earned}
    caughtTotal: 0,
    earnedTotal: 0,
    phase: 'title',         // title|aim|cast|wait|bite|fight|landed|panel
    panel: null,            // 'log' | 'shop' | null
    aim: { angle: -0.72, power: 0.55, charging: false, chargeDir: 1 },
    bobber: null,           // {x,y,vx,vy,landed,depth}
    wait: null,             // {biteAt, nibbles:[], species, spot}
    fight: null,            // {species, kg, dist, tension, stamina, runs}
    landed: null,           // {species, kg, value, t}
    toast: null,            // {text, t, color}
    ripples: [],
    splashes: [],
    ambientFish: makeAmbient(rand),
    mouse: { x: 900, y: 300, down: false },
    keys: {},
    shot: null,
  };
}

function makeAmbient(rand) {
  const fish = [];
  for (let i = 0; i < 26; i++) {
    fish.push({
      x: 340 + rand() * 900,
      y: WATER_Y + 40 + rand() * 220,
      dir: rand() < 0.5 ? -1 : 1,
      speed: 8 + rand() * 22,
      size: 14 + rand() * 34,
      hue: rand(),
      phase: rand() * Math.PI * 2,
    });
  }
  return fish;
}

export function gearTier(state, id) {
  const gear = GEAR.find((g) => g.id === id);
  return gear.tiers[state.gear[id]];
}

export function recordCatch(state, species, kg) {
  const value = Math.round(species.price * (0.7 + kg / species.kg[1]));
  state.creel.push({ speciesId: species.id, kg, value });
  state.caughtTotal += 1;
  const row = state.ledger[species.id] ||
    (state.ledger[species.id] = { count: 0, bestKg: 0, earned: 0 });
  row.count += 1;
  row.bestKg = Math.max(row.bestKg, kg);
  return value;
}

export function sellCreel(state) {
  const total = state.creel.reduce((a, c) => a + c.value, 0);
  for (const c of state.creel) state.ledger[c.speciesId].earned += c.value;
  state.creel = [];
  state.coins += total;
  state.earnedTotal += total;
  return total;
}

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id);
}

export function dayLabel(dayFrac) {
  if (dayFrac < 0.18) return 'Dawn';
  if (dayFrac < 0.45) return 'Morning';
  if (dayFrac < 0.62) return 'Afternoon';
  if (dayFrac < 0.8) return 'Dusk';
  return 'Lantern night';
}
