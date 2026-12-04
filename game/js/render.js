// render.js — every pixel of the Veil: layered starfield, nebulae, shaded planets,
// the Layang herself, and the minimap. All drawing is procedural; no images.

'use strict';

const STARS = buildStars();
const NEBULAE = buildNebulae();

function makePlanetDetail(planet) {
  const rng = mulberry32(planet.name.length * 977 + 13);
  const detail = { bands: [], spots: [] };
  const n = planet.feature === 'clouds' ? 7 : 5;
  for (let i = 0; i < n; i++) {
    detail.bands.push({
      y: (rng() - 0.5) * 1.5,
      h: 0.08 + rng() * 0.16,
      color: planet.bands[i % planet.bands.length],
      alpha: 0.35 + rng() * 0.4,
    });
  }
  if (planet.feature === 'craters') {
    for (let i = 0; i < 9; i++) {
      detail.spots.push({
        x: (rng() - 0.5) * 1.3,
        y: (rng() - 0.5) * 1.3,
        r: 0.06 + rng() * 0.12,
      });
    }
  }
  return detail;
}
const PLANET_DETAIL = {};
for (const p of PLANETS) PLANET_DETAIL[p.id] = makePlanetDetail(p);

function worldToScreen(cam, x, y, w, h) {
  return { x: x - cam.x + w / 2, y: y - cam.y + h / 2 };
}

