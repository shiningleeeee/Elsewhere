'use strict';
// Regression tests for physical escape classification, camera framing stability,
// observation transitions, and surviving vs extinct civilization visuals (Cases A-O).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const BRIDGE = path.resolve(__dirname, '..', 'bridge', 'no-fixed-sun');
require(path.join(BRIDGE, 'free.js'));
require(path.join(BRIDGE, 'sky.js'));
require(path.join(BRIDGE, 'epoch.js'));
require(path.join(BRIDGE, 'paint.js'));
require(path.join(BRIDGE, 'surface.js'));
require(path.join(BRIDGE, 'home.js'));
require(path.join(BRIDGE, 'pass.js'));

const P = globalThis.NoFixedSunPhysics;
const E = globalThis.NoFixedSunEpoch;
const G = P.G;
const { sqrt, hypot } = Math;

// Build a controlled 3-star + 1-planet state where stars 0,1 form a bound 1 AU circular binary
// and star 2 is placed at distance `dist` along +X with radial velocity `vr` (AU/day).
function makeScenario({ dist, vr, vt = 0, planetMode = 'bound_star2', planetR = 1.0, planetSpeedScale = 1.0 }) {
  const sim = E.create(0);
  const e = sim.e;
  const s = e.s;
  s.mass = [1.0, 1.0, 1.0];
  s.lum = [1.0, 1.0, 1.0];
  s.radius = [0.00465, 0.00465, 0.00465, 0.0000426];

  const vBin = sqrt(G * 2.0 / 1.0) * 0.5;
  // Place center of mass at origin: binary at -dist/3, star 2 at +2*dist/3
  const xBin = -dist / 3;
  const x2 = 2 * dist / 3;
  const vxBin = -vr / 3, vyBin = -vt / 3;
  const vx2 = 2 * vr / 3, vy2 = 2 * vt / 3;

  s.p = [
    [xBin, -0.5, 0],
    [xBin, 0.5, 0],
    [x2, 0, 0],
    [x2, planetR, 0],
  ];
  const vCircStar2 = sqrt(G * 1.0 / planetR) * planetSpeedScale;
  const vCircBin = sqrt(G * 2.0 / planetR) * planetSpeedScale;
  s.v = [
    [vxBin + vBin, vyBin, 0],
    [vxBin - vBin, vyBin, 0],
    [vx2, vy2, 0],
    [vx2 - vCircStar2, vy2, 0],
  ];

  if (planetMode === 'unbound_near_star2') {
    // Planet passes near star 2 at 2 AU with hyperbolic excess velocity relative to star 2
    const vEsc = sqrt(2 * G * 1.0 / planetR);
    s.p[3] = [x2, planetR, 0];
    s.v[3] = [vx2 + vEsc * 1.6, vy2 + vEsc * 0.5, 0];
  } else if (planetMode === 'bound_binary') {
    // Planet orbits the inner binary {0,1} at planetR
    s.p[3] = [xBin + planetR, 0, 0];
    s.v[3] = [vxBin, vyBin + vCircBin, 0];
  }

  s.t = 0; s.collision = null; s.collisionPair = null; s.rocheStar = -1;
  e.outcome = 'active'; e.cause = ''; e.after = 0; e.clock = 0;
  e.hot = 0; e.cold = 0; e.escapeCandidate = -1; e.escapeHold = 0; e.farHold = 0;
  e.tempC = 15; e.era = '恒纪元'; e.bioState = '浸泡';
  P.step(s, 0);
  // Refresh flux
  s.flux = s.lum.reduce((acc, L, i) => {
    const r = hypot(s.p[3][0] - s.p[i][0], s.p[3][1] - s.p[i][1], s.p[3][2] - s.p[i][2]);
    return acc + L / (r * r);
  }, 0);
  return sim;
}

