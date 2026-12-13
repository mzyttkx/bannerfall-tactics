// Bannerfall — canvas rendering of the battlefield. All art is drawn in
// code: parchment-and-ember terrain, banner tokens for units, range washes,
// paths, projectiles and floating combat text.

import { COLS, ROWS, CLASSES } from './data.js';
import { key, terrainAt } from './logic.js';

export const TILE = 74;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const hash = (x, y, n) => {
  let h = (x * 374761393 + y * 668265263 + n * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) * 1274126177 >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
};

const TILE_FILL = {
  '.': ['#7d9b57', '#75924f', '#86a55e'],
  'F': ['#4d7345', '#456a3e', '#557d4b'],
  'H': ['#9a8a5f', '#918154', '#a39268'],
  '~': ['#3d6e8f', '#376787', '#437697'],
  '=': ['#8a6f4d', '#816644', '#937856'],
  '#': ['#5d5a63', '#55525c', '#66636d'],
  'K': ['#8f7a4a', '#867142', '#988354'],
  'R': ['#7e7a68', '#76725f', '#878371'],
  'S': ['#6d93a3', '#648a9a', '#769cae'],
};

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const glyph = state.mission.map[y][x];
      const px = x * TILE, py = y * TILE;
      const fills = TILE_FILL[glyph];
      ctx.fillStyle = fills[Math.floor(hash(x, y, 1) * fills.length)];
      ctx.fillRect(px, py, TILE, TILE);
      // soft vignette per tile for a hand-painted feel
      const grad = ctx.createRadialGradient(px + TILE / 2, py + TILE / 2, TILE * 0.2, px + TILE / 2, py + TILE / 2, TILE * 0.75);
      grad.addColorStop(0, 'rgba(255,244,214,0.10)');
      grad.addColorStop(1, 'rgba(20,16,8,0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, TILE, TILE);

      if (glyph === '.' || glyph === 'F') {
        ctx.strokeStyle = 'rgba(46,74,32,0.5)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 5; i++) {
          const gx = px + 8 + hash(x, y, 10 + i) * (TILE - 16);
          const gy = py + 10 + hash(x, y, 20 + i) * (TILE - 18);
          ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
        }
      }
      if (glyph === 'F') {
        for (let i = 0; i < 3; i++) {
          const tx = px + 15 + hash(x, y, 30 + i) * (TILE - 30);
          const ty = py + 26 + hash(x, y, 40 + i) * (TILE - 38);
          const r = 12 + hash(x, y, 50 + i) * 5;
          ctx.fillStyle = 'rgba(24,40,20,0.4)';
          ctx.beginPath(); ctx.ellipse(tx + 3, ty + r * 0.95, r * 0.9, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#4c3624'; ctx.fillRect(tx - 2, ty + r * 0.55, 4, 9);
          for (let layer = 0; layer < 3; layer++) {
            const lw = r * (1 - layer * 0.26), ly = ty + r * 0.65 - layer * r * 0.52;
            ctx.fillStyle = ['#2c5a31', '#34683a', '#3e7a44'][layer];
            ctx.beginPath();
            ctx.moveTo(tx - lw, ly); ctx.lineTo(tx, ly - r * 0.95); ctx.lineTo(tx + lw, ly); ctx.closePath(); ctx.fill();
          }
          ctx.fillStyle = 'rgba(200,240,175,0.5)';
          ctx.beginPath(); ctx.arc(tx - r * 0.18, ty - r * 0.95, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      if (glyph === 'H') {
        ctx.fillStyle = '#b3a071';
        ctx.beginPath();
        ctx.moveTo(px + 8, py + TILE - 14); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE - 8, py + TILE - 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,246,220,0.75)';
        ctx.beginPath();
        ctx.moveTo(px + TILE / 2 - 9, py + 24); ctx.lineTo(px + TILE / 2, py + 12); ctx.lineTo(px + TILE / 2 + 9, py + 24); ctx.lineTo(px + TILE / 2, py + 29); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(90,76,44,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (glyph === '~' || glyph === 'S') {
        ctx.strokeStyle = glyph === '~' ? 'rgba(190,225,245,0.55)' : 'rgba(230,245,250,0.6)';
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const wy = py + 16 + i * 20 + Math.sin(time / 700 + x + i * 2) * 2;
          ctx.beginPath();
          for (let wx = 0; wx <= TILE; wx += 6) {
            const yy = wy + Math.sin((wx + time / 9) / 11 + i) * 2.4;
            if (wx === 0) ctx.moveTo(px + wx, yy); else ctx.lineTo(px + wx, yy);
          }
          ctx.stroke();
        }
      }
      if (glyph === '=') {
        ctx.fillStyle = '#6d543a'; ctx.fillRect(px, py + 8, TILE, TILE - 16);
        ctx.strokeStyle = 'rgba(40,28,16,0.7)'; ctx.lineWidth = 2;
        for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(px + i * TILE / 4, py + 8); ctx.lineTo(px + i * TILE / 4, py + TILE - 8); ctx.stroke(); }
        ctx.fillStyle = '#54402c'; ctx.fillRect(px, py + 4, TILE, 6); ctx.fillRect(px, py + TILE - 10, TILE, 6);
      }
      if (glyph === '#') {
        ctx.fillStyle = '#6a6772'; ctx.fillRect(px + 3, py + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = 'rgba(28,26,34,0.75)'; ctx.lineWidth = 2;
        ctx.strokeRect(px + 3, py + 3, TILE - 6, TILE - 6);
        for (let r = 0; r < 3; r++) {
          ctx.beginPath(); ctx.moveTo(px + 3, py + 3 + (r + 1) * (TILE - 6) / 3); ctx.lineTo(px + TILE - 3, py + 3 + (r + 1) * (TILE - 6) / 3); ctx.stroke();
          for (let cix = 0; cix < 2; cix++) {
            const bx = px + 3 + ((cix + (r % 2) * 0.5) + 0.5) * (TILE - 6) / 2;
            ctx.beginPath(); ctx.moveTo(bx, py + 3 + r * (TILE - 6) / 3); ctx.lineTo(bx, py + 3 + (r + 1) * (TILE - 6) / 3); ctx.stroke();
          }
        }
        ctx.fillStyle = '#7b7884';
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 4 + i * (TILE - 8) / 4, py - 1, (TILE - 8) / 4 - 4, 9);
      }
      if (glyph === 'K') {
        ctx.strokeStyle = 'rgba(70,54,26,0.8)'; ctx.lineWidth = 3;
        ctx.strokeRect(px + 6, py + 6, TILE - 12, TILE - 12);
        ctx.strokeStyle = 'rgba(255,226,160,0.5)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(px + 11, py + 11, TILE - 22, TILE - 22);
        // banner pole in the corner
        ctx.fillStyle = '#4a3826'; ctx.fillRect(px + TILE - 16, py + 6, 3, 30);
        const wave = Math.sin(time / 260 + x) * 2;
        ctx.fillStyle = '#b8433a';
        ctx.beginPath();
        ctx.moveTo(px + TILE - 13, py + 7); ctx.lineTo(px + TILE - 13 + 15, py + 11 + wave); ctx.lineTo(px + TILE - 13, py + 18); ctx.closePath(); ctx.fill();
      }
      if (glyph === 'R') {
        ctx.fillStyle = 'rgba(52,50,44,0.55)';
        for (let i = 0; i < 4; i++) {
          const rx = px + 10 + hash(x, y, 60 + i) * (TILE - 28);
          const ry = py + 14 + hash(x, y, 70 + i) * (TILE - 30);
          ctx.fillRect(rx, ry, 14 + hash(x, y, 80 + i) * 10, 7);
        }
        ctx.fillStyle = '#9a968a'; ctx.fillRect(px + TILE - 22, py + 10, 7, 30);
        ctx.fillStyle = '#aaa69a'; ctx.fillRect(px + TILE - 24, py + 7, 11, 6);
      }
      ctx.strokeStyle = 'rgba(24,20,12,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
}

function drawOverlays(ctx, view, time) {
  const { reach, threat, cursor, path, targetIds, state } = view;
  if (threat) {
    ctx.fillStyle = 'rgba(220,70,50,0.30)';
    for (const k of threat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (reach) {
    for (const node of reach.values()) {
      const px = node.x * TILE, py = node.y * TILE;
      ctx.fillStyle = 'rgba(70,140,255,0.30)';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,205,255,0.75)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px + 3.5, py + 3.5, TILE - 7, TILE - 7);
    }
  }
  if (path && path.length > 1) {
    ctx.strokeStyle = 'rgba(255,236,170,0.95)';
    ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([1, 10]);
    ctx.beginPath();
    path.forEach((p, i) => {
      const cx = p.x * TILE + TILE / 2, cy = p.y * TILE + TILE / 2;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  if (targetIds) {
    for (const id of targetIds) {
      const u = state.units.find(x => x.id === id);
      if (!u || !u.alive) continue;
      const cx = u.x * TILE + TILE / 2, cy = u.y * TILE + TILE / 2;
      const pulse = 26 + Math.sin(time / 180) * 3;
      ctx.strokeStyle = u.side === 'enemy' ? 'rgba(255,84,60,0.95)' : 'rgba(120,255,170,0.95)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * pulse, cy + Math.sin(a) * pulse, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  if (cursor) {
    const px = cursor.x * TILE, py = cursor.y * TILE;
    ctx.strokeStyle = 'rgba(255,240,190,0.95)';
    ctx.lineWidth = 3;
    const L = 16;
    for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
    }
  }
}

const SIDE = {
  player: { ring: '#2e6fd8', dark: '#173f7d', cloth: '#dbe9ff', banner: '#2e6fd8' },
  enemy: { ring: '#c03a30', dark: '#6e1d17', cloth: '#ffe0d8', banner: '#c03a30' },
};

function drawUnit(ctx, state, unit, view, time) {
  if (!unit.alive && !view.fading?.has(unit.id)) return;
  const pos = view.positions?.get(unit.id) || unit;
  const cx = pos.x * TILE + TILE / 2;
  const bob = unit.alive ? Math.sin(time / 420 + unit.id * 1.7) * 1.6 : 0;
  const cy = pos.y * TILE + TILE / 2 + bob;
  const c = CLASSES[unit.cls];
  const side = SIDE[unit.side];
  const isActive = state.activeId === unit.id && !state.over;
  const alpha = view.fading?.get(unit.id) ?? 1;
  ctx.save();
  ctx.globalAlpha = alpha;

  // shadow
  ctx.fillStyle = 'rgba(16,14,8,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 25, 22, 7, 0, 0, Math.PI * 2); ctx.fill();

  if (isActive) {
    const pulse = 30 + Math.sin(time / 200) * 3;
    ctx.strokeStyle = 'rgba(255,214,90,0.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffd65a';
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - pulse - 12); ctx.lineTo(cx + 7, cy - pulse - 12); ctx.lineTo(cx, cy - pulse - 2); ctx.closePath(); ctx.fill();
  }

  // banner token: shield-shaped body
  const w = 25, h = 26;
  const grad = ctx.createLinearGradient(cx, cy - h, cx, cy + h);
  grad.addColorStop(0, side.cloth);
  grad.addColorStop(1, unit.side === 'player' ? '#9dbfe8' : '#e8a79d');
  ctx.fillStyle = grad;
  ctx.strokeStyle = side.dark;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - w, cy - h + 6);
  ctx.quadraticCurveTo(cx - w, cy - h, cx - w + 6, cy - h);
  ctx.lineTo(cx + w - 6, cy - h);
  ctx.quadraticCurveTo(cx + w, cy - h, cx + w, cy - h + 6);
  ctx.lineTo(cx + w, cy + 8);
  ctx.quadraticCurveTo(cx + w, cy + h - 8, cx, cy + h);
  ctx.quadraticCurveTo(cx - w, cy + h - 8, cx - w, cy + 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // side sash
  ctx.fillStyle = side.banner;
  ctx.fillRect(cx - w + 3, cy - h + 3, (w - 3) * 2, 9);

  // class icon
  ctx.fillStyle = side.dark;
  ctx.font = '30px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(c.icon, cx, cy + 3);

  // HP bar
  const bw = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,10,10,0.72)';
  ctx.fillRect(cx - bw / 2 - 1, cy + h + 3, bw + 2, 8);
  ctx.fillStyle = frac > 0.5 ? '#58c96b' : frac > 0.25 ? '#e8b93e' : '#e05244';
  ctx.fillRect(cx - bw / 2, cy + h + 4, bw * frac, 6);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText(`${unit.hp}`, cx, cy + h + 7.5);

  ctx.restore();
}

function drawFx(ctx, fx, time) {
  for (const f of fx) {
    const age = (time - f.born) / f.life;
    if (age < 0 || age > 1) continue;
    if (f.kind === 'floater') {
      ctx.save();
      ctx.globalAlpha = 1 - age * age;
      ctx.font = `bold ${f.big ? 30 : 21}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,12,6,0.85)';
      const y = f.y * TILE + 18 - age * 44;
      ctx.strokeText(f.text, f.x * TILE + TILE / 2, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x * TILE + TILE / 2, y);
      ctx.restore();
    } else if (f.kind === 'projectile') {
      const t = age;
      const x = (f.x0 + (f.x1 - f.x0) * t) * TILE + TILE / 2;
      const y = (f.y0 + (f.y1 - f.y0) * t) * TILE + TILE / 2 - Math.sin(t * Math.PI) * 46;
      ctx.save();
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(x, y, f.magic ? 7 : 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (f.kind === 'burst') {
      ctx.save();
      for (const p of f.parts) {
        const x = f.x * TILE + TILE / 2 + p.vx * age * 52;
        const y = f.y * TILE + TILE / 2 + p.vy * age * 52 + age * age * 30;
        ctx.globalAlpha = 1 - age;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(x, y, p.r * (1 - age * 0.6), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (f.kind === 'slash') {
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = f.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      const cx = f.x * TILE + TILE / 2, cy = f.y * TILE + TILE / 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 30, -0.6 + age * 1.8, 0.7 + age * 1.8);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawBoard(ctx, state, view, time) {
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, view, time);
  const sorted = [...state.units].sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(ctx, state, u, view, time);
  drawFx(ctx, view.fx || [], time);
  // ember motes drifting over the field
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const mx = (hash(i, 7, 3) * BOARD_W + time / 90 * (0.4 + hash(i, 7, 4))) % BOARD_W;
    const my = (hash(i, 7, 5) * BOARD_H - time / 130 * (0.3 + hash(i, 7, 6)) % BOARD_H + BOARD_H) % BOARD_H;
    ctx.globalAlpha = 0.16 + 0.14 * Math.sin(time / 500 + i);
    ctx.fillStyle = '#ffb35c';
    ctx.beginPath(); ctx.arc(mx, my, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export { key, terrainAt };
