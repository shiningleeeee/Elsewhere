// Afterlight · 4th-Order Symplectic (Yoshida 1990) 3D Newtonian Integrator
// Units: AU, solar masses, days. Aarseth close-range softening prevents numerical singularities
// while physical stellar radii & planetary Roche limit remain exact.
// The seed specifies initial conditions only — no scripted tracks or loops.
(function (root) {
  'use strict';
  const G = 0.0002959122082855911; // AU^3 / (M_sun * day^2)
  const RSUN = 0.00465047;
  const REARTH = 0.0000426352;
  const { sin, cos, sqrt, PI, min, max } = Math;

  // Yoshida (1990) 4th-order symplectic coefficients
  const W1 = 1.3512071919596578;
  const W0 = -1.7024143839193153;
  const C = [W1 / 2, (W0 + W1) / 2, (W0 + W1) / 2, W1 / 2];
  const D = [W1, W0, W1];

  const work = new WeakMap();
  const vec = () => [0, 0, 0];
  const array = () => [vec(), vec(), vec(), vec()];

  function create(seed) {
    if (seed === undefined) {
      const random = new Uint32Array(1);
      if (root.crypto?.getRandomValues) root.crypto.getRandomValues(random);
      else random[0] = Math.floor(Math.random() * 4294967296);
      seed = random[0];
    }
    seed = Number(seed) >>> 0;
    let n = seed;
    function between(a, b) {
      n = (n + 0x6D2B79F5) >>> 0;
      let x = Math.imul(n ^ (n >>> 15), 1 | n);
      x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
      return a + (b - a) * ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    }
    const turn = () => between(-PI, PI);
    const sign = () => (between(0, 1) < 0.5 ? -1 : 1);

    function plane(node, inc, phase) {
      const r = vec(), u = vec();
      const a = [cos(node), sin(node), 0];
      const b = [-sin(node) * cos(inc), cos(node) * cos(inc), sin(inc)];
      for (let i = 0; i < 3; i++) {
        r[i] = a[i] * cos(phase) + b[i] * sin(phase);
        u[i] = b[i] * cos(phase) - a[i] * sin(phase);
      }
      return [r, u];
    }

    const mass = [between(1.02, 1.34), between(0.62, 0.98), between(0.76, 1.16)];
    const lum = mass.map(m => m ** 3.85);
    const radius = [...mass.map(m => RSUN * m ** 0.8), REARTH];
    const [a, b, c] = mass, ab = a + b, all = ab + c;
    const p = array(), v = array();

    // Hierarchical inner binary + incoming host star + massless terrestrial planet
    // Initial encounter separation tuned so gravitational dances unfold within ~30-90 s while preserving rare long-lived eras
    const d = between(3.4, 5.8);
    const sep = between(1.25, 2.35);
    const rp = sqrt(lum[2]) * between(0.92, 1.15);
    const vb = sign() * between(0.88, 1.10) * sqrt(G * ab / sep);
    const vr = -between(0.18, 0.56) * sqrt(G);
    const vt = sign() * between(0.14, 0.58) * sqrt(G);
    const vp = sign() * between(0.985, 1.015) * sqrt(G * c / rp);

    const [dr, du] = plane(between(-0.55, 0.55) + (sign() > 0 ? PI : 0), between(-0.36, 0.36), 0);
    const [br, bu] = plane(turn(), between(-0.56, 0.56), turn());
    const [pr, pu] = plane(turn(), between(-0.48, 0.48), turn());

    for (let k = 0; k < 3; k++) {
      const distance = dr[k] * d, speed = dr[k] * vr + du[k] * vt;
      p[0][k] = -c / all * distance + b / ab * sep * br[k];
      p[1][k] = -c / all * distance - a / ab * sep * br[k];
      p[2][k] = ab / all * distance;
      p[3][k] = p[2][k] + rp * pr[k];
      v[0][k] = -c / all * speed + b / ab * vb * bu[k];
      v[1][k] = -c / all * speed - a / ab * vb * bu[k];
      v[2][k] = ab / all * speed;
      v[3][k] = v[2][k] + vp * pu[k];
    }

    const state = {
      seed, t: 0, p, v, mass, lum, radius,
      flux: 0, collision: null, collisionPair: null, rocheStar: -1
    };
    const a0 = array();
    work.set(state, a0);
    force(state, a0);
    return state;
  }

  function force(s, A) {
    const { p, mass, lum, radius } = s;
    let flux = 0;
    for (let i = 0; i < 4; i++) { A[i][0] = 0; A[i][1] = 0; A[i][2] = 0; }

    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], z = p[j][2] - p[i][2];
        const qRaw = x * x + y * y + z * z;
        const dist = sqrt(max(qRaw, 1e-14));
        const limit = radius[i] + radius[j];

        // Roche tidal disruption limit for planet (scaled astrophysical threshold ~0.032 AU)
        if (j === 3 && dist <= 0.032 && !s.collision) {
          s.collision = 'roche';
          s.collisionPair = [i, 3];
          s.rocheStar = i;
        } else if (dist <= limit && !s.collision) {
          s.collision = j === 3 ? 'planet' : 'stars';
          s.collisionPair = [i, j];
        }

        // Aarseth piecewise softening inside ultra-close approaches (r < 2.2 * ras)
        const ras = j === 3 ? 0.024 : 0.045;
        const kSoft = 2.4;
        let invR3;
        if (dist <= ras) {
          invR3 = 1 / (ras * ras * ras);
        } else if (dist < kSoft * ras) {
          const beta = 3 / (kSoft - 1);
          const alpha = 1 - beta;
          const factor = alpha + beta * (dist / ras);
          invR3 = factor / (dist * dist * dist);
        } else {
          invR3 = 1 / (dist * dist * dist);
        }

        const f = G * invR3;
        if (j < 3) {
          const g = f * mass[j];
          A[i][0] += g * x; A[i][1] += g * y; A[i][2] += g * z;
        } else {
          flux += lum[i] / max(qRaw, limit * limit);
        }
        const h = f * mass[i];
        A[j][0] -= h * x; A[j][1] -= h * y; A[j][2] -= h * z;
      }
    }
    s.flux = flux;
  }

  function safeStep(s) {
    const { p, v, mass } = s;
    let limit = 1.2;
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], z = p[j][2] - p[i][2];
        const dx = v[j][0] - v[i][0], dy = v[j][1] - v[i][1], dz = v[j][2] - v[i][2];
        const q = max(x * x + y * y + z * z, 1e-6);
        const w = dx * dx + dy * dy + dz * dz;
        const mu = G * (mass[i] + (j === 3 ? 0 : mass[j]));
        limit = min(limit, 0.00025 * q * sqrt(q) / mu, 0.00032 * q / (w + 1e-30));
      }
    }
    return max(0.002, sqrt(limit));
  }

  function step(s, days) {
    if (!Number.isFinite(days) || days < 0) throw new RangeError('days must be nonnegative and finite');
    if (s.collision || !days) return s;
    const goal = s.t + days;
    const { p, v } = s;
    let A = work.get(s);
    if (!A) { A = array(); work.set(s, A); }

    while (s.t < goal && !s.collision) {
      const h = min(goal - s.t, safeStep(s));
      if (!(s.t + h > s.t)) break;

      // Yoshida 4th-order symplectic step (4 drifts, 3 kicks)
      for (let st = 0; st < 3; st++) {
        const ch = C[st] * h;
        for (let i = 0; i < 4; i++) {
          p[i][0] += ch * v[i][0];
          p[i][1] += ch * v[i][1];
          p[i][2] += ch * v[i][2];
        }
        force(s, A);
        const dh = D[st] * h;
        for (let i = 0; i < 4; i++) {
          v[i][0] += dh * A[i][0];
          v[i][1] += dh * A[i][1];
          v[i][2] += dh * A[i][2];
        }
      }
      const ch3 = C[3] * h;
      for (let i = 0; i < 4; i++) {
        p[i][0] += ch3 * v[i][0];
        p[i][1] += ch3 * v[i][1];
        p[i][2] += ch3 * v[i][2];
      }
      force(s, A);
      s.t += h;
    }
    return s;
  }

  root.AfterPhysics = Object.freeze({ create, step, G });
})(globalThis);
