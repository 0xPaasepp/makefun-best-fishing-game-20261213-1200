// EMBERLINE — the Duskwater ledger. Cast, read the bobber, fight on
// tension, fill the creel, sell the day, buy better tackle, repeat
// as the light changes what the lake is willing to give up.

import {
  W, H, WATER_Y, DOCK_X, DAY_SECONDS, newGame, gearTier,
  recordCatch, sellCreel,
} from './state.js';
import { biteTable, rollSpecies, spotAt } from './fishdex.js';
import {
  drawSky, drawHills, drawWater, drawDockAndAngler, drawAmbientFish,
  drawFish, drawRipplesAndSplashes,
} from './scene.js';
import {
  drawHud, drawHint, drawTitle, drawAimGuide, drawTension,
  drawLandedCard, drawLedger, drawShop,
} from './ui.js';
import { unlockAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const state = newGame(Number(params.get('seed') || 7));
state.bobberDepth = 0.5;
let muted = false;

function rodTip() {
  const aim = state.aim;
  const reach = 168;
  const angle = state.phase === 'aim' ? aim.angle : -0.62;
  return {
    x: DOCK_X + 30 + Math.cos(angle) * reach,
    y: WATER_Y - 106 + Math.sin(angle) * reach,
  };
}

function toast(text, color) {
  state.toast = { text, t: 0, color };
}

function splashAt(x, y, n, power = 1) {
  for (let i = 0; i < n; i++) {
    state.splashes.push({
      x: x + (state.rand() - 0.5) * 26, y,
      vx: (state.rand() - 0.5) * 130 * power,
      vy: -(60 + state.rand() * 170) * power,
      r: 1.6 + state.rand() * 3.2, t: 0,
    });
  }
  state.ripples.push({ x, t: 0, max: 46 * power });
}

function castLanding() {
  const tip = rodTip();
  const speed = (430 + state.aim.power * 620) * gearTier(state, 'rod').power;
  let x = tip.x, y = tip.y;
  let vx = Math.cos(state.aim.angle) * speed;
  let vy = Math.sin(state.aim.angle) * speed;
  for (let i = 0; i < 400; i++) {
    const dt = 1 / 120;
    vy += 980 * dt; x += vx * dt; y += vy * dt;
    if (y >= WATER_Y) break;
  }
  return { x: Math.min(x, W - 24), spot: spotAt(x / W) };
}

function startCast() {
  const tip = rodTip();
  const speed = (430 + state.aim.power * 620) * gearTier(state, 'rod').power;
  state.bobber = {
    x: tip.x, y: tip.y,
    vx: Math.cos(state.aim.angle) * speed,
    vy: Math.sin(state.aim.angle) * speed,
    landed: false, dip: 0,
  };
  state.phase = 'cast';
  sfx.cast();
}

function landBobber() {
  const b = state.bobber;
  b.landed = true;
  b.y = WATER_Y;
  splashAt(b.x, WATER_Y, 16, 0.9);
  sfx.plop();
  const spot = spotAt(b.x / W);
  const lureTier = gearTier(state, 'lure').tier;
  const rows = spot ? biteTable(spot.id, state.dayFrac, state.bobberDepth, lureTier) : [];
  const species = rows.length ? rollSpecies(rows, state.rand) : null;
  const waitSecs = species
    ? 2.2 + state.rand() * 5.5 / (0.6 + lureTier * 0.5)
    : 6 + state.rand() * 6;
  const nibbles = [];
  const nCount = species ? 1 + Math.floor(state.rand() * 3) : 0;
  for (let i = 0; i < nCount; i++) {
    nibbles.push(0.8 + state.rand() * (waitSecs - 1.2));
  }
  state.wait = {
    t: 0, biteAt: waitSecs, nibbles: nibbles.sort((a, c) => a - c),
    species, spot, struck: false,
  };
  state.phase = 'wait';
  if (!spot) toast('Open water — nothing holds here. Cast to a named spot.', '#ffb08a');
  else if (!species) toast(`${spot.name}: nothing feeding at this depth, this hour.`, '#ffb08a');
  else toast(`${spot.name}. Now we read the water…`);
}

function strike() {
  const w = state.wait;
  if (state.phase === 'bite' && w && w.species) {
    const sp = w.species;
    const kg = sp.kg[0] + state.rand() * (sp.kg[1] - sp.kg[0]);
    state.fight = {
      species: sp, kg,
      dist: Math.max(6, (state.bobber.x - DOCK_X) / 26),
      tension: 0.35, stamina: 1, running: false, runT: 0,
      fishX: state.bobber.x, fishY: WATER_Y + 90, leap: 0, tickT: 0,
    };
    state.phase = 'fight';
    splashAt(state.bobber.x, WATER_Y, 26, 1.3);
    sfx.hook();
    toast(`Hooked — something ${sp.fight > 0.6 ? 'heavy' : 'lively'}!`, '#ffd98a');
  } else if (state.phase === 'wait') {
    toast('Too soon — that was only a nibble. The fish is gone.', '#ffb08a');
    splashAt(state.bobber.x, WATER_Y, 10, 0.7);
    sfx.snap();
    resetToAim();
  }
}

function resetToAim() {
  state.bobber = null;
  state.wait = null;
  state.fight = null;
  state.landed = null;
  state.phase = 'aim';
}

function landFish() {
  const f = state.fight;
  const value = recordCatch(state, f.species, f.kg);
  state.landed = { species: f.species, kg: f.kg, value, t: 0 };
  state.fight = null;
  state.bobber = null;
  state.phase = 'landed';
  splashAt(DOCK_X + 90, WATER_Y, 34, 1.5);
  sfx.land();
}

function loseFish(reason) {
  splashAt(state.fight ? state.fight.fishX : DOCK_X + 200, WATER_Y, 22, 1.2);
  sfx.snap();
  toast(reason, '#ff9a7a');
  resetToAim();
}

function updateFight(dt) {
  const f = state.fight;
  const rod = gearTier(state, 'rod');
  const line = gearTier(state, 'line');
  const reeling = state.mouse.down || state.keys[' '];
  // The fish runs in bursts; a tired fish runs less.
  f.runT -= dt;
  if (f.runT <= 0) {
    f.running = !f.running && f.stamina > 0.15;
    f.runT = f.running
      ? 0.7 + state.rand() * 1.3
      : 1.1 + state.rand() * 1.8 * (1.6 - f.stamina);
  }
  const pull = f.species.fight * (f.running ? 1.5 : 0.55) * (0.4 + f.stamina * 0.6);
  if (reeling) {
    f.tension += dt * (0.55 + pull * 0.75) / line.slack;
    f.dist -= dt * (2.6 * rod.power) * (1 - f.tension * 0.45);
    f.stamina -= dt * 0.055 * (0.6 + f.tension);
    f.tickT -= dt;
    if (f.tickT <= 0) { sfx.reelTick(); f.tickT = 0.09; }
  } else {
    f.tension -= dt * 0.85;
    f.dist += dt * pull * 2.4;
    f.stamina += dt * 0.012;
  }
  f.tension = Math.max(0.04, f.tension);
  f.stamina = Math.min(1, Math.max(0, f.stamina));
  if (f.tension > 0.82 && state.rand() < dt * 3) sfx.strain();
  // Fish position: thrashes near the surface, leaps when close.
  const targetX = DOCK_X + 60 + f.dist * 26;
  f.fishX += (targetX - f.fishX) * Math.min(1, dt * 3);
  f.leap = Math.max(0, f.leap - dt);
  if (f.dist < 7 && f.leap <= 0 && state.rand() < dt * 0.7) {
    f.leap = 0.55;
    splashAt(f.fishX, WATER_Y, 18, 1.1);
  }
  f.fishY = WATER_Y + 64 + Math.sin(state.time * 3.1) * 26
    - (f.leap > 0 ? Math.sin((0.55 - f.leap) / 0.55 * Math.PI) * 120 : 0);

  if (f.tension >= 1) {
    loseFish(`The line snaps! The ${f.species.name} keeps the lure.`);
  } else if (f.dist <= 1.6) {
    landFish();
  } else if (f.dist > 42) {
    loseFish('It spool-runs into the deep and shakes the hook.');
  }
}

function update(dt) {
  state.time += dt;
  if (state.toast) state.toast.t += dt;
  for (const r of state.ripples) r.t += dt * 0.8;
  state.ripples = state.ripples.filter((r) => r.t < 1);
  for (const p of state.splashes) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 620 * dt;
  }
  state.splashes = state.splashes.filter((p) => p.t < 0.8 && p.y < WATER_Y + 14);
  for (const f of state.ambientFish) {
    f.x += f.dir * f.speed * dt;
    if (f.x < 330) f.dir = 1;
    if (f.x > W - 30) f.dir = -1;
  }
  if (state.phase === 'title' || state.panel) return;

  // The day turns; night ends in a new dawn with the creel kept.
  state.dayFrac += dt / DAY_SECONDS;
  if (state.dayFrac >= 1) {
    state.dayFrac = 0.02;
    state.day += 1;
    toast(`Dawn of day ${state.day}. The lake resets its mood.`, '#ffd98a');
  }

  if (state.phase === 'aim') {
    const m = state.mouse;
    const tipBase = { x: DOCK_X + 30, y: WATER_Y - 106 };
    state.aim.angle = Math.max(-1.25, Math.min(-0.18,
      Math.atan2(m.y - tipBase.y, Math.max(60, m.x - tipBase.x))));
    if (state.aim.charging) {
      state.aim.power += state.aim.chargeDir * dt * 0.85;
      if (state.aim.power >= 1) { state.aim.power = 1; state.aim.chargeDir = -1; }
      if (state.aim.power <= 0.12) { state.aim.power = 0.12; state.aim.chargeDir = 1; }
    }
    if (state.keys['ArrowUp']) state.bobberDepth = Math.max(0.05, state.bobberDepth - dt * 0.7);
    if (state.keys['ArrowDown']) state.bobberDepth = Math.min(1, state.bobberDepth + dt * 0.7);
  } else if (state.phase === 'cast') {
    const b = state.bobber;
    b.vy += 980 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.y >= WATER_Y) landBobber();
  } else if (state.phase === 'wait' || state.phase === 'bite') {
    const w = state.wait;
    w.t += dt;
    const b = state.bobber;
    b.dip = Math.max(0, b.dip - dt * 3);
    while (w.nibbles.length && w.t >= w.nibbles[0]) {
      w.nibbles.shift();
      b.dip = 0.55;
      state.ripples.push({ x: b.x, t: 0, max: 30 });
      sfx.nibble();
    }
    if (state.phase === 'wait' && w.species && w.t >= w.biteAt) {
      state.phase = 'bite';
      w.biteWindow = 0.85;
      b.dip = 1;
      splashAt(b.x, WATER_Y, 14, 1);
      sfx.bite();
    } else if (state.phase === 'bite') {
      b.dip = 1;
      w.biteWindow -= dt;
      if (w.biteWindow <= 0) {
        toast('It felt the hook and spat the lure. Too slow.', '#ffb08a');
        resetToAim();
      }
    } else if (!w.species && w.t > w.biteAt + 4) {
      toast('Nothing. Reel in and read the water again.', '#ffb08a');
      resetToAim();
    }
  } else if (state.phase === 'fight') {
    updateFight(dt);
  } else if (state.phase === 'landed') {
    state.landed.t += dt;
  }
}

