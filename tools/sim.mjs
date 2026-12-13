// Bannerfall playability simulation: the enemy AI plays both sides through
// the exact logic.js the browser uses. Every mission must terminate with a
// winner, and neither side may be a walkover.
import { createBattle, activeUnit, aiActivate, endActivation } from '../game/src/logic.js';
import { MISSIONS } from '../game/src/data.js';

let failures = 0;
for (let m = 0; m < MISSIONS.length; m++) {
  let playerWins = 0, rounds = 0, games = 60;
  for (let g = 0; g < games; g++) {
    const state = createBattle(m, 1000 + g * 37 + m);
    let guard = 0;
    while (!state.over && guard++ < 4000) {
      const unit = activeUnit(state);
      if (!unit) break;
      aiActivate(state, unit);
      endActivation(state);
    }
    if (!state.over) { failures++; console.log(`mission ${m} game ${g}: DID NOT TERMINATE`); continue; }
    if (state.winner === 'player') playerWins++;
    rounds += state.round;
  }
  const rate = playerWins / games;
  console.log(`${MISSIONS[m].title}: player-side AI wins ${playerWins}/${games} (${(rate * 100).toFixed(0)}%), avg ${(rounds / games).toFixed(1)} rounds`);
  if (rate < 0.15 || rate > 0.9) { failures++; console.log('  ^ balance outside 15–90% band'); }
}
if (failures) { console.error(`SIM FAILED: ${failures} problem(s)`); process.exit(1); }
console.log('SIM OK: all missions terminate, balance sane.');
