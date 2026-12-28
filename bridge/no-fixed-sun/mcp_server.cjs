'use strict';
// Elsewhere 04 · No Fixed Sun（无定之日）— Live Free-Simulation Engine & MCP Server
// No fixed sun, no certain tomorrow.
// Runs natively via Antigravity's built-in `agy-node` runtime (zero external dependencies).
//
// Architecture (v2.6):
// - Compact-support cubic-spline softening (Hernquist-Katz / Springel W2) + Yoshida-4 integrator
// - Cleanly separates Simulation State, Playback State (wall-clock estimate), and Persisted State
// - Strictly idempotent pause & resume controls (duplicate calls never skip time or rewrite files)
// - Separates physical escape, observation transitions, and confirmed civilization extinction
// - Streams 75-180 s pure-CSS @keyframes segments (<= 512 KiB) staged off-tree in PLUGIN_DATA/.staging

const fs = require('node:fs');
const path = require('node:path');
const readline = require('node:readline');
const { randomBytes } = require('node:crypto');

require('./free.js');
require('./sky.js');
require('./epoch.js');
require('./paint.js');
const lens = require('./lens.cjs');
const buildSky = require('./sky-png.cjs');

const PLUGIN_ROOT = path.resolve(process.env.PLUGIN_ROOT || path.join(__dirname, '..', '..'));
const PLUGIN_DATA = process.env.PLUGIN_DATA ? path.resolve(process.env.PLUGIN_DATA) : path.join(PLUGIN_ROOT, '.no_fixed_sun_data');
const STAGING_DIR = path.join(PLUGIN_DATA, '.staging');
const STATE_FILE = path.join(PLUGIN_DATA, 'no-fixed-sun-universe.json');
const THEME_REL = 'themes/no-fixed-sun-dark.json';
const ASSET_REL = 'assets/no-fixed-sun';
const CHAT_COL_WALL = { src: 'assets/no-fixed-sun/chat-column-dark.svg', rendering: 'auto', opacity: 1 };

const DAYS_PER_SEC = 18;    // 18 simulated days / real-second (~20 s per planetary year)
const STEP_SEC = 1.0;       // 1.0 Hz sampled spline keyframes interpolated smoothly by CSS @keyframes
const MIN_SEG_SEC = 75;     // Minimum 75 s before cutting on a natural dark civilization-rebirth seam
const MAX_SEG_SEC = 180;    // Maximum 180 s continuous segment (<= 512 KiB)

function file(rel) { return path.join(PLUGIN_ROOT, rel); }
function stat(rel) { return fs.lstatSync(file(rel), { throwIfNoEntry: false }); }
function ensureRegular(rel) {
  const s = stat(rel);
  if (s && (!s.isFile() || s.nlink !== 1)) throw Error('Unsafe file: ' + rel);
}

function verifyElsewhere() {
  ensureRegular('plugin.json');
  const manifest = JSON.parse(fs.readFileSync(file('plugin.json'), 'utf8'));
  if (manifest.name !== 'elsewhere') throw Error('Refusing non-Elsewhere root: ' + PLUGIN_ROOT);
  ensureRegular(THEME_REL);
  if (!stat(ASSET_REL)?.isDirectory()) throw Error('Missing ' + ASSET_REL);
}

function atomicWriteAbs(destPath, data, stageDir = null) {
  const dir = stageDir || path.dirname(destPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, path.basename(destPath) + '.' + randomBytes(6).toString('hex') + '.tmp');
  fs.writeFileSync(tmp, data, { flag: 'wx' });
  try {
    fs.renameSync(tmp, destPath);
  } catch (_) {
    try {
      const localTmp = destPath + '.' + randomBytes(6).toString('hex') + '.tmp';
      fs.writeFileSync(localTmp, data, { flag: 'wx' });
      fs.renameSync(localTmp, destPath);
      try { fs.unlinkSync(tmp); } catch (__) {}
    } catch (e2) {
      try { fs.unlinkSync(tmp); } catch (__) {}
      throw e2;
    }
  }
}

function atomicWritePlugin(rel, data) {
  verifyElsewhere();
  ensureRegular(rel);
  atomicWriteAbs(file(rel), data, STAGING_DIR);
}

function cloneEpoch(e) {
  return e ? structuredClone(e) : null;
}