// Compute initial relative metrics for star 2 vs inner binary {0,1} and planet vs star 2
function initialMetrics(sim) {
  const s = sim.e.s;
  const p = s.p, v = s.v, m = s.mass;
  const mab = m[0] + m[1];
  const cmx = (m[0] * p[0][0] + m[1] * p[1][0]) / mab;
  const cmy = (m[0] * p[0][1] + m[1] * p[1][1]) / mab;
  const cmz = (m[0] * p[0][2] + m[1] * p[1][2]) / mab;
  const cmvx = (m[0] * v[0][0] + m[1] * v[1][0]) / mab;
  const cmvy = (m[0] * v[0][1] + m[1] * v[1][1]) / mab;
  const cmvz = (m[0] * v[0][2] + m[1] * v[1][2]) / mab;
  const rx = p[2][0] - cmx, ry = p[2][1] - cmy, rz = p[2][2] - cmz;
  const rvx = v[2][0] - cmvx, rvy = v[2][1] - cmvy, rvz = v[2][2] - cmvz;
  const dist = hypot(rx, ry, rz);
  const vr = dist > 1e-12 ? (rx * rvx + ry * rvy + rz * rvz) / dist : 0;
  const v2 = rvx * rvx + rvy * rvy + rvz * rvz;
  const relEnergy = 0.5 * v2 - G * (mab + m[2]) / Math.max(dist, 1e-6);
  const px = p[3][0] - p[2][0], py = p[3][1] - p[2][1], pz = p[3][2] - p[2][2];
  const pvx = v[3][0] - v[2][0], pvy = v[3][1] - v[2][1], pvz = v[3][2] - v[2][2];
  const rpk = hypot(px, py, pz);
  const ePK = 0.5 * (pvx * pvx + pvy * pvy + pvz * pvz) - G * m[2] / Math.max(rpk, 1e-6);
  const f3 = arr => '[' + arr.map(n => Number(n.toFixed(4))).join(',') + ']';
  return {
    mass: '[' + m.map(n => Number(n.toFixed(2))).join(',') + ']',
    star2Pos: f3(p[2]), star2Vel: f3(v[2]),
    planetPos: f3(p[3]), planetVel: f3(v[3]),
    distAU: Number(dist.toFixed(3)),
    vrAUd: Number(vr.toFixed(6)),
    relEnergy: Number(relEnergy.toExponential(3)),
    planetBoundToStar2: ePK < 0 && rpk < 5.0,
  };
}

function recordCase(t, id, m0, expected, actual, deceased, cameraTransition) {
  t.diagnostic(JSON.stringify({
    case: id, ...m0, expected, actual, deceased, cameraTransition, pass: expected === actual,
  }));
}

// A. 30 AU, negative energy, inward
test('Case A: 30 AU bound inward-falling star remains active (no false escape)', (t) => {
  const sim = makeScenario({ dist: 30, vr: -0.001 });
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 60; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'active');
  assert.equal(sim.e.cause, '');
  recordCase(t, 'A', m0, 'active', sim.e.outcome, sim.sample().deceased, false);
});

// B. 46 AU, negative energy, inward (exact v1.7.2 counterexample!)
test('Case B: 46 AU bound inward-falling star remains active (fixes v1.7.2 counterexample)', (t) => {
  const sim = makeScenario({ dist: 46, vr: -0.001 });
  const m0 = initialMetrics(sim);
  const relE = 0.5 * (0.001 ** 2) - G * 3.0 / 46.0;
  assert.ok(relE < 0, 'Strictly negative orbital energy: ' + relE);
  for (let i = 0; i < 60; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'active');
  assert.equal(sim.e.cause, '');
  assert.equal(sim.sample().deceased, false);
  recordCase(t, 'B', m0, 'active', sim.e.outcome, sim.sample().deceased, true);
});

// C. 46 AU, negative energy, outward but gravitationally bound
test('Case C: 46 AU outward-moving but gravitationally bound star remains active', (t) => {
  const sim = makeScenario({ dist: 46, vr: +0.001 });
  const m0 = initialMetrics(sim);
  const relE = 0.5 * (0.001 ** 2) - G * 3.0 / 46.0;
  assert.ok(relE < 0, 'Strictly bound: ' + relE);
  for (let i = 0; i < 60; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'active');
  assert.equal(sim.e.cause, '');
  recordCase(t, 'C', m0, 'active', sim.e.outcome, sim.sample().deceased, true);
});

