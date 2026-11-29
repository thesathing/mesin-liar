// Courses: the terrain, targets and win checks for the three challenges.
// One file, one job: what the world holds besides the player's machine.
import { FIELD } from './config.js';

// A destructible brick tower: rows of boxes held by nothing but friction
// and their own weight, so a good hit brings the whole thing down.
export function buildTower(phys, Matter, x, floors) {
  const bricks = [];
  const bw = 64, bh = 26;
  for (let f = 0; f < floors; f++) {
    const y = FIELD.groundY - bh / 2 - f * bh;
    const count = f % 2 === 0 ? 3 : 2;
    const off = f % 2 === 0 ? 0 : bw / 2;
    for (let i = 0; i < count; i++) {
      const bx = x + (i - (count - 1) / 2) * bw + off - (count === 2 ? bw / 4 : 0);
      const body = Matter.Bodies.rectangle(bx, y, bw - 3, bh - 2, {
        label: 'brick', density: 0.0016, friction: 0.7, restitution: 0.05,
      });
      Matter.Composite.add(phys.world, body);
      const part = { id: 0, body, def: { id: 'brick', hp: 2, w: bw, h: bh }, hp: 2, broken: false, fuel: 0, joints: new Set() };
      body.partId = -1 - bricks.length;
      bricks.push({ body, part, homeY: y, top: f === floors - 1 });
    }
  }
  // A golden star on top: knock it down and the tower is truly beaten.
  const star = Matter.Bodies.circle(x, FIELD.groundY - floors * 26 - 26, 16, {
    label: 'star', density: 0.001, friction: 0.4, restitution: 0.3,
  });
  Matter.Composite.add(phys.world, star);
  return { bricks, star, homeTop: FIELD.groundY - floors * 26 - 26 };
}

// A hill: one smooth ramp slab rising to the summit flag, so wheels can
// actually climb it instead of ramming a vertical step.
export function buildHill(phys) {
  const Matter = phys.Matter;
  const b = Matter.Bodies.rectangle(700, 520, 1200, 60, { isStatic: true, angle: -0.2367, label: 'hill', friction: 0.9 });
  Matter.Composite.add(phys.world, b);
  return [b];
}

// How far the machine's centre of mass has travelled, and whether the
// goal is met: reach the flag, or flatten the tower.
export function checkGoal(course, phys, tower) {
  const parts = [...phys.parts.values()].filter((p) => !p.def.static && !p.broken);
  if (parts.length === 0) return { done: false, progress: 0 };
  let cx = 0, cy = 0, mass = 0;
  for (const p of parts) {
    cx += p.body.position.x * p.body.mass;
    cy += p.body.position.y * p.body.mass;
    mass += p.body.mass;
  }
  cx /= mass; cy /= mass;
  if (course.goal === 'reach') {
    const startX = 180;
    const progress = Math.max(0, Math.min(1, (cx - startX) / (course.goalX - startX)));
    return { done: cx > course.goalX - 30 && cy < FIELD.groundY + 40, progress, cx, cy };
  }
  // demolish: share of bricks that have fallen well below their home row.
  let fallen = 0;
  for (const b of tower.bricks) {
    if (b.body.position.y > b.homeY + 90 || Math.abs(b.body.angle) > 0.7) fallen++;
  }
  const starDown = tower.star.position.y > tower.homeTop + 120;
  const progress = tower.bricks.length ? fallen / tower.bricks.length : 0;
  return { done: progress > 0.75 && starDown, progress, cx, cy, fallen, total: tower.bricks.length };
}
