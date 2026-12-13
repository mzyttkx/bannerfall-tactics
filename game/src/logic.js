// Bannerfall — pure battle logic. No DOM, no timers: the browser UI and
// tools/sim.mjs (AI-vs-AI playability simulation) share this exact code.

import { COLS, ROWS, TERRAIN, CLASSES, MISSIONS } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function createBattle(missionIndex, seed = 1) {
  const mission = MISSIONS[missionIndex];
  const units = mission.units.map((u, i) => {
    const c = CLASSES[u.cls];
    return {
      id: i, side: u.side, cls: u.cls, name: u.name, x: u.x, y: u.y,
      hp: c.hp, maxHp: c.hp, alive: true,
    };
  });
  const state = {
    missionIndex, mission, units, round: 1, queue: [], activeId: null,
    over: false, winner: null, log: [], rng: makeRng(seed), seed,
    stats: { playerDamage: 0, enemyDamage: 0, kills: 0, losses: 0 },
  };
  beginRound(state);
  return state;
}

export function terrainAt(state, x, y) {
  return TERRAIN[state.mission.map[y][x]];
}
export function unitAt(state, x, y) {
  return state.units.find(u => u.alive && u.x === x && u.y === y) || null;
}
export function activeUnit(state) {
  return state.units.find(u => u.id === state.activeId) || null;
}

// Initiative: fastest first; ties break player-first, then by roster order.
export function initiative(state) {
  return state.units.filter(u => u.alive)
    .sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd
      || (a.side === b.side ? a.id - b.id : a.side === 'player' ? -1 : 1))
    .map(u => u.id);
}

export function beginRound(state) {
  // Forts mend their holder at the start of the round.
  for (const u of state.units) {
    if (u.alive && terrainAt(state, u.x, u.y).fort && u.hp < u.maxHp) {
      const healed = Math.min(4, u.maxHp - u.hp);
      u.hp += healed;
      state.log.push(`${u.name} mends ${healed} HP on the fort.`);
    }
  }
  state.queue = initiative(state);
  state.activeId = state.queue[0] ?? null;
}

// Dijkstra over terrain costs. Allies may be passed through, enemies block;
// nobody may stop on an occupied tile. Returns Map key -> {x,y,cost,path}.
export function reachable(state, unit) {
  const mov = CLASSES[unit.cls].mov;
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]]);
  const frontier = [...best.values()];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const step = terrainAt(state, x, y).cost;
      if (!isFinite(step)) continue;
      const occ = unitAt(state, x, y);
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > mov) continue;
      const k = key(x, y);
      if (best.has(k) && best.get(k).cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(k, node);
      frontier.push(node);
    }
  }
  for (const [k, node] of best) {
    const occ = unitAt(state, node.x, node.y);
    if (occ && occ.id !== unit.id) best.delete(k);
  }
  return best;
}

export function rangeOf(state, unit, from = unit) {
  const c = CLASSES[unit.cls];
  const bonus = terrainAt(state, from.x, from.y).high && c.range[1] >= 2 ? 1 : 0;
  return [c.range[0], c.range[1] + bonus];
}

export function targetsFrom(state, unit, from = unit) {
  const c = CLASSES[unit.cls];
  const [lo, hi] = rangeOf(state, unit, from);
  return state.units.filter(u => {
    if (!u.alive || u.id === unit.id) return false;
    const d = dist(from, u);
    if (d < lo || d > hi) return false;
    if (c.heal) return u.side === unit.side && u.hp < u.maxHp;
    return u.side !== unit.side;
  });
}

