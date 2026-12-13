// Bannerfall — game controller: input, animation, enemy activations, UI.
// Battle rules live in logic.js; this file only presents and drives them.

import { COLS, ROWS, CLASSES, MISSIONS, TIPS } from './data.js';
import {
  createBattle, activeUnit, reachable, targetsFrom, forecast, resolveAction,
  aiActivate, endActivation, terrainAt, unitAt, key, dist, rangeOf,
} from './logic.js';
import { drawBoard, TILE, BOARD_W, BOARD_H } from './render.js';
import { ensureAudio, startMusic, setMuted, isMuted, sfx } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 7);

let missionIndex = Math.min(MISSIONS.length - 1, Math.max(0, Number(params.get('mission') || 0)));
let state = null;
let phase = 'title'; // title | move | act | anim | over
let reach = null;
let movedFrom = null;
let cursor = { x: 0, y: 0 };
let hover = null;
let inspectId = null;
let showThreat = false;
let fx = [];
let positions = new Map();
let fading = new Map();
let completed = new Set(JSON.parse(localStorage.getItem('bannerfall-done') || '[]'));
let tipIndex = Math.floor(Math.random() * TIPS.length);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const active = () => activeUnit(state);
const isPlayerTurn = () => state && !state.over && active()?.side === 'player' && (phase === 'move' || phase === 'act');

function burst(x, y, colors, n = 16) {
  const parts = Array.from({ length: n }, () => {
    const a = Math.random() * Math.PI * 2, v = 0.4 + Math.random();
    return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.4, r: 2 + Math.random() * 3.5, color: colors[Math.floor(Math.random() * colors.length)] };
  });
  fx.push({ kind: 'burst', x, y, parts, born: performance.now(), life: 620 });
}
function floater(x, y, text, color, big = false) {
  fx.push({ kind: 'floater', x, y, text, color, big, born: performance.now(), life: 1050 });
}

// --- battle setup ---------------------------------------------------------

function startMission(index, { title = false } = {}) {
  missionIndex = index;
  state = createBattle(index, SEED + index * 101);
  fx = []; positions = new Map(); fading = new Map();
  movedFrom = null; inspectId = null;
  phase = title ? 'title' : 'move';
  refreshReach();
  const a = active();
  if (a) cursor = { x: a.x, y: a.y };
  renderTabs(); renderPanel();
  if (title) showTitle(); else hideOverlay();
  if (!title && !SHOT) maybeEnemyTurn();
}

function refreshReach() {
  const a = active();
  reach = a && a.side === 'player' && phase === 'move' ? reachable(state, a) : null;
}

function threatTiles() {
  const set = new Set();
  for (const e of state.units) {
    if (!e.alive || e.side !== 'enemy' || CLASSES[e.cls].heal) continue;
    for (const dest of reachable(state, e).values()) {
      const [, hi] = rangeOf(state, e, dest);
      const [lo] = rangeOf(state, e, dest);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const d = Math.abs(x - dest.x) + Math.abs(y - dest.y);
        if (d >= lo && d <= hi) set.add(key(x, y));
      }
    }
  }
  return set;
}

// --- animation ------------------------------------------------------------

async function animateMove(unit, path) {
  if (!path || path.length < 2) return;
  sfx.move();
  const per = 130;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    const t0 = performance.now();
    await new Promise(done => {
      const stepFn = now => {
        const t = Math.min(1, (now - t0) / per);
        positions.set(unit.id, { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * 0.12 });
        if (t < 1) requestAnimationFrame(stepFn); else done();
      };
      requestAnimationFrame(stepFn);
    });
  }
  positions.delete(unit.id);
}

