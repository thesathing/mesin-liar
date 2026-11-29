// Boot and the one loop: title, build, drive, win. Input is read every
// frame, the world advances in fixed 1/120 s steps, and the renderer
// paints what is there. ?shot=name stages that scene for a screenshot
// instead of running the loop, paints it twice and sets window.__shotReady.
import { FIELD, COURSES, BEST_KEY, PARTS } from './config.js';
import { createPhysics } from './physics.js';
import { createBuilder } from './builder.js';
import { buildTower, buildHill, checkGoal } from './courses.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const Matter = window.Matter;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const phys = createPhysics(Matter);
const builder = createBuilder(phys);
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

const state = {
  screen: 'title', courseIndex: 0, score: 0, best: 0,
  progress: 0, winText: '', usedParts: 0, showStress: false,
  driveSeconds: 0, tower: null, hillBodies: null, message: '',
};
try { state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { state.best = 0; }

function course() { return COURSES[state.courseIndex]; }

function loadCourse(i) {
  state.courseIndex = ((i % COURSES.length) + COURSES.length) % COURSES.length;
  const c = course();
  phys.buildGround(c.gap ?? null);
  state.tower = null;
  state.hillBodies = null;
  if (c.tower) state.tower = buildTower(phys, Matter, c.tower.x, c.tower.floors);
  if (c.hill) state.hillBodies = buildHill(phys);
  builder.reset(c.budget);
  state.progress = 0;
  state.score = 0;
  state.driveSeconds = 0;
  state.message = c.hint;
  state.screen = 'build';
}

function setScreen(s) { state.screen = s; }

function preset(kind) { builder.preset(kind); }

function paintTwice() {
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// Advance the live sim n fixed steps with held controls, for staging.
function runSteps(n, controls) {
  for (let i = 0; i < n; i++) {
    const drive = controls.drive || 0;
    phys.stepDrive(drive, !!controls.rockets);
    const ev = phys.step();
    feedEvents(ev);
    const g = checkGoal(course(), phys, state.tower);
    state.progress = Math.max(state.progress, g.progress || 0);
    if (g.done) { state.winText = winTextFor(course()); }
  }
}

function detonateFirstBomb() {
  for (const p of phys.parts.values()) {
    if (p.def.boom && !p.broken) { phys.detonate(p); return; }
  }
}

// Shift the whole machine, for staging a shot over the gap or at the tower.
function nudge(dx, dy) {
  for (const p of phys.parts.values()) {
    if (p.def.static) continue;
    Matter.Body.setPosition(p.body, { x: p.body.position.x + dx, y: p.body.position.y + dy });
    Matter.Body.setVelocity(p.body, { x: 0, y: 0 });
  }
}

// Drop a live bomb at a spot, for staging the tower collapse.
function placeBombAt(x, y) {
  return phys.addPart(PARTS.bomb, x, y, 0);
}

function burst(x, y, n, color) { renderer.burst(x, y, n, color); }

function winTextFor(c) {
  if (c.id === 'jurang') return 'JURANG DITAKLUKKAN!';
  if (c.id === 'menara') return 'MENARA RATA!';
  return 'PUNCAK DICAPAI!';
}

function feedEvents(ev) {
  for (const b of ev.broken) {
    renderer.burst(b.x, b.y, b.big ? 16 : 8, '#8a6b46', 3.5);
    audio.snap();
  }
  for (const b of ev.booms) {
    renderer.burst(b.x, b.y, 48, '#f39c12', 7);
    renderer.burst(b.x, b.y, 26, '#7f8c8d', 5);
    audio.boom();
  }
  for (const im of ev.impacts) {
    if (im.hard) renderer.burst(im.x, im.y, 6, '#d9c9a8', 2);
  }
}

function startDrive() {
  if (builder.specs.length === 0) { state.message = 'Bangun dulu: pilih bagian, klik di arena.'; return; }
  state.screen = 'drive';
  state.driveSeconds = 0;
  audio.click();
}

function backToBuild() {
  loadCourseKeepSpecs();
  state.screen = 'build';
  audio.click();
}

function loadCourseKeepSpecs() {
  const specs = [...builder.specs];
  const c = course();
  phys.buildGround(c.gap ?? null);
  state.tower = null;
  state.hillBodies = null;
  if (c.tower) state.tower = buildTower(phys, Matter, c.tower.x, c.tower.floors);
  if (c.hill) state.hillBodies = buildHill(phys);
  builder.reset(c.budget);
  for (const s of specs) {
    const def = PARTS[s.id];
    const part = phys.addPart(def, s.x, s.y, s.angle);
    phys.autoJoin(part);
    builder.specs.push(s);
    builder.state.spent += def.cost;
  }
  state.progress = 0;
  state.driveSeconds = 0;
}

function finishWin() {
  const timeBonus = Math.max(0, 300 - Math.floor(state.driveSeconds) * 5);
  const budgetBonus = (course().budget - builder.state.spent) * 20;
  const g = checkGoal(course(), phys, state.tower);
  const demoBonus = (g.fallen || 0) * 10;
  state.score = 500 + timeBonus + budgetBonus + demoBonus;
  state.usedParts = builder.specs.length;
  state.winText = winTextFor(course());
  state.screen = 'win';
  audio.win();
  if (state.score > state.best) {
    state.best = state.score;
    try { window.localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* private mode */ }
  }
}

function draw() {
  renderer.draw({
    course: course(),
    tower: state.tower,
    hillBodies: state.hillBodies,
    joints: [...phys.joints],
    parts: [...phys.parts.values()],
    progress: state.progress,
    score: state.screen === 'win' ? state.score : Math.floor(state.progress * 500),
    screen: state.screen,
    selected: builder.state.selected,
    spent: builder.state.spent,
    budget: builder.state.budget,
    showStress: state.showStress,
    shake: phys.shake,
    winText: state.winText,
    usedParts: state.usedParts,
  });
  if (state.message && state.screen === 'build') {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#2c3e50'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 62);
    ctx.textAlign = 'left';
  }
}

function toolbarHit(x, y) {
  if (y < FIELD.height - 64) return false;
  const slot = Math.floor((x - 16) / 96);
  const ids = ['wood', 'steel', 'plank', 'wheel', 'balloon', 'rocket', 'bomb', 'anchor'];
  if (slot >= 0 && slot < ids.length) {
    builder.state.selected = ids[slot];
    audio.click();
    return true;
  }
  return false;
}

function handleBuildClick(x, y, button) {
  if (toolbarHit(x, y)) return;
  if (button === 2) {
    if (builder.removeAt(x, y)) audio.click();
    return;
  }
  const part = builder.place(x, y);
  if (part) audio.place();
}

let last = performance.now();
let accumulator = 0;
const MAX_FRAME = 0.25;

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  accumulator += dt;

  // One-shot keys, every screen.
  const sel = input.numberSelected();
  if (sel) { builder.state.selected = sel; audio.click(); }
  if (input.takePressed('h') || input.takePressed('H')) state.showStress = !state.showStress;
  if (input.takePressed('m') || input.takePressed('M')) audio.toggleMute();
  if (input.takePressed('Enter')) {
    if (state.screen === 'title') { loadCourse(0); }
    else if (state.screen === 'build') startDrive();
    else if (state.screen === 'win') { loadCourse((state.courseIndex + 1) % COURSES.length); }
  }
  if (input.takePressed('Escape')) {
    if (state.screen === 'drive') backToBuild();
    else if (state.screen === 'build') state.screen = 'title';
  }
  if (input.takePressed('r') || input.takePressed('R')) {
    if (state.screen === 'drive' || state.screen === 'build') backToBuild();
  }
  if (input.takePressed('c') || input.takePressed('C')) {
    if (state.screen === 'build') { builder.preset('truck'); audio.place(); }
  }
  if (input.takePressed('Tab')) {
    if (state.screen === 'build' || state.screen === 'title') loadCourse(state.courseIndex + 1);
  }

  // Pointer: build places parts, drag bolts joints (left button only).
  if (input.mouse.down && input.mouse.button === 0 && state.screen === 'build') {
    if (!input._dragging) {
      input._dragging = true;
      input._downX = input.mouse.x;
      input._downY = input.mouse.y;
      input._downPart = builder.partAt(input.mouse.x, input.mouse.y);
      input._moved = false;
    } else if (Math.hypot(input.mouse.x - input._downX, input.mouse.y - input._downY) > 24) {
      input._moved = true;
    }
  }
  if (!input.mouse.down && input._dragging) {
    const from = input._downPart;
    const to = builder.partAt(input.mouse.x, input.mouse.y);
    if (input._moved && from && to && from !== to) {
      const a = from.def.static ? to : from;
      const b = from.def.static ? from : to;
      if (phys.addJoint(a, b)) audio.snap();
    } else if (!input._moved && from === null) {
      handleBuildClick(input._downX, input._downY, 0);
    }
    input._dragging = false;
    input._downPart = null;
  }

  while (accumulator >= 1 / 60) {
    accumulator -= 1 / 60;
    if (state.screen === 'drive') {
      state.driveSeconds += 1 / 60;
      const drive = (input.left ? -1 : 0) + (input.right ? 1 : 0);
      phys.stepDrive(drive, input.rockets);
      const ev = phys.step();
      feedEvents(ev);
      const g = checkGoal(course(), phys, state.tower);
      state.progress = Math.max(state.progress, g.progress || 0);
      if (input.takePressed('b') || input.takePressed('B')) detonateFirstBomb();
      if (g.done) { finishWin(); break; }
      const alive = [...phys.parts.values()].some((p) => !p.def.static && !p.broken);
      if (!alive && builder.specs.length > 0) { state.message = 'Mesin hancur! Tekan R untuk coba lagi.'; backToBuild(); break; }
    }
  }

  draw();
  input.endFrame();
  requestAnimationFrame(frame);
}

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.screen === 'build') handleBuildClick(input.mouse.x, input.mouse.y, 2);
});

if (shot) {
  loadCourse(0);
  stageShot(shot, { loadCourse, preset, setScreen, runSteps, detonateFirstBomb, burst, paintTwice, nudge, placeBombAt });
} else {
  state.screen = 'title';
  requestAnimationFrame(frame);
}