function formatBestRecord(best) {
  if (!best) return null;
  const copy = structuredClone(best);
  const obs = copy.observedDays || copy.days || 0;
  copy.observedDays = obs;
  copy.days = obs;
  if (!copy.outcome) copy.outcome = 'extinct';
  return copy;
}

function makeTimelineEntry(e, sampleFrame, elapsedSec) {
  const day = e.endDay || (Math.floor(e.s.t) + 1);
  const outcome = e.outcome || 'active';
  const extinct = Number(e.extinctCount) || 0;
  const survived = Number(e.survivedCount) || 0;
  const transition = Number(e.transitionCount) || 0;
  const pastTotal = Math.max(extinct + survived + transition, Number(e.endedCount) || 0);
  return {
    elapsedSec: Number(elapsedSec.toFixed(2)),
    currentSystemSeed: e.seed,
    civilizationNumber: e.number,
    observedCivilizationsCount: e.number,
    outcome,
    extinctCivilizationsCount: extinct,
    survivedCivilizationsCount: survived,
    transitionEndedCount: transition,
    pastCivilizationsCount: pastTotal,
    recentRecordsCount: Array.isArray(e.records) ? e.records.length : 0,
    era: e.era,
    civilizationState: e.bioState,
    observationDay: day,
    observationYears: Number((day / 365.25).toFixed(2)),
    temperatureC: Number(e.tempC.toFixed(1)),
    irradianceRatioFe: Number(e.s.flux.toFixed(3)),
    causeOfEnd: e.cause || null,
    longestObservedRecord: formatBestRecord(e.best),
    heading: (sampleFrame.heading || '').replace(/\s+/g, ' ').trim(),
    caption: sampleFrame.caption || '',
  };
}

const engine = {
  initialized: false,
  hasPublished: false,
  galaxySeed: null,
  sky: null,
  sim: null,                // Simulation state (end of published live segment, or exact frozen state when paused)
  segStartEpoch: null,      // Exact physics state at t = 0 of the currently published live segment
  segPublishedAtMs: 0,      // Wall-clock timestamp when the current segment was atomically published
  timeline: [],             // Per-second playback metadata matching the currently published SVG
  slot: 'a',
  paused: false,
  tickCount: 0,
  publishCount: 0,
  lastTickIso: null,
  lastSegSec: MAX_SEG_SEC,
  lastCutReason: 'init',
  lastError: null,
  lastHomeBytes: 0,
  lastChatBytes: 0,
  timer: null,
  initTimer: null,
  startedAt: Date.now(),
};

function currentElapsedSec() {
  if (engine.paused || !engine.segPublishedAtMs || !engine.lastSegSec) return 0;
  const dt = (Date.now() - engine.segPublishedAtMs) / 1000;
  return Math.max(0, Math.min(engine.lastSegSec, dt));
}

// Reconstruct exact deterministic physics state corresponding to current playback time
function reconstructPlaybackEpoch() {
  if (!engine.sim) return null;
  if (engine.paused || !engine.segStartEpoch || !engine.segPublishedAtMs) {
    return cloneEpoch(engine.sim.e);
  }
  const steps = Math.max(0, Math.min(
    Math.round(engine.lastSegSec / STEP_SEC),
    Math.round(currentElapsedSec() / STEP_SEC)
  ));
  const replay = NoFixedSunEpoch.create(engine.galaxySeed, cloneEpoch(engine.segStartEpoch));
  lens.sample(replay, replay.sample());
  for (let i = 0; i < steps; i++) {
    lens.sample(replay, replay.advance(DAYS_PER_SEC * STEP_SEC));
  }
  return cloneEpoch(replay.e);
}

function savePersistedState(opts = {}) {
  if (!engine.sim) return;
  try {
    fs.mkdirSync(PLUGIN_DATA, { recursive: true });
    const exact = !!opts.exact;
    const epochToSave = exact
      ? reconstructPlaybackEpoch()
      : (engine.paused ? cloneEpoch(engine.sim.e) : (engine.segStartEpoch ? cloneEpoch(engine.segStartEpoch) : cloneEpoch(engine.sim.e)));
    const payload = {
      version: 4,
      galaxySeed: engine.galaxySeed,
      paused: engine.paused,
      slot: engine.slot,
      resumedExact: exact || engine.paused,
      segPublishedAtMs: engine.paused ? 0 : engine.segPublishedAtMs,
      segSec: engine.paused ? 0 : engine.lastSegSec,
      epoch: epochToSave,
      segEndEpoch: (!exact && !engine.paused) ? cloneEpoch(engine.sim.e) : null,
      savedAt: new Date().toISOString(),
    };
    atomicWriteAbs(STATE_FILE, JSON.stringify(payload));
  } catch (_) {}
}