async function playEvents(events) {
  for (const ev of events) {
    if (ev.type === 'move') {
      const u = state.units.find(x => x.id === ev.unitId);
      await animateMove(u, ev.path);
    } else if (ev.type === 'attack') {
      const from = state.units.find(x => x.id === ev.fromId);
      const to = state.units.find(x => x.id === ev.toId);
      const cls = from.cls;
      if (ev.ranged) {
        fx.push({
          kind: 'projectile', x0: from.x, y0: from.y, x1: to.x, y1: to.y,
          magic: cls === 'mage' || cls === 'hexer',
          color: cls === 'mage' ? '#ff9a3c' : cls === 'hexer' ? '#b48cff' : '#ffe9b0',
          born: performance.now(), life: 340,
        });
        if (cls === 'mage' || cls === 'hexer') sfx.magic(); else sfx.bow();
        await sleep(360);
      } else {
        fx.push({ kind: 'slash', x: to.x, y: to.y, color: from.side === 'player' ? '#bcd8ff' : '#ffb0a0', born: performance.now(), life: 320 });
        sfx.sword();
        await sleep(240);
      }
    } else if (ev.type === 'damage' || ev.type === 'crit' || ev.type === 'splash') {
      floater(ev.x, ev.y, ev.type === 'crit' ? `${ev.amount}!` : `${ev.amount}`,
        ev.type === 'crit' ? '#ffd65a' : '#ffffff', ev.type === 'crit');
      burst(ev.x, ev.y, ev.type === 'splash' ? ['#ff9a3c', '#e8873a', '#ffd65a'] : ['#e05244', '#ffb0a0', '#ffffff'], ev.type === 'crit' ? 22 : 13);
      if (ev.type === 'crit') sfx.crit(); else sfx.hurt();
      renderPanel();
      await sleep(330);
    } else if (ev.type === 'miss') {
      floater(ev.x, ev.y, 'MISS', '#c9d6e8');
      sfx.miss();
      await sleep(300);
    } else if (ev.type === 'heal') {
      floater(ev.x, ev.y, `+${ev.amount}`, '#7dd87d', true);
      burst(ev.x, ev.y, ['#7dd87d', '#d8ffd8', '#ffd65a'], 18);
      sfx.heal();
      renderPanel();
      await sleep(420);
    } else if (ev.type === 'death') {
      burst(ev.x, ev.y, ['#ffd65a', '#e8873a', '#ffffff'], 26);
      sfx.death();
      fading.set(ev.unitId, 1);
      const t0 = performance.now();
      await new Promise(done => {
        const stepFn = now => {
          const t = Math.min(1, (now - t0) / 480);
          fading.set(ev.unitId, 1 - t);
          if (t < 1) requestAnimationFrame(stepFn); else done();
        };
        requestAnimationFrame(stepFn);
      });
      fading.delete(ev.unitId);
      renderPanel();
    }
  }
}

// --- turn flow ------------------------------------------------------------

async function finishActivation() {
  movedFrom = null;
  const roundBefore = state.round;
  endActivation(state);
  if (state.over) return gameOver();
  if (state.round !== roundBefore) showBanner(`ROUND ${state.round}`, 'the banners stir again');
  phase = 'move';
  refreshReach();
  const a = active();
  if (a) { cursor = { x: a.x, y: a.y }; inspectId = null; }
  renderPanel();
  maybeEnemyTurn();
}

async function maybeEnemyTurn() {
  if (SHOT || state.over || phase === 'title') return;
  const a = active();
  if (!a || a.side !== 'enemy') { if (a) sfx.turn(); return; }
  phase = 'anim';
  reach = null;
  renderPanel();
  await sleep(520);
  const events = aiActivate(state, a);
  await playEvents(events);
  await sleep(240);
  phase = 'move';
  await finishActivation();
}

