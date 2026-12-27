'use strict';
// Elsewhere 04 · No Fixed Sun（无定之日）— Live Free-Simulation Engine & MCP Server
// No fixed sun, no certain tomorrow.
// Runs natively via Antigravity's built-in `agy-node` runtime (zero external dependencies).
//
// Anti-flicker & low-CPU architecture:
// - Streams 48-108 s continuous pure-CSS @keyframes segments (~7x fewer host reloads, low CPU)
// - Aligns segment swaps to natural dark seams (scene = 0 between civilizations) whenever a rebirth occurs
// - Stages temp files in PLUGIN_DATA/.staging (outside the watched plugins/elsewhere tree)
// - Persists exact Yoshida-4 3D orbital state + civilization longevity chronicle in PLUGIN_DATA across restarts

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

const DAYS_PER_SEC = 18;    // 18 simulated days / real-second (~20 s per planetary year; rich three-body cadence)
const STEP_SEC = 1.0;       // 1.0 Hz smooth Catmull-Rom + 60fps CSS interpolation (18 simulated days/step)
const MIN_SEG_SEC = 75;     // Minimum 75 s before cutting on a natural dark civilization-rebirth seam
const MAX_SEG_SEC = 180;    // Maximum 180 s (3.0 min = ~9 simulated years) continuous segment (~450 KiB <= 512 KiB)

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

const engine = {
  galaxySeed: null,
  sky: null,
  sim: null,
  slot: 'a',
  paused: false,
  tickCount: 0,
  lastTickIso: null,
  lastSegSec: MAX_SEG_SEC,
  lastCutReason: 'init',
  lastError: null,
  lastHomeBytes: 0,
  lastChatBytes: 0,
  lastHeading: '',
  lastCaption: '',
  timer: null,
  startedAt: Date.now(),
};

function savePersistedState() {
  if (!engine.sim) return;
  try {
    fs.mkdirSync(PLUGIN_DATA, { recursive: true });
    const payload = {
      version: 2,
      galaxySeed: engine.galaxySeed,
      paused: engine.paused,
      slot: engine.slot,
      epoch: engine.sim.e,
      savedAt: new Date().toISOString(),
    };
    atomicWriteAbs(STATE_FILE, JSON.stringify(payload));
  } catch (_) {}
}

function loadPersistedState() {
  try {
    if (!fs.existsSync(STATE_FILE)) return false;
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (!saved || saved.version !== 2 || !saved.epoch || !saved.epoch.s) return false;
    engine.galaxySeed = Number(saved.galaxySeed) >>> 0;
    engine.paused = !!saved.paused;
    engine.slot = saved.slot === 'b' ? 'b' : 'a';
    engine.sky = buildSky(engine.galaxySeed);
    engine.sim = AfterEpoch.create(engine.galaxySeed, saved.epoch);
    return true;
  } catch (_) {
    return false;
  }
}

function initUniverse(seed) {
  const s = (seed === undefined ? randomBytes(4).readUInt32LE() : (Number(seed) >>> 0));
  engine.galaxySeed = s;
  engine.sky = buildSky(s);
  engine.sim = AfterEpoch.create(s);
  engine.tickCount = 0;
  engine.lastError = null;
  savePersistedState();
}

