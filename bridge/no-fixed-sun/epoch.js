// No Fixed Sun · Three-Body Climate, Era Taxonomy & Civilization Chronicle Engine
// Separates:
// - Physical orbital kinematics & multi-star inverse-square irradiance (free.js)
// - Simplified radiative-balance climate estimate: gray-body Stefan-Boltzmann temperature (℃)
//   with a +33 K Earth-like greenhouse offset, linear ice-albedo ramp below 0℃, and 14-day thermal lag
// - Structured observation outcomes distinguishing:
//     * 'active'            : continuing free three-body evolution
//     * 'extinct'           : confirmed civilization extinction (collision, Roche, climate, rogue planet)
//     * 'escaped_alive'     : sustained hyperbolic stellar escape with a gravitationally bound living planet
//     * 'dissolved_binary'  : sustained hyperbolic escape of a third star while the planet remains in the binary
//     * 'observation_ended' : extreme long-period bound excursion (>120 AU sustained >1800 d); not escape or death
(function (root) {
  'use strict';
  const phys = root.NoFixedSunPhysics;
  const { cos, sin, PI, sqrt, exp, max, min, hypot, abs } = Math;

  const SIGMA = 5.670374419e-8;
  const SOLAR_CONST = 1361; // W/m^2 at 1 AU
  const BASE_ALBEDO = 0.30;
  const D = 0.125; // internal step = 3 hours

  const ESCAPE_DIST_AU = 26;      // Min isolation from both remaining stars for physical escape candidate
  const ESCAPE_HOLD_DAYS = 30;    // Sustained hysteresis days before confirming physical hyperbolic escape
  const EXTREME_BOUND_AU = 120;   // Extreme bound-orbit separation threshold (pure camera/observation transition)
  const EXTREME_HOLD_DAYS = 1800; // Sustained days (>100 real s) before ending observation of extreme bound orbit

  const sat = x => min(1, max(0, x));
  const ease = x => sat(x) ** 2 * (3 - 2 * sat(x));
  const round = (x, n = 2) => Number(x.toFixed(n));
  const gap = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  function hash(n) {
    n = (n + 0x9e3779b9) | 0;
    n = Math.imul(n ^ (n >>> 16), 0x21f0aaad);
    n = Math.imul(n ^ (n >>> 15), 0x735a2d97);
    return (n ^ (n >>> 15)) >>> 0;
  }

  // Simplified gray-body Stefan-Boltzmann equilibrium temperature (℃) with ice-albedo ramp.
  // Adds an Earth-like +33 K greenhouse offset so F = 1.0 F_e yields ~+14.6℃; not a full 3D GCM.
  function equilibriumTempC(flux) {
    const fW = max(0, flux) * SOLAR_CONST;
    if (fW <= 1e-6) return -270;
    const baseK = Math.pow((fW * (1 - BASE_ALBEDO)) / (4 * SIGMA), 0.25) + 33;
    const baseC = baseK - 273.15;
    let albedo = BASE_ALBEDO;
    if (baseC < 0) {
      const snow = min(1, -baseC / 24);
      albedo = BASE_ALBEDO + (0.58 - BASE_ALBEDO) * snow;
    }
    const eqK = Math.pow((fW * (1 - albedo)) / (4 * SIGMA), 0.25) + 33 * (1 - 0.35 * sat((albedo - 0.3) / 0.28));
    return max(-270, min(1600, eqK - 273.15));
  }

  function inferLegacyOutcome(cause) {
    if (!cause) return 'active';
    if (cause.startsWith('脱离三体')) return 'escaped_alive';
    if (cause.startsWith('第三颗恒星')) return 'dissolved_binary';
    if (cause.startsWith('恒星极远') || cause.startsWith('远距长周期') || cause.startsWith('轨道尺度')) return 'observation_ended';
    return 'extinct';
  }

  function init(seed, number, records = [], best = null, stats = null) {
    const s = phys.create(seed);
    const t0C = equilibriumTempC(s.flux);
    const st = stats || {};
    const extinctCount = max(0, Number(st.extinctCount) || 0);
    const survivedCount = max(0, Number(st.survivedCount) || 0);
    const transitionCount = max(0, Number(st.transitionCount) || 0);
    const endedCount = max(extinctCount + survivedCount + transitionCount, Number(st.endedCount) || 0);
    return {
      s,
      number,
      endedCount,
      extinctCount,
      survivedCount,
      transitionCount,
      records: Array.isArray(records) ? records.slice(-12) : [],
      best: best || null,
      outcome: 'active',
      age: 0,
      after: 0,
      cause: '',
      endDay: 0,
      clock: 0,
      camAngle: (seed % 360) * PI / 180,
      hot: 0,
      cold: 0,
      tempC: t0C,
      peak: s.flux,
      wave: null,
      pulse: 82,
      notice: '',
      era: '恒纪元',
      bioState: '浸泡',
      math: 0,
      when: -1e6,
      origin: null,
      mode: '',
      near: Infinity,
      priorGap: min(gap(s.p[2], s.p[0]), gap(s.p[2], s.p[1])),
      falling: false,
      quiet: 0,
      milestone: 0,
      escapeCandidate: -1,
      escapeHold: 0,
      farHold: 0,
      seed: s.seed,
      scale: null,
      x: 0,
      y: 0,
      dBars: [0.5, 0.5, 0.2],
      q: [[960, 510], [960, 510], [960, 510], [960, 510]],
      zDepth: [1, 1, 1, 1],
      ratio: 100,
      justReborn: false,
    };
  }

  function view(e, dt) {
    const s = e.s, p = s.p;
    // Gentle 3D camera orbital azimuth drift tuned for 18 days/s pace
    e.camAngle += dt * 0.0022;
    const ca = cos(e.camAngle), sa = sin(e.camAngle);
    const tilt = 0.42 + 0.08 * sin(e.camAngle * 0.35);
    const ct = cos(tilt), st = sin(tilt);

    const [m0, m1, m2] = s.mass;
    const mt = m0 + m1 + m2;
    const cx = (m0 * p[0][0] + m1 * p[1][0] + m2 * p[2][0]) / mt;
    const cy = (m0 * p[0][1] + m1 * p[1][1] + m2 * p[2][1]) / mt;
    const cz = (m0 * p[0][2] + m1 * p[1][2] + m2 * p[2][2]) / mt;

    const rx = [], ry = [], rz = [];
    for (let i = 0; i < 4; i++) {
      const dx = p[i][0] - cx, dy = p[i][1] - cy, dz = p[i][2] - cz;
      const x1 = dx * ca + dz * sa;
      const z1 = -dx * sa + dz * ca;
      const y2 = -dy * ct + z1 * st;
      const z2 = dy * st + z1 * ct;
      rx.push(x1); ry.push(y2); rz.push(z2);
    }

    const l = min(...rx), r = max(...rx), u = min(...ry), b = max(...ry);
    const midx = (l + r) / 2, midy = (u + b) / 2;
    const span = max(2.6, r - l, (b - u) * 1.48);
    const goal = min(172, 520 / span);
    const alpha = e.scale === null ? 1 : 1 - exp(-dt / 15);
    e.x += alpha * (midx - e.x);
    e.y += alpha * (midy - e.y);
    e.scale = (e.scale ?? goal) + alpha * (goal - (e.scale ?? goal));
    const S = min(e.scale, 640 / max(0.1, r - e.x, e.x - l), 315 / max(0.1, b - e.y, e.y - u));

    e.q = [];
    e.zDepth = [];
    for (let i = 0; i < 4; i++) {
      const persp = 1 / max(0.62, min(1.45, 1 - rz[i] * 0.038));
      e.q.push([960 + S * (rx[i] - e.x) * persp, 510 + S * (ry[i] - e.y) * persp]);
      e.zDepth.push(persp);
    }
    e.ratio = S;
  }

  function event(e, name, eq) {
    e.notice = name;
    e.math = eq;
    e.when = e.clock;
  }

  // Unified observation completion handler that strictly distinguishes:
  //   'extinct' | 'escaped_alive' | 'dissolved_binary' | 'observation_ended'
  function finishObservation(e, outcome, cause) {
    if (e.outcome !== 'active') return;
    e.outcome = outcome;
    e.cause = cause;
    e.endDay = max(1, Math.ceil(e.s.t));
    e.after = 0;
    if (outcome === 'extinct') {
      e.origin = e.q[3].slice();
      e.extinctCount = (Number(e.extinctCount) || 0) + 1;
    } else if (outcome === 'escaped_alive') {
      e.origin = null;
      e.survivedCount = (Number(e.survivedCount) || 0) + 1;
    } else {
      e.origin = null;
      e.transitionCount = (Number(e.transitionCount) || 0) + 1;
    }
    e.endedCount = (Number(e.endedCount) || 0) + 1;
    const rec = {
      number: e.number,
      days: e.endDay,
      observedDays: e.endDay,
      outcome,
      cause,
      seed: e.seed,
    };
    e.records.push(rec);
    if (e.records.length > 12) e.records.shift();
    if (!e.best || rec.observedDays > (e.best.observedDays || e.best.days || 0)) e.best = rec;
    event(e, cause, outcome === 'extinct' ? 4 : 0);
  }

  function compressBar(distAU) {
    let v = distAU;
    if (v > 5 && v <= 12) v = 5 + 0.45 * (v - 5);
    else if (v > 12) v = 8.15;
    return sat(v / 8.5);
  }

  // Evaluate whether the three-body system satisfies physical hyperbolic escape criteria
  // (sustained outward hyperbolic velocity relative to a bound inner binary), plus separate
  // tracking for extreme bound excursions (>120 AU sustained >1800 d).
  function evaluateSystemSeparation(e, d) {
    const s = e.s, m = s.mass, p = s.p, v = s.v;
    const totalM = m[0] + m[1] + m[2];

    let escIdx = -1;
    let escA = -1, escB = -1;
    let maxIsoMin = 0;

    for (let k = 0; k < 3; k++) {
      const a = (k + 1) % 3, b = (k + 2) % 3;
      const dka = gap(p[k], p[a]), dkb = gap(p[k], p[b]);
      const isoMin = min(dka, dkb);
      if (isoMin > maxIsoMin) maxIsoMin = isoMin;
      if (isoMin <= ESCAPE_DIST_AU) continue;

      const dab = gap(p[a], p[b]);
      const mab = m[a] + m[b];
      const cmx = (m[a] * p[a][0] + m[b] * p[b][0]) / mab;
      const cmy = (m[a] * p[a][1] + m[b] * p[b][1]) / mab;
      const cmz = (m[a] * p[a][2] + m[b] * p[b][2]) / mab;
      const vcmx = (m[a] * v[a][0] + m[b] * v[b][0]) / mab;
      const vcmy = (m[a] * v[a][1] + m[b] * v[b][1]) / mab;
      const vcmz = (m[a] * v[a][2] + m[b] * v[b][2]) / mab;

      const rx = p[k][0] - cmx, ry = p[k][1] - cmy, rz = p[k][2] - cmz;
      const dist = hypot(rx, ry, rz);
      if (dist <= ESCAPE_DIST_AU) continue;

      const vx = v[k][0] - vcmx, vy = v[k][1] - vcmy, vz = v[k][2] - vcmz;
      const rdot = (rx * vx + ry * vy + rz * vz) / dist;
      const relEnergy = 0.5 * (vx * vx + vy * vy + vz * vz) - phys.G * totalM / dist;

      // Require remaining pair {a, b} to be genuinely bound and compact relative to dist
      const vabx = v[b][0] - v[a][0], vaby = v[b][1] - v[a][1], vabz = v[b][2] - v[a][2];
      const pairEnergy = 0.5 * (vabx * vabx + vaby * vaby + vabz * vabz) - phys.G * mab / max(dab, 1e-9);
      const innerPairBound = pairEnergy < 0 && dab < 0.35 * dist;

      if (rdot > 0 && relEnergy > 0 && innerPairBound) {
        escIdx = k;
        escA = a;
        escB = b;
        break;
      }
    }

    if (escIdx >= 0) {
      if (e.escapeCandidate === escIdx) e.escapeHold += D;
      else { e.escapeCandidate = escIdx; e.escapeHold = D; }

      if (e.escapeHold >= ESCAPE_HOLD_DAYS) {
        const k = escIdx, a = escA, b = escB;
        // True two-body gravitational binding check between planet and escaping star k
        const rpk = d[k];
        const vpkx = v[3][0] - v[k][0], vpky = v[3][1] - v[k][1], vpkz = v[3][2] - v[k][2];
        const ePK = 0.5 * (vpkx * vpkx + vpky * vpky + vpkz * vpkz) - phys.G * m[k] / max(rpk, 1e-9);
        const aPK = ePK < 0 ? (-phys.G * m[k] / (2 * ePK)) : Infinity;
        const planetBoundToK = ePK < 0 && rpk < 5.0 && aPK > 0 && aPK < 6.5 && d[a] > 20 && d[b] > 20;

        if (planetBoundToK && e.hot < 8 && e.cold < 20) {
          return { outcome: 'escaped_alive', cause: '脱离三体系统 · 观测结束时文明仍在延续' };
        }

        // Check whether planet remains gravitationally bound to the surviving inner binary {a, b}
        const mab = m[a] + m[b];
        const cmx = (m[a] * p[a][0] + m[b] * p[b][0]) / mab;
        const cmy = (m[a] * p[a][1] + m[b] * p[b][1]) / mab;
        const cmz = (m[a] * p[a][2] + m[b] * p[b][2]) / mab;
        const vcmx = (m[a] * v[a][0] + m[b] * v[b][0]) / mab;
        const vcmy = (m[a] * v[a][1] + m[b] * v[b][1]) / mab;
        const vcmz = (m[a] * v[a][2] + m[b] * v[b][2]) / mab;
        const rpab = hypot(p[3][0] - cmx, p[3][1] - cmy, p[3][2] - cmz);
        const vpab2 = (v[3][0] - vcmx) ** 2 + (v[3][1] - vcmy) ** 2 + (v[3][2] - vcmz) ** 2;
        const ePAB = 0.5 * vpab2 - phys.G * mab / max(rpab, 1e-9);

        if (ePAB < 0 && rpab < 12.0) {
          return { outcome: 'dissolved_binary', cause: '第三颗恒星逃逸 · 转向下一三体星系' };
        }
        // Planet is unbound (merely passing near k or flung freely) — do NOT claim escaped_alive;
        // let free dynamics continue until natural capture or rogue-planet freeze.
      }
    } else {
      e.escapeCandidate = -1;
      e.escapeHold = 0;
    }

    // Separate observation-only fallback for extreme bound long-period excursions (>120 AU sustained >1800 d).
    // Never mislabeled as physical escape or civilization extinction.
    if (maxIsoMin > EXTREME_BOUND_AU) {
      e.farHold = (Number(e.farHold) || 0) + D;
      if (e.farHold >= EXTREME_HOLD_DAYS) {
        return { outcome: 'observation_ended', cause: '远距长周期轨道 · 观测站转向下一星系' };
      }
    } else {
      e.farHold = 0;
    }

    return null;
  }

  function tick(e) {
    const s = e.s;
    e.clock += D;
    e.justReborn = false;
    if (!s.collision) phys.step(s, D);
    view(e, D);

    const eqC = equilibriumTempC(s.flux);
    e.tempC += (eqC - e.tempC) * (1 - exp(-D / 14));
    e.peak = max(s.flux, e.peak);

    const d = [0, 1, 2].map(i => gap(s.p[3], s.p[i]));
    e.dBars = d.map(compressBar);
    const wide = min(...d);
    const pair = min(gap(s.p[0], s.p[1]), gap(s.p[1], s.p[2]), gap(s.p[2], s.p[0]));
    e.near = wide;

    // Rogue planet escape (planet flung > 16 AU from all three stars -> eternal deep freeze)
    const allFar = d.every(x => x > 16);

    if (e.outcome !== 'active') {
      e.after += D;
      return;
    }

    // 1. Confirmed physical extinction events
    if (s.collision) {
      const msg = s.collision === 'roche'
        ? '坠入洛希极限 · 大撕裂，文明覆灭'
        : s.collision === 'stars'
          ? '双星相撞 · 观测中断'
          : '行星坠入恒星 · 文明覆灭';
      finishObservation(e, 'extinct', msg);
      return;
    }
    if (allFar) {
      finishObservation(e, 'extinct', '三飞星逃逸 · 永夜冰封，文明覆灭');
      return;
    }

    // 2. Three-Body Era & Dehydration classification
    const lingkong = d.filter(x => x < 0.52).length;
    const feixing = e.tempC < -55 ? d.filter(x => x > 2.8).length : 0;
    const stable = e.tempC >= -45 && e.tempC <= 65;

    if (lingkong === 3) e.era = '三日凌空';
    else if (lingkong === 2) e.era = '双日凌空';
    else if (lingkong === 1) e.era = '巨日凌空';
    else if (feixing === 3) e.era = '三飞星';
    else if (feixing === 2) e.era = '双飞星';
    else if (feixing === 1) e.era = '飞星';
    else e.era = stable ? '恒纪元' : '乱纪元';

    e.bioState = stable ? '浸泡' : '脱水';

    // Dehydration gives resilience until truly catastrophic heat or deep freeze
    e.hot = max(0, e.hot + D * (e.tempC > 95 ? (e.tempC - 95) / 40 : -0.32));
    e.cold = max(0, e.cold + D * (e.tempC < -62 ? (-62 - e.tempC) / 30 : -0.28));

    if (e.hot >= 10 || e.cold >= 26) {
      const cause = e.hot >= 10
        ? (lingkong >= 2 ? e.era + ' · 烈焰焚世，文明覆灭' : '持续高温 · 文明覆灭')
        : (feixing >= 2 ? e.era + ' · 全球冰封，文明覆灭' : '漫长严寒 · 全球冰封');
      finishObservation(e, 'extinct', cause);
      return;
    }

    // 3. Separate physical stellar escape / observation transition evaluation (non-extinction)
    const sepEvent = evaluateSystemSeparation(e, d);
    if (sepEvent) {
      finishObservation(e, sepEvent.outcome, sepEvent.cause);
      return;
    }

    const danger = !stable || s.flux > 2.2 || s.flux < 0.42;
    const eventMode = lingkong >= 2 ? '凌空'
      : feixing >= 2 ? '飞星'
        : e.tempC > 75 ? '热浪'
          : e.tempC < -50 ? '严寒'
            : pair < 1.0 ? '近掠'
              : stable ? '恒纪元' : '乱纪元';

    const distance = min(gap(s.p[2], s.p[0]), gap(s.p[2], s.p[1]));
    const approach = distance < e.priorGap;
    const pass = e.falling && !approach && distance < 3.6;
    const crosses = [4.0, 2.4, 1.4].some(limit => distance < limit && e.priorGap >= limit);
    e.falling = approach;
    e.priorGap = distance;

    e.quiet = (stable && abs(e.tempC - 15) < 18) ? e.quiet + D : 0;
    const year = Math.floor(s.t / 365.25);

    if (e.mode !== eventMode) {
      const status = {
        '凌空': [e.era + ' · 文明脱水避险', 2],
        '飞星': [e.era + ' · 冰层正在扩张', 2],
        '热浪': ['乱纪元热浪 · 脱水休眠', 2],
        '严寒': ['乱纪元严寒 · 脱水休眠', 2],
        '近掠': ['两颗恒星近距离引力交会', 1],
        '乱纪元': ['进入乱纪元 · 气候失稳', 2],
        '恒纪元': ['重回恒纪元 · 文明浸泡复苏', 3],
      };
      if (!e.mode) event(e, '收到第一组有规律的脉冲', 0);
      else if (danger || e.clock - e.when > 14 || eventMode === '恒纪元') event(e, ...status[eventMode]);
      e.mode = eventMode;
    } else if (!danger && e.clock - e.when > 38) {
      if (pass) event(e, '第三颗恒星掠过近点', 1);
      else if (crosses) event(e, '第三颗恒星正在靠近', 1);
      else if (e.quiet >= 120 && e.quiet < 120.2) event(e, '海洋仍在发出回声', 3);
      else if (e.milestone < year) { e.milestone = year; event(e, '恒纪元延续 · 收到海浪回声', 0); }
    }

    if (e.pulse <= 0) {
      e.pulse = 88;
      e.wave = e.q[3].slice();
    }
    e.pulse -= D;
  }

  function sample(e) {
    const s = e.s;
    const age = e.clock - e.when;
    const outcome = e.outcome || inferLegacyOutcome(e.cause);
    const ended = outcome !== 'active';
    const deceased = outcome === 'extinct';
    const survived = ended && !deceased;
    const f = s.flux;
    const A = e.after;
    const cycleFade = ease(e.clock / 14);
    const glow = sat((Math.log(max(0.95, f)) - 0.3) / 2.9);

    let text = age < 78 ? e.notice : '';
    let math = e.math;
    let eqA = ease(age / 15) * (1 - ease((age - 50) / 20));
    let msgA = ease(age / 6) * (1 - ease((age - 58) / 20));

    if (deceased) {
      text = A < 55 ? e.cause : A < 130 ? '最后一组信号仍在传播' : '';
      math = 4;
      eqA = ease((A - 30) / 20) * (1 - ease((A - 95) / 20));
      msgA = A < 55
        ? ease(A / 5) * (1 - ease((A - 45) / 10))
        : ease((A - 55) / 13) * (1 - ease((A - 112) / 18));
    } else if (survived) {
      // Quiet departure record for living civilizations leaving observation — no death equation or echo
      text = A < 70 ? e.cause : A < 132 ? '观测站转向下一片星域' : '';
      math = 0;
      eqA = 0;
      msgA = A < 70
        ? ease(A / 6) * (1 - ease((A - 58) / 12))
        : ease((A - 70) / 12) * (1 - ease((A - 116) / 16));
    }

    const M = {};
    M.scene = round(cycleFade * (1 - ease((A - 140) / 19)), 3);
    M.outcome = outcome;
    M.deceased = deceased;
    M.survived = survived;
    M.after = round(A, 1);

    s.mass.forEach((m, i) => {
      M['s' + i] = e.q[i].map(a => round(a, 1)).join(' ');
      const zScale = 0.82 + 0.24 * e.zDepth[i];
      M['r' + i] = round((0.46 + 0.40 * sqrt(s.lum[i])) * min(1.48, max(0.76, (e.ratio / 82) ** 0.32)) * zScale, 3);
    });

    const point = e.q[3];
    M.point = point.map(a => round(a, 1)).join(' ');

    // Surviving civilizations keep their living cyan ocean glow & avoid ash/dying fade!
    const activeFactor = e.bioState === '浸泡' ? 1.0 : 0.42;
    const extinctFade = deceased ? (1 - ease(A / 5)) : 1;
    M.blue = round(activeFactor * (1 - glow * 0.72) * extinctFade, 3);
    M.ash = round((deceased ? 0.65 : (e.bioState === '脱水' ? 0.45 : 0.08)) * (deceased ? (1 - 0.85 * ease(A / 85)) : 1), 3);
    M.burn = round(min(1, glow ** 2 + 0.30 * ease(e.hot / 12)) * (deceased ? (1 - ease(A / 15)) : 1), 3);

    const source = deceased ? (e.origin || point) : (e.wave || point);
    M.pulse = source.map(a => round(a, 1)).join(' ');
    const pa = deceased ? A : 88 - e.pulse;
    M.rad = round(4 + pa * (deceased ? 7.5 : 1.7), 1);
    M.echo = survived ? 0 : round(deceased ? ease(pa / 3) * 0.36 * (1 - ease(pa / 142)) : 0.34 * ease(pa / 4) * (1 - ease(pa / 46)), 3);

    M.b0 = round(max(0.05, e.dBars[0]), 3);
    M.b1 = round(max(0.05, e.dBars[1]), 3);
    M.b2 = round(max(0.05, e.dBars[2]), 3);

    M.form1 = math === 1 ? round(eqA * 0.58, 3) : 0;
    M.form2 = math === 2 ? round(eqA * 0.64, 3) : 0;
    M.form3 = math === 3 ? round(eqA * 0.54, 3) : 0;
    M.form4 = math === 4 ? round(eqA * 0.58, 3) : 0;

    const tempStr = (e.tempC >= 0 ? '+' : '') + e.tempC.toFixed(1) + '℃';
    const dayInt = e.endDay || (Math.floor(s.t) + 1);
    const years = (dayInt / 365.25).toFixed(1);
    M.ratio = 'F / Fₑ = ' + (f < 0.01 ? f.toExponential(1) : f.toFixed(2)) + '  ·  ' + tempStr;

    const eraTag = deceased
      ? '文明终结'
      : outcome === 'escaped_alive'
        ? '脱离三体系统'
        : survived
          ? '观测转场'
          : (e.era + ' · ' + e.bioState);
    M.heading = '第 ' + String(e.number).padStart(2, '0') + ' 号文明  ·  ' + eraTag + '  ·  ' + tempStr;
    M.headA = round(0.80 * (1 - ease((A - 68) / 24)), 3);

    if (text) {
      M.caption = text;
      M.msgA = round(msgA * 0.86, 3);
    } else {
      const bestDays = e.best ? (e.best.observedDays || e.best.days || 0) : 0;
      const bestTxt = e.best ? ('  ·  极值 #' + String(e.best.number).padStart(2, '0') + ' (' + (bestDays / 365.25).toFixed(1) + '年)') : '';
      M.caption = '已观测 ' + dayInt + ' 日 (' + years + '年)' + bestTxt;
      M.msgA = round(0.56 * (1 - ease((A - 68) / 24)), 3);
    }

    return M;
  }

  function create(seed, saved) {
    let e;
    if (saved && saved.s && Array.isArray(saved.s.p)) {
      e = Object.assign({}, saved);
      if (e.near === null || e.near === undefined) e.near = Infinity;
      if (!Array.isArray(e.records)) e.records = [];
      if (typeof e.outcome !== 'string') e.outcome = inferLegacyOutcome(e.cause);
      if (typeof e.endedCount !== 'number' || !Number.isFinite(e.endedCount)) {
        e.endedCount = max(e.records.length, (Number(e.number) || 1) - (e.outcome === 'active' ? 1 : 0));
      }
      if (typeof e.extinctCount !== 'number' || !Number.isFinite(e.extinctCount)) {
        // Migrate v2/v3 saves: preserve observed survivor/transition records accurately
        let surv = 0, trans = 0;
        for (const r of e.records) {
          const ro = r.outcome || inferLegacyOutcome(r.cause);
          if (ro === 'escaped_alive') surv++;
          else if (ro === 'dissolved_binary' || ro === 'observation_ended') trans++;
        }
        e.survivedCount = max(0, Number(e.survivedCount) || surv);
        e.transitionCount = max(0, Number(e.transitionCount) || trans);
        e.extinctCount = max(0, e.endedCount - e.survivedCount - e.transitionCount);
      } else {
        e.survivedCount = max(0, Number(e.survivedCount) || 0);
        e.transitionCount = max(0, Number(e.transitionCount) || 0);
        e.endedCount = max(e.endedCount, e.extinctCount + e.survivedCount + e.transitionCount);
      }
      if (typeof e.escapeCandidate !== 'number') e.escapeCandidate = -1;
      if (typeof e.escapeHold !== 'number') e.escapeHold = 0;
      if (typeof e.farHold !== 'number') e.farHold = 0;
      if (typeof e.camAngle !== 'number') e.camAngle = 0;
      if (typeof e.tempC !== 'number') e.tempC = equilibriumTempC(e.s.flux);
      if (!e.era) e.era = '恒纪元';
      if (!e.bioState) e.bioState = '浸泡';
      view(e, 0);
    } else {
      e = init(seed, 1);
      view(e, 0);
      e.wave = e.q[3].slice();
      e.pulse = 88;
      e.mode = '恒纪元';
      event(e, '收到第一组有规律的脉冲', 0);
      e.when = -6;
    }
    let buffer = 0;
    return {
      get e() { return e; },
      sample: () => sample(e),
      advance(days) {
        let reborn = false;
        buffer += days;
        while (buffer + 1e-9 >= D) {
          buffer -= D;
          tick(e);
          if (e.outcome !== 'active' && e.after >= 160) {
            e = init(hash(e.seed), e.number + 1, e.records, e.best, {
              endedCount: e.endedCount,
              extinctCount: e.extinctCount,
              survivedCount: e.survivedCount,
              transitionCount: e.transitionCount,
            });
            reborn = true;
            view(e, 0);
          }
        }
        e.justReborn = reborn;
        return sample(e);
      },
    };
  }

  root.NoFixedSunEpoch = {
    create, equilibriumTempC,
    ESCAPE_DIST_AU, ESCAPE_HOLD_DAYS, EXTREME_BOUND_AU, EXTREME_HOLD_DAYS,
  };
})(globalThis);