function gameOver() {
  phase = 'over';
  reach = null;
  renderPanel();
  const won = state.winner === 'player';
  if (won) {
    completed.add(state.mission.id);
    localStorage.setItem('bannerfall-done', JSON.stringify([...completed]));
    sfx.victory();
  } else sfx.defeat();
  renderTabs();
  const survivors = state.units.filter(u => u.alive && u.side === 'player').length;
  const next = missionIndex + 1 < MISSIONS.length;
  showOverlay(`
    <div class="card">
      <h3>${state.mission.title.toUpperCase()}</h3>
      <h2>${won ? '⚑ VICTORY' : 'THE BANNER FALLS'}</h2>
      <p>${won
        ? (next ? 'The field is yours. The vale breathes again — but the road onward is darker.' : 'Karsk is broken and the keep is yours. The Ember Vale stands under one banner again.')
        : 'Your company is scattered to the winds. Gather them, and try the field again.'}</p>
      <div class="stats">
        <div class="stat"><b>${state.round}</b><span>Rounds</span></div>
        <div class="stat"><b>${state.stats.kills}</b><span>Foes felled</span></div>
        <div class="stat"><b>${survivors}/5</b><span>Standing</span></div>
        <div class="stat"><b>${state.stats.playerDamage}</b><span>Damage dealt</span></div>
      </div>
      <div class="row">
        ${won && next ? '<button class="big-btn" id="ov-next">Next Mission →</button>' : ''}
        <button class="${won && next ? 'ghost-btn' : 'big-btn'}" id="ov-retry">${won ? 'Play Again' : 'Try Again'}</button>
      </div>
    </div>`);
  $('ov-retry').onclick = () => { ensureAudio(); startMission(missionIndex); };
  const nb = $('ov-next');
  if (nb) nb.onclick = () => { ensureAudio(); startMission(missionIndex + 1); };
}

// --- player actions -------------------------------------------------------

async function playerMoveTo(node) {
  const a = active();
  phase = 'anim';
  movedFrom = { x: a.x, y: a.y };
  reach = null;
  renderPanel();
  await animateMove(a, node.path);
  a.x = node.x; a.y = node.y;
  phase = 'act';
  cursor = { x: a.x, y: a.y };
  renderPanel();
  if (!targetsFrom(state, a).length) {
    // Nothing to strike: brief pause so the move reads, then end.
    await sleep(260);
    await finishActivation();
  }
}

async function playerActOn(target) {
  const a = active();
  phase = 'anim';
  reach = null;
  renderPanel();
  const events = resolveAction(state, a, target);
  await playEvents(events);
  await sleep(220);
  await finishActivation();
}

function handleTile(x, y) {
  ensureAudio(); startMusic();
  if (!isPlayerTurn()) {
    const u = unitAt(state, x, y);
    inspectId = u ? u.id : null;
    cursor = { x, y };
    renderPanel();
    return;
  }
  const a = active();
  const clicked = unitAt(state, x, y);
  // Strike / mend a highlighted target.
  if (clicked && targetsFrom(state, a).some(t => t.id === clicked.id)) {
    playerActOn(clicked);
    return;
  }
  if (phase === 'move') {
    const node = reach?.get(key(x, y));
    if (node && (node.x !== a.x || node.y !== a.y)) { playerMoveTo(node); return; }
    if (clicked?.id === a.id) {
      // Stay put and act from here.
      phase = 'act'; reach = null; movedFrom = null;
      sfx.select(); renderPanel(); return;
    }
  }
  inspectId = clicked ? clicked.id : null;
  cursor = { x, y };
  if (clicked) sfx.select();
  renderPanel();
}

// --- UI rendering ---------------------------------------------------------

function renderTabs() {
  $('mission-tabs').innerHTML = MISSIONS.map((m, i) =>
    `<button class="tab ${i === missionIndex ? 'active' : ''}" data-m="${i}">${m.title}${completed.has(m.id) ? ' <span class="done">✓</span>' : ''}</button>`).join('');
  for (const btn of document.querySelectorAll('.tab')) {
    btn.onclick = () => { ensureAudio(); startMusic(); startMission(Number(btn.dataset.m)); };
  }
}