function loadPersistedState() {
  try {
    if (!fs.existsSync(STATE_FILE)) return false;
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (!saved || (saved.version !== 2 && saved.version !== 3 && saved.version !== 4) || !saved.epoch || !saved.epoch.s) return false;
    engine.galaxySeed = Number(saved.galaxySeed) >>> 0;
    engine.paused = !!saved.paused;
    engine.slot = saved.slot === 'b' ? 'b' : 'a';
    engine.sky = buildSky(engine.galaxySeed);

    let startEpoch = saved.epoch;
    if ((saved.version === 3 || saved.version === 4) && !saved.paused && !saved.resumedExact && saved.segPublishedAtMs > 0 && saved.segSec > 0) {
      const elapsed = (Date.now() - saved.segPublishedAtMs) / 1000;
      if (elapsed >= saved.segSec && saved.segEndEpoch && saved.segEndEpoch.s) {
        startEpoch = saved.segEndEpoch;
      } else if (elapsed > 0) {
        const steps = Math.min(Math.round(saved.segSec / STEP_SEC), Math.round(elapsed / STEP_SEC));
        const replay = NoFixedSunEpoch.create(engine.galaxySeed, cloneEpoch(saved.epoch));
        lens.sample(replay, replay.sample());
        for (let i = 0; i < steps; i++) lens.sample(replay, replay.advance(DAYS_PER_SEC * STEP_SEC));
        startEpoch = replay.e;
      }
    }

    engine.sim = NoFixedSunEpoch.create(engine.galaxySeed, startEpoch);
    const snap = lens.sample(engine.sim, engine.sim.sample());
    engine.segStartEpoch = cloneEpoch(engine.sim.e);
    engine.segPublishedAtMs = 0;
    engine.timeline = [makeTimelineEntry(engine.sim.e, snap, 0)];
    return true;
  } catch (_) {
    return false;
  }
}

function initUniverse(seed) {
  const s = (seed === undefined ? randomBytes(4).readUInt32LE() : (Number(seed) >>> 0));
  engine.galaxySeed = s;
  engine.sky = buildSky(s);
  engine.sim = NoFixedSunEpoch.create(s);
  const snap = lens.sample(engine.sim, engine.sim.sample());
  engine.segStartEpoch = cloneEpoch(engine.sim.e);
  engine.segPublishedAtMs = 0;
  engine.timeline = [makeTimelineEntry(engine.sim.e, snap, 0)];
  engine.tickCount = 0;
  engine.hasPublished = false;
  engine.lastError = null;
  savePersistedState({ exact: true });
}

function clearTimer() {
  if (engine.timer) {
    clearTimeout(engine.timer);
    engine.timer = null;
  }
}

function clearInitTimer() {
  if (engine.initTimer) {
    clearTimeout(engine.initTimer);
    engine.initTimer = null;
  }
}

function scheduleNext(delaySec) {
  clearTimer();
  if (engine.paused) return;
  engine.timer = setTimeout(() => {
    if (!engine.paused) stepAndPublish();
  }, Math.max(5000, Math.round(delaySec * 1000)));
  if (engine.timer.unref) engine.timer.unref();
}

