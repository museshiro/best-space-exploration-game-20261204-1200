// game.js — the Layang's flight: states, input, scanning, mining, docking,
// the discovery log, the HUD, winning and losing, and the ?shot= presets
// used to stage screenshots.

'use strict';

const canvas = document.getElementById('space');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);
const hud = el('hud');
const logList = el('log-list');
const promptEl = el('hud-prompt');
const bannerEl = el('hud-banner');
const titleScreen = el('title-screen');
const endScreen = el('end-screen');

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function createGame() {
  return {
    state: 'title', // 'title' | 'playing' | 'won' | 'lost'
    ship: createShip(),
    camera: { x: SHIP_START.x, y: SHIP_START.y },
    rocks: buildAsteroids(),
    surveyed: new Set(),
    anomalyRevealed: false,
    anomalyScanned: false,
    resources: { ferrum: 0, helium: 0, bio: 0, relic: 0 },
    log: [],
    particles: [],
    scan: null, // {x, y, r, label, progress, kind, id}
    clock: 0,
    discoveries: 0,
    strandedTimer: 0,
    bannerUntil: 0,
    loseReason: null,
    mineCooldown: 0,
  };
}

let game = createGame();
let lastTime = performance.now();
let timeNow = 0; // seconds since page load, drives animation

// ---------------------------------------------------------------- log & banner

function addLog(text, fresh) {
  game.log.push({ time: fmtClock(game.clock), text });
  if (game.log.length > 40) game.log.shift();
  renderLog(fresh);
}

function renderLog(fresh) {
  const items = game.log.slice(-8);
  logList.innerHTML = items.map((e, i) =>
    `<li class="${fresh && i === items.length - 1 ? 'fresh' : ''}"><span class="log-time">${e.time}</span>${e.text}</li>`
  ).join('');
}

function showBanner(text, sub, seconds) {
  bannerEl.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
  bannerEl.classList.remove('hidden');
  game.bannerUntil = timeNow + (seconds || 2.6);
}

function burst(x, y, color, n) {
  for (let i = 0; i < (n || 14); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 130;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      life: 0.7 + Math.random() * 0.5, max: 1.2,
      size: 1.5 + Math.random() * 2.5, color,
    });
  }
}

function updateParticles(dt) {
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }
}

// ---------------------------------------------------------------- scoring

function totalResources() {
  const r = game.resources;
  return r.ferrum + r.helium + r.bio + r.relic * 5;
}

function computeScore() {
  return game.surveyed.size * 150 + (game.anomalyScanned ? 300 : 0) + totalResources() * 2;
}

// ---------------------------------------------------------------- actions

function nearestPlanetInRange(range) {
  let best = null, bestD = Infinity;
  for (const p of PLANETS) {
    const d = shipDistanceTo(game.ship, p.x, p.y) - p.r;
    if (d < range && d < bestD) { best = p; bestD = d; }
  }
  return best;
}

function nearestRockInRange(range) {
  let best = null, bestD = Infinity;
  for (const rock of game.rocks) {
    if (rock.mined) continue;
    const d = shipDistanceTo(game.ship, rock.x, rock.y) - rock.r;
    if (d < range && d < bestD) { best = rock; bestD = d; }
  }
  return best;
}

function startScan(kind, id, x, y, r, label) {
  game.scan = { kind, id, x, y, r, label, progress: 0 };
}

function completeScan() {
  const scan = game.scan;
  game.scan = null;
  if (!scan) return;
  if (scan.kind === 'planet') {
    const planet = PLANETS.find((p) => p.id === scan.id);
    game.surveyed.add(planet.id);
    game.discoveries++;
    for (const k of ['ferrum', 'helium', 'bio', 'relic']) {
      game.resources[k] += planet.yield[k] || 0;
    }
    addLog(planet.survey, true);
    burst(planet.x, planet.y, '#7df0c8', 22);
    AudioSys.scanDone();
    showBanner(`${planet.name.toUpperCase()} SURVEYED`,
      `+${planet.yield.ferrum || 0} ferrum · +${planet.yield.helium || 0} helium-3 · +${planet.yield.bio || 0} bio · +${planet.yield.relic || 0} relic`, 3);
    if (game.surveyed.size === 3 && !game.anomalyRevealed) {
      game.anomalyRevealed = true;
      addLog(ANOMALY.reveal, true);
      AudioSys.discovery();
      showBanner('ANOMALY DETECTED', 'The Senja Signal — at the chart\'s edge', 3.4);
    }
    checkWin();
  } else if (scan.kind === 'anomaly') {
    game.anomalyScanned = true;
    game.discoveries++;
    game.resources.relic += 2;
    addLog(ANOMALY.found, true);
    burst(ANOMALY.x, ANOMALY.y, '#d9a0ff', 30);
    AudioSys.discovery();
    showBanner('SENJA SIGNAL DECODED', '+2 relics · the beacon answers at last', 3);
    checkWin();
  }
}