// D. 46 AU, positive energy, inward hyperbolic approach
test('Case D: 46 AU positive-energy inward hyperbolic approach remains active', (t) => {
  const sim = makeScenario({ dist: 46, vr: -0.015 });
  const m0 = initialMetrics(sim);
  const relE = 0.5 * (0.015 ** 2) - G * 3.0 / 46.0;
  assert.ok(relE > 0, 'Hyperbolic energy > 0');
  for (let i = 0; i < 60; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'active');
  recordCase(t, 'D', m0, 'active', sim.e.outcome, sim.sample().deceased, true);
});

// E & G. 30 AU, positive energy, outward escape with genuinely bound living planet
test('Case E & G: 30 AU hyperbolic outward escape with bound planet -> escaped_alive (not extinct, lights stay on)', (t) => {
  const sim = makeScenario({ dist: 30, vr: +0.015, planetMode: 'bound_star2', planetR: 1.0 });
  const m0 = initialMetrics(sim);
  // Must honor 30-day hysteresis (still active at day 10)
  for (let i = 0; i < 10; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'active', 'Hysteresis prevents single-tick trigger at day 10');

  // After 30+ days, confirms physical escape as living survivor
  let frame;
  for (let i = 0; i < 30; i++) frame = sim.advance(1);
  assert.equal(sim.e.outcome, 'escaped_alive');
  assert.equal(frame.deceased, false, 'Surviving civilization must NOT be marked deceased');
  assert.equal(frame.survived, true);
  assert.equal(frame.echo, 0, 'Surviving civilization must NOT emit extinction radio echo');
  assert.equal(sim.e.survivedCount, 1);
  assert.equal(sim.e.extinctCount, 0);

  // Advance 50 days into departure epilogue: city lights must remain lit (NO 4-band blackout!)
  for (let i = 0; i < 50; i++) frame = sim.advance(1);
  const ps = Portside.sample(sim, frame);
  const view = Portside.closeup(ps);
  assert.ok(view.lanterns.every(v => v >= 0.99), 'City lights stay warmly lit on escaped_alive: ' + view.lanterns);
  assert.ok(frame.blue > 0.7, 'Planet stays blue and alive: ' + frame.blue);
  assert.equal(ps.originXY, null, 'No extinction echo origin anchored');
  recordCase(t, 'E+G', m0, 'escaped_alive', sim.e.outcome, frame.deceased, true);
});

// F. Very distant positive-energy sustained outward escape (100 AU)
test('Case F: 100 AU positive-energy sustained outward escape -> escaped_alive', (t) => {
  const sim = makeScenario({ dist: 100, vr: +0.012, planetMode: 'bound_star2', planetR: 1.0 });
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 35; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'escaped_alive');
  assert.equal(sim.sample().deceased, false);
  recordCase(t, 'F', m0, 'escaped_alive', sim.e.outcome, sim.sample().deceased, true);
});

// H. Planet temporarily near escaping star (2 AU) but gravitationally UNBOUND to it
test('Case H: Unbound planet passing near escaping star is NOT falsely marked escaped_alive', (t) => {
  const sim = makeScenario({ dist: 32, vr: +0.015, planetMode: 'unbound_near_star2', planetR: 2.0 });
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 40; i++) sim.advance(1);
  assert.notEqual(sim.e.outcome, 'escaped_alive', 'Unbound planet must never claim escaped_alive');
  recordCase(t, 'H', m0, sim.e.outcome, sim.e.outcome, sim.sample().deceased, sim.e.outcome !== 'active');
});

