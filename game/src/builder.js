// Builder: build mode. Pick a part from the toolbar, click the grid to
// place it, drag between parts to bolt a joint, right-click to remove.
// One file, one job: turning clicks into a machine and a spent budget.
import { FIELD, GRID, PARTS, PART_ORDER } from './config.js';

export function createBuilder(phys) {
  const state = {
    selected: 'wood', budget: 24, spent: 0, dragFrom: null, hover: null,
  };
  // The build as data: every placed part, so drive can restart from it
  // and build mode can restore the same machine after a test run.
  const specs = [];

  function costLeft() { return state.budget - state.spent; }

  function snap(v) { return Math.round(v / GRID) * GRID; }

  function addSpec(def, x, y, angle = 0) {
    const part = phys.addPart(def, x, y, angle);
    phys.autoJoin(part);
    specs.push({ id: def.id, x, y, angle });
    state.spent += def.cost;
    return part;
  }

  function place(x, y) {
    const def = PARTS[state.selected];
    if (!def || state.spent + def.cost > state.budget) return null;
    const px = Math.max(30, Math.min(FIELD.width - 30, snap(x)));
    const py = Math.max(30, Math.min(FIELD.groundY - 30, snap(y)));
    return addSpec(def, px, py, 0);
  }

  function partAt(x, y) {
    let best = null, bestD = 34;
    for (const p of phys.parts.values()) {
      if (p.def.static) continue;
      const d = Math.hypot(p.body.position.x - x, p.body.position.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  }

  function removeAt(x, y) {
    const p = partAt(x, y);
    if (!p) return false;
    state.spent = Math.max(0, state.spent - p.def.cost);
    const i = specs.findIndex((s) => Math.hypot(s.x - p.body.position.x, s.y - p.body.position.y) < 24 && s.id === p.def.id);
    if (i >= 0) specs.splice(i, 1);
    phys.removePart(p);
    return true;
  }

  function reset(budget) {
    for (const p of [...phys.parts.values()]) {
      if (!p.def.static) phys.removePart(p);
    }
    specs.length = 0;
    state.budget = budget;
    state.spent = 0;
    state.dragFrom = null;
  }

  // Rebuild the same machine from specs after a test run wiped the world.
  function rebuild() {
    for (const p of [...phys.parts.values()]) {
      if (!p.def.static) phys.removePart(p);
    }
    state.spent = 0;
    for (const s of specs) {
      const def = PARTS[s.id];
      const part = phys.addPart(def, s.x, s.y, s.angle);
      phys.autoJoin(part);
      state.spent += def.cost;
    }
  }

  // A scripted machine, for the staged screenshots and the "contoh" button:
  // a rocket truck with balloon lift, built exactly as a player would.
  function preset(kind) {
    reset(state.budget);
    const put = (id, x, y, angle = 0) => {
      const def = PARTS[id];
      if (state.spent + def.cost > state.budget) return null;
      return addSpec(def, x, y, angle);
    };
    if (kind === 'truck') {
      put('wood', 200, 560); put('wood', 240, 560); put('wood', 220, 520);
      put('wheel', 190, 606); put('wheel', 250, 606);
      put('rocket', 220, 500, 0.5); put('balloon', 220, 450);
    } else if (kind === 'wrecker') {
      put('steel', 200, 560); put('steel', 240, 560); put('wood', 220, 520);
      put('wheel', 190, 606); put('wheel', 250, 606);
      put('plank', 300, 540, 0.6); put('bomb', 330, 500);
    } else if (kind === 'climber') {
      // Low and wide for the hill: plank base, wheels far apart, rocket
      // straight up the middle, balloon on top for a little lift.
      // Wheel centres sit exactly on the ramp surface (no spawn overlap).
      put('plank', 220, 580, -0.24);
      put('wheel', 180, 618); put('wheel', 260, 598);
      put('wood', 205, 552); put('wood', 235, 552);
      put('rocket', 168, 570, 1.1); put('balloon', 220, 476);
    } else {
      put('wood', 200, 600); put('wood', 240, 600); put('wood', 220, 560);
      put('wheel', 195, 632); put('wheel', 245, 632);
    }
    return [...phys.parts.values()];
  }

  return { state, costLeft, place, partAt, removeAt, reset, rebuild, preset, specs, PART_ORDER };
}