function publishPair(homeSvg, chatSvg) {
  const hb = Buffer.byteLength(homeSvg, 'utf8');
  const cb = Buffer.byteLength(chatSvg, 'utf8');
  if (hb > 512 * 1024) throw Error('Home SVG exceeds 512 KiB: ' + hb);
  if (cb > 512 * 1024) throw Error('Chat SVG exceeds 512 KiB: ' + cb);

  const slot = engine.slot;
  const homeRel = ASSET_REL + '/live-home-' + slot + '.svg';
  const chatRel = ASSET_REL + '/live-chat-' + slot + '.svg';

  const themeObj = JSON.parse(fs.readFileSync(file(THEME_REL), 'utf8'));
  themeObj.wallpapers = {
    home: { src: homeRel, rendering: 'auto', opacity: 1 },
    chat: { src: chatRel, rendering: 'auto', opacity: 1 },
    chatColumn: CHAT_COL_WALL,
  };

  atomicWritePlugin(homeRel, homeSvg);
  atomicWritePlugin(chatRel, chatSvg);
  atomicWritePlugin(THEME_REL, JSON.stringify(themeObj, null, 2) + '\n');

  engine.slot = slot === 'a' ? 'b' : 'a';
  engine.publishCount += 1;
  engine.hasPublished = true;
  engine.lastHomeBytes = hb;
  engine.lastChatBytes = cb;
  engine.lastTickIso = new Date().toISOString();
}

function publishFrozenSnapshot() {
  verifyElsewhere();
  const snap = lens.sample(engine.sim, engine.sim.sample());
  const visibleSnap = { ...snap, scene: snap.scene > 0.08 ? snap.scene : 1 };
  const { home: homeSvg, chat: chatSvg } = lens.render([visibleSnap, visibleSnap], 1, engine.sky, engine.galaxySeed);
  publishPair(homeSvg, chatSvg);
  engine.segStartEpoch = cloneEpoch(engine.sim.e);
  engine.segPublishedAtMs = Date.now();
  engine.lastSegSec = 0;
  engine.lastCutReason = 'paused-static-snapshot';
  engine.timeline = [makeTimelineEntry(engine.sim.e, visibleSnap, 0)];
  engine.lastError = null;
}

function stepAndPublish() {
  if (engine.paused) return null;
  let segStart = null;
  try {
    verifyElsewhere();
    if (!engine.sim || !engine.sky) {
      if (!loadPersistedState()) initUniverse();
      if (engine.paused) return null;
    }

    segStart = cloneEpoch(engine.sim.e);
    const firstFrame = lens.sample(engine.sim, engine.sim.sample());
    const seq = [firstFrame];
    const timeline = [makeTimelineEntry(engine.sim.e, firstFrame, 0)];
    const minSteps = Math.round(MIN_SEG_SEC / STEP_SEC);
    const maxSteps = Math.round(MAX_SEG_SEC / STEP_SEC);
    let cutReason = 'window-180s-dark-breath';

    for (let i = 1; i <= maxSteps; i++) {
      const s = engine.sim.advance(DAYS_PER_SEC * STEP_SEC);
      const frame = lens.sample(engine.sim, s);
      seq.push(frame);
      timeline.push(makeTimelineEntry(engine.sim.e, frame, i * STEP_SEC));
      if (i >= minSteps && engine.sim.e.justReborn) {
        cutReason = 'dark-rebirth-seam';
        break;
      }
    }

    // Display-only dark-sky breath at segment endpoints so Chromium's <img> decode
    // lands in pure #08090c darkness, leaving physics untouched.
    seq[0] = { ...seq[0], scene: 0 };
    seq[seq.length - 1] = { ...seq[seq.length - 1], scene: 0 };

    const segSec = Number(((seq.length - 1) * STEP_SEC).toFixed(2));
    const { home: homeSvg, chat: chatSvg } = lens.render(seq, segSec, engine.sky, engine.galaxySeed);

    publishPair(homeSvg, chatSvg);

    engine.tickCount += 1;
    engine.segStartEpoch = segStart;
    engine.segPublishedAtMs = Date.now();
    engine.timeline = timeline;
    engine.lastSegSec = segSec;
    engine.lastCutReason = cutReason;
    engine.lastError = null;
    savePersistedState({ exact: false });
    scheduleNext(segSec);
    return getStatus();
  } catch (e) {
    // Roll back solver state if rendering or publishing failed so no simulation time is lost
    if (segStart && engine.galaxySeed !== null) {
      engine.sim = NoFixedSunEpoch.create(engine.galaxySeed, segStart);
    }
    engine.lastError = String(e && e.message ? e.message : e);
    if (!engine.paused) scheduleNext(30);
    return null;
  }
}