// I. Third star escapes hyperbolically while planet stays bound to inner binary
test('Case I: Third star escapes while planet stays bound to inner binary -> dissolved_binary (not extinct)', (t) => {
  const sim = makeScenario({ dist: 30, vr: +0.015, planetMode: 'bound_binary', planetR: 1.8 });
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 35; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'dissolved_binary');
  const f = sim.sample();
  assert.equal(f.deceased, false);
  assert.equal(f.survived, true);
  assert.equal(f.echo, 0);
  assert.equal(sim.e.transitionCount, 1);
  assert.equal(sim.e.extinctCount, 0);
  recordCase(t, 'I', m0, 'dissolved_binary', sim.e.outcome, f.deceased, true);
});

// J. High-eccentricity bound orbit swinging past 46 AU and naturally turning back inward
test('Case J: High-eccentricity bound star passes 46 AU aphelion and naturally returns inward', (t) => {
  // Choose speed slightly below escape at 44 AU so star 2 (carrying a stable 1 AU planet) rises above 46 AU, turns around, and returns
  const vAp = 0.0022; // r_apo ~ 48 AU (relE = 0.5*v^2 - G*3/44 < 0)
  const sim = makeScenario({ dist: 44, vr: vAp, vt: 0.0005, planetMode: 'bound_star2', planetR: 1.0 });
  const m0 = initialMetrics(sim);
  const relE = 0.5 * (vAp * vAp + 0.0005 * 0.0005) - G * 3.0 / 44.0;
  assert.ok(relE < 0, 'Strictly bound eccentric orbit');

  let maxDist = 0, turnedBack = false, prevDist = 44;
  for (let step = 0; step < 300; step++) {
    sim.advance(20);
    assert.equal(sim.e.outcome, 'active', 'Bound eccentric swing must remain active at day ' + sim.e.s.t);
    const p = sim.e.s.p;
    const cmx = 0.5 * (p[0][0] + p[1][0]), cmy = 0.5 * (p[0][1] + p[1][1]), cmz = 0.5 * (p[0][2] + p[1][2]);
    const d = hypot(p[2][0] - cmx, p[2][1] - cmy, p[2][2] - cmz);
    if (d > maxDist) maxDist = d;
    if (maxDist > 46 && d < prevDist) { turnedBack = true; break; }
    prevDist = d;
  }
  assert.ok(maxDist > 46, 'Exceeded 46 AU naturally: maxDist=' + maxDist.toFixed(2));
  assert.ok(turnedBack, 'Naturally turned around under gravity and fell back inward');
  recordCase(t, 'J', m0, 'active', sim.e.outcome, false, true);
});

// K. Real stellar collision -> extinct
test('Case K: Direct stellar collision triggers confirmed extinction', (t) => {
  const sim = E.create(0);
  const s = sim.e.s;
  s.mass = [1, 1, 0.5];
  s.p = [[-0.04, 0, 0], [0.04, 0, 0], [10, 0, 0], [10, 1, 0]];
  s.v = [[0.015, 0, 0], [-0.015, 0, 0], [0, 0, 0], [0, 0.01, 0]];
  s.collision = null;
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 5; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'extinct');
  assert.equal(sim.sample().deceased, true);
  assert.equal(sim.e.extinctCount, 1);
  recordCase(t, 'K', m0, 'extinct', sim.e.outcome, true, false);
});

// L. Planetary Roche tidal disruption -> extinct
test('Case L: Planetary Roche tidal disruption triggers confirmed extinction', (t) => {
  const sim = E.create(0);
  const s = sim.e.s;
  s.mass = [1, 0.8, 0.9];
  s.p = [[0, 0, 0], [5, 0, 0], [10, 0, 0], [0.05, 0, 0]];
  s.v = [[0, 0, 0], [0, 0.005, 0], [0, -0.005, 0], [-0.02, 0, 0]];
  s.collision = null;
  const m0 = initialMetrics(sim);
  for (let i = 0; i < 5; i++) sim.advance(1);
  assert.equal(sim.e.outcome, 'extinct');
  assert.equal(sim.sample().deceased, true);
  assert.equal(sim.e.extinctCount, 1);
  recordCase(t, 'L', m0, 'extinct', sim.e.outcome, true, false);
});

