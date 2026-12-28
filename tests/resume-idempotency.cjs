'use strict';
// Regression tests for idempotent pause/resume, playback synchronization, restart continuity,
// publish-failure rollback, and legacy save migration in bridge/no-fixed-sun/mcp_server.cjs.
// Runs in an isolated temporary directory — never touches the live installed plugin or user saves.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function copyPlugin(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'docs' || ent.name === 'tests') continue;
    const sp = path.join(src, ent.name), dp = path.join(dst, ent.name);
    if (ent.isDirectory()) copyPlugin(sp, dp);
    else fs.copyFileSync(sp, dp);
  }
}

function makeSandbox(prefix) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'elsewhere-' + prefix + '-'));
  const pluginRoot = path.join(base, 'plugin');
  const pluginData = path.join(base, 'data');
  copyPlugin(REPO_ROOT, pluginRoot);
  fs.mkdirSync(pluginData, { recursive: true });
  return {
    base, pluginRoot, pluginData,
    cleanup() { fs.rmSync(base, { recursive: true, force: true }); },
  };
}

function startMcp(pluginRoot, pluginData) {
  const child = spawn(process.execPath, [path.join(pluginRoot, 'bridge', 'no-fixed-sun', 'mcp_server.cjs'), '--dual-camera-v26'], {
    env: { ...process.env, PLUGIN_ROOT: pluginRoot, PLUGIN_DATA: pluginData },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let buf = '', nextId = 1;
  const pending = new Map();
  child.stdout.on('data', chunk => {
    buf += chunk.toString('utf8');
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (pending.has(msg.id)) {
        const res = pending.get(msg.id);
        pending.delete(msg.id);
        res(msg);
      }
    }
  });
  function rpc(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('RPC timeout: ' + method)), 20000);
      pending.set(id, msg => { clearTimeout(t); resolve(msg); });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async function call(name, args = {}) {
    const resp = await rpc('tools/call', { name, arguments: args });
    assert.ok(!resp.error, 'Unexpected MCP tool error: ' + JSON.stringify(resp.error));
    return JSON.parse(resp.result.content[0].text);
  }
  async function stop() {
    child.stdin.end();
    await new Promise(r => child.once('exit', r));
  }
  return { rpc, call, stop };
}

test('Seed 19: duplicate resume after restart never skips time or civilizations', async () => {
  const sb = makeSandbox('seed19-resume');
  try {
    const m1 = startMcp(sb.pluginRoot, sb.pluginData);
    await m1.rpc('initialize', { protocolVersion: '2024-11-05' });

    const s1 = await m1.call('no_fixed_sun_new_universe', { seed: 19 });
    assert.equal(s1.civilizationNumber, 1);
    assert.equal(s1.observationDay, 1);

    await sleep(1100);
    const s2 = await m1.call('no_fixed_sun_status');
    assert.equal(s2.civilizationNumber, 1);
    assert.ok(s2.observationDay >= 15 && s2.observationDay <= 40, 'Natural ~1.1s advance: day=' + s2.observationDay);

    const s3 = await m1.call('no_fixed_sun_pause');
    assert.equal(s3.running, false);
    assert.equal(s3.civilizationNumber, 1);
    const pausedDay = s3.observationDay;
    await m1.stop();

    const m2 = startMcp(sb.pluginRoot, sb.pluginData);
    await m2.rpc('initialize', { protocolVersion: '2024-11-05' });
    await sleep(400);
    const s4 = await m2.call('no_fixed_sun_status');
    assert.equal(s4.running, false);
    assert.equal(s4.civilizationNumber, 1);
    assert.equal(s4.observationDay, pausedDay);

    const s5 = await m2.call('no_fixed_sun_resume');
    assert.equal(s5.running, true);
    assert.equal(s5.civilizationNumber, 1);
    assert.equal(s5.observationDay, pausedDay);
    const segsBefore = s5.segmentsStreamed;
    const pubBefore = s5.publishCount;
    const slotBefore = s5.activeSlot;
    const themePath = path.join(sb.pluginRoot, 'themes', 'no-fixed-sun-dark.json');
    const mtimeBefore = fs.statSync(themePath).mtimeMs;

    // 10 consecutive redundant resume calls while already running
    for (let i = 0; i < 10; i++) {
      const r = await m2.call('no_fixed_sun_resume');
      assert.equal(r.running, true);
      assert.equal(r.civilizationNumber, 1, 'Redundant resume #' + i + ' must not jump civ');
      assert.equal(r.segmentsStreamed, segsBefore, 'Redundant resume must not advance segment count');
      assert.equal(r.publishCount, pubBefore, 'Redundant resume must not rewrite SVGs');
      assert.equal(r.activeSlot, slotBefore, 'Redundant resume must not flip SVG slot');
    }
    assert.equal(fs.statSync(themePath).mtimeMs, mtimeBefore, 'Theme JSON untouched by redundant resume calls');
    await m2.stop();
  } finally {
    sb.cleanup();
  }
});