function checkWin() {
  if (game.surveyed.size === PLANETS.length && game.anomalyScanned) {
    endGame(true, null);
  }
}

function mineRock(rock) {
  rock.mined = true;
  game.resources.ferrum += 9;
  addLog('Ferrum ore cracked out of a Rinjani asteroid. +9 ferrum.', false);
  burst(rock.x, rock.y, '#ffb347', 16);
  AudioSys.mine();
}

function dockStation() {
  const ship = game.ship;
  const wasLow = ship.fuel < 40 || ship.hull < 60;
  ship.fuel = 100;
  ship.hull = 100;
  ship.vx *= 0.2;
  ship.vy *= 0.2;
  game.strandedTimer = 0;
  if (wasLow) {
    addLog('Docked at Halimun Station — tanks full, hull patched.', false);
    AudioSys.dock();
    showBanner('DOCKED AT HALIMUN', 'Fuel 100 · Hull 100', 2.4);
  }
}

function pressAction() {
  if (game.state !== 'playing' || game.scan) return;
  const ship = game.ship;
  // Station first: docking is free and safe.
  if (shipDistanceTo(ship, STATION.x, STATION.y) < STATION.r + 150) {
    dockStation();
    return;
  }
  const planet = nearestPlanetInRange(150);
  if (planet) {
    if (game.surveyed.has(planet.id)) {
      // Re-mine a surveyed world for a smaller yield.
      if (game.mineCooldown <= 0) {
        game.mineCooldown = 1;
        const y = planet.yield;
        const gain = Math.max(4, Math.round(((y.ferrum + y.helium + y.bio) || 8) / 3));
        if (y.ferrum) game.resources.ferrum += gain;
        else if (y.helium) game.resources.helium += gain;
        else game.resources.bio += gain;
        addLog(planet.mine + ` +${gain}.`, false);
        burst(ship.x, ship.y, '#7df0c8', 10);
        AudioSys.mine();
      }
    } else {
      startScan('planet', planet.id, planet.x, planet.y, planet.r, planet.name);
      AudioSys.scanTick();
    }
    return;
  }
  if (game.anomalyRevealed && !game.anomalyScanned &&
      shipDistanceTo(ship, ANOMALY.x, ANOMALY.y) < ANOMALY.r + 190) {
    startScan('anomaly', 'senja', ANOMALY.x, ANOMALY.y, ANOMALY.r, 'Senja Signal');
    AudioSys.scanTick();
    return;
  }
  const rock = nearestRockInRange(90);
  if (rock) {
    mineRock(rock);
  }
}

function endGame(won, reason) {
  game.state = won ? 'won' : 'lost';
  game.loseReason = reason;
  game.scan = null;
  AudioSys.stopThrust();
  if (won) AudioSys.win(); else AudioSys.lose();
  hud.classList.add('hidden');
  titleScreen.classList.add('hidden'); // end screen owns the stage alone
  const r = game.resources;
  const stats = `WORLDS SURVEYED <b>${game.surveyed.size} / ${PLANETS.length}</b> &nbsp;•&nbsp; ` +
    `DISCOVERIES <b>${game.discoveries}</b><br>` +
    `FERRUM <b>${r.ferrum}</b> · HELIUM-3 <b>${r.helium}</b> · BIO <b>${r.bio}</b> · RELICS <b>${r.relic}</b><br>` +
    `MISSION TIME <b>${fmtClock(game.clock)}</b> &nbsp;•&nbsp; FINAL SCORE <b>${computeScore()}</b>`;
  endScreen.classList.remove('hidden');
  endScreen.classList.toggle('lost', !won);
  if (won) {
    el('end-kicker').textContent = 'MISSION COMPLETE';
    el('end-title').textContent = MISSION.winTitle;
    el('end-story').textContent = MISSION.winStory;
  } else if (reason === 'fuel') {
    el('end-kicker').textContent = 'MISSION FAILED';
    el('end-title').textContent = MISSION.loseFuel;
    el('end-story').textContent = MISSION.loseFuelStory;
  } else {
    el('end-kicker').textContent = 'MISSION FAILED';
    el('end-title').textContent = MISSION.loseHull;
    el('end-story').textContent = MISSION.loseHullStory;
  }
  el('end-stats').innerHTML = stats;
}