function unitCardHTML(u) {
  const c = CLASSES[u.cls];
  const t = terrainAt(state, u.x, u.y);
  const [lo, hi] = rangeOf(state, u);
  const frac = Math.max(0, u.hp / u.maxHp);
  return `
    <div class="head">
      <div class="token ${u.side}">${c.icon}</div>
      <div>
        <h3>${u.name}</h3>
        <div class="sub">${c.title} · ${c.weapon} · ${u.side === 'player' ? 'Your banner' : 'Enemy'}</div>
      </div>
    </div>
    <div class="hpbar ${frac <= 0.3 ? 'low' : ''}"><i style="width:${frac * 100}%"></i></div>
    <div class="statline">
      <span>HP <b>${u.hp}/${u.maxHp}</b></span><span>ATK <b>${c.atk}</b></span>
      <span>DEF <b>${c.def}</b></span><span>SPD <b>${c.spd}</b></span>
      <span>MOV <b>${c.mov}</b></span><span>RNG <b>${lo}–${hi}</b></span>
      <span>HIT <b>${c.hit}</b></span><span>CRIT <b>${c.crit}</b></span>
    </div>
    <div class="terrain-note">${t.name}${t.def ? ` · +${t.def} DEF` : ''}${t.avoid ? ` · ${t.avoid > 0 ? '+' : ''}${t.avoid} Avoid` : ''}${t.high ? ' · high ground (+1 range)' : ''}${t.fort ? ' · mends 4 HP/round' : ''}</div>`;
}

function renderPanel() {
  const m = state.mission;
  $('objective').innerHTML = `<h2>${m.title}</h2><p>${m.brief}</p><p class="goal">⚑ ${m.objective}</p>`;
  $('round-label').textContent = `· Round ${state.round}`;

  const order = [...state.units].sort((a, b) =>
    CLASSES[b.cls].spd - CLASSES[a.cls].spd || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1));
  $('turn-order').innerHTML = order.map(u => `
    <div class="queue-chip ${u.side} ${state.activeId === u.id && !state.over ? 'now' : ''} ${u.alive ? '' : 'dead'}" title="${u.name} — ${CLASSES[u.cls].title}">
      <div class="ic">${CLASSES[u.cls].icon}</div><div class="nm">${u.name.split(' ').pop()}</div>
    </div>`).join('');

  const shown = (inspectId != null && state.units.find(u => u.id === inspectId)) || active()
    || state.units.find(u => u.alive && u.side === 'player');
  $('unit-card').innerHTML = shown ? unitCardHTML(shown) : '';

  // Forecast for a hovered / cursored target.
  const fc = $('forecast');
  const a = active();
  let target = null;
  if (isPlayerTurn() && a && !CLASSES[a.cls].heal) {
    const tile = hover || cursor;
    const u = unitAt(state, tile.x, tile.y);
    if (u && targetsFrom(state, a).some(t => t.id === u.id)) target = u;
  }
  if (target) {
    const f = forecast(state, a, target);
    fc.classList.remove('hidden');
    fc.innerHTML = `
      <h2>Forecast</h2>
      <div class="vs"><span>${a.name}</span><span>➶</span><span>${target.name} (${target.hp} HP)</span></div>
      <div class="nums">Damage <b>${f.damage}</b> · Hit <b>${f.hit}%</b> · Crit <b>${f.crit}%</b>
      ${f.splash ? `· Splash <b>${f.splash}</b>` : ''}
      ${f.lethal ? '<span class="lethal">· LETHAL</span>' : ''}<br>
      ${f.counter ? `Counter <b>${f.counter.damage}</b> · Hit <b>${f.counter.hit}%</b>` : 'No counterattack'}</div>`;
  } else fc.classList.add('hidden');

  $('btn-wait').disabled = !isPlayerTurn();
  $('btn-undo').classList.toggle('hidden', !(phase === 'act' && movedFrom));
  $('log').innerHTML = state.log.slice(-40).map(l => `<div>${l}</div>`).join('');
  $('log').scrollTop = $('log').scrollHeight;
}

let bannerTimer = null;
function showBanner(text, sub = '') {
  const b = $('banner');
  b.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
  b.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.classList.add('hidden'), 1400);
}

function showOverlay(html) {
  const o = $('overlay');
  o.innerHTML = html;
  o.classList.remove('hidden');
}
function hideOverlay() { $('overlay').classList.add('hidden'); }