function drawLineAndBobber(tip) {
  const b = state.bobber;
  if (state.phase === 'fight' && state.fight) {
    const f = state.fight;
    const sag = (1 - f.tension) * 90;
    ctx.strokeStyle = f.tension > 0.8
      ? 'rgba(255,110,80,0.95)' : 'rgba(255,246,224,0.9)';
    ctx.lineWidth = 1 + f.tension * 1.8;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + f.fishX) / 2,
      Math.max(tip.y, f.fishY) + sag, f.fishX, f.fishY);
    ctx.stroke();
    drawFish(ctx, f.species, f.fishX, f.fishY,
      90 + f.kg * 16, f.fishX > DOCK_X + 200 ? -1 : 1,
      state.time * 11, f.fishY > WATER_Y ? 0.92 : 1);
    if (f.fishY < WATER_Y + 6 && state.rand() < 0.4) {
      state.ripples.push({ x: f.fishX, t: 0, max: 40 });
    }
    return;
  }
  if (!b) return;
  ctx.strokeStyle = 'rgba(255,246,224,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const sag = b.landed ? 70 : 12;
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) + sag, b.x, b.y);
  ctx.stroke();
  if (b.landed) {
    // Lure hanging at depth under the bobber.
    const lureY = WATER_Y + 26 + state.bobberDepth * 210;
    ctx.strokeStyle = 'rgba(255,246,224,0.35)';
    ctx.beginPath(); ctx.moveTo(b.x, WATER_Y + 4); ctx.lineTo(b.x, lureY); ctx.stroke();
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath(); ctx.arc(b.x, lureY, 4.5, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(b.x, lureY, 2, b.x, lureY, 34);
    glow.addColorStop(0, 'rgba(255,205,110,0.5)');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(b.x - 36, lureY - 36, 72, 72);
  }
  // Bobber: red over white, dips on nibbles, plunges on the bite.
  const dipY = b.landed
    ? Math.sin(state.time * 2.6) * 2.4 + (b.dip || 0) * 15 : 0;
  const by = b.y + dipY;
  ctx.fillStyle = '#f4ead2';
  ctx.beginPath(); ctx.arc(b.x, by, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d83a2e';
  ctx.beginPath(); ctx.arc(b.x, by, 9, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(b.x - 1.6, by - 19, 3.2, 11);
  if (state.phase === 'bite') {
    ctx.fillStyle = '#ffd98a';
    ctx.font = '700 44px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', b.x, by - 46 + Math.sin(state.time * 18) * 4);
  }
}

function render() {
  const sky = drawSky(ctx, state);
  drawHills(ctx, state, sky);
  drawWater(ctx, state, sky);
  drawAmbientFish(ctx, state, sky);
  const tip = rodTip();
  drawDockAndAngler(ctx, state, sky, tip);
  drawRipplesAndSplashes(ctx, state);
  drawLineAndBobber(tip);
  if (state.phase === 'aim' && !state.panel) {
    drawAimGuide(ctx, state, tip, castLanding());
  }
  drawHud(ctx, state);
  drawTension(ctx, state);
  drawLandedCard(ctx, state);
  drawHint(ctx, state);
  if (state.panel === 'log') drawLedger(ctx, state);
  if (state.panel === 'shop') drawShop(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
}

// ---- input ----------------------------------------------------------
function press() {
  unlockAudio();
  if (state.panel) return;
  if (state.phase === 'title') { state.phase = 'aim'; return; }
  if (state.phase === 'aim') {
    state.aim.charging = true;
    state.aim.power = 0.14;
    state.aim.chargeDir = 1;
  } else if (state.phase === 'wait' || state.phase === 'bite') {
    strike();
  } else if (state.phase === 'landed') {
    resetToAim();
  }
}

function release() {
  if (state.phase === 'aim' && state.aim.charging) {
    state.aim.charging = false;
    startCast();
  }
}

function buyGear(id) {
  const owned = state.gear[id];
  const gear = { rod: 0, lure: 1, line: 2 }[id];
  const tiers = [
    [{ cost: 0 }, { cost: 60, name: 'Split-Cane Rod' }, { cost: 180, name: 'Emberline Rod' }],
    [{ cost: 0 }, { cost: 45, name: 'Copper Spinner' }, { cost: 140, name: 'Lantern Fly' }],
    [{ cost: 0 }, { cost: 50, name: 'Braided Silk' }, { cost: 160, name: 'Moonthread' }],
  ][gear];
  const next = tiers[owned + 1];
  if (!next) return;
  if (state.coins < next.cost) {
    sfx.deny();
    toast(`Not enough coins for the ${next.name}.`, '#ff9a7a');
    return;
  }
  state.coins -= next.cost;
  state.gear[id] += 1;
  sfx.coin();
  toast(`The ${next.name} is yours.`, '#ffd98a');
}

function shopAction(action) {
  if (action === 'sell') {
    const total = sellCreel(state);
    if (total > 0) {
      sfx.coin();
      toast(`Creel sold: +${total} coins. The day was worth it.`, '#bfe8b8');
    } else sfx.deny();
  } else buyGear(action);
}

canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  state.mouse.x = (e.clientX - r.left) / r.width * W;
  state.mouse.y = (e.clientY - r.top) / r.height * H;
});
canvas.addEventListener('pointerdown', (e) => {
  state.mouse.down = true;
  if (state.panel === 'shop' && state.shopHits) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * W;
    const y = (e.clientY - r.top) / r.height * H;
    const hit = state.shopHits.find((h) =>
      x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
    if (hit) { unlockAudio(); shopAction(hit.action); return; }
  }
  press();
});
window.addEventListener('pointerup', () => {
  state.mouse.down = false;
  release();
});
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  state.keys[e.key] = true;
  unlockAudio();
  const k = e.key.toLowerCase();
  if (k === 'l') state.panel = state.panel === 'log' ? null : 'log';
  else if (k === 'b') state.panel = state.panel === 'shop' ? null : 'shop';
  else if (k === 'escape') state.panel = null;
  else if (k === 'm') { muted = !muted; toast(muted ? 'Sound off' : 'Sound on'); }
  else if (state.panel === 'shop' && k === 's') shopAction('sell');
  else if (state.panel === 'shop' && k === '1') buyGear('rod');
  else if (state.panel === 'shop' && k === '2') buyGear('lure');
  else if (state.panel === 'shop' && k === '3') buyGear('line');
  else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press(); }
  else if (k === 'r' && (state.phase === 'wait')) {
    toast('Reeled in. Cast again.');
    resetToAim();
  }
});
window.addEventListener('keyup', (e) => {
  state.keys[e.key] = false;
  if (e.key === ' ') release();
});