// M. Extreme climate extinction -> extinct + 4-band city blackout + death echo
test('Case M: Sustained extreme heat triggers confirmed extinction with 4-band blackout', (t) => {
  const sim = makeScenario({ dist: 8, vr: 0, planetMode: 'bound_star2', planetR: 0.28 });
  const m0 = initialMetrics(sim);
  let frame;
  for (let i = 0; i < 120; i++) {
    frame = sim.advance(1);
    if (sim.e.outcome !== 'active') break;
  }
  assert.equal(sim.e.outcome, 'extinct');
  assert.equal(frame.deceased, true);
  // Advance 100 days post-extinction -> all 4 city belts extinguished
  for (let i = 0; i < 100; i++) frame = sim.advance(1);
  const view = Portside.closeup(Portside.sample(sim, frame));
  assert.ok(view.lanterns.every(v => v === 0), 'All 4 city belts extinguished after confirmed demise');
  assert.ok(frame.echo > 0, 'Extinction emits expanding radio echo');
  recordCase(t, 'M', m0, 'extinct', sim.e.outcome, true, false);
});

// N. Surviving civilization completes departure epilogue and transitions to next civilization
test('Case N: Surviving civilization keeps observedDays record and transitions cleanly to Civ N+1', (t) => {
  const sim = makeScenario({ dist: 32, vr: +0.015, planetMode: 'bound_star2', planetR: 1.0 });
  const m0 = initialMetrics(sim);
  let reborn = false;
  for (let i = 0; i < 230; i++) {
    sim.advance(1);
    if (sim.e.justReborn) { reborn = true; break; }
  }
  assert.ok(reborn, 'Observatory smoothly advanced to next civilization after 160d calm departure');
  assert.equal(sim.e.number, 2);
  assert.equal(sim.e.survivedCount, 1);
  assert.equal(sim.e.extinctCount, 0);
  assert.equal(sim.e.records[0].outcome, 'escaped_alive');
  assert.ok(sim.e.records[0].observedDays >= 30);
  recordCase(t, 'N', m0, 'escaped_alive', sim.e.records[0].outcome, false, true);
});

// O. Huge spatial scale camera stability (46 AU active framing + 150 AU observation_ended fallback)
test('Case O: Smart focus camera keeps 46 AU bound orbit lively (>100 px) and 150 AU transitions as observation_ended', (t) => {
  const sim46 = makeScenario({ dist: 46, vr: -0.001, planetMode: 'bound_star2', planetR: 1.0 });
  const m46 = initialMetrics(sim46);
  const xs = [], ys = [];
  for (let step = 0; step < 36; step++) {
    const f = sim46.advance(10); // 360 days = ~1 full planet orbit around star 2
    const pts = upperView.project(Portside.sample(sim46, f));
    xs.push(pts[3][0]);
    ys.push(pts[3][1]);
  }
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  assert.ok(Math.max(spanX, spanY) > 100,
    'Planet orbit at 46 AU must remain visibly animated (>100 px), got ' + spanX.toFixed(1) + 'x' + spanY.toFixed(1));
  assert.equal(sim46.e.outcome, 'active', 'Camera refocuses without falsely terminating bound 46 AU physics');
  recordCase(t, 'O1_46AU_cam', m46, 'active', sim46.e.outcome, false, true);

  // Extreme bound excursion (>120 AU sustained >1800 days) triggers honest observation_ended (NOT escape, NOT death)
  const sim150 = makeScenario({ dist: 150, vr: -0.0002, planetMode: 'bound_star2', planetR: 1.0 });
  const m150 = initialMetrics(sim150);
  for (let step = 0; step < 190; step++) {
    sim150.advance(10);
    if (sim150.e.outcome !== 'active') break;
  }
  assert.equal(sim150.e.outcome, 'observation_ended');
  assert.equal(sim150.sample().deceased, false, 'Extreme bound observation end must NOT be marked deceased');
  assert.equal(sim150.e.extinctCount, 0);
  assert.equal(sim150.e.transitionCount, 1);
  recordCase(t, 'O2_150AU_end', m150, 'observation_ended', sim150.e.outcome, false, true);
});