test('Idempotent pause (10x) and new_universe -> immediate resume', async () => {
  const sb = makeSandbox('idempotent-pause');
  try {
    const m = startMcp(sb.pluginRoot, sb.pluginData);
    // Call new_universe immediately before 150ms startup timer finishes (tests early-request race)
    const s0 = await m.call('no_fixed_sun_new_universe', { seed: 7 });
    assert.equal(s0.running, true);
    assert.equal(s0.civilizationNumber, 1);
    const pub0 = s0.publishCount;

    // Immediate resume right after new_universe must be a pure no-op
    const sImm = await m.call('no_fixed_sun_resume');
    assert.equal(sImm.publishCount, pub0);
    assert.equal(sImm.civilizationNumber, 1);

    // Pause once, then call pause 10 more times
    const p0 = await m.call('no_fixed_sun_pause');
    assert.equal(p0.running, false);
    assert.equal(p0.playbackSync, 'frozen-static-snapshot');
    const pubP = p0.publishCount;
    const slotP = p0.activeSlot;
    const themePath = path.join(sb.pluginRoot, 'themes', 'no-fixed-sun-dark.json');
    const mtimeP = fs.statSync(themePath).mtimeMs;

    for (let i = 0; i < 10; i++) {
      const pi = await m.call('no_fixed_sun_pause');
      assert.equal(pi.running, false);
      assert.equal(pi.publishCount, pubP, 'Redundant pause #' + i + ' must not re-publish');
      assert.equal(pi.activeSlot, slotP, 'Redundant pause must not flip slot');
      assert.equal(pi.observationDay, p0.observationDay);
    }
    assert.equal(fs.statSync(themePath).mtimeMs, mtimeP, 'Theme JSON untouched by redundant pause calls');
    await m.stop();
  } finally {
    sb.cleanup();
  }
});

test('20 consecutive Pause -> Resume cycles stay continuous without jumping civilizations', async () => {
  const sb = makeSandbox('20-cycles');
  try {
    const m = startMcp(sb.pluginRoot, sb.pluginData);
    const start = await m.call('no_fixed_sun_new_universe', { seed: 19 });
    let lastDay = start.observationDay;
    let lastCiv = start.civilizationNumber;

    for (let c = 0; c < 20; c++) {
      const p = await m.call('no_fixed_sun_pause');
      assert.equal(p.running, false);
      assert.equal(p.civilizationNumber, lastCiv, 'Cycle ' + c + ' pause must stay on Civ ' + lastCiv);
      assert.ok(p.observationDay >= lastDay && p.observationDay - lastDay <= 36,
        'Cycle ' + c + ' day continuity: ' + lastDay + ' -> ' + p.observationDay);
      lastDay = p.observationDay;

      const r = await m.call('no_fixed_sun_resume');
      assert.equal(r.running, true);
      assert.equal(r.civilizationNumber, lastCiv, 'Cycle ' + c + ' resume must stay on Civ ' + lastCiv);
      assert.equal(r.observationDay, lastDay, 'Cycle ' + c + ' resume must restart at exact paused day');
    }
    await m.stop();
  } finally {
    sb.cleanup();
  }
});

