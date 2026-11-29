// Physics: the Matter.js engine behind the game, in fixed 1/120 s steps.
// Owns bodies, breakable joints, damage, balloons, rockets and bombs.
// Nothing here draws or reads input; it only advances the world.
import { FIELD, STEP } from './config.js';

/** How much length change a joint tolerates before it snaps, as a fraction.
 *  High: driving must not tear a machine apart; only violent crashes,
 *  bombs and fatal part damage break joints. */
const JOINT_SNAP = 0.6;
/** Impact speed (px/step) that starts hurting a part. */
const HURT_SPEED = 6;

export function createPhysics(Matter) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  engine.positionIterations = 8;
  engine.velocityIterations = 6;
  engine.constraintIterations = 4;
  const world = engine.world;

  // partId -> { body, def, hp, broken, fuel, joints:Set }
  const parts = new Map();
  const joints = new Set();
  let nextPartId = 1;
  const events = { broken: [], booms: [], impacts: [] };
  let shake = 0;

  function addStaticRect(x, y, w, h, label) {
    const body = Matter.Bodies.rectangle(x, y, w, h, { isStatic: true, label, friction: 0.9 });
    Matter.Composite.add(world, body);
    return body;
  }

  // Ground is two slabs with a gap the course can open, plus side walls.
  function buildGround(gap) {
    Matter.Composite.clear(world, false);
    parts.clear();
    joints.clear();
    nextPartId = 1;
    if (gap) {
      addStaticRect(gap.x0 / 2, FIELD.groundY + 30, gap.x0, 60, 'ground');
      addStaticRect((gap.x1 + FIELD.width) / 2, FIELD.groundY + 30, FIELD.width - gap.x1, 60, 'ground');
    } else {
      addStaticRect(FIELD.width / 2, FIELD.groundY + 30, FIELD.width, 60, 'ground');
    }
    addStaticRect(-20, FIELD.height / 2, 40, FIELD.height * 2, 'wall');
    addStaticRect(FIELD.width + 20, FIELD.height / 2, 40, FIELD.height * 2, 'wall');
  }

  function addPart(def, x, y, angle = 0) {
    const opts = { label: def.id, density: def.density, friction: 0.6, frictionAir: 0.008, restitution: 0.15, angle };
    let body;
    if (def.shape === 'circle' || def.shape === 'balloon' || def.shape === 'rocket') {
      body = Matter.Bodies.circle(x, y, def.w / 2, opts);
    } else if (def.shape === 'anchor') {
      body = Matter.Bodies.rectangle(x, y, def.w, def.h, { ...opts, isStatic: true });
    } else {
      body = Matter.Bodies.rectangle(x, y, def.w, def.h, opts);
    }
    if (def.shape === 'balloon') { body.frictionAir = 0.03; body.restitution = 0.4; }
    Matter.Composite.add(world, body);
    const part = { id: nextPartId++, body, def, hp: def.hp, broken: false, fuel: def.fuel ?? 0, joints: new Set() };
    body.partId = part.id;
    parts.set(part.id, part);
    return part;
  }

  function removePart(part) {
    for (const j of [...part.joints]) removeJoint(j);
    Matter.Composite.remove(world, part.body);
    parts.delete(part.id);
  }

  // A stiff rod joint between two parts, at their current distance.
  function addJoint(a, b) {
    if (a === b || a.def.static || b.def.static && a.def.id === 'anchor') return null;
    const dx = b.body.position.x - a.body.position.x;
    const dy = b.body.position.y - a.body.position.y;
    const len = Math.hypot(dx, dy);
    if (len < 4 || len > 130) return null;
    for (const j of joints) {
      if ((j.a === a && j.b === b) || (j.a === b && j.b === a)) return j;
    }
    const c = Matter.Constraint.create({
      bodyA: a.body, bodyB: b.body, length: len,
      stiffness: 0.95, damping: 0.08,
      pointA: { x: 0, y: 0 }, pointB: { x: 0, y: 0 },
    });
    const joint = { a, b, c, rest: len, strain: 0 };
    Matter.Composite.add(world, c);
    joints.add(joint);
    a.joints.add(joint);
    b.joints.add(joint);
    return joint;
  }

  function removeJoint(joint) {
    Matter.Composite.remove(world, joint.c);
    joints.delete(joint);
    joint.a.joints.delete(joint);
    joint.b.joints.delete(joint);
  }

  // Connect a new part to its nearest neighbours: machines grow as one body.
  function autoJoin(part) {
    for (const other of parts.values()) {
      if (other === part || other.broken) continue;
      const d = Math.hypot(
        other.body.position.x - part.body.position.x,
        other.body.position.y - part.body.position.y,
      );
      const reach = (other.def.w + part.def.w) / 2 + 12;
      if (d < reach) addJoint(part, other);
    }
  }

  function breakJoint(joint, silent) {
    if (!joints.has(joint)) return;
    const mx = (joint.a.body.position.x + joint.b.body.position.x) / 2;
    const my = (joint.a.body.position.y + joint.b.body.position.y) / 2;
    removeJoint(joint);
    if (!silent) events.broken.push({ x: mx, y: my });
  }

  function breakPart(part) {
    if (part.broken) return;
    part.broken = true;
    for (const j of [...part.joints]) breakJoint(j, true);
    events.broken.push({ x: part.body.position.x, y: part.body.position.y, big: true });
    shake = Math.max(shake, 6);
    if (part.def.boom) detonate(part);
  }

  function detonate(part) {
    const { x, y } = part.body.position;
    events.booms.push({ x, y, r: 170 });
    shake = Math.max(shake, 14);
    for (const other of parts.values()) {
      if (other === part || other.def.static) continue;
      const dx = other.body.position.x - x;
      const dy = other.body.position.y - y;
      const d = Math.hypot(dx, dy);
      if (d < 190 && d > 1) {
        const f = 0.045 * (1 - d / 190) * other.body.mass;
        Matter.Body.applyForce(other.body, other.body.position, { x: (dx / d) * f, y: (dy / d) * f - f * 0.4 });
        other.hp -= 2;
      }
    }
    parts.delete(part.id);
    Matter.Composite.remove(world, part.body);
  }

  // Damage from hard knocks: the pair's approach speed hurts both sides.
  Matter.Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const a = pair.bodyA.partId ? parts.get(pair.bodyA.partId) : null;
      const b = pair.bodyB.partId ? parts.get(pair.bodyB.partId) : null;
      const rel = Math.hypot(
        pair.bodyA.velocity.x - pair.bodyB.velocity.x,
        pair.bodyA.velocity.y - pair.bodyB.velocity.y,
      );
      if (rel < HURT_SPEED) continue;
      const dmg = Math.min(3, Math.floor((rel - HURT_SPEED) / 3) + 1);
      for (const p of [a, b]) {
        if (!p || p.def.static || p.broken) continue;
        p.hp -= dmg;
        events.impacts.push({ x: pair.collision.supports[0]?.x ?? p.body.position.x, y: pair.collision.supports[0]?.y ?? p.body.position.y, hard: rel > 11 });
        if (p.hp <= 0) breakPart(p);
      }
      if (rel > 11) shake = Math.max(shake, 4);
    }
  });

  function stepDrive(drive, rocketsOn) {
    for (const part of parts.values()) {
      if (part.broken || part.def.static) continue;
      if (part.def.powered && drive !== 0) {
        Matter.Body.setAngularVelocity(part.body, part.body.angularVelocity + drive * 0.02);
        if (Math.abs(part.body.angularVelocity) > 0.12) {
          Matter.Body.setAngularVelocity(part.body, Math.sign(part.body.angularVelocity) * 0.12);
        }
      }
      if (part.def.lift) {
        Matter.Body.applyForce(part.body, part.body.position, { x: 0, y: -part.def.lift * part.body.mass });
      }
      if (part.def.thrust && rocketsOn && part.fuel > 0) {
        part.fuel -= 1;
        const a = part.body.angle - Math.PI / 2;
        Matter.Body.applyForce(part.body, part.body.position, {
          x: Math.cos(a) * part.def.thrust * part.body.mass,
          y: Math.sin(a) * part.def.thrust * part.body.mass,
        });
      }
    }
  }

  function stepJoints() {
    for (const j of [...joints]) {
      const dx = j.b.body.position.x - j.a.body.position.x;
      const dy = j.b.body.position.y - j.a.body.position.y;
      const len = Math.hypot(dx, dy);
      j.strain = Math.abs(len - j.rest) / j.rest;
      if (j.strain > JOINT_SNAP) breakJoint(j);
    }
  }

  function step() {
    Matter.Engine.update(engine, STEP);
    stepJoints();
    if (shake > 0) shake *= 0.86;
    if (shake < 0.2) shake = 0;
    const ev = { broken: events.broken, booms: events.booms, impacts: events.impacts };
    events.broken = [];
    events.booms = [];
    events.impacts = [];
    return ev;
  }

  function allBodies() { return Matter.Composite.allBodies(world); }

  return {
    engine, world, parts, joints, buildGround, addPart, removePart, addJoint, autoJoin,
    breakPart, detonate, stepDrive, step, allBodies, Matter,
    get shake() { return shake; },
  };
}