function ensureInitialized(autoPublish = true) {
  clearInitTimer();
  if (!engine.initialized) {
    if (!engine.sim || !engine.sky) {
      if (!loadPersistedState()) initUniverse();
    }
    engine.initialized = true;
  }
  if (autoPublish && !engine.hasPublished) {
    if (engine.paused) {
      try { publishFrozenSnapshot(); } catch (e) { engine.lastError = String(e && e.message ? e.message : e); }
    } else {
      stepAndPublish();
    }
  }
}

function getPlaybackEntry() {
  if (!engine.timeline.length) return null;
  if (engine.paused || engine.timeline.length === 1) return engine.timeline[0];
  const elapsed = currentElapsedSec();
  const idx = Math.max(0, Math.min(engine.timeline.length - 1, Math.round(elapsed / STEP_SEC)));
  return engine.timeline[idx];
}

function getStatus() {
  const pb = getPlaybackEntry();
  const e = engine.sim ? engine.sim.e : null;
  const elapsed = Number(currentElapsedSec().toFixed(1));
  const fallbackDay = e ? (e.endDay || Math.floor(e.s.t) + 1) : 0;
  const fallbackBest = e ? formatBestRecord(e.best) : null;
  const bestRec = pb ? pb.longestObservedRecord : fallbackBest;
  const extinctCount = pb ? pb.extinctCivilizationsCount : (e ? (Number(e.extinctCount) || 0) : 0);
  const survivedCount = pb ? pb.survivedCivilizationsCount : (e ? (Number(e.survivedCount) || 0) : 0);
  const transitionCount = pb ? pb.transitionEndedCount : (e ? (Number(e.transitionCount) || 0) : 0);
  const pastTotal = pb ? pb.pastCivilizationsCount : Math.max(extinctCount + survivedCount + transitionCount, e ? (Number(e.endedCount) || 0) : 0);
  return {
    theme: 'No Fixed Sun（无定之日）',
    running: !engine.paused,
    engineVersion: '2.6 (Dual-Camera Sightline · Idempotent Controls & Escape Separation)',
    galaxySeed: engine.galaxySeed,
    currentSystemSeed: pb ? pb.currentSystemSeed : (e ? e.seed : null),
    civilizationNumber: pb ? pb.civilizationNumber : (e ? e.number : 0),
    observedCivilizationsCount: pb ? pb.observedCivilizationsCount : (e ? e.number : 0),
    outcome: pb ? pb.outcome : (e ? (e.outcome || 'active') : 'active'),
    era: pb ? pb.era : (e ? e.era : null),
    civilizationState: pb ? pb.civilizationState : (e ? e.bioState : null),
    observationDay: pb ? pb.observationDay : fallbackDay,
    observationYears: pb ? pb.observationYears : Number((fallbackDay / 365.25).toFixed(2)),
    temperatureC: pb ? pb.temperatureC : (e ? Number(e.tempC.toFixed(1)) : null),
    irradianceRatioFe: pb ? pb.irradianceRatioFe : (e ? Number(e.s.flux.toFixed(3)) : null),
    causeOfEnd: pb ? pb.causeOfEnd : (e ? (e.cause || null) : null),
    longestObservedRecord: bestRec,
    longestLivedRecord: bestRec,
    extinctCivilizationsCount: extinctCount,
    survivedCivilizationsCount: survivedCount,
    transitionEndedCount: transitionCount,
    pastCivilizationsCount: pastTotal,
    recentRecordsCount: pb ? pb.recentRecordsCount : (e && Array.isArray(e.records) ? e.records.length : 0),
    heading: pb ? pb.heading : '',
    caption: pb ? pb.caption : '',
    playbackSync: engine.paused ? 'frozen-static-snapshot' : 'wall-clock-estimate-from-publish',
    playbackElapsedSec: elapsed,
    currentSegmentDurationSec: engine.lastSegSec,
    segmentsStreamed: engine.tickCount,
    publishCount: engine.publishCount,
    lastCutReason: engine.lastCutReason,
    activeSlot: engine.slot === 'a' ? 'b' : 'a',
    homeBytes: engine.lastHomeBytes,
    chatBytes: engine.lastChatBytes,
    lastTickIso: engine.lastTickIso,
    uptimeSec: Math.round((Date.now() - engine.startedAt) / 1000),
    error: engine.lastError,
  };
}

