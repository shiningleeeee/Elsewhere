'use strict';
// Physics, numerical stability, standalone preview sync, SVG budget, and theme integrity tests.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const BRIDGE = path.join(REPO_ROOT, 'bridge', 'no-fixed-sun');

require(path.join(BRIDGE, 'free.js'));
require(path.join(BRIDGE, 'sky.js'));
require(path.join(BRIDGE, 'epoch.js'));
require(path.join(BRIDGE, 'paint.js'));
const lens = require(path.join(BRIDGE, 'lens.cjs'));
const skyPng = require(path.join(BRIDGE, 'sky-png.cjs'));

const P = globalThis.NoFixedSunPhysics;
const E = globalThis.NoFixedSunEpoch;
const { abs, sqrt, max } = Math;

test('W2 cubic-spline gravity softening: C1 continuity, zero >1x amplification, exact matching potential', () => {
  for (const hs of [P.SOFT_STAR, P.SOFT_PLANET]) {
    const eps = 1e-9 * hs;
    for (const rTest of [0.5 * hs, hs]) {
      const kM = P.softKernel(rTest - eps, hs);
      const k0 = P.softKernel(rTest, hs);
      const kP = P.softKernel(rTest + eps, hs);
      const expectedDPhi = 2 * eps * rTest * k0.invR3;
      assert.ok(abs((kP.phi - kM.phi) - expectedDPhi) / abs(k0.phi) < 1e-12);
      assert.ok(abs(kM.invR3 - kP.invR3) / k0.invR3 < 1e-7);
    }
    for (let i = 1; i <= 150; i++) {
      const r = i * 0.01 * hs;
      const hDiff = 1e-7 * hs;
      const dPhiNum = (P.softKernel(r + hDiff, hs).phi - P.softKernel(r - hDiff, hs).phi) / (2 * hDiff);
      const dPhiAna = r * P.softKernel(r, hs).invR3;
      assert.ok(abs(dPhiNum - dPhiAna) / max(1, abs(dPhiAna)) < 1e-7);
      assert.ok(r * r * r * P.softKernel(r, hs).invR3 <= 1 + 1e-12);
    }
  }
  assert.ok(Number.isFinite(P.softKernel(0, P.SOFT_STAR).invR3));
  assert.throws(() => P.step(P.create(0), -1), RangeError);
  assert.throws(() => P.step(P.create(0), NaN), RangeError);
});