// Combat forecast from a hypothetical tile. Pure arithmetic — the UI shows
// exactly these numbers before the player commits.
export function forecast(state, attacker, defender, from = attacker) {
  const a = CLASSES[attacker.cls], d = CLASSES[defender.cls];
  const tDef = terrainAt(state, defender.x, defender.y);
  const tAtk = terrainAt(state, from.x, from.y);
  const highBonus = tAtk.high && !tDef.high ? 1 : 0;
  let crit = a.crit;
  // Rogue flanking: an ally of the attacker beside the defender.
  if (a.swift && state.units.some(u => u.alive && u.side === attacker.side && u.id !== attacker.id && dist(u, defender) === 1)) crit += 25;
  const damage = Math.max(1, a.atk + highBonus - d.def - tDef.def);
  const hit = Math.max(30, Math.min(100, a.hit - tDef.avoid + (tAtk.high ? 5 : 0)));
  let counter = null;
  const [clo, chi] = rangeOf(state, defender);
  const dd = dist(defender, from);
  if (!d.heal && dd >= clo && dd <= chi) {
    counter = {
      damage: Math.max(1, d.atk - a.def - tAtk.def),
      hit: Math.max(30, Math.min(100, d.hit - tAtk.avoid)),
      crit: d.crit,
    };
  }
  return { damage, hit, crit, counter, splash: a.splash || 0, lethal: damage >= defender.hp };
}

function hurt(state, unit, amount, events, kind) {
  unit.hp -= amount;
  events.push({ type: kind, unitId: unit.id, amount, x: unit.x, y: unit.y });
  if (unit.hp <= 0 && unit.alive) {
    unit.hp = 0; unit.alive = false;
    events.push({ type: 'death', unitId: unit.id, x: unit.x, y: unit.y });
    state.log.push(`${unit.name} has fallen.`);
    if (unit.side === 'enemy') state.stats.kills++; else state.stats.losses++;
  }
}

// Resolve one attack (or heal). Returns animation events for the UI.
export function resolveAction(state, attacker, target) {
  const events = [];
  const c = CLASSES[attacker.cls];
  if (c.heal) {
    const amount = Math.min(c.heal, target.maxHp - target.hp);
    target.hp += amount;
    events.push({ type: 'heal', unitId: target.id, amount, x: target.x, y: target.y });
    state.log.push(`${attacker.name} mends ${target.name} for ${amount}.`);
    return events;
  }
  const f = forecast(state, attacker, target);
  events.push({ type: 'attack', fromId: attacker.id, toId: target.id, ranged: dist(attacker, target) > 1 });
  if (state.rng() * 100 >= f.hit) {
    events.push({ type: 'miss', unitId: target.id, x: target.x, y: target.y });
    state.log.push(`${attacker.name} misses ${target.name}.`);
  } else {
    const crit = state.rng() * 100 < f.crit;
    const dmg = crit ? Math.floor(f.damage * 1.7) : f.damage;
    if (attacker.side === 'player') state.stats.playerDamage += dmg; else state.stats.enemyDamage += dmg;
    state.log.push(`${attacker.name} ${crit ? 'crits' : 'hits'} ${target.name} for ${dmg}.`);
    hurt(state, target, dmg, events, crit ? 'crit' : 'damage');
    if (f.splash) {
      for (const u of state.units) {
        if (u.alive && u.side === target.side && u.id !== target.id && dist(u, target) === 1) {
          hurt(state, u, f.splash, events, 'splash');
        }
      }
    }
  }
  // Counterattack if the defender survived and can reach.
  if (target.alive && f.counter) {
    events.push({ type: 'attack', fromId: target.id, toId: attacker.id, ranged: dist(attacker, target) > 1, counter: true });
    if (state.rng() * 100 >= f.counter.hit) {
      events.push({ type: 'miss', unitId: attacker.id, x: attacker.x, y: attacker.y });
      state.log.push(`${target.name}'s counter misses.`);
    } else {
      const crit = state.rng() * 100 < f.counter.crit;
      const dmg = crit ? Math.floor(f.counter.damage * 1.7) : f.counter.damage;
      if (target.side === 'player') state.stats.playerDamage += dmg; else state.stats.enemyDamage += dmg;
      state.log.push(`${target.name} counters for ${dmg}.`);
      hurt(state, attacker, dmg, events, crit ? 'crit' : 'damage');
    }
  }
  checkEnd(state);
  return events;
}