function clearTimer() {
  if (engine.timer) {
    clearTimeout(engine.timer);
    engine.timer = null;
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

function stepAndPublish() {
  if (engine.paused) return null;
  try {
    verifyElsewhere();
    if (!engine.sim || !engine.sky) {
      if (!loadPersistedState()) initUniverse();
      if (engine.paused) return null;
    }

    const seq = [lens.sample(engine.sim, engine.sim.sample())];
    const minSteps = Math.round(MIN_SEG_SEC / STEP_SEC);
    const maxSteps = Math.round(MAX_SEG_SEC / STEP_SEC);
    let cutReason = 'window-180s-dark-breath';

    for (let i = 1; i <= maxSteps; i++) {
      const s = engine.sim.advance(DAYS_PER_SEC * STEP_SEC);
      seq.push(lens.sample(engine.sim, s));
      if (i >= minSteps && engine.sim.e.justReborn) {
        cutReason = 'dark-rebirth-seam';
        break;
      }
    }

    // Display-only dark-sky breath at segment endpoints so Chromium's ~80 ms <img> decode
    // always lands in pure #08090c darkness (zero bright-planet pop flash), leaving physics untouched.
    seq[0] = { ...seq[0], scene: 0 };
    seq[seq.length - 1] = { ...seq[seq.length - 1], scene: 0 };

    const segSec = Number(((seq.length - 1) * STEP_SEC).toFixed(2));
    const { home: homeSvg, chat: chatSvg } = lens.render(seq, segSec, engine.sky, engine.galaxySeed);

    const hb = Buffer.byteLength(homeSvg, 'utf8');
    const cb = Buffer.byteLength(chatSvg, 'utf8');
    if (hb > 512 * 1024) throw Error('Home SVG exceeds 512 KiB: ' + hb);
    if (cb > 512 * 1024) throw Error('Chat SVG exceeds 512 KiB: ' + cb);

    const slot = engine.slot;
    engine.slot = slot === 'a' ? 'b' : 'a';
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

    engine.tickCount += 1;
    engine.lastTickIso = new Date().toISOString();
    engine.lastSegSec = segSec;
    engine.lastCutReason = cutReason;
    engine.lastHomeBytes = hb;
    engine.lastChatBytes = cb;
    engine.lastHeading = seq[seq.length - 1].heading;
    engine.lastCaption = seq[seq.length - 1].caption || seq[0].caption || '';
    engine.lastError = null;
    savePersistedState();
    scheduleNext(segSec);
    return getStatus();
  } catch (e) {
    engine.lastError = String(e && e.message ? e.message : e);
    scheduleNext(30);
    return null;
  }
}

function getStatus() {
  const e = engine.sim ? engine.sim.e : null;
  return {
    theme: 'No Fixed Sun（无定之日）',
    running: !engine.paused,
    engineVersion: '2.4 (Dual-Camera Sightline · Multi-Sun & Regional Extinction)',
    galaxySeed: engine.galaxySeed,
    currentSystemSeed: e ? e.seed : null,
    civilizationNumber: e ? e.number : 0,
    era: e ? e.era : null,
    civilizationState: e ? e.bioState : null,
    observationDay: e ? (e.endDay || Math.floor(e.s.t) + 1) : 0,
    observationYears: e ? Number(((e.endDay || Math.floor(e.s.t) + 1) / 365.25).toFixed(2)) : 0,
    temperatureC: e ? Number(e.tempC.toFixed(1)) : null,
    irradianceRatioFe: e ? Number(e.s.flux.toFixed(3)) : null,
    causeOfEnd: e ? (e.cause || null) : null,
    longestLivedRecord: e ? e.best : null,
    pastCivilizationsCount: e && Array.isArray(e.records) ? e.records.length : 0,
    heading: engine.lastHeading.replace(/\s+/g, ' ').trim(),
    caption: engine.lastCaption,
    segmentsStreamed: engine.tickCount,
    currentSegmentDurationSec: engine.lastSegSec,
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
  setTimeout(() => {
    if (!engine.sim || !engine.sky) {
      if (!loadPersistedState()) initUniverse();
    }
    if (!engine.paused) stepAndPublish();
  }, 150);
}

const TOOLS = [
  {
    name: 'no_fixed_sun_status',
    description: 'Inspect the live unscripted Yoshida-4 three-body simulation driving Elsewhere 04 · No Fixed Sun（无定之日）(civilization number, Three-Body Era, dehydration/rehydration state, temperature ℃, longevity record).',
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
    description: 'Pause live No Fixed Sun simulation updates (persisted across restarts until resumed).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'no_fixed_sun_resume',
    description: 'Resume live unscripted Yoshida-4 three-body simulation updates for No Fixed Sun.',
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
        serverInfo: { name: 'elsewhere-no-fixed-sun', version: '2.4.0' },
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
      payload = getStatus();
    } else if (name === 'no_fixed_sun_new_universe') {
      engine.paused = false;
      clearTimer();
      initUniverse(args.seed);
      payload = stepAndPublish() || getStatus();
    } else if (name === 'no_fixed_sun_pause') {
      engine.paused = true;
      clearTimer();
      savePersistedState();
      payload = getStatus();
    } else if (name === 'no_fixed_sun_resume') {
      engine.paused = false;
      savePersistedState();
      payload = stepAndPublish() || getStatus();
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
  clearTimer();
  savePersistedState();
  process.exit(0);
}
rl.on('close', shutdown);
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