function launch() {
  if (game.state !== 'title') return;
  game.state = 'playing';
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  addLog('Layang departs Halimun Station. The Veil opens ahead.', true);
  addLog('Objective: survey all five worlds, then find the Senja Signal.', false);
  AudioSys.ensure();
  AudioSys.discovery();
}

function restart() {
  game = createGame();
  applyShotPreset();
  titleScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  if (game.state === 'playing') {
    hud.classList.remove('hidden');
  } else {
    hud.classList.add('hidden');
    titleScreen.classList.remove('hidden');
  }
  renderLog(false);
}

// ---------------------------------------------------------------- input

const input = { left: false, right: false, up: false, down: false };

function setKey(code, down) {
  if (code === 'KeyA' || code === 'ArrowLeft') input.left = down;
  if (code === 'KeyD' || code === 'ArrowRight') input.right = down;
  if (code === 'KeyW' || code === 'ArrowUp') input.up = down;
  if (code === 'KeyS' || code === 'ArrowDown') input.down = down;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  AudioSys.ensure();
  if (e.repeat) { setKey(e.code, true); return; }
  setKey(e.code, true);
  if (e.code === 'Enter') launch();
  if (e.code === 'KeyE' || e.code === 'Space') pressAction();
  if (e.code === 'KeyM') AudioSys.toggleMute();
  if (e.code === 'KeyR') restart();
});

window.addEventListener('keyup', (e) => setKey(e.code, false));