test('2-body circular (10 yr), eccentric (e=0.90 & e=0.95), and 24-seed 3-body conservation', () => {
  function makeTwoBody(a, ecc) {
    const s = P.create(0);
    s.mass = [1.0, 1.0, 0.0]; s.lum = [1.0, 1.0, 0.0];
    s.radius = [0.00465, 0.00465, 0.0001, 0.00004];
    const rApo = a * (1 + ecc), vApo = sqrt(P.G * 2.0 * (1 - ecc) / rApo);
    s.p = [[-rApo / 2, 0, 0], [rApo / 2, 0, 0], [1e5, 0, 0], [1e5 + 10, 0, 0]];
    s.v = [[0, -vApo / 2, 0], [0, vApo / 2, 0], [0, 0, 0], [0, 0, 0]];
    s.t = 0; s.collision = null;
    return s;
  }

  const sc = makeTwoBody(1.0, 0.0), E0c = P.starEnergy(sc);
  for (let d = 0; d < 365; d++) P.step(sc, 10);
  assert.ok(abs(P.starEnergy(sc) - E0c) / abs(E0c) < 1e-12);

  for (const [a, e] of [[0.8, 0.90], [0.5, 0.95]]) {
    const se = makeTwoBody(a, e), E0e = P.starEnergy(se);
    let maxDE = 0;
    for (let d = 0; d < 100; d++) {
      P.step(se, 2);
      maxDE = max(maxDE, abs(P.starEnergy(se) - E0e) / abs(E0e));
    }
    assert.ok(maxDE < 1e-5, `Eccentric e=${e} energy drift=${maxDE}`);
  }

  let maxDE = 0, maxH = 0, maxC = 0;
  for (let seed = 0; seed < 24; seed++) {
    const s = P.create(seed), E0 = P.starEnergy(s);
    for (let k = 0; k < 180; k++) {
      P.step(s, 18);
      assert.ok(s.p.flat().every(Number.isFinite) && s.v.flat().every(Number.isFinite));
      maxDE = max(maxDE, abs(P.starEnergy(s) - E0) / max(1e-12, abs(E0)));
      if (s.collision) break;
    }
    const sim = E.create(seed), seq = [lens.sample(sim, sim.sample())];
    for (let k = 0; k < 180; k++) seq.push(lens.sample(sim, sim.advance(18)));
    seq[0].scene = 0; seq[180].scene = 0;
    const { home, chat } = lens.render(seq, 180, skyPng(seed), seed);
    const hb = Buffer.byteLength(home, 'utf8'), cb = Buffer.byteLength(chat, 'utf8');
    assert.ok(hb <= 524288 && cb <= 524288, `Seed ${seed} oversize: ${hb}/${cb}`);
    assert.ok(!/NaN|Infinity|<script|<foreignObject/.test(home.replace(/base64,[^"]+/g, '')));
    assert.ok(!/NaN|Infinity|<script|<foreignObject/.test(chat.replace(/base64,[^"]+/g, '')));
    maxH = max(maxH, hb); maxC = max(maxC, cb);
  }
  assert.ok(maxDE < 1e-5, '24-seed worst 3-star energy drift: ' + maxDE);
  assert.ok(maxH <= 524288 && maxC <= 524288);
});

test('Standalone HTML preview matches canonical modules', () => {
  execFileSync(process.execPath, [path.join(BRIDGE, 'build-preview.cjs'), '--check'], { stdio: 'pipe' });
});

test('All shipped theme variants resolve cold-boot assets within host limits', () => {
  const themesDir = path.join(REPO_ROOT, 'themes');
  const files = fs.readdirSync(themesDir).filter(f => f.endsWith('.json')).sort();
  const expected = {
    'Silent Orbit': ['light', 'dark'],
    'The Shape of Wind': ['light', 'dark'],
    'The Sea Above Us': ['light', 'dark'],
    'No Fixed Sun': ['dark'],
    'A Crossing in Ink': ['light'],
    'Nevermore': ['dark'],
  };
  const variants = [];
  for (const f of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(themesDir, f), 'utf8'));
    variants.push([obj.label, obj.mode]);
    assert.equal(f, obj.id + '.json');
    assert.ok(obj.wallpapers?.home?.src && obj.wallpapers?.chat?.src, 'Missing Home or Chat: ' + f);
    if (obj.label === 'A Crossing in Ink') {
      assert.equal(obj.id, 'a-crossing-in-ink-light');
      assert.equal(obj.wallpapers.home.src, 'assets/a-crossing-in-ink/home-light.webp');
      assert.equal(obj.wallpapers.chat.src, 'assets/a-crossing-in-ink/chat-light.webp');
    }
    if (obj.label === 'Nevermore') {
      assert.equal(obj.id, 'nevermore-dark');
      assert.equal(obj.wallpapers.home.src, 'assets/nevermore/home-dark.webp');
      assert.equal(obj.wallpapers.chat.src, 'assets/nevermore/chat-dark.webp');
      assert.equal(obj.wallpapers.chatColumn?.src, 'assets/nevermore/chat-column-dark.svg');
      const raw = fs.readFileSync(path.join(REPO_ROOT, obj.wallpapers.home.src));
      const animIdx = raw.indexOf(Buffer.from('ANIM'));
      assert.ok(animIdx > 12, 'Nevermore Home WebP missing ANIM chunk');
      assert.equal(raw.readUInt16LE(animIdx + 12), 1, 'Nevermore Home WebP must have loop=1');
    }
    for (const wp of Object.values(obj.wallpapers)) {
      assert.ok(!wp.src.includes('live-'), 'Cold-boot theme must not point to live-*.svg');
      const full = path.join(REPO_ROOT, wp.src);
      assert.ok(fs.existsSync(full), 'Missing asset: ' + wp.src);
      const sz = fs.statSync(full).size;
      assert.ok(sz > 0 && sz <= (wp.src.endsWith('.svg') ? 524288 : 4194304), wp.src);
    }
  }
  const pairs = Object.entries(expected).flatMap(([label, modes]) => modes.map(mode => [label, mode]));
  assert.deepEqual(variants.sort(), pairs.sort());
});