// ---- staged screenshots (?shot=cover|fight|ledger|shop) -------------
function stageShot(name) {
  state.shot = name;
  state.phase = 'aim';
  state.coins = 186;
  state.caughtTotal = 9;
  state.earnedTotal = 214;
  const seedCatch = [
    ['minnow', 0.22], ['perch', 0.84], ['carp', 3.1], ['trout', 1.6],
    ['pike', 3.8], ['catfish', 6.2],
  ];
  for (const [id, kg] of seedCatch) {
    const sp = { minnow: 4, perch: 9, carp: 18, trout: 26, pike: 42, catfish: 58 }[id];
    state.ledger[id] = {
      count: id === 'minnow' ? 4 : 1, bestKg: kg,
      earned: Math.round(sp * 1.4),
    };
  }
  state.creel = [
    { speciesId: 'pike', kg: 3.8, value: 52 },
    { speciesId: 'perch', kg: 0.84, value: 12 },
    { speciesId: 'carp', kg: 3.1, value: 24 },
  ];
  if (name === 'cover') {
    state.dayFrac = 0.79; // dusk, lantern lit
    state.phase = 'wait';
    state.bobber = { x: 1010, y: WATER_Y, landed: true, dip: 1 };
    state.bobberDepth = 0.45;
    state.wait = { t: 3, biteAt: 3, nibbles: [], species: null, spot: null };
    state.phase = 'bite';
    state.ripples.push({ x: 1010, t: 0.25, max: 70 }, { x: 1010, t: 0.55, max: 110 });
    splashAt(1010, WATER_Y, 20, 1.2);
    toast('Lantern water, dusk — something has taken the fly!', '#ffd98a');
  } else if (name === 'fight') {
    state.dayFrac = 0.34;
    state.phase = 'fight';
    state.fight = {
      species: {
        id: 'pike', name: 'Reed Pike', fight: 0.68, rarity: 3,
        body: '#4e7a52', belly: '#cfdcb0', fin: '#2c4a30', pattern: 'speckle',
        kg: [1.5, 5.5],
      },
      kg: 4.26, dist: 9.4, tension: 0.68, stamina: 0.55,
      running: true, runT: 1, fishX: 760, fishY: WATER_Y - 52,
      leap: 0.3, tickT: 0,
    };
    splashAt(760, WATER_Y, 26, 1.4);
  } else if (name === 'ledger') {
    state.dayFrac = 0.86;
    state.panel = 'log';
  } else if (name === 'shop') {
    state.dayFrac = 0.6;
    state.panel = 'shop';
    state.gear = { rod: 1, lure: 1, line: 0 };
  }
  state.time = 12.5;
}

if (params.get('shot')) stageShot(params.get('shot'));

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.shot) update(dt);
  else {
    state.time += dt * 0.35;
    for (const r of state.ripples) r.t += dt * 0.35;
    for (const p of state.splashes) {
      p.t += dt * 0.5; p.x += p.vx * dt * 0.5; p.y += p.vy * dt * 0.5;
      p.vy += 620 * dt * 0.5;
    }
    if (state.toast) state.toast.t = Math.min(state.toast.t + dt, 1.2);
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
