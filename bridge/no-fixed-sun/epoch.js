// No Fixed Sun · Three-Body Climate, Era Taxonomy & Civilization Chronicle Engine
// Separates:
// - Physical orbital kinematics & multi-star inverse-square irradiance (free.js)
// - Simplified radiative-balance climate estimate: gray-body Stefan-Boltzmann temperature (℃)
//   with a +33 K Earth-like greenhouse offset, linear ice-albedo ramp below 0℃, and 14-day thermal lag
// - Stylized Three-Body era taxonomy & civilization resilience (浸泡 / 脱水, unbounded longevity chronicle)
(function (root) {
  'use strict';
  const phys = root.NoFixedSunPhysics;
  const { cos, sin, PI, sqrt, exp, max, min, hypot, abs } = Math;

  const SIGMA = 5.670374419e-8;
  const SOLAR_CONST = 1361; // W/m^2 at 1 AU
  const BASE_ALBEDO = 0.30;
  const D = 0.125; // internal step = 3 hours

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

  function init(seed, number, records = [], best = null, endedCount = 0) {
    const s = phys.create(seed);
    const t0C = equilibriumTempC(s.flux);
    return {
      s,
      number,
      endedCount: max(0, Number(endedCount) || 0),
      records: Array.isArray(records) ? records.slice(-12) : [],
      best: best || null,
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
    // Gentle 3D camera orbital azimuth drift tuned for 18 days/s pace (~2.3 deg/s serene drift)
    e.camAngle += dt * 0.0022;
    const ca = cos(e.camAngle), sa = sin(e.camAngle);
    const tilt = 0.42 + 0.08 * sin(e.camAngle * 0.35);
    const ct = cos(tilt), st = sin(tilt);

    // Center on 3-star barycenter so camera tracks smoothly in 3D
    const [m0, m1, m2] = s.mass;
    const mt = m0 + m1 + m2;
    const cx = (m0 * p[0][0] + m1 * p[1][0] + m2 * p[2][0]) / mt;
    const cy = (m0 * p[0][1] + m1 * p[1][1] + m2 * p[2][1]) / mt;
    const cz = (m0 * p[0][2] + m1 * p[1][2] + m2 * p[2][2]) / mt;

    const rx = [], ry = [], rz = [];
    for (let i = 0; i < 4; i++) {
      const dx = p[i][0] - cx, dy = p[i][1] - cy, dz = p[i][2] - cz;
      // Rotate around Y then tilt around X for cinematic 3D orbital projection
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

  function end(e, cause) {
    if (e.cause) return;
    e.cause = cause;
    e.endDay = max(1, Math.ceil(e.s.t));
    e.origin = e.q[3].slice();
    e.after = 0;
    const rec = { number: e.number, days: e.endDay, cause, seed: e.seed };
    e.endedCount = (Number(e.endedCount) || 0) + 1;
    e.records.push(rec);
    if (e.records.length > 12) e.records.shift();
    if (!e.best || rec.days > e.best.days) e.best = rec;
    event(e, cause, 4);
  }

  function compressBar(distAU) {
    // Logarithmic/piecewise distance scale (0.04..1.0) inspired by SYKM tt1d/tt2d/tt3d
    let v = distAU;
    if (v > 5 && v <= 12) v = 5 + 0.45 * (v - 5);
    else if (v > 12) v = 8.15;
    return sat(v / 8.5);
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

    // Escape distance detection:
    // 1) Planet flung > 16 AU from all stars (rogue frozen world)
    const allFar = d.every(x => x > 16);

    // 2) Hyperbolic three-body system dissolution (one star permanently unbound & receding > 26 AU,
    //    or extreme separation > 45 AU where the observatory camera would compress inner orbits to <1 px)
    let dissolved = null;
    if (!e.cause && !s.collision && !allFar) {
      const m = s.mass, p = s.p, v = s.v;
      const totalM = m[0] + m[1] + m[2];
      for (let k = 0; k < 3; k++) {
        const a = (k + 1) % 3, b = (k + 2) % 3;
        // Star k is the isolated escapee only when separated from BOTH remaining stars
        if (min(gap(p[k], p[a]), gap(p[k], p[b])) <= 26) continue;
        const mab = m[a] + m[b];
        const rx = p[k][0] - (m[a] * p[a][0] + m[b] * p[b][0]) / mab;
        const ry = p[k][1] - (m[a] * p[a][1] + m[b] * p[b][1]) / mab;
        const rz = p[k][2] - (m[a] * p[a][2] + m[b] * p[b][2]) / mab;
        const dist = hypot(rx, ry, rz);
        const vx = v[k][0] - (m[a] * v[a][0] + m[b] * v[b][0]) / mab;
        const vy = v[k][1] - (m[a] * v[a][1] + m[b] * v[b][1]) / mab;
        const vz = v[k][2] - (m[a] * v[a][2] + m[b] * v[b][2]) / mab;
        const rdot = (rx * vx + ry * vy + rz * vz) / dist;
        const relEnergy = 0.5 * (vx * vx + vy * vy + vz * vz) - phys.G * totalM / dist;
        if ((rdot > 0 && relEnergy > 0) || dist > 45) {
          const planetWithEscapee = d[k] < 6 && d[a] > 20 && d[b] > 20;
          dissolved = planetWithEscapee
            ? '脱离三体引力 · 驶入单星恒纪元'
            : (dist > 45 && !(rdot > 0 && relEnergy > 0))
              ? '恒星极远分离 · 转向下一三体星系'
              : '第三颗恒星永久逃逸 · 退化为双星系统';
          break;
        }
      }
    }

    if (e.cause) {
      e.after += D;
      return;
    }

    if (s.collision) {
      const msg = s.collision === 'roche'
        ? '坠入洛希极限 · 大撕裂，文明覆灭'
        : s.collision === 'stars'
          ? '双星相撞 · 观测中断'
          : '行星坠入恒星 · 文明覆灭';
      end(e, msg);
      return;
    }
    if (allFar) {
      end(e, '三飞星逃逸 · 永夜冰封，文明覆灭');
      return;
    }
    if (dissolved) {
      end(e, dissolved);
      return;
    }

    // Three-Body Era & Dehydration classification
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
      end(e, cause);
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
    const deceased = !!e.cause;
    const f = s.flux;
    const A = e.after;
    const cycleFade = ease(e.clock / 14);
    const glow = sat((Math.log(max(0.95, f)) - 0.3) / 2.9);

    let text = age < 78 ? e.notice : '';
    let math = e.math;
    let eqA = ease(age / 15) * (1 - ease((age - 50) / 20));
    let msgA = ease(age / 6) * (1 - ease((age - 58) / 20));

    const escaped = deceased && (e.cause.startsWith('脱离三体') || e.cause.startsWith('第三颗恒星永久逃逸') || e.cause.startsWith('恒星极远分离'));

    if (deceased) {
      text = A < 55 ? e.cause : A < 130 ? (escaped ? '观测站转向下一片星域' : '最后一组信号仍在传播') : '';
      math = 4;
      eqA = ease((A - 30) / 20) * (1 - ease((A - 95) / 20));
      msgA = A < 55
        ? ease(A / 5) * (1 - ease((A - 45) / 10))
        : ease((A - 55) / 13) * (1 - ease((A - 112) / 18));
    }

    const M = {};
    M.scene = round(cycleFade * (1 - ease((A - 140) / 19)), 3);
    M.deceased = deceased;
    M.after = round(A, 1);

    s.mass.forEach((m, i) => {
      M['s' + i] = e.q[i].map(a => round(a, 1)).join(' ');
      const zScale = 0.82 + 0.24 * e.zDepth[i];
      M['r' + i] = round((0.46 + 0.40 * sqrt(s.lum[i])) * min(1.48, max(0.76, (e.ratio / 82) ** 0.32)) * zScale, 3);
    });

    const point = e.q[3];
    M.point = point.map(a => round(a, 1)).join(' ');

    // Living cyan planet dims into amber-ochre when dehydrated (脱水)
    const activeFactor = e.bioState === '浸泡' ? 1.0 : 0.42;
    M.blue = round(activeFactor * (1 - glow * 0.72) * (1 - ease(A / 5)), 3);
    M.ash = round((deceased ? 0.65 : (e.bioState === '脱水' ? 0.45 : 0.08)) * (1 - 0.85 * ease(A / 85)), 3);
    M.burn = round(min(1, glow ** 2 + 0.30 * ease(e.hot / 12)) * (1 - ease(A / 15)), 3);

    const source = deceased ? (e.origin || point) : (e.wave || point);
    M.pulse = source.map(a => round(a, 1)).join(' ');
    const pa = deceased ? A : 88 - e.pulse;
    M.rad = round(4 + pa * (deceased ? 7.5 : 1.7), 1);
    M.echo = round(deceased ? ease(pa / 3) * 0.36 * (1 - ease(pa / 142)) : 0.34 * ease(pa / 4) * (1 - ease(pa / 46)), 3);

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

    const eraTag = deceased ? (escaped ? '三体解体' : '文明终结') : (e.era + ' · ' + e.bioState);
    M.heading = '第 ' + String(e.number).padStart(2, '0') + ' 号文明  ·  ' + eraTag + '  ·  ' + tempStr;
    M.headA = round(0.80 * (1 - ease((A - 68) / 24)), 3);

    if (text) {
      M.caption = text;
      M.msgA = round(msgA * 0.86, 3);
    } else {
      const bestTxt = e.best ? ('  ·  极值 #' + String(e.best.number).padStart(2, '0') + ' (' + (e.best.days / 365.25).toFixed(1) + '年)') : '';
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
      if (typeof e.endedCount !== 'number' || !Number.isFinite(e.endedCount)) {
        // Migrate legacy saves where only the trailing 12 records were stored
        e.endedCount = max(e.records.length, (Number(e.number) || 1) - (e.cause ? 0 : 1));
      }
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
          if (e.after >= 160) {
            e = init(hash(e.seed), e.number + 1, e.records, e.best, e.endedCount);
            reborn = true;
            view(e, 0);
          }
        }
        e.justReborn = reborn;
        return sample(e);
      },
    };
  }

  root.NoFixedSunEpoch = { create, equilibriumTempC };
})(globalThis);