test('Running shutdown -> restart preserves live timeline and legacy v2/v3 save migration works', async () => {
  const sb = makeSandbox('restart-migrate');
  try {
    // Running shutdown -> restart continuity
    const m1 = startMcp(sb.pluginRoot, sb.pluginData);
    await m1.call('no_fixed_sun_new_universe', { seed: 10 });
    await sleep(1200);
    const beforeStop = await m1.call('no_fixed_sun_status');
    await m1.stop();

    const m2 = startMcp(sb.pluginRoot, sb.pluginData);
    const afterStart = await m2.call('no_fixed_sun_status');
    assert.equal(afterStart.running, true);
    assert.equal(afterStart.galaxySeed, 10);
    assert.equal(afterStart.civilizationNumber, beforeStop.civilizationNumber);
    assert.ok(Math.abs(afterStart.observationDay - beforeStop.observationDay) <= 36,
      'Running restart continuity: ' + beforeStop.observationDay + ' -> ' + afterStart.observationDay);
    await m2.stop();

    // Legacy v2 save migration with trailing 12 records + survivor record
    const stateFile = path.join(sb.pluginData, 'no-fixed-sun-universe.json');
    const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    saved.version = 2;
    delete saved.epoch.outcome;
    delete saved.epoch.endedCount;
    delete saved.epoch.extinctCount;
    delete saved.epoch.survivedCount;
    delete saved.epoch.transitionCount;
    saved.epoch.number = 480;
    saved.epoch.cause = '';
    saved.epoch.records = [
      { number: 465, days: 729138, cause: '脱离三体引力 · 驶入单星恒纪元', seed: 1354716982 },
      { number: 479, days: 412, cause: '持续高温 · 文明覆灭', seed: 999 },
    ];
    saved.epoch.best = saved.epoch.records[0];
    fs.writeFileSync(stateFile, JSON.stringify(saved), 'utf8');

    const m3 = startMcp(sb.pluginRoot, sb.pluginData);
    const st3 = await m3.call('no_fixed_sun_status');
    assert.equal(st3.civilizationNumber, 480);
    assert.equal(st3.pastCivilizationsCount, 479);
    assert.equal(st3.survivedCivilizationsCount, 1);
    assert.equal(st3.extinctCivilizationsCount, 478);
    assert.equal(st3.longestObservedRecord.number, 465);
    assert.equal(st3.longestObservedRecord.observedDays, 729138);
    await m3.stop();
  } finally {
    sb.cleanup();
  }
});

test('Publish failure during resume rolls back cleanly to paused state without skipping time', async () => {
  const sb = makeSandbox('resume-rollback');
  try {
    const m = startMcp(sb.pluginRoot, sb.pluginData);
    await m.call('no_fixed_sun_new_universe', { seed: 19 });
    const paused = await m.call('no_fixed_sun_pause');
    const pausedDay = paused.observationDay;

    // Corrupt plugin.json name temporarily to trigger verifyElsewhere() failure during resume
    const pjPath = path.join(sb.pluginRoot, 'plugin.json');
    const origPj = fs.readFileSync(pjPath, 'utf8');
    fs.writeFileSync(pjPath, origPj.replace('"elsewhere"', '"broken-test"'), 'utf8');

    const failed = await m.call('no_fixed_sun_resume');
    assert.equal(failed.running, false, 'Failed resume must roll back to paused');
    assert.ok(failed.error && failed.error.length > 0, 'Error reported cleanly');
    assert.equal(failed.observationDay, pausedDay, 'Failed resume must not advance physics clock');

    // Restore plugin.json and resume cleanly from exact paused day
    fs.writeFileSync(pjPath, origPj, 'utf8');
    const ok = await m.call('no_fixed_sun_resume');
    assert.equal(ok.running, true);
    assert.equal(ok.error, null);
    assert.equal(ok.civilizationNumber, 1);
    assert.equal(ok.observationDay, pausedDay, 'Recovery after failed resume preserves exact day');
    await m.stop();
  } finally {
    sb.cleanup();
  }
});
