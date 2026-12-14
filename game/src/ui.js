// HUD, title card, the catch ledger and the tackle shop — all drawn
// on the canvas so the whole game is one readable frame.

import { W, H, GEAR, dayLabel, speciesById } from './state.js';
import { SPECIES, SPOTS } from './fishdex.js';
import { drawFish } from './scene.js';

const INK = '#f4ead2';
const DIM = 'rgba(244,234,210,0.72)';
const PANEL = 'rgba(16,22,38,0.88)';
const GOLD = '#e8b34b';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(232,179,75,0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 600) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, state) {
  panel(ctx, 18, 16, 392, 64, 12);
  text(ctx, 'EMBERLINE', 38, 40, 25, GOLD, 'left', 700);
  text(ctx, 'the Duskwater ledger', 40, 64, 14, DIM, 'left', 400);
  // Day clock arc.
  const cx = 352, cy = 48;
  ctx.strokeStyle = 'rgba(244,234,210,0.3)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 17, Math.PI, Math.PI * 2); ctx.stroke();
  const a = Math.PI + state.dayFrac * Math.PI;
  ctx.fillStyle = state.dayFrac > 0.8 ? '#dfe8ff' : GOLD;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `Day ${state.day} · ${dayLabel(state.dayFrac)}`, cx, cy + 16, 12, DIM, 'center', 400);

  panel(ctx, W - 430, 16, 412, 64, 12);
  text(ctx, `◉ ${state.coins} coins`, W - 404, 40, 22, GOLD, 'left', 700);
  const creelValue = state.creel.reduce((a, c) => a + c.value, 0);
  text(ctx, `Creel ${state.creel.length} fish · worth ${creelValue}`,
    W - 404, 64, 14, DIM, 'left', 400);
  text(ctx, `Caught ${state.caughtTotal}`, W - 44, 40, 20, INK, 'right', 700);
  text(ctx, 'L ledger · B shop', W - 44, 64, 13, DIM, 'right', 400);

  if (state.toast && state.toast.t < 3.2) {
    const alpha = Math.min(1, (3.2 - state.toast.t) / 0.6);
    ctx.globalAlpha = alpha;
    panel(ctx, W / 2 - 300, 96, 600, 46, 23);
    text(ctx, state.toast.text, W / 2, 120, 19,
      state.toast.color || INK, 'center', 600);
    ctx.globalAlpha = 1;
  }
}

export function drawHint(ctx, state) {
  const hints = {
    aim: 'Move mouse to aim · hold SPACE / mouse to charge · release to cast · ↑↓ lure depth',
    cast: 'The cast flies…',
    wait: 'Watch the bobber. A nibble is not a bite — strike on the plunge!',
    bite: 'STRIKE! Press SPACE or click!',
    fight: 'Hold to reel, release to give line. Keep tension out of the red!',
    landed: 'A catch for the ledger. SPACE to cast again.',
  };
  const hint = hints[state.phase];
  if (!hint || state.panel) return;
  panel(ctx, W / 2 - 430, H - 52, 860, 38, 19);
  text(ctx, hint, W / 2, H - 33, 16, INK, 'center', 500);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,26,0.42)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 430, 118, 860, 430, 20);
  text(ctx, 'EMBERLINE', W / 2, 196, 74, GOLD, 'center', 700);
  text(ctx, '— the Duskwater ledger —', W / 2, 248, 24, INK, 'center', 400);
  const lines = [
    'One lake, one day at a time. Cast where the water reads right:',
    'reeds at dawn, the deep hole at noon, lantern water after dark.',
    'Read the bobber — nibbles lie, the plunge does not. Then fight',
    'the fish on tension, fill the creel, and sell the day at the shop.',
  ];
  lines.forEach((line, i) => text(ctx, line, W / 2, 302 + i * 30, 19, DIM, 'center', 400));
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.globalAlpha = pulse;
  text(ctx, 'Press SPACE or click to take up the rod', W / 2, 468, 23, INK, 'center', 700);
  ctx.globalAlpha = 1;
  text(ctx, 'Mouse aim · hold to charge · ↑↓ depth · L ledger · B shop · M mute',
    W / 2, 508, 15, DIM, 'center', 400);
}

