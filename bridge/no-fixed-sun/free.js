// No Fixed Sun · 4th-Order Symplectic (Yoshida 1990) 3D Newtonian Integrator
// Units: AU, solar masses, days.
// Compact-support cubic-spline softening (Hernquist & Katz 1989; Springel 2005) guarantees
// exact 1/r^2 Newtonian gravity outside the softening radius (r >= h_s) and C^2-smooth,
// monotonically bounded acceleration inside (r < h_s) with an exact matching potential.
// The seed specifies initial conditions only — no scripted tracks or loops.
(function (root) {
  'use strict';
  const G = 0.0002959122082855911; // AU^3 / (M_sun * day^2)
  const RSUN = 0.00465047;
  const REARTH = 0.0000426352;
  const ROCHE_LIMIT = 0.032; // Scaled artistic/astrophysical planetary tidal disruption threshold (AU)
  const SOFT_STAR = 0.040;   // Compact-support softening radius for star-star pairs (AU; eps_Plummer ~ 0.0143 AU)
  const SOFT_PLANET = 0.030; // Compact-support softening radius for planet-star pairs (AU; strictly inside ROCHE_LIMIT)
  const { sin, cos, sqrt, PI, min, max } = Math;

  // Yoshida (1990) 4th-order symplectic coefficients
  const W1 = 1.3512071919596578;
  const W0 = -1.7024143839193153;
  const C = [W1 / 2, (W0 + W1) / 2, (W0 + W1) / 2, W1 / 2];
  const D = [W1, W0, W1];

  const work = new WeakMap();
  const vec = () => [0, 0, 0];
  const array = () => [vec(), vec(), vec(), vec()];

  // Compact-support Monaghan-Lattanzio / Hernquist-Katz (1989) / Springel (2005) W2 spline kernel.
  // Returns { invR3, phi } such that F_ij = G m_i m_j * invR3 * (r_j - r_i) and U_ij = G m_i m_j * phi.
  // Properties:
  //   - Exact Newtonian (invR3 = 1/r^3, phi = -1/r) for all r >= h
  //   - C^1 continuous invR3 (C^2 continuous force, C^3 continuous potential) across u = 0.5 and u = 1.0
  //   - 0 <= F_soft / F_Newton <= 1 monotonically everywhere (non-negative spherical mass kernel)
  //   - Finite at r = 0: invR3(0) = 32 / (3 h^3), phi(0) = -14 / (5 h)
  function softKernel(r, h) {
    if (r >= h) {
      return { invR3: 1 / (r * r * r), phi: -1 / r };
    }
    const u = r / h;
    const u2 = u * u;
    const u3 = u2 * u;
    const h3 = h * h * h;
    if (u < 0.5) {
      const g = (32 / 3) - 38.4 * u2 + 32 * u3;
      const w = (16 / 3) * u2 - 9.6 * u2 * u2 + 6.4 * u2 * u3 - 2.8;
      return { invR3: g / h3, phi: w / h };
    }
    const g = (64 / 3) - 48 * u + 38.4 * u2 - (32 / 3) * u3 - 1 / (15 * u3);
    const w = (32 / 3) * u2 - 16 * u3 + 9.6 * u2 * u2 - (32 / 15) * u2 * u3 - 3.2 + 1 / (15 * u);
    return { invR3: g / h3, phi: w / h };
  }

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
    // Initial encounter separation tuned so gravitational dances unfold organically while preserving long-lived eras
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
    force(state, a0, true);
    return state;
  }

  function force(s, A, detectCollision = true) {
    const { p, mass, lum, radius } = s;
    let flux = 0;
    for (let i = 0; i < 4; i++) { A[i][0] = 0; A[i][1] = 0; A[i][2] = 0; }

    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], z = p[j][2] - p[i][2];
        const qRaw = x * x + y * y + z * z;
        const dist = sqrt(max(qRaw, 1e-18));
        const limit = radius[i] + radius[j];

        // Evaluate physical contact & Roche tidal disruption at completed physical steps only
        // (avoids false positives during Yoshida's negative intermediate substep W0 < 0).
        if (detectCollision && !s.collision) {
          if (dist <= limit) {
            s.collision = j === 3 ? 'planet' : 'stars';
            s.collisionPair = [i, j];
          } else if (j === 3 && dist <= ROCHE_LIMIT) {
            s.collision = 'roche';
            s.collisionPair = [i, 3];
            s.rocheStar = i;
          }
        }

        const hs = j === 3 ? SOFT_PLANET : SOFT_STAR;
        const invR3 = softKernel(dist, hs).invR3;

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

  // Exact mechanical energy of the 3-star gravitational subsystem (consistent with softKernel)
  function starEnergy(s) {
    const { p, v, mass } = s;
    let T = 0, U = 0;
    for (let i = 0; i < 3; i++) {
      T += 0.5 * mass[i] * (v[i][0] * v[i][0] + v[i][1] * v[i][1] + v[i][2] * v[i][2]);
    }
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const dx = p[j][0] - p[i][0], dy = p[j][1] - p[i][1], dz = p[j][2] - p[i][2];
        const dist = sqrt(max(dx * dx + dy * dy + dz * dz, 1e-18));
        U += G * mass[i] * mass[j] * softKernel(dist, SOFT_STAR).phi;
      }
    }
    return T + U;
  }

  function safeStep(s) {
    const { p, v, mass } = s;
    let limit = 1.2;
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 4; j++) {
        const x = p[j][0] - p[i][0], y = p[j][1] - p[i][1], z = p[j][2] - p[i][2];
        const dx = v[j][0] - v[i][0], dy = v[j][1] - v[i][1], dz = v[j][2] - v[i][2];
        const hs = j === 3 ? SOFT_PLANET : SOFT_STAR;
        const q = max(x * x + y * y + z * z, (0.25 * hs) * (0.25 * hs));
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
        force(s, A, false);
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
      force(s, A, true);
      s.t += h;
    }
    return s;
  }

  root.NoFixedSunPhysics = Object.freeze({
    create, step, softKernel, starEnergy,
    G, ROCHE_LIMIT, SOFT_STAR, SOFT_PLANET
  });
})(globalThis);
