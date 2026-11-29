// Renderer: everything the player sees, painted on one canvas.
// Materials with texture and weight, stress heat on joints, dust and
// debris particles, the toolbar and HUD. One file, one job: drawing.
import { FIELD, PARTS, PART_ORDER, COURSES } from './config.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const particles = [];
  let time = 0;

  function burst(x, y, n, color, speed = 3) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.5 + Math.random()) * speed;
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 30 + Math.random() * 30, color, size: 2 + Math.random() * 4 });
    }
  }

  // One sky per course, so the three levels do not read as one backdrop.
  const SKIES = {
    jurang: { top: '#7ec8f7', mid: '#bfe6fb', low: '#ffe9b8', hill1: '#8fc97e', hill2: '#6db35f' },
    menara: { top: '#ff9a76', mid: '#ffc46b', low: '#ffe3b3', hill1: '#d99a5b', hill2: '#b57a42' },
    bukit: { top: '#5ec8c0', mid: '#a8e6d5', low: '#fff0b8', hill1: '#7cc47a', hill2: '#57a854' },
  };

  function sky(courseId) {
    const p = SKIES[courseId] || SKIES.jurang;
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, p.top); g.addColorStop(0.55, p.mid); g.addColorStop(1, p.low);
    ctx.fillStyle = g; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#fff';
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 317 + time * 6) % 1400) - 60;
      const cy = 60 + i * 28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40, cy + 6, 50, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Distant hills, two layers of parallax green.
    ctx.fillStyle = p.hill1;
    ctx.beginPath(); ctx.moveTo(0, 560);
    for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, 540 + Math.sin(x * 0.006 + 2) * 26);
    ctx.lineTo(FIELD.width, FIELD.height); ctx.lineTo(0, FIELD.height); ctx.fill();
    ctx.fillStyle = p.hill2;
    ctx.beginPath(); ctx.moveTo(0, 610);
    for (let x = 0; x <= FIELD.width; x += 80) ctx.lineTo(x, 596 + Math.sin(x * 0.009) * 18);
    ctx.lineTo(FIELD.width, FIELD.height); ctx.lineTo(0, FIELD.height); ctx.fill();
  }

  function ground(gap, hill) {
    ctx.fillStyle = '#7a5230';
    if (gap) {
      ctx.fillRect(0, FIELD.groundY, gap.x0, FIELD.height - FIELD.groundY);
      ctx.fillRect(gap.x1, FIELD.groundY, FIELD.width - gap.x1, FIELD.height - FIELD.groundY);
      // The drop: dark chasm with warning stripes on both lips.
      ctx.fillStyle = '#1d2733';
      ctx.fillRect(gap.x0, FIELD.groundY, gap.x1 - gap.x0, FIELD.height - FIELD.groundY);
      ctx.fillStyle = '#f5c518';
      for (let x = gap.x0 - 24; x < gap.x0; x += 12) ctx.fillRect(x, FIELD.groundY - 8, 6, 8);
      for (let x = gap.x1; x < gap.x1 + 24; x += 12) ctx.fillRect(x, FIELD.groundY - 8, 6, 8);
    } else {
      ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    }
    ctx.fillStyle = '#5da24a';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 10);
    if (hill) {
      // The ramp itself, drawn to match the physics slab exactly.
      ctx.fillStyle = '#8a6b46';
      ctx.beginPath();
      ctx.moveTo(120, FIELD.groundY); ctx.lineTo(1280, 380);
      ctx.lineTo(1280, FIELD.height); ctx.lineTo(120, FIELD.height); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5da24a'; ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(120, FIELD.groundY); ctx.lineTo(1280, 380); ctx.stroke();
    }
  }

  function drawPart(p, showStress) {
    const b = p.body;
    const def = p.def;
    ctx.save();
    ctx.translate(b.position.x, b.position.y);
    ctx.rotate(b.angle);
    const w = def.w, h = def.h;
    if (def.id === 'wood') {
      ctx.fillStyle = p.broken ? '#8a6a42' : '#c98f4e';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = 'rgba(138,90,40,.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-w / 2 + 4, -6); ctx.lineTo(w / 2 - 4, -6); ctx.moveTo(-w / 2 + 4, 8); ctx.lineTo(w / 2 - 4, 8); ctx.stroke();
    } else if (def.id === 'steel') {
      ctx.fillStyle = p.broken ? '#5c6672' : '#8b98a5';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#4a545e'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#39424c';
      for (const [rx, ry] of [[-12, -12], [12, -12], [-12, 12], [12, 12]]) { ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill(); }
    } else if (def.id === 'plank') {
      ctx.fillStyle = p.broken ? '#9a7433' : '#d9a75c';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#8a5a28'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
    } else if (def.id === 'wheel') {
      ctx.fillStyle = '#22262b'; ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8e8e8'; ctx.beginPath(); ctx.arc(0, 0, w / 2 - 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22262b'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w / 2 - 6, 0); ctx.stroke();
    } else if (def.id === 'balloon') {
      ctx.fillStyle = p.broken ? '#b0b8c0' : '#e74c3c';
      ctx.beginPath(); ctx.ellipse(0, -6, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#922b21'; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = '#7f8c8d'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-8, h / 2 - 8); ctx.lineTo(0, h / 2 + 8); ctx.lineTo(8, h / 2 - 8); ctx.stroke();
      ctx.fillStyle = '#7f8c8d'; ctx.fillRect(-7, h / 2 + 6, 14, 8);
    } else if (def.id === 'rocket') {
      ctx.fillStyle = '#dfe6e9'; ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#e74c3c';
      ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.lineTo(0, -h / 2 - 12); ctx.lineTo(w / 2, -h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f39c12'; ctx.fillRect(-w / 2, h / 2 - 8, w, 8);
      if (p.fuel > 0) {
        ctx.fillStyle = '#f39c12';
        ctx.beginPath(); ctx.moveTo(-8, h / 2 + 8); ctx.lineTo(0, h / 2 + 22 + Math.random() * 10); ctx.lineTo(8, h / 2 + 8); ctx.closePath(); ctx.fill();
      }
    } else if (def.id === 'bomb') {
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(0, 0, w / 2 - 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f5c518'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#f5c518'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      ctx.fillStyle = '#f5c518'; ctx.beginPath(); ctx.arc(0, -h / 2 + 2, 3, 0, Math.PI * 2); ctx.fill();
    } else if (def.id === 'anchor') {
      ctx.fillStyle = '#f5c518';
      ctx.beginPath(); ctx.moveTo(0, -h / 2); ctx.lineTo(w / 2, h / 2); ctx.lineTo(-w / 2, h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(0, 2, 4, 0, Math.PI * 2); ctx.fill();
    } else if (def.id === 'brick') {
      ctx.fillStyle = p.broken ? '#a33c2e' : '#c0392b';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#7b241c'; ctx.lineWidth = 2; ctx.strokeRect(-w / 2, -h / 2, w, h);
    }
    if (p.hp < p.def.hp && p.def.hp < 90) {
      ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-w / 4, -h / 4); ctx.lineTo(0, 0); ctx.lineTo(w / 4, -h / 6); ctx.stroke();
    }
    ctx.restore();
  }

  function drawJoints(joints, showStress, buildMode) {
    for (const j of joints) {
      const a = j.a.body.position, b = j.b.body.position;
      if (buildMode) {
        // Build mode: joints read as bright bolts, so the machine's
        // skeleton is visible before it ever moves.
        ctx.strokeStyle = '#f5c518'; ctx.lineWidth = 4;
      } else if (showStress) {
        const s = Math.min(1, j.strain / 0.6);
        ctx.strokeStyle = s < 0.4 ? `rgba(46,204,113,${0.5 + s})` : s < 0.75 ? '#f39c12' : '#e74c3c';
        ctx.lineWidth = 2 + s * 4;
      } else {
        ctx.strokeStyle = 'rgba(40,40,40,.75)'; ctx.lineWidth = 3;
      }
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, Math.PI * 2); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFlag(x, label, baseY = FIELD.groundY) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -90); ctx.stroke();
    ctx.fillStyle = '#27ae60';
    ctx.beginPath(); ctx.moveTo(0, -90); ctx.lineTo(46, -78); ctx.lineTo(0, -64); ctx.closePath(); ctx.fill();
    // Label above the pole top, never behind the bottom toolbar.
    ctx.fillStyle = '#2c3e50'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 20;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    ctx.fillRect(-w / 2, -116, w, 22);
    ctx.fillStyle = '#2c3e50';
    ctx.fillText(label, 0, -101);
    ctx.restore();
  }

  function drawStar(x, y) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(time / 20) * 0.2);
    ctx.fillStyle = '#f5c518'; ctx.strokeStyle = '#b7950b'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 18 : 8;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  function drawParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 1;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life / 30);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function toolbar(selected, spent, budget, mode) {
    const y = FIELD.height - 64;
    ctx.fillStyle = 'rgba(20,28,38,.92)';
    ctx.fillRect(0, y, FIELD.width, 64);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(mode === 'build' ? 'BANGUN  •  klik pasang, seret sambung, klik-kanan lepas' : 'JALAN  •  ← → gas, SPASI roket, B bom, H tegangan', 16, y + 14);
    let x = 16;
    for (const id of PART_ORDER) {
      const def = PARTS[id];
      const w = 96;
      const hot = selected === id;
      ctx.fillStyle = hot ? '#f5c518' : '#334155';
      ctx.fillRect(x, y + 26, w - 6, 30);
      ctx.fillStyle = hot ? '#1a1a1a' : '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`${def.key} ${def.label}`, x + 8, y + 41);
      ctx.fillStyle = hot ? '#1a1a1a' : '#f5c518';
      ctx.font = '11px sans-serif';
      ctx.fillText(`$${def.cost}`, x + w - 30, y + 41);
      x += w;
    }
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(`BUDGET $${budget - spent} / $${budget}`, FIELD.width - 16, y + 14);
    ctx.textAlign = 'left';
  }

  function topbar(course, progress, score, screen) {
    ctx.fillStyle = 'rgba(20,28,38,.85)';
    ctx.fillRect(0, 0, FIELD.width, 44);
    ctx.fillStyle = '#f5c518'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('MESIN LIAR', 16, 23);
    ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif';
    ctx.fillText(`${course.name} — ${course.sub}`, 150, 23);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`SKOR ${score}`, FIELD.width - 16, 15);
    ctx.fillStyle = '#27ae60'; ctx.fillRect(FIELD.width - 216, 26, 200 * Math.max(0, Math.min(1, progress)), 8);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.strokeRect(FIELD.width - 216, 26, 200, 8);
    ctx.textAlign = 'left';
  }

  function draw(state) {
    time += 1;
    ctx.save();
    if (state.shake > 0.3) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    sky(state.course.id);
    ground(state.course.gap, state.course.hill);
    if (state.screen === 'build') {
      // Faint snap grid, so build mode reads as a workshop, not empty sky.
      ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= FIELD.width; x += 40) { ctx.moveTo(x, 44); ctx.lineTo(x, FIELD.groundY); }
      for (let y = 44; y <= FIELD.groundY; y += 40) { ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); }
      ctx.stroke();
    }
    if (state.course.goal === 'reach') drawFlag(state.course.goalX, 'FINISH', state.course.hill ? 390 : FIELD.groundY);
    if (state.tower) {
      for (const b of state.tower.bricks) {
        ctx.save(); ctx.translate(b.body.position.x, b.body.position.y); ctx.rotate(b.body.angle);
        ctx.fillStyle = '#c0392b'; ctx.fillRect(-32, -13, 64, 26);
        ctx.strokeStyle = '#7b241c'; ctx.lineWidth = 2; ctx.strokeRect(-32, -13, 64, 26);
        ctx.restore();
      }
      drawStar(state.tower.star.position.x, state.tower.star.position.y);
    }
    if (state.hillBodies) {
      // The ramp is painted by ground() to match its slab; nothing extra here.
    }
    drawJoints(state.joints, state.showStress || state.screen === 'drive', state.screen === 'build');
    for (const p of state.parts) drawPart(p, state.showStress);
    drawParticles();
    ctx.restore();
    topbar(state.course, state.progress, state.score, state.screen);
    if (state.screen === 'build' || state.screen === 'drive') toolbar(state.selected, state.spent, state.budget, state.screen);
    if (state.screen === 'title') {
      ctx.fillStyle = 'rgba(10,16,24,.72)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#f5c518'; ctx.font = 'bold 84px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('MESIN LIAR', FIELD.width / 2, 240);
      ctx.fillStyle = '#fff'; ctx.font = '24px sans-serif';
      ctx.fillText('Rakit mesinmu. Nyalakan. Lihat apa yang runtuh.', FIELD.width / 2, 300);
      ctx.font = '16px sans-serif'; ctx.fillStyle = '#bfe6fb';
      ctx.fillText('Balok, roda, balon, roket, bom — sambungan bisa patah, menara bisa rata.', FIELD.width / 2, 340);
      ctx.fillStyle = '#27ae60'; ctx.fillRect(FIELD.width / 2 - 130, 390, 260, 56);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif';
      ctx.fillText('▶  MULAI BANGUN', FIELD.width / 2, 419);
      ctx.fillStyle = '#fff'; ctx.font = '15px sans-serif';
      ctx.fillText('3 tantangan: JURANG  •  MENARA  •  BUKIT', FIELD.width / 2, 490);
      ctx.textAlign = 'left';
    }
    if (state.screen === 'win') {
      ctx.fillStyle = 'rgba(10,16,24,.66)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#f5c518'; ctx.font = 'bold 64px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(state.winText, FIELD.width / 2, 300);
      ctx.fillStyle = '#fff'; ctx.font = '22px sans-serif';
      ctx.fillText(`Skor ${state.score}   •   Bagian dipakai ${state.usedParts}   •   Enter: lanjut`, FIELD.width / 2, 360);
      ctx.textAlign = 'left';
    }
  }

  return { draw, burst, particles };
}
