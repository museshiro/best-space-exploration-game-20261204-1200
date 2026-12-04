// ship.js — the survey ship SSV Layang: thrust, drift, fuel, hull, autopilot.

'use strict';

const SHIP_START = { x: -300, y: 330, angle: -Math.PI / 2 };

function createShip() {
  return {
    x: SHIP_START.x,
    y: SHIP_START.y,
    vx: 0,
    vy: 0,
    angle: SHIP_START.angle, // nose direction, radians
    fuel: 100,
    hull: 100,
    thrusting: false,
    invulnerable: 0, // seconds of post-hit grace
    target: null, // {x, y} autopilot destination set by mouse click
    trail: [], // engine trail particles {x, y, life}
  };
}

const THRUST_ACCEL = 340; // world units / s^2
const MAX_SPEED = 420;
const DRAG = 0.55; // per second, gentle drift
const FUEL_BURN = 5.5; // per second of thrust
const AUTO_BURN = 3.5;

function shipDistanceTo(ship, x, y) {
  return Math.hypot(x - ship.x, y - ship.y);
}

// Manual thrust in screen directions (WASD / arrows), plus autopilot toward target.
function updateShip(ship, input, dt) {
  let ax = 0, ay = 0;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;

  if (ax !== 0 || ay !== 0) {
    ship.target = null; // manual input cancels autopilot
    const len = Math.hypot(ax, ay);
    ax /= len; ay /= len;
    if (ship.fuel > 0) {
      ship.vx += ax * THRUST_ACCEL * dt;
      ship.vy += ay * THRUST_ACCEL * dt;
      ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
      ship.thrusting = true;
      ship.angle = Math.atan2(ay, ax);
    } else {
      ship.thrusting = false;
    }
  } else if (ship.target) {
    const dx = ship.target.x - ship.x;
    const dy = ship.target.y - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24) {
      ship.target = null;
      ship.thrusting = false;
    } else if (ship.fuel > 0) {
      const want = Math.min(MAX_SPEED * 0.85, dist * 1.4);
      const tx = (dx / dist) * want;
      const ty = (dy / dist) * want;
      ship.vx += (tx - ship.vx) * Math.min(1, 2.2 * dt);
      ship.vy += (ty - ship.vy) * Math.min(1, 2.2 * dt);
      ship.fuel = Math.max(0, ship.fuel - AUTO_BURN * dt);
      ship.thrusting = true;
      ship.angle = Math.atan2(dy, dx);
    } else {
      ship.target = null;
      ship.thrusting = false;
    }
  } else {
    ship.thrusting = false;
  }

  // Drag and speed cap: the drift you can see.
  const damp = Math.exp(-DRAG * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > MAX_SPEED) {
    ship.vx = (ship.vx / speed) * MAX_SPEED;
    ship.vy = (ship.vy / speed) * MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The Veil has edges: bounce softly back in.
  const m = 90;
  if (ship.x < -WORLD.width / 2 - m) { ship.x = -WORLD.width / 2 - m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width / 2 + m) { ship.x = WORLD.width / 2 + m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < -WORLD.height / 2 - m) { ship.y = -WORLD.height / 2 - m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height / 2 + m) { ship.y = WORLD.height / 2 + m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // Engine trail.
  if (ship.thrusting) {
    const bx = ship.x - Math.cos(ship.angle) * 20;
    const by = ship.y - Math.sin(ship.angle) * 20;
    ship.trail.push({ x: bx, y: by, life: 0.5 });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    ship.trail[i].life -= dt;
    if (ship.trail[i].life <= 0) ship.trail.splice(i, 1);
  }
}
