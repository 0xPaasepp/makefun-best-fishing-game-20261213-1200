// The lake itself: sky through the day, layered hills, lit water,
// the dock and angler, and every fish drawn from its species colours.

import { W, H, WATER_Y, DOCK_X } from './state.js';

function lerp(a, b, t) { return a + (b - a) * t; }
function mix(c1, c2, t) {
  return `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;
}

// Sky palettes keyed by day fraction: dawn, morning, afternoon, dusk, night.
const SKY = [
  { at: 0.0, top: [58, 64, 110], mid: [232, 138, 92], low: [255, 196, 128] },
  { at: 0.25, top: [74, 138, 196], mid: [150, 196, 226], low: [226, 240, 244] },
  { at: 0.55, top: [62, 124, 188], mid: [140, 188, 222], low: [240, 236, 204] },
  { at: 0.78, top: [52, 48, 96], mid: [214, 104, 84], low: [255, 170, 96] },
  { at: 1.0, top: [10, 14, 38], mid: [26, 34, 70], low: [52, 58, 96] },
];

export function skyAt(dayFrac) {
  let i = 0;
  while (i < SKY.length - 2 && dayFrac > SKY[i + 1].at) i++;
  const a = SKY[i], b = SKY[i + 1];
  const t = Math.min(1, Math.max(0, (dayFrac - a.at) / (b.at - a.at)));
  return {
    top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t),
    low: mix(a.low, b.low, t),
    night: Math.min(1, Math.max(0, (dayFrac - 0.8) / 0.18)),
    dusk: Math.exp(-Math.pow((dayFrac - 0.78) / 0.09, 2)),
  };
}

export function drawSky(ctx, state) {
  const sky = skyAt(state.dayFrac);
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.62, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y);

  // Stars fade in with the night.
  if (sky.night > 0.02) {
    ctx.fillStyle = `rgba(255,250,230,${0.85 * sky.night})`;
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W, y = (i * 97.7) % 300;
      const tw = 0.6 + 0.4 * Math.sin(state.time * 2 + i);
      ctx.globalAlpha = sky.night * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun arcs dawn to dusk; the moon takes the night watch.
  const sunT = Math.min(1, state.dayFrac / 0.85);
  const sunX = lerp(180, 1120, sunT);
  const sunY = WATER_Y - 40 - Math.sin(sunT * Math.PI) * 300;
  if (state.dayFrac < 0.88) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, 'rgba(255,214,140,0.85)');
    glow.addColorStop(0.25, 'rgba(255,170,90,0.35)');
    glow.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = '#ffe9b8';
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
  }
  if (sky.night > 0.05) {
    const mx = 1050, my = 92;
    const glow = ctx.createRadialGradient(mx, my, 6, mx, my, 120);
    glow.addColorStop(0, `rgba(220,230,255,${0.5 * sky.night})`);
    glow.addColorStop(1, 'rgba(220,230,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(mx - 130, my - 130, 260, 260);
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = sky.top;
    ctx.beginPath(); ctx.arc(mx + 11, my - 6, 20, 0, Math.PI * 2); ctx.fill();
  }

  // Drifting cloud bands, tinted by the hour.
  ctx.fillStyle = `rgba(255,255,255,${0.16 + 0.1 * (1 - sky.night)})`;
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 260 + state.time * (4 + i)) % (W + 320)) - 160;
    const cy = 52 + i * 34;
    cloud(ctx, cx, cy, 60 + (i % 3) * 26);
  }
  return sky;
}

function cloud(ctx, x, y, r) {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2);
  ctx.ellipse(x - r * 0.5, y + 6, r * 0.62, r * 0.24, 0, 0, Math.PI * 2);
  ctx.ellipse(x + r * 0.55, y + 5, r * 0.7, r * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHills(ctx, state, sky) {
  const layers = [
    { base: WATER_Y - 118, amp: 54, seed: 1.7, col: mix([70, 92, 120], [16, 22, 48], sky.night) },
    { base: WATER_Y - 66, amp: 40, seed: 4.2, col: mix([46, 84, 78], [12, 20, 40], sky.night) },
    { base: WATER_Y - 24, amp: 26, seed: 8.9, col: mix([32, 66, 56], [8, 16, 32], sky.night) },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.col;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 16) {
      const y = layer.base
        - Math.sin(x * 0.004 + layer.seed) * layer.amp
        - Math.sin(x * 0.011 + layer.seed * 2) * layer.amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y);
    ctx.closePath();
    ctx.fill();
  }
  // Pine silhouettes on the near shore.
  ctx.fillStyle = mix([24, 52, 44], [6, 12, 26], sky.night);
  for (let i = 0; i < 26; i++) {
    const x = 30 + i * 50 + Math.sin(i * 7.3) * 14;
    const hgt = 34 + ((i * 37) % 30);
    pine(ctx, x, WATER_Y - 6 - Math.sin(x * 0.004 + 8.9) * 20, hgt);
  }
}

function pine(ctx, x, baseY, hgt) {
  ctx.beginPath();
  ctx.moveTo(x, baseY - hgt);
  ctx.lineTo(x - hgt * 0.22, baseY);
  ctx.lineTo(x + hgt * 0.22, baseY);
  ctx.closePath();
  ctx.fill();
}

export function drawWater(ctx, state, sky) {
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, mix([64, 140, 160], [14, 26, 58], sky.night));
  g.addColorStop(0.35, mix([30, 96, 128], [10, 20, 46], sky.night));
  g.addColorStop(1, mix([12, 48, 78], [5, 10, 28], sky.night));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Sun / moon glitter path.
  const sunT = Math.min(1, state.dayFrac / 0.85);
  const glintX = state.dayFrac < 0.88 ? lerp(180, 1120, sunT) : 1050;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const y = WATER_Y + 6 + (i / 70) * (H - WATER_Y - 20);
    const spread = 26 + (y - WATER_Y) * 0.55;
    const wob = Math.sin(state.time * 2.4 + i * 1.7) * spread * 0.5;
    const len = 14 + ((i * 53) % 40);
    ctx.fillStyle = `rgba(255,${190 - i},110,${0.16 * (1 - i / 80)})`;
    ctx.fillRect(glintX + wob - len / 2, y, len, 2.4);
  }
  ctx.restore();

  // Moving surface wavelets.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1.6;
  for (let row = 0; row < 5; row++) {
    const y = WATER_Y + 8 + row * 16;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const yy = y + Math.sin(x * 0.045 + state.time * 2.2 + row * 1.9) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Caustic light web under the surface, fading with depth and night.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(150,220,230,${0.10 * (1 - sky.night)})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    const x = (i * 97 + state.time * 14) % (W + 120) - 60;
    const y = WATER_Y + 30 + (i % 6) * 34;
    ctx.beginPath();
    ctx.ellipse(x, y, 34, 7, 0.2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Lakebed stones and weed beds.
  ctx.fillStyle = mix([38, 62, 66], [10, 16, 34], sky.night);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 20) {
    ctx.lineTo(x, H - 26 - Math.sin(x * 0.01 + 2) * 12);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  drawWeeds(ctx, state, sky);
}

function drawWeeds(ctx, state, sky) {
  ctx.strokeStyle = mix([44, 110, 70], [16, 44, 44], sky.night);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 42; i++) {
    const x = 380 + ((i * 61) % 220);           // reed bed
    const hgt = 90 + ((i * 47) % 130);
    const sway = Math.sin(state.time * 1.3 + i) * 9;
    ctx.beginPath();
    ctx.moveTo(x, H - 18);
    ctx.quadraticCurveTo(x + sway, H - hgt * 0.6, x + sway * 1.7, H - hgt);
    ctx.stroke();
  }
  for (let i = 0; i < 18; i++) {
    const x = 800 + ((i * 83) % 430);
    const hgt = 50 + ((i * 31) % 70);
    const sway = Math.sin(state.time * 1.1 + i * 2) * 7;
    ctx.beginPath();
    ctx.moveTo(x, H - 16);
    ctx.quadraticCurveTo(x + sway, H - hgt * 0.6, x + sway * 1.6, H - hgt);
    ctx.stroke();
  }
}

export function drawDockAndAngler(ctx, state, sky, rodTip) {
  // Dock planks and posts.
  ctx.fillStyle = mix([96, 66, 42], [30, 24, 34], sky.night);
  ctx.fillRect(40, WATER_Y - 14, 300, 14);
  ctx.fillStyle = mix([76, 50, 32], [22, 18, 28], sky.night);
  for (let x = 56; x < 340; x += 44) ctx.fillRect(x, WATER_Y - 14, 4, 14);
  for (const x of [70, 190, 315]) ctx.fillRect(x, WATER_Y, 14, 120);
  // Creel basket and lantern post.
  ctx.fillStyle = mix([140, 104, 58], [52, 42, 40], sky.night);
  ctx.beginPath();
  ctx.moveTo(120, WATER_Y - 14); ctx.lineTo(132, WATER_Y - 52);
  ctx.lineTo(176, WATER_Y - 52); ctx.lineTo(188, WATER_Y - 14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,0.6)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(124 + i * 2, WATER_Y - 14 - i * 9);
    ctx.lineTo(184 - i * 2, WATER_Y - 14 - i * 9);
    ctx.stroke();
  }
  const lx = 330;
  ctx.fillStyle = mix([70, 48, 30], [26, 22, 30], sky.night);
  ctx.fillRect(lx, WATER_Y - 118, 7, 118);
  ctx.fillRect(lx - 4, WATER_Y - 132, 15, 16);
  const lampGlow = 0.25 + sky.night * 0.75 + sky.dusk * 0.4;
  const glow = ctx.createRadialGradient(lx + 3, WATER_Y - 124, 4, lx + 3, WATER_Y - 124, 130);
  glow.addColorStop(0, `rgba(255,196,96,${0.75 * lampGlow})`);
  glow.addColorStop(1, 'rgba(255,170,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 130, WATER_Y - 254, 266, 266);
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(lx + 3, WATER_Y - 124, 6, 0, Math.PI * 2); ctx.fill();
  // Lantern light spilling on the water.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 22; i++) {
    const y = WATER_Y + 8 + i * 9;
    const wob = Math.sin(state.time * 3 + i * 2.1) * (8 + i * 1.6);
    ctx.fillStyle = `rgba(255,190,90,${0.20 * lampGlow * (1 - i / 26)})`;
    ctx.fillRect(lx + wob - 16, y, 32, 2.6);
  }
  ctx.restore();

  drawAngler(ctx, state, sky, rodTip);
}

function drawAngler(ctx, state, sky, rodTip) {
  const x = DOCK_X, feet = WATER_Y - 14;
  const coat = mix([58, 84, 96], [24, 30, 52], sky.night);
  const skin = mix([232, 184, 148], [150, 120, 110], sky.night);
  const bob = Math.sin(state.time * 1.6) * 1.6;
  ctx.lineCap = 'round';
  // Legs and boots.
  ctx.strokeStyle = mix([44, 46, 62], [18, 20, 36], sky.night);
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(x - 4, feet - 52); ctx.lineTo(x - 12, feet); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 8, feet - 52); ctx.lineTo(x + 18, feet); ctx.stroke();
  // Coat body, leaning with the rod.
  const lean = state.phase === 'fight' ? -7 : 3;
  ctx.strokeStyle = coat;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.moveTo(x, feet - 48);
  ctx.lineTo(x + lean, feet - 108 + bob);
  ctx.stroke();
  // Scarf.
  ctx.strokeStyle = '#c8542e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + lean - 8, feet - 112 + bob);
  ctx.quadraticCurveTo(x - 26, feet - 96 + bob + Math.sin(state.time * 3) * 3,
    x - 34, feet - 74 + bob);
  ctx.stroke();
  // Head and wide hat.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x + lean + 3, feet - 126 + bob, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = mix([150, 110, 54], [60, 48, 44], sky.night);
  ctx.beginPath();
  ctx.ellipse(x + lean + 3, feet - 134 + bob, 24, 6, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + lean + 3, feet - 140 + bob, 13, 9, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Arms to the rod handle.
  const hand = { x: x + 30 + lean, y: feet - 92 + bob };
  ctx.strokeStyle = coat;
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(x + lean + 4, feet - 104 + bob); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + lean, feet - 98 + bob); ctx.lineTo(hand.x - 14, hand.y + 8); ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(hand.x, hand.y, 6, 0, Math.PI * 2); ctx.fill();

  // The rod: a bending curve from handle to tip.
  const bend = state.phase === 'fight'
    ? 26 + state.fight.tension * 60
    : state.phase === 'aim' && state.aim.charging ? state.aim.power * 30 : 8;
  ctx.strokeStyle = mix([90, 58, 34], [40, 32, 40], sky.night);
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(hand.x - 22, hand.y + 12);
  ctx.quadraticCurveTo(
    (hand.x + rodTip.x) / 2, (hand.y + rodTip.y) / 2 + bend * 0.4,
    rodTip.x, rodTip.y);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#c9a24a';
  ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 10, 7, 0, Math.PI * 2); ctx.fill();
  return hand;
}

// One fish, drawn from its species colours and pattern. size = length px.
export function drawFish(ctx, sp, x, y, size, dir, wiggle, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const L = size, Hh = size * (sp.id === 'eel' ? 0.16 : 0.34);
  const tailSwing = Math.sin(wiggle) * L * 0.10;
  // Tail fin.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.38, 0);
  ctx.lineTo(-L * 0.62, -Hh * 0.85 + tailSwing);
  ctx.lineTo(-L * 0.56, tailSwing * 0.4);
  ctx.lineTo(-L * 0.62, Hh * 0.85 + tailSwing);
  ctx.closePath(); ctx.fill();
  // Body.
  const g = ctx.createLinearGradient(0, -Hh, 0, Hh);
  g.addColorStop(0, sp.body);
  g.addColorStop(0.62, sp.body);
  g.addColorStop(1, sp.belly);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.18, -Hh, -L * 0.4, -Hh * 0.42);
  ctx.quadraticCurveTo(-L * 0.46, 0, -L * 0.4, Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.18, Hh, L * 0.5, 0);
  ctx.fill();
  // Dorsal + pectoral fins.
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -Hh * 0.82);
  ctx.quadraticCurveTo(L * 0.12, -Hh * 1.35, L * 0.26, -Hh * 0.7);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(L * 0.16, Hh * 0.3);
  ctx.quadraticCurveTo(L * 0.02, Hh * 0.95, -L * 0.12, Hh * 0.55);
  ctx.closePath(); ctx.fill();
  drawPattern(ctx, sp, L, Hh);
  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1.4, L * 0.02);
  ctx.beginPath();
  ctx.arc(L * 0.26, 0, Hh * 0.72, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#10141c';
  ctx.beginPath(); ctx.arc(L * 0.36, -Hh * 0.22, Math.max(2, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(L * 0.375, -Hh * 0.3, Math.max(0.8, L * 0.016), 0, Math.PI * 2); ctx.fill();
  if (sp.id === 'catfish') {
    ctx.strokeStyle = sp.belly;
    ctx.lineWidth = Math.max(1.4, L * 0.018);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.46, s * Hh * 0.18);
      ctx.quadraticCurveTo(L * 0.72, s * Hh * 0.5, L * 0.9, s * Hh * 0.34);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPattern(ctx, sp, L, Hh) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.quadraticCurveTo(L * 0.18, -Hh, -L * 0.4, -Hh * 0.42);
  ctx.quadraticCurveTo(-L * 0.46, 0, -L * 0.4, Hh * 0.42);
  ctx.quadraticCurveTo(L * 0.18, Hh, L * 0.5, 0);
  ctx.clip();
  if (sp.pattern === 'bars' || sp.pattern === 'stripe') {
    ctx.fillStyle = 'rgba(40,26,10,0.45)';
    const n = sp.pattern === 'bars' ? 5 : 1;
    for (let i = 0; i < n; i++) {
      const x = L * (0.22 - i * 0.15);
      ctx.fillRect(x, -Hh, L * 0.055, Hh * 2);
    }
  } else if (sp.pattern === 'spots' || sp.pattern === 'speckle') {
    ctx.fillStyle = sp.pattern === 'spots'
      ? 'rgba(200,90,60,0.75)' : 'rgba(230,240,200,0.55)';
    for (let i = 0; i < 16; i++) {
      const x = L * (0.3 - (i % 6) * 0.13);
      const y = Math.sin(i * 2.7) * Hh * 0.55;
      ctx.beginPath(); ctx.arc(x, y, L * 0.028, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(40,52,24,0.4)';
    ctx.lineWidth = 1.4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        ctx.beginPath();
        ctx.arc(L * (0.3 - c * 0.11), -Hh * 0.6 + r * Hh * 0.4,
          L * 0.055, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
  } else if (sp.pattern === 'crown') {
    ctx.fillStyle = '#d8542e';
    ctx.beginPath(); ctx.arc(L * 0.34, -Hh * 0.55, L * 0.11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-L * 0.08, Hh * 0.1, L * 0.17, Hh * 0.55, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-L * 0.34, -Hh * 0.2, L * 0.09, Hh * 0.34, -0.5, 0, Math.PI * 2); ctx.fill();
  } else if (sp.pattern === 'ribbon') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-L * 0.5, -Hh * 0.22, L, Hh * 0.44);
  }
  ctx.restore();
}

export function drawAmbientFish(ctx, state, sky) {
  for (const f of state.ambientFish) {
    const alpha = 0.34 - sky.night * 0.16;
    const sp = {
      id: 'ambient', body: `rgba(20,44,62,1)`, belly: 'rgba(70,110,130,1)',
      fin: 'rgba(16,36,52,1)', pattern: 'plain',
    };
    drawFish(ctx, sp, f.x, f.y + Math.sin(state.time * 1.4 + f.phase) * 5,
      f.size, f.dir, state.time * 6 + f.phase, alpha);
  }
}

export function drawRipplesAndSplashes(ctx, state) {
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r.t)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, WATER_Y + 3, 8 + r.t * r.max, 3 + r.t * r.max * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(235,248,255,0.9)';
  for (const p of state.splashes) {
    ctx.globalAlpha = Math.max(0, 1 - p.t * 1.6);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