canvas.addEventListener('pointerdown', (e) => {
  AudioSys.ensure();
  if (game.state === 'title') { launch(); return; }
  if (game.state !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const sx = e.clientX - rect.left;
  const sy = e.clientY - rect.top;
  game.ship.target = {
    x: game.camera.x + sx - canvas.width / 2,
    y: game.camera.y + sy - canvas.height / 2,
  };
  AudioSys.click();
});

// ---------------------------------------------------------------- HUD

function updateHud() {
  el('res-ferrum').textContent = game.resources.ferrum;
  el('res-helium').textContent = game.resources.helium;
  el('res-bio').textContent = game.resources.bio;
  el('res-relic').textContent = game.resources.relic;
  el('num-fuel').textContent = Math.round(game.ship.fuel);
  el('num-hull').textContent = Math.round(game.ship.hull);
  el('bar-fuel').style.width = game.ship.fuel + '%';
  el('bar-hull').style.width = game.ship.hull + '%';
  el('bar-fuel').classList.toggle('low', game.ship.fuel < 25);
  el('bar-hull').classList.toggle('low', game.ship.hull < 25);
  el('mission-count').textContent = `${game.surveyed.size} / ${PLANETS.length}`;
  el('mission-anomaly').textContent = game.anomalyScanned ? 'DECODED' : game.anomalyRevealed ? 'DETECTED' : 'UNDISCOVERED';
  el('clock').textContent = fmtClock(game.clock);
  el('score').textContent = computeScore();
}

function updatePrompt() {
  if (game.state !== 'playing') { promptEl.textContent = ''; return; }
  if (game.scan) { promptEl.textContent = ''; return; }
  const ship = game.ship;
  if (ship.fuel <= 0) {
    promptEl.textContent = `STRANDED IN ${Math.ceil(6 - game.strandedTimer)}s — DRIFT TO HALIMUN STATION`;
    return;
  }
  if (shipDistanceTo(ship, STATION.x, STATION.y) < STATION.r + 150) {
    promptEl.textContent = 'PRESS E — DOCK AT HALIMUN · REFUEL & REPAIR';
    return;
  }
  const planet = nearestPlanetInRange(150);
  if (planet) {
    promptEl.textContent = game.surveyed.has(planet.id)
      ? `PRESS E — MINE ${planet.name.toUpperCase()}`
      : `PRESS E — SCAN ${planet.name.toUpperCase()}`;
    return;
  }
  if (game.anomalyRevealed && !game.anomalyScanned &&
      shipDistanceTo(ship, ANOMALY.x, ANOMALY.y) < ANOMALY.r + 190) {
    promptEl.textContent = 'PRESS E — DECODE THE SENJA SIGNAL';
    return;
  }
  const rock = nearestRockInRange(90);
  if (rock) {
    promptEl.textContent = 'PRESS E — MINE FERRUM FROM THIS ASTEROID';
    return;
  }
  if (ship.fuel < 25) {
    promptEl.textContent = 'FUEL LOW — RETURN TO HALIMUN STATION';
    return;
  }
  promptEl.textContent = '';
}

// ---------------------------------------------------------------- update

function update(dt) {
  timeNow += dt;
  if (game.state === 'title') {
    // Attract mode: the Layang idles by her home berth, nose slowly turning.
    // The camera sits offset so ship and station show at the lower left,
    // clear of the title text.
    game.ship.angle += dt * 0.15;
    game.camera.x += (game.ship.x + 330 - game.camera.x) * Math.min(1, 2 * dt);
    game.camera.y += (game.ship.y - 170 - game.camera.y) * Math.min(1, 2 * dt);
    updateParticles(dt);
    return;
  }
  if (game.state !== 'playing') {
    updateParticles(dt);
    return;
  }

  game.clock += dt;
  if (game.mineCooldown > 0) game.mineCooldown -= dt;

  updateShip(game.ship, input, dt);

  // Camera follows the ship.
  game.camera.x += (game.ship.x - game.camera.x) * Math.min(1, 3.5 * dt);
  game.camera.y += (game.ship.y - game.camera.y) * Math.min(1, 3.5 * dt);

  // Thrust sound follows thrust.
  if (game.ship.thrusting) AudioSys.startThrust(); else AudioSys.stopThrust();

  // Active scan: progress while the ship holds range, cancel when it leaves.
  if (game.scan) {
    const s = game.scan;
    const inRange = s.kind === 'planet'
      ? shipDistanceTo(game.ship, s.x, s.y) - s.r < 150
      : shipDistanceTo(game.ship, s.x, s.y) - s.r < 190;
    if (inRange) {
      s.progress += dt / 2.5;
      if (Math.floor(s.progress * 10) !== Math.floor((s.progress - dt / 2.5) * 10)) AudioSys.scanTick();
      if (s.progress >= 1) completeScan();
    } else {
      game.scan = null;
      addLog('Scan interrupted — hold position inside the orbit ring.', false);
    }
  }

  // Asteroid collisions.
  const ship = game.ship;
  for (const rock of game.rocks) {
    const d = shipDistanceTo(ship, rock.x, rock.y);
    if (d < rock.r + 16 && ship.invulnerable <= 0) {
      ship.hull = Math.max(0, ship.hull - 12);
      ship.invulnerable = 1.5;
      const a = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.vx += Math.cos(a) * 180;
      ship.vy += Math.sin(a) * 180;
      burst(ship.x, ship.y, '#ff8a5a', 14);
      AudioSys.alarm();
      addLog('Hull struck in the Rinjani Belt. −12 hull.', false);
      if (ship.hull <= 0) { endGame(false, 'hull'); return; }
    }
  }

  // The star burns: keep clear.
  const sunD = shipDistanceTo(ship, STAR.x, STAR.y);
  if (sunD < STAR.r + 26) {
    const a = Math.atan2(ship.y - STAR.y, ship.x - STAR.x);
    ship.x = STAR.x + Math.cos(a) * (STAR.r + 26);
    ship.y = STAR.y + Math.sin(a) * (STAR.r + 26);
    if (ship.invulnerable <= 0) {
      ship.hull = Math.max(0, ship.hull - 8);
      ship.invulnerable = 1.5;
      AudioSys.alarm();
      addLog('Too close to Semburat — hull scorched. −8 hull.', false);
      if (ship.hull <= 0) { endGame(false, 'hull'); return; }
    }
  }

  // Stranded: out of fuel, far from the station, the clock runs out.
  if (ship.fuel <= 0 && shipDistanceTo(ship, STATION.x, STATION.y) >= STATION.r + 150) {
    game.strandedTimer += dt;
    if (game.strandedTimer >= 6) { endGame(false, 'fuel'); return; }
  } else {
    game.strandedTimer = 0;
  }

  // Auto-dock when drifting into the berth.
  if (shipDistanceTo(ship, STATION.x, STATION.y) < STATION.r + 40) dockStation();

  updateParticles(dt);
  if (timeNow > game.bannerUntil) bannerEl.classList.add('hidden');
  updateHud();
  updatePrompt();
}

// ---------------------------------------------------------------- ?shot= presets

function applyShotPreset() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || shot === 'start') return; // title screen, attract mode

  if (shot === 'play') {
    game.state = 'playing';
    titleScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    game.ship.x = 980; game.ship.y = 300;
    game.ship.angle = Math.atan2(420 - 300, 1150 - 980);
    game.ship.vx = 40; game.ship.vy = 18;
    game.camera.x = 980; game.camera.y = 300;
    game.resources = { ferrum: 42, helium: 18, bio: 27, relic: 1 };
    game.ship.fuel = 78; game.ship.hull = 96;
    game.surveyed.add('vireo'); game.surveyed.add('tirta');
    game.discoveries = 2;
    game.clock = 7 * 60 + 42;
    game.log = [
      { time: '00:04', text: 'Layang departs Halimun Station. The Veil opens ahead.' },
      { time: '02:11', text: 'Vireo surveyed: rust-red dune seas, ferrum ore veins under every ridge.' },
      { time: '04:38', text: 'Tirta surveyed: one endless ocean — plankton blooms glow at night.' },
      { time: '06:05', text: 'Bio samples netted from Tirta\'s glowing shallows. +12 bio.' },
      { time: '07:42', text: 'Course set for Kala — helium-3 frost waits in the ring shadow.' },
    ];
    renderLog(false);
    updateHud();
    return;
  }

  if (shot === 'land') {
    game.state = 'playing';
    titleScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    game.ship.x = -880; game.ship.y = -520;
    game.ship.angle = Math.atan2(-620 + 520, -1050 + 880);
    game.camera.x = -880; game.camera.y = -520;
    game.resources = { ferrum: 26, helium: 0, bio: 30, relic: 1 };
    game.ship.fuel = 64; game.ship.hull = 88;
    game.surveyed.add('vireo'); game.surveyed.add('tirta');
    game.discoveries = 2;
    game.clock = 11 * 60 + 9;
    game.scan = { kind: 'planet', id: 'kala', x: -1050, y: -620, r: 72, label: 'Kala', progress: 0.62 };
    game.log = [
      { time: '00:04', text: 'Layang departs Halimun Station. The Veil opens ahead.' },
      { time: '02:11', text: 'Vireo surveyed: rust-red dune seas, ferrum ore veins under every ridge.' },
      { time: '04:38', text: 'Tirta surveyed: one endless ocean — plankton blooms glow at night.' },
      { time: '09:51', text: 'Rinjani Belt crossed — hull grazed, ferrum cracked from the rocks.' },
      { time: '11:09', text: 'Kala in range. Ring shadow cold, frost bright — beginning scan.' },
    ];
    renderLog(true);
    updateHud();
    return;
  }

  if (shot === 'win') {
    for (const p of PLANETS) game.surveyed.add(p.id);
    game.anomalyRevealed = true;
    game.anomalyScanned = true;
    game.discoveries = 6;
    game.resources = { ferrum: 96, helium: 74, bio: 88, relic: 4 };
    game.clock = 24 * 60 + 17;
    game.ship.x = 1420; game.ship.y = -860;
    game.ship.angle = Math.atan2(-980 + 860, 1560 - 1420);
    game.camera.x = 1420; game.camera.y = -860;
    game.log = [
      { time: '02:11', text: 'Vireo surveyed: rust-red dune seas, ferrum ore veins under every ridge.' },
      { time: '04:38', text: 'Tirta surveyed: one endless ocean — plankton blooms glow at night.' },
      { time: '09:20', text: 'Kala surveyed: a ringed ice giant — helium-3 frost in the crevasses.' },
      { time: '14:02', text: 'Nusa surveyed: jungle canopy hides a relic — a carved stone that hums.' },
      { time: '18:44', text: 'Ember surveyed: volcanoes bleed lava rivers — rich ore, hotter risk.' },
      { time: '24:17', text: 'Senja Signal decoded: it is a beacon, and it has been calling for 400 years.' },
    ];
    renderLog(false);
    endGame(true, null);
  }
}

applyShotPreset();
if (game.state === 'playing') {
  titleScreen.classList.add('hidden');
  hud.classList.remove('hidden');
}

// ---------------------------------------------------------------- main loop

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
  lastTime = now;
  update(dt);
  renderWorld(ctx, game, canvas.width, canvas.height, timeNow);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