function startLoop() {
  engine.initTimer = setTimeout(() => {
    engine.initTimer = null;
    ensureInitialized(true);
  }, 150);
  if (engine.initTimer.unref) engine.initTimer.unref();
}

const TOOLS = [
  {
    name: 'no_fixed_sun_status',
    description: 'Inspect the live unscripted Yoshida-4 three-body simulation driving Elsewhere 04 · No Fixed Sun（无定之日）. Reports playback-synchronized civilization number, outcome, confirmed extinction / survivor / transition counts, era, hydration state, temperature (℃), and longest observed record (wall-clock estimated while running; exact when paused).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'no_fixed_sun_new_universe',
    description: 'Immediately start a brand-new unscripted three-star universe for No Fixed Sun from Civilization 01 with a fresh random seed (or specify a 32-bit unsigned seed).',
    inputSchema: {
      type: 'object',
      properties: {
        seed: { type: 'integer', minimum: 0, maximum: 4294967295, description: 'Optional 32-bit unsigned initial seed; omit for a fresh random universe.' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'no_fixed_sun_pause',
    description: 'Pause No Fixed Sun at the current playback moment (idempotent: calling pause while already paused returns current status without rewriting files). Freezes both Home and Chat wallpapers to zero-animation static SVG snapshots and persists that exact state across restarts.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'no_fixed_sun_resume',
    description: 'Resume live unscripted three-body simulation for No Fixed Sun from the exact paused moment (idempotent: calling resume while already running returns current status without skipping time or rewriting files).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRequest(req) {
  if (!req || typeof req !== 'object') return;
  const { id, method, params } = req;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'elsewhere-no-fixed-sun', version: '2.6.0' },
      },
    });
    return;
  }
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') return;
  if (method === 'ping') { if (id !== undefined) send({ jsonrpc: '2.0', id, result: {} }); return; }
  if (method === 'tools/list') { send({ jsonrpc: '2.0', id, result: { tools: TOOLS } }); return; }

  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let payload;
    if (name === 'no_fixed_sun_status') {
      ensureInitialized(true);
      payload = getStatus();
    } else if (name === 'no_fixed_sun_new_universe') {
      clearInitTimer();
      clearTimer();
      engine.initialized = true;
      engine.paused = false;
      initUniverse(args.seed);
      payload = stepAndPublish() || getStatus();
    } else if (name === 'no_fixed_sun_pause') {
      ensureInitialized(false);
      // Strictly idempotent when already paused and snapshot is published
      if (engine.paused && engine.hasPublished) {
        payload = getStatus();
      } else {
        clearTimer();
        if (engine.sim) {
          const frozenEpoch = reconstructPlaybackEpoch();
          engine.sim = NoFixedSunEpoch.create(engine.galaxySeed, frozenEpoch);
        }
        engine.paused = true;
        try {
          if (engine.sim && engine.sky) publishFrozenSnapshot();
        } catch (e) {
          engine.lastError = String(e && e.message ? e.message : e);
        }
        savePersistedState({ exact: true });
        payload = getStatus();
      }
    } else if (name === 'no_fixed_sun_resume') {
      ensureInitialized(false);
      // Strictly idempotent when already running with an active published segment
      if (!engine.paused && engine.hasPublished) {
        payload = getStatus();
      } else {
        const prevPaused = engine.paused;
        const prevSim = engine.sim ? cloneEpoch(engine.sim.e) : null;
        engine.paused = false;
        const nextStatus = stepAndPublish();
        if (!nextStatus) {
          // Restore prior state cleanly on publish failure so engine never skips or corrupts
          clearTimer();
          engine.paused = prevPaused;
          if (prevSim && engine.galaxySeed !== null) {
            engine.sim = NoFixedSunEpoch.create(engine.galaxySeed, prevSim);
          }
          payload = getStatus();
        } else {
          payload = nextStatus;
        }
      }
    } else {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown tool: ' + name } });
      return;
    }
    send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }] },
    });
    return;
  }

  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } });
  }
}

startLoop();

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try { handleRequest(JSON.parse(trimmed)); }
  catch (_) {}
});

function shutdown() {
  clearInitTimer();
  clearTimer();
  if (engine.initialized && engine.sim) {
    savePersistedState({ exact: true });
  }
  process.exit(0);
}
rl.on('close', shutdown);
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