function drawBackground(ctx, cam, w, h, t) {
  // Deep space gradient.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050914');
  bg.addColorStop(0.55, '#0a1030');
  bg.addColorStop(1, '#04060f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Nebula clouds, fixed in world space, drawn as soft radial glows.
  for (const n of NEBULAE) {
    const s = worldToScreen(cam, n.x, n.y, w, h);
    if (s.x < -n.r || s.x > w + n.r || s.y < -n.r || s.y > h + n.r) continue;
    const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, n.r);
    g.addColorStop(0, n.colors[0]);
    g.addColorStop(1, n.colors[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(s.x, s.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Three parallax star layers; stars wrap across the screen.
  const factors = [0.12, 0.3, 0.55];
  for (let l = 0; l < 3; l++) {
    for (const s of STARS[l]) {
      const px = (((s.x * w - cam.x * factors[l]) % w) + w) % w;
      const py = (((s.y * h - cam.y * factors[l]) % h) + h) % h;
      const twinkle = 0.65 + 0.35 * Math.sin(t * 1.4 + s.tw);
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = s.warm ? '#ffd9a0' : '#dfe8ff';
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, cam, w, h, t, labels) {
  const s = worldToScreen(cam, STAR.x, STAR.y, w, h);
  const pulse = 1 + 0.03 * Math.sin(t * 0.8);
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, STAR.r * 3.4 * pulse);
  glow.addColorStop(0, 'rgba(255,240,190,0.95)');
  glow.addColorStop(0.25, 'rgba(255,190,90,0.55)');
  glow.addColorStop(0.6, 'rgba(255,120,40,0.16)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, STAR.r * 3.4 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(s.x - 18, s.y - 18, 4, s.x, s.y, STAR.r);
  core.addColorStop(0, '#fff8dc');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(s.x, s.y, STAR.r, 0, Math.PI * 2);
  ctx.fill();
  if (!labels) return;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '600 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SEMBURAT', s.x, s.y + STAR.r + 24);
}

function drawPlanet(ctx, cam, w, h, planet, surveyed, t, labels) {
  const s = worldToScreen(cam, planet.x, planet.y, w, h);
  const r = planet.r;
  if (s.x < -r * 2 || s.x > w + r * 2 || s.y < -r * 2 || s.y > h + r * 2) return;

  // Ring first (behind the globe).
  if (planet.ring) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(200,225,255,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(200,225,255,0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.48, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.restore();
  }

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(s.x, s.y, r * 0.85, s.x, s.y, r * 1.45);
  halo.addColorStop(0, planet.atmo);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Globe with day-side shading (light from the sun at world origin).
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.clip();
  const base = ctx.createRadialGradient(s.x - r * 0.45, s.y - r * 0.45, r * 0.1, s.x, s.y, r * 1.15);
  base.addColorStop(0, planet.light);
  base.addColorStop(0.45, planet.base);
  base.addColorStop(1, planet.dark);
  ctx.fillStyle = base;
  ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);

  // Surface bands and features.
  const detail = PLANET_DETAIL[planet.id];
  const drift = Math.sin(t * 0.05 + planet.x) * 0.06;
  for (const b of detail.bands) {
    ctx.globalAlpha = b.alpha;
    ctx.fillStyle = b.color;
    ctx.fillRect(s.x - r, s.y + (b.y + drift) * r - (b.h * r) / 2, r * 2, b.h * r);
  }
  ctx.globalAlpha = 1;
  for (const c of detail.spots) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(s.x + c.x * r, s.y + c.y * r, c.r * r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(s.x + c.x * r - c.r * r * 0.3, s.y + c.y * r - c.r * r * 0.3, c.r * r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (planet.feature === 'clouds') {
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 4; i++) {
      const cy = s.y + (detail.bands[i].y * 0.8) * r;
      ctx.beginPath();
      ctx.ellipse(s.x + Math.sin(t * 0.1 + i * 2.1) * r * 0.3, cy, r * 0.55, r * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Night side shadow, away from the sun.
  const toSun = Math.atan2(-planet.y, -planet.x);
  const sh = ctx.createLinearGradient(
    s.x + Math.cos(toSun) * r, s.y + Math.sin(toSun) * r,
    s.x - Math.cos(toSun) * r, s.y - Math.sin(toSun) * r);
  sh.addColorStop(0, 'rgba(0,0,10,0)');
  sh.addColorStop(1, 'rgba(0,0,10,0.55)');
  ctx.fillStyle = sh;
  ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
  ctx.restore();

  // Surveyed checkmark ring.
  if (surveyed) {
    ctx.strokeStyle = 'rgba(125,240,200,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Label.
  if (!labels) return;
  ctx.fillStyle = surveyed ? '#7df0c8' : '#dfe8ff';
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(planet.name.toUpperCase(), s.x, s.y + r + 22);
  ctx.fillStyle = '#8fa3d4';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText(surveyed ? '✓ SURVEYED' : 'UNSURVEYED', s.x, s.y + r + 40);
}

function drawStation(ctx, cam, w, h, t, labels) {
  const s = worldToScreen(cam, STATION.x, STATION.y, w, h);
  const r = STATION.r;
  // Docking beacon pulse.
  const pulse = 0.5 + 0.5 * Math.sin(t * 2);
  ctx.strokeStyle = `rgba(125,240,200,${0.25 + 0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r + 14 + pulse * 8, 0, Math.PI * 2);
  ctx.stroke();
  // Spinning ring station.
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(t * 0.25);
  ctx.strokeStyle = '#c8d6f5';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8fa3d4';
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Hub + spokes.
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c4a7a';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
  ctx.fill();
  if (!labels) return;
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HALIMUN STATION', s.x, s.y + r + 26);
  ctx.fillStyle = '#8fa3d4';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('DOCK · REFUEL · REPAIR', s.x, s.y + r + 44);
}

function drawAsteroids(ctx, cam, w, h, rocks, t, labels) {
  for (const rock of rocks) {
    const s = worldToScreen(cam, rock.x, rock.y, w, h);
    if (s.x < -60 || s.x > w + 60 || s.y < -60 || s.y > h + 60) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(rock.rot + t * rock.spin);
    const g = ctx.createRadialGradient(-rock.r * 0.3, -rock.r * 0.3, 2, 0, 0, rock.r * 1.2);
    g.addColorStop(0, rock.mined ? '#5a5148' : '#a89a86');
    g.addColorStop(1, rock.mined ? '#2e2a26' : '#4d443a');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rr = rock.r * (0.78 + 0.22 * Math.sin(i * 2.7 + rock.rot));
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    if (!rock.mined) {
      ctx.fillStyle = 'rgba(255,220,140,0.5)';
      ctx.beginPath();
      ctx.arc(-rock.r * 0.25, -rock.r * 0.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Belt label.
  if (!labels) return;
  const c = worldToScreen(cam, ASTEROID_FIELD.cx, ASTEROID_FIELD.cy - ASTEROID_FIELD.ry - 30, w, h);
  ctx.fillStyle = '#8fa3d4';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— RINJANI BELT · MINE FERRUM WITH E —', c.x, c.y);
}

function drawAnomaly(ctx, cam, w, h, revealed, t, labels) {
  if (!revealed) return;
  const s = worldToScreen(cam, ANOMALY.x, ANOMALY.y, w, h);
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 90 + pulse * 30);
  glow.addColorStop(0, `rgba(190,120,255,${0.5 + 0.3 * pulse})`);
  glow.addColorStop(1, 'rgba(120,40,200,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9a0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(s.x, s.y, ANOMALY.r + 8 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e9ccff';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
  ctx.fill();
  if (!labels) return;
  ctx.fillStyle = '#e9ccff';
  ctx.font = '700 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SENJA SIGNAL', s.x, s.y + ANOMALY.r + 30);
  ctx.fillStyle = '#c9a0e8';
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('ANOMALY · SCAN WITH E', s.x, s.y + ANOMALY.r + 48);
}

function drawShip(ctx, cam, w, h, ship, t) {
  const s = worldToScreen(cam, ship.x, ship.y, w, h);
  // Engine trail.
  for (const p of ship.trail) {
    const ps = worldToScreen(cam, p.x, p.y, w, h);
    ctx.globalAlpha = Math.max(0, p.life * 1.6);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.arc(ps.x, ps.y, 3.5 * p.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle);
  if (ship.invulnerable > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.35;

  // Engine flame.
  if (ship.thrusting) {
    const fl = 16 + Math.random() * 10;
    const fg = ctx.createLinearGradient(-14, 0, -14 - fl, 0);
    fg.addColorStop(0, 'rgba(255,220,120,0.95)');
    fg.addColorStop(0.5, 'rgba(255,140,50,0.7)');
    fg.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-13, -5);
    ctx.lineTo(-14 - fl, 0);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a swept survey dart with gold trim.
  ctx.fillStyle = '#dfe6f5';
  ctx.strokeStyle = '#2c3a5e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-8, -13);
  ctx.lineTo(-16, -7);
  ctx.lineTo(-12, 0);
  ctx.lineTo(-16, 7);
  ctx.lineTo(-8, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold spine + cockpit.
  ctx.strokeStyle = '#e8b64c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-10, 0);
  ctx.stroke();
  ctx.fillStyle = '#7fd0f0';
  ctx.beginPath();
  ctx.ellipse(8, 0, 6.5, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c3a5e';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Wing lights.
  const blink = Math.floor(t * 2) % 2 === 0;
  ctx.fillStyle = blink ? '#ff5a5a' : '#7a2020';
  ctx.beginPath();
  ctx.arc(-8, -13, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = blink ? '#7df0c8' : '#1d5c46';
  ctx.beginPath();
  ctx.arc(-8, 13, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Autopilot target marker.
  if (ship.target) {
    const ts = worldToScreen(cam, ship.target.x, ship.target.y, w, h);
    ctx.strokeStyle = 'rgba(255,233,168,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ts.x, ts.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ts.x - 18, ts.y);
    ctx.lineTo(ts.x - 6, ts.y);
    ctx.moveTo(ts.x + 6, ts.y);
    ctx.lineTo(ts.x + 18, ts.y);
    ctx.moveTo(ts.x, ts.y - 18);
    ctx.lineTo(ts.x, ts.y - 6);
    ctx.moveTo(ts.x, ts.y + 6);
    ctx.lineTo(ts.x, ts.y + 18);
    ctx.stroke();
  }
}

function drawScanRing(ctx, cam, w, h, scan) {
  if (!scan) return;
  const s = worldToScreen(cam, scan.x, scan.y, w, h);
  const p = scan.progress;
  ctx.strokeStyle = 'rgba(125,240,200,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, scan.r + 18, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(125,240,200,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(s.x, s.y, scan.r + 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#7df0c8';
  ctx.font = '700 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SCANNING ${scan.label} — ${Math.round(p * 100)}%`, s.x, s.y - scan.r - 28);
}

function drawParticles(ctx, cam, w, h, particles) {
  for (const p of particles) {
    const s = worldToScreen(cam, p.x, p.y, w, h);
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEdgeIndicators(ctx, cam, w, h, ship, surveyed, anomalyRevealed) {
  const targets = [];
  for (const p of PLANETS) {
    if (!surveyed.has(p.id)) targets.push({ x: p.x, y: p.y, label: p.name, color: '#dfe8ff' });
  }
  if (anomalyRevealed) targets.push({ x: ANOMALY.x, y: ANOMALY.y, label: 'SENJA', color: '#d9a0ff' });
  targets.push({ x: STATION.x, y: STATION.y, label: 'HALIMUN', color: '#7df0c8' });
  const placed = [];
  for (const tg of targets) {
    const s = worldToScreen(cam, tg.x, tg.y, w, h);
    if (s.x > 30 && s.x < w - 30 && s.y > 30 && s.y < h - 30) continue;
    // Keep indicators out of the HUD zones: top-left title block, the right
    // resource/log panels, the bottom hint bar and the minimap corner.
    let cx = Math.max(46, Math.min(w - 300, s.x));
    let cy = Math.max(116, Math.min(h - 150, s.y));
    // Stagger indicators that would land on top of each other.
    while (placed.some((p) => Math.abs(p.x - cx) < 60 && Math.abs(p.y - cy) < 26)) cy += 28;
    placed.push({ x: cx, y: cy });
    const ang = Math.atan2(s.y - cy, s.x - cx);
    const dist = Math.round(Math.hypot(tg.x - ship.x, tg.y - ship.y));
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = tg.color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = tg.color;
    ctx.font = '600 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${tg.label} ${dist}`, cx, cy + 26);
  }
}

function drawMinimap(ctx, cam, w, h, ship, surveyed, anomalyRevealed) {
  const mw = 190, mh = 140;
  const mx = w - mw - 16, my = h - mh - 16;
  const sx = mw / WORLD.width, sy = mh / WORLD.height;
  const px = (wx) => mx + (wx + WORLD.width / 2) * sx;
  const py = (wy) => my + (wy + WORLD.height / 2) * sy;

  ctx.fillStyle = 'rgba(6,12,30,0.66)';
  ctx.strokeStyle = 'rgba(140,170,255,0.4)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(mx, my, mw, mh);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(px(STAR.x), py(STAR.y), 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7df0c8';
  ctx.fillRect(px(STATION.x) - 3, py(STATION.y) - 3, 6, 6);
  for (const p of PLANETS) {
    ctx.fillStyle = surveyed.has(p.id) ? '#7df0c8' : p.base;
    ctx.beginPath();
    ctx.arc(px(p.x), py(p.y), surveyed.has(p.id) ? 3.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (anomalyRevealed) {
    ctx.fillStyle = '#d9a0ff';
    ctx.beginPath();
    ctx.arc(px(ANOMALY.x), py(ANOMALY.y), 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Viewport rectangle.
  ctx.strokeStyle = 'rgba(223,232,255,0.5)';
  ctx.strokeRect(px(cam.x - w / 2), py(cam.y - h / 2), w * sx, h * sy);
  // The Layang.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px(ship.x), py(ship.y), 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fa3d4';
  ctx.font = '10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART · SEMBURAT VEIL', mx + 4, my + 12);
}

function renderWorld(ctx, game, w, h, t) {
  const cam = game.camera;
  // Canvas labels and the minimap belong to active play only: the title and
  // end screens carry their own DOM text and must not fight the canvas.
  const labels = game.state === 'playing';
  drawBackground(ctx, cam, w, h, t);
  drawSun(ctx, cam, w, h, t, labels);
  drawAsteroids(ctx, cam, w, h, game.rocks, t, labels);
  for (const p of PLANETS) drawPlanet(ctx, cam, w, h, p, game.surveyed.has(p.id), t, labels);
  drawStation(ctx, cam, w, h, t, labels);
  drawAnomaly(ctx, cam, w, h, game.anomalyRevealed, t, labels);
  drawParticles(ctx, cam, w, h, game.particles);
  drawShip(ctx, cam, w, h, game.ship, t);
  drawScanRing(ctx, cam, w, h, game.scan);
  if (game.state === 'playing') drawEdgeIndicators(ctx, cam, w, h, game.ship, game.surveyed, game.anomalyRevealed);
  if (game.state === 'playing') drawMinimap(ctx, cam, w, h, game.ship, game.surveyed, game.anomalyRevealed);
}