export function drawAimGuide(ctx, state, rodTip, landing) {
  const { angle, power, charging } = state.aim;
  // Dotted cast arc preview.
  ctx.fillStyle = 'rgba(255,244,210,0.85)';
  let x = rodTip.x, y = rodTip.y;
  let vx = Math.cos(angle) * (430 + power * 620);
  let vy = Math.sin(angle) * (430 + power * 620);
  for (let i = 0; i < 46; i++) {
    const dt = 0.045;
    vy += 980 * dt; x += vx * dt; y += vy * dt;
    if (y > 430) break;
    if (i % 2 === 0) {
      ctx.globalAlpha = 0.9 - i / 60;
      ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  if (landing) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(landing.x, 433, 26, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, landing.spot ? landing.spot.name : 'open water',
      landing.x, 404, 16, GOLD, 'center', 700);
    if (landing.spot) {
      text(ctx, landing.spot.hint, landing.x, 382, 13, DIM, 'center', 400);
    }
  }
  // Power meter beside the angler.
  panel(ctx, 196, 470, 190, 66, 10);
  text(ctx, 'CAST POWER', 212, 490, 12, DIM, 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(212, 504, 158, 13);
  const grad = ctx.createLinearGradient(212, 0, 370, 0);
  grad.addColorStop(0, '#7fc46a'); grad.addColorStop(0.7, GOLD);
  grad.addColorStop(1, '#d8542e');
  ctx.fillStyle = grad;
  ctx.fillRect(212, 504, 158 * power, 13);
  if (charging) text(ctx, 'release!', 291, 552, 13, GOLD, 'center', 700);
  // Depth selector.
  const depth = state.bobberDepth ?? 0.5;
  panel(ctx, 196, 548, 190, 52, 10);
  text(ctx, `LURE DEPTH ${Math.round(depth * 100)}%`, 212, 566, 12, DIM, 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(212, 578, 158, 8);
  ctx.fillStyle = '#7fb6c9';
  ctx.fillRect(212, 578, 158 * depth, 8);
}

export function drawTension(ctx, state) {
  const f = state.fight;
  if (!f) return;
  panel(ctx, W / 2 - 330, 92, 660, 104, 14);
  text(ctx, `${f.species.name} · ${f.kg.toFixed(2)} kg`, W / 2 - 306, 118, 21, INK, 'left', 700);
  text(ctx, `${Math.max(0, f.dist).toFixed(1)} m out`, W / 2 + 306, 118, 19, GOLD, 'right', 700);
  // Tension bar: green safe, amber straining, red about to snap.
  const bx = W / 2 - 306, bw = 612, by = 140;
  const zones = [[0, 0.55, '#5da85e'], [0.55, 0.8, '#e8b34b'], [0.8, 1, '#d83a2e']];
  for (const [from, to, col] of zones) {
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(bx + bw * from, by, bw * (to - from), 20);
  }
  ctx.globalAlpha = 1;
  const tx = bx + bw * Math.min(1, f.tension);
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.moveTo(tx, by - 8); ctx.lineTo(tx - 8, by - 20); ctx.lineTo(tx + 8, by - 20);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(tx - 2, by - 4, 4, 28);
  text(ctx, 'LINE TENSION', bx, by + 38, 12, DIM, 'left', 700);
  // Fish stamina.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(bx + 150, by + 31, 300, 10);
  ctx.fillStyle = '#7fb6c9';
  ctx.fillRect(bx + 150, by + 31, 300 * Math.max(0, f.stamina), 10);
  text(ctx, 'fish strength', bx + 462, by + 38, 12, DIM, 'left', 400);
  if (f.tension > 0.8) {
    text(ctx, 'THE LINE SCREAMS — GIVE IT SLACK!', W / 2, 224, 22, '#ff7a5c', 'center', 700);
  } else if (f.running) {
    text(ctx, 'It runs! Let it take line…', W / 2, 224, 19, GOLD, 'center', 600);
  }
}

export function drawLandedCard(ctx, state) {
  const l = state.landed;
  if (!l) return;
  const pop = Math.min(1, l.t * 3.2);
  const scale = 0.8 + 0.2 * pop;
  ctx.save();
  ctx.translate(W / 2, 300);
  ctx.scale(scale, scale);
  panel(ctx, -330, -150, 660, 300, 18);
  text(ctx, 'CAUGHT!', 0, -112, 30, GOLD, 'center', 700);
  drawFish(ctx, l.species, 0, -28, 300, 1, state.time * 7);
  text(ctx, `${l.species.name} · ${l.kg.toFixed(2)} kg`, 0, 52, 27, INK, 'center', 700);
  const stars = '★'.repeat(l.species.rarity) + '☆'.repeat(5 - l.species.rarity);
  text(ctx, `${stars}   worth ${l.value} coins`, 0, 86, 19, GOLD, 'center', 600);
  text(ctx, l.species.note, 0, 118, 15, DIM, 'center', 400);
  ctx.restore();
}

export function drawLedger(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 74, 980, 572, 18);
  text(ctx, 'THE DUSKWATER LEDGER', W / 2, 118, 32, GOLD, 'center', 700);
  text(ctx, `Day ${state.day} · ${state.caughtTotal} caught all told · ` +
    `${state.earnedTotal} coins earned · creel holds ${state.creel.length}`,
    W / 2, 150, 16, DIM, 'center', 400);
  SPECIES.forEach((sp, i) => {
    const y = 196 + i * 52;
    const row = state.ledger[sp.id];
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(182, y - 24, 916, 48);
    }
    if (row) {
      drawFish(ctx, sp, 262, y, 104, 1, state.time * 5 + i);
      text(ctx, sp.name, 340, y - 9, 19, INK, 'left', 700);
      text(ctx, sp.note, 340, y + 14, 13, DIM, 'left', 400);
      text(ctx, `× ${row.count}`, 800, y, 20, INK, 'center', 700);
      text(ctx, `best ${row.bestKg.toFixed(2)} kg`, 920, y, 16, DIM, 'center', 500);
      text(ctx, `${row.earned} ◉`, 1052, y, 17, GOLD, 'right', 700);
    } else {
      ctx.globalAlpha = 0.4;
      drawFish(ctx, { ...sp, body: '#3a4662', belly: '#3a4662', fin: '#2c3550', pattern: 'plain' },
        262, y, 104, 1, 0);
      ctx.globalAlpha = 1;
      text(ctx, '— not yet caught —', 340, y - 9, 18, DIM, 'left', 600);
      const spot = SPOTS.find((s) => s.id === sp.spot);
      text(ctx, `Seen at ${spot.name.toLowerCase()}, ${sp.hours[0] > 0.6 ? 'after dark' : 'in the light'}.`,
        340, y + 14, 13, DIM, 'left', 400);
      text(ctx, '★'.repeat(sp.rarity), 1052, y, 15, DIM, 'right', 400);
    }
  });
  text(ctx, 'L or Esc to close · B for the tackle shop', W / 2, 622, 15, DIM, 'center', 400);
}

export function drawShop(ctx, state) {
  ctx.fillStyle = 'rgba(8,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 190, 84, 900, 552, 18);
  text(ctx, 'THE TACKLE SHOP', W / 2, 128, 32, GOLD, 'center', 700);
  const creelValue = state.creel.reduce((a, c) => a + c.value, 0);
  text(ctx, `You hold ${state.coins} coins · creel: ${state.creel.length} fish worth ${creelValue}`,
    W / 2, 160, 17, DIM, 'center', 400);

  // Sell row (key S / click target stored for input).
  const sellY = 196;
  ctx.fillStyle = creelValue > 0 ? 'rgba(93,168,94,0.30)' : 'rgba(255,255,255,0.05)';
  ctx.beginPath(); ctx.roundRect(240, sellY, 800, 54, 12); ctx.fill();
  text(ctx, creelValue > 0
    ? `Sell the whole creel — ${creelValue} coins   [S]`
    : 'Creel is empty — go catch something first',
    W / 2, sellY + 27, 20, creelValue > 0 ? '#bfe8b8' : DIM, 'center', 700);
  state.shopHits = [{ x: 240, y: sellY, w: 800, h: 54, action: 'sell' }];

  GEAR.forEach((gear, gi) => {
    const y = 292 + gi * 104;
    const owned = state.gear[gear.id];
    text(ctx, gear.name.toUpperCase(), 240, y, 15, DIM, 'left', 700);
    gear.tiers.forEach((tier, ti) => {
      const x = 240 + ti * 272;
      const isOwned = ti === owned;
      const isNext = ti === owned + 1;
      const afford = state.coins >= tier.cost;
      ctx.fillStyle = isOwned ? 'rgba(232,179,75,0.22)'
        : isNext && afford ? 'rgba(127,182,201,0.20)' : 'rgba(255,255,255,0.05)';
      ctx.strokeStyle = isOwned ? GOLD : 'rgba(244,234,210,0.25)';
      ctx.lineWidth = isOwned ? 2.2 : 1.2;
      ctx.beginPath(); ctx.roundRect(x, y + 16, 256, 66, 10); ctx.fill(); ctx.stroke();
      text(ctx, tier.name, x + 128, y + 38, 17, INK, 'center', 700);
      text(ctx, isOwned ? 'in your hands'
        : ti < owned ? 'outgrown'
        : `${tier.cost} coins${isNext ? `  [${gi + 1}]` : ''}`,
        x + 128, y + 62, 14, isNext && !afford ? '#ff9a7a' : DIM, 'center', 500);
      if (isNext) {
        state.shopHits.push({ x, y: y + 16, w: 256, h: 66, action: gear.id });
      }
    });
  });
  text(ctx, 'Better rods cast farther and hold harder · lures draw rarer fish · line forgives tension',
    W / 2, 606, 14, DIM, 'center', 400);
  text(ctx, 'B or Esc to close · L for the ledger', W / 2, 628, 14, DIM, 'center', 400);
}

export function creelSummary(state) {
  return state.creel.map((c) => speciesById(c.speciesId).name);
}
