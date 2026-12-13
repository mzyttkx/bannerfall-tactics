# bannerfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mzyttkx/bannerfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mzyttkx/bannerfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Bannerfall — Tactics of the Ember Vale.** A complete turn-based tactics game in the browser: five named heroes (knight, archer, embermage, cleric, rogue) fight through three missions — a river crossing, a thornwood ambush and a keep assault against Warlord Karsk. Units activate in Speed order on a 12×9 grid where terrain fights back: forests, ruins and forts grant DEF and Avoid, hills extend range, rivers and walls block, and forts mend their holder. Every strike is previewed with an exact forecast (damage, hit, crit, splash, counterattack), enemy threat can be painted over the field, and the enemy AI weighs expected damage, kills, target value, cover and counter-risk before it moves. Animated movement, projectiles, particles and floating combat text; all art is canvas-drawn and all sound is synthesised WebAudio (a lute arpeggio loop plus combat effects). Mouse, touch and full keyboard control.

Playability is verified, not hoped for: `tools/sim.mjs` runs the enemy AI on both sides through the same pure logic module the browser uses — 60 battles per mission, all terminating, player-side win rates 65% / 50% / 20% across the campaign.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` through any static file server. No build step, no network requests, no dependencies.

## Layout

- `game/` — the playable static game (`index.html`, `style.css`, `src/data.js`, `src/logic.js`, `src/render.js`, `src/audio.js`, `src/main.js`)
- `screenshots/` — four real renders (title, move + threat, combat forecast, victory)
- `main.ts` — hands `game/` + `screenshots/` to the grader and writes the dossier
- `tools/sim.mjs` — AI-vs-AI balance simulation over `game/src/logic.js`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