export function checkEnd(state) {
  if (state.over) return;
  const players = state.units.some(u => u.alive && u.side === 'player');
  const boss = state.mission.boss
    ? state.units.find(u => u.name === state.mission.boss)
    : null;
  const enemies = state.units.some(u => u.alive && u.side === 'enemy');
  if (!players) { state.over = true; state.winner = 'enemy'; }
  else if (boss && !boss.alive) { state.over = true; state.winner = 'player'; }
  else if (!enemies) { state.over = true; state.winner = 'player'; }
}

// Advance to the next living unit in the queue; wraps into a new round.
export function endActivation(state) {
  checkEnd(state);
  if (state.over) { state.activeId = null; return; }
  state.queue = state.queue.filter(id => {
    const u = state.units.find(x => x.id === id);
    return u && u.alive && id !== state.activeId;
  });
  if (!state.queue.length) {
    state.round++;
    beginRound(state);
  } else {
    state.activeId = state.queue[0];
  }
}

// --- Enemy AI -------------------------------------------------------------
// Scores every (destination, target) pair by expected damage, kills,
// target value (healers and mages first), terrain safety and counter risk;
// with no target in reach it advances toward the nearest foe, preferring
// cover. Deterministic apart from the battle RNG used for combat rolls.
export function aiChoose(state, unit) {
  const c = CLASSES[unit.cls];
  const reach = reachable(state, unit);
  let best = null;
  const consider = (score, dest, target) => {
    if (!best || score > best.score) best = { score, dest, target };
  };
  for (const dest of reach.values()) {
    const t = terrainAt(state, dest.x, dest.y);
    const cover = t.def * 1.6 + t.avoid * 0.05 + (t.fort ? 2 : 0);
    const targets = targetsFrom(state, unit, dest);
    if (c.heal) {
      for (const ally of targets) {
        const missing = ally.maxHp - ally.hp;
        consider(Math.min(c.heal, missing) * 2 + cover, dest, ally);
      }
    }
    for (const foe of targets) {
      if (c.heal) break;
      const f = forecast(state, unit, foe, dest);
      const expected = f.damage * f.hit / 100 * (1 + f.crit / 100 * 0.7);
      let score = expected * 2 + cover;
      if (f.lethal) score += 40;
      if (foe.cls === 'cleric') score += 9;
      if (foe.cls === 'mage' || foe.cls === 'hexer') score += 5;
      score += (1 - foe.hp / foe.maxHp) * 8;
      if (f.splash) {
        score += state.units.filter(u => u.alive && u.side === foe.side && u.id !== foe.id && dist(u, foe) === 1).length * f.splash;
      }
      if (f.counter) score -= f.counter.damage * f.counter.hit / 100 * 1.1;
      if (c.range[1] >= 2) {
        const nearest = Math.min(...state.units.filter(u => u.alive && u.side !== unit.side).map(u => dist(dest, u)));
        if (nearest <= 1) score -= 6; // ranged units dislike being pinned
      }
      consider(score, dest, foe);
    }
    if (!targets.length) {
      const foes = state.units.filter(u => u.alive && u.side !== unit.side);
      if (!foes.length) continue;
      const nearest = Math.min(...foes.map(u => dist(dest, u)));
      // Advance, but stop at the edge of striking distance when possible.
      const ideal = c.range[1];
      const approach = -Math.abs(nearest - ideal) * 3 - nearest * 0.4;
      consider(approach + cover, dest, null);
    }
  }
  return best || { score: 0, dest: { x: unit.x, y: unit.y, path: [{ x: unit.x, y: unit.y }] }, target: null };
}

// One full AI activation (move + optional action), used by UI and sim.
export function aiActivate(state, unit) {
  const choice = aiChoose(state, unit);
  const path = choice.dest.path;
  unit.x = choice.dest.x; unit.y = choice.dest.y;
  let events = [{ type: 'move', unitId: unit.id, path }];
  if (choice.target && choice.target.alive) {
    events = events.concat(resolveAction(state, unit, choice.target));
  }
  return events;
}