function showTitle() {
  showOverlay(`
    <div class="card">
      <h3>TACTICS OF THE EMBER VALE</h3>
      <h2>⚑ BANNERFALL</h2>
      <p>Five souls under one banner. Cross the ford, survive the thornwood, and take back the Ashen Keep — one activation at a time, in speed order, on ground that fights back.</p>
      <p><i>${TIPS[tipIndex]}</i></p>
      <div class="row">
        <button class="big-btn" id="ov-start">To Battle →</button>
        <button class="ghost-btn" id="ov-how">How to Play</button>
      </div>
    </div>`);
  $('ov-start').onclick = () => { ensureAudio(); startMusic(); phase = 'move'; hideOverlay(); refreshReach(); renderPanel(); maybeEnemyTurn(); };
  $('ov-how').onclick = showHelp;
}

function showHelp() {
  showOverlay(`
    <div class="card">
      <h3>HOW TO PLAY</h3>
      <h2>Command the Banner</h2>
      <div class="help-grid">
        <div><b>Turn order</b> — units act by Speed, fastest first. The gold chip acts now.</div>
        <div><b>Move</b> — click a blue tile. Forests and hills cost 2; rivers and walls block.</div>
        <div><b>Strike</b> — after moving, click a red-ringed foe. Hover first to read the forecast.</div>
        <div><b>Terrain</b> — forest, ruins and forts grant DEF and Avoid; hills extend range.</div>
        <div><b>Classes</b> — knight holds, archer snipes at 2–3, mage splashes, cleric mends, rogue crits.</div>
        <div><b>Counters</b> — a surviving defender strikes back if you are in their range.</div>
        <div><b>Keys</b> — <kbd>←↑↓→</kbd> cursor · <kbd>Enter</kbd> confirm · <kbd>E</kbd> wait · <kbd>U</kbd> undo move</div>
        <div><b>Threat</b> — press <kbd>T</kbd> to paint every tile the enemy can reach and hit.</div>
      </div>
      <div class="row"><button class="big-btn" id="ov-close">Back to Battle</button></div>
    </div>`);
  $('ov-close').onclick = () => {
    if (phase === 'title') showTitle(); else hideOverlay();
  };
}

// --- input ----------------------------------------------------------------

function tileFromEvent(ev) {
  const r = canvas.getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / r.width * COLS);
  const y = Math.floor((ev.clientY - r.top) / r.height * ROWS);
  return (x >= 0 && y >= 0 && x < COLS && y < ROWS) ? { x, y } : null;
}
canvas.addEventListener('pointermove', ev => {
  const t = tileFromEvent(ev);
  if (JSON.stringify(t) !== JSON.stringify(hover)) { hover = t; renderPanel(); }
});
canvas.addEventListener('pointerleave', () => { hover = null; renderPanel(); });
canvas.addEventListener('pointerdown', ev => {
  const t = tileFromEvent(ev);
  if (t) handleTile(t.x, t.y);
});

document.addEventListener('keydown', ev => {
  const k = ev.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') cursor.x = Math.max(0, cursor.x - 1);
  else if (k === 'arrowright' || k === 'd') cursor.x = Math.min(COLS - 1, cursor.x + 1);
  else if (k === 'arrowup' || k === 'w') cursor.y = Math.max(0, cursor.y - 1);
  else if (k === 'arrowdown' || k === 's') cursor.y = Math.min(ROWS - 1, cursor.y + 1);
  else if (k === 'enter' || k === ' ') { ev.preventDefault(); handleTile(cursor.x, cursor.y); return; }
  else if (k === 'e') { if (isPlayerTurn()) { phase = 'anim'; finishActivation(); } return; }
  else if (k === 'u') { undoMove(); return; }
  else if (k === 't') { toggleThreat(); return; }
  else if (k === 'm') { toggleMute(); return; }
  else if (k === 'h') { showHelp(); return; }
  else if (k === 'escape') { hideOverlay(); inspectId = null; }
  else return;
  ev.preventDefault();
  hover = null;
  renderPanel();
});

