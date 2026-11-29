# mesin-liar

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/thesathing/mesin-liar/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/thesathing/mesin-liar/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Mesin Liar is a 2D physics sandbox game: bolt together a wild machine from wood, steel, planks, wheels, balloons, rockets, bombs and anchors, then drive it. Joints can snap, towers can fall, balloons lift and rockets push. Three challenges: cross the gap (Jurang), flatten the brick tower (Menara), and climb the steep hill (Bukit). Built on Matter.js, vendored locally, with a stress-heat overlay that shows which joint is about to give way.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No network request: every file the game loads lives under game/.

## Play

- Build mode: pick a part (keys 1-8 or the toolbar), click the grid to place it, drag between two parts to bolt a joint, right-click to remove. C loads the example truck.
- Drive mode: Enter to drive, arrow keys or A/D to gas, Space for rockets, B to detonate a bomb, H for the stress overlay, Esc back to build, R to retry.
- Win a course to score: faster wins and unspent budget pay more.

---

<sub>Entered on [make.fun](https://make.fun/?ref=thesathing&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