function undoMove() {
  if (phase !== 'act' || !movedFrom) return;
  const a = active();
  a.x = movedFrom.x; a.y = movedFrom.y;
  movedFrom = null;
  phase = 'move';
  refreshReach();
  sfx.select();
  renderPanel();
}
function toggleThreat() {
  showThreat = !showThreat;
  $('btn-threat').classList.toggle('on', showThreat);
}
function toggleMute() {
  ensureAudio();
  setMuted(!isMuted());
  $('btn-mute').textContent = isMuted() ? 'Muted' : 'Sound';
  $('btn-mute').classList.toggle('on', isMuted());
}
$('btn-wait').onclick = () => { if (isPlayerTurn()) { phase = 'anim'; finishActivation(); } };
$('btn-undo').onclick = undoMove;
$('btn-restart').onclick = () => { ensureAudio(); startMusic(); startMission(missionIndex); };
$('btn-threat').onclick = toggleThreat;
$('btn-mute').onclick = toggleMute;
$('btn-help').onclick = showHelp;

// --- render loop ----------------------------------------------------------

function frame(now) {
  fx = fx.filter(f => now - f.born < f.life);
  const a = active();
  const targetIds = isPlayerTurn() && a ? targetsFrom(state, a).map(t => t.id) : null;
  let path = null;
  if (isPlayerTurn() && phase === 'move' && reach && hover) {
    path = reach.get(key(hover.x, hover.y))?.path || null;
  }
  drawBoard(ctx, state, {
    reach: phase === 'move' && isPlayerTurn() ? reach : null,
    threat: showThreat ? threatTiles() : null,
    cursor: phase === 'title' ? null : (hover || cursor),
    path, targetIds, state, fx, positions, fading,
  }, now);
  requestAnimationFrame(frame);
}

// --- screenshot staging ---------------------------------------------------
// ?shot=cover|move|attack|victory stages a deterministic, real game state
// so screenshots are honest renders of the game's own code.

function stageShot() {
  if (SHOT === 'cover') {
    startMission(0, { title: true });
    return;
  }
  if (SHOT === 'move') {
    startMission(0);
    // Hand the activation to the rogue, mid-field, with threat painted.
    const wren = state.units.find(u => u.name === 'Wren');
    state.activeId = wren.id;
    state.queue = [wren.id, ...state.queue.filter(id => id !== wren.id)];
    phase = 'move';
    showThreat = true;
    $('btn-threat').classList.add('on');
    hover = { x: 5, y: 4 };
    cursor = { x: wren.x, y: wren.y };
    state.log.push('Wren slips toward the bridge. The red wash is enemy threat.');
    refreshReach(); renderPanel();
    return;
  }
  if (SHOT === 'attack') {
    startMission(2);
    const branna = state.units.find(u => u.name === 'Ser Branna');
    const ghor = state.units.find(u => u.name === 'Ghor');
    branna.x = 4; branna.y = 5;
    const sef = state.units.find(u => u.name === 'Sef');
    sef.x = 6; sef.y = 6;
    ghor.hp = 19;
    state.activeId = branna.id;
    state.queue = [branna.id, ...state.queue.filter(id => id !== branna.id)];
    state.round = 3;
    phase = 'act';
    movedFrom = { x: 5, y: 7 };
    hover = { x: ghor.x, y: ghor.y };
    cursor = { x: ghor.x, y: ghor.y };
    state.log.push('Ser Branna charges Ghor at the courtyard gate.');
    renderPanel();
    return;
  }
  if (SHOT === 'victory') {
    startMission(0);
    for (const u of state.units) if (u.side === 'enemy') { u.alive = false; u.hp = 0; }
    state.round = 6;
    state.stats = { playerDamage: 118, enemyDamage: 41, kills: 5, losses: 0 };
    state.units.find(u => u.name === 'Wren').hp = 14;
    state.units.find(u => u.name === 'Ser Branna').hp = 21;
    state.over = true; state.winner = 'player';
    gameOver();
    return;
  }
  startMission(missionIndex, { title: true });
}

stageShot();
requestAnimationFrame(frame);
