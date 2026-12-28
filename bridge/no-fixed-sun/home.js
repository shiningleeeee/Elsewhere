/* No Fixed Sun · upper observatory. No changes to integrator or epoch state. */
(function (root) {
  'use strict';
  const { sin, cos, pow, sqrt, max, min, hypot, tanh } = Math;
  const dec = (v, digits = 3) => +v.toFixed(digits);
  const sat = x => max(0, min(1, x));
  const ease = x => sat(x) ** 2 * (3 - 2 * sat(x));

  // One orthographic camera, with its optical axis inclined to the orbital plane.
  // Orientation is a function of simulation time, independent of segment boundaries.
  // When one star swings onto a distant bound orbit (>12 AU from the planet/host cluster),
  // framing smoothly weights toward the active inner bodies while gently clamping the
  // distant outlier near the observatory perimeter so inner orbital motion remains legible
  // without ever perturbing the underlying physics.
  function project(o) {
    const t = o.clock || 0, phase = ((o.seed || 0) % 997) * .006302;
    const az = .28 * sin(t * .0017 + phase);
    const el = .414 + .09 * cos(t * .0011 + phase);
    const a = cos(az), b = sin(az), c = cos(el), d = sin(el);
    const xyz = o.xyz;
    const xy = xyz.map(([x, y, z]) =>
      [a * x + b * y, d * (b * x - a * y) - c * z]);

    // Smooth focus weights anchored on the planet and its active gravitating neighbors.
    // Identical to [1, 1, 1, 1] whenever all bodies lie within 12 AU of the core cluster.
    const dist3 = (u, v) => hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
    const dp = [0, 1, 2].map(i => dist3(xyz[i], xyz[3]));
    const host = dp[0] <= dp[1] && dp[0] <= dp[2] ? 0 : (dp[1] <= dp[2] ? 1 : 2);
    const weights = [0, 1, 2, 3].map(i => {
      if (i === 3 || i === host) return 1;
      const coreDist = min(dp[i], dist3(xyz[i], xyz[host]));
      return ease((22 - coreDist) / 10);
    });
    const wSum = weights.reduce((s, v) => s + v, 0) || 1;

    const center = [0, 1].map(axis => {
      const k = xy.map(p => p[axis]);
      const mean = k.reduce((s, v, i) => s + weights[i] * v, 0) / wSum;
      const ke = k.map((v, i) => mean + weights[i] * (v - mean));
      // Soft extrema avoid a pan kink when two bodies exchange screen order.
      const k0 = min(...ke), k1 = max(...ke), w = max(.065, (k1 - k0) * .075);
      const low = k0 - w * Math.log(ke.reduce((s, v) => s + Math.exp((k0 - v) / w), 0));
      const high = k1 + w * Math.log(ke.reduce((s, v) => s + Math.exp((v - k1) / w), 0));
      return .4 * mean + .30 * (low + high);
    });

    // Fit active cluster into a rounded rectangle with ONE uniform scale.
    // L8 norm damps sudden zooms and keeps the upper corners clear for type.
    let inv = pow(1 / 190, 8);
    for (let i = 0; i < 4; i++) {
      const dx = xy[i][0] - center[0], dy = xy[i][1] - center[1];
      const wx = weights[i] * dx, wy = weights[i] * dy;
      inv += (pow(wx / 467, 4) + pow(wy / 158, 4)) ** 2;
    }
    const scale = pow(inv, -.125);

    return xy.map(([x, y]) => {
      let sx = scale * (x - center[0]);
      let sy = scale * (y - center[1]);
      // Soft perimeter sightline compression for distant outliers (>540x168 px from center)
      const u = hypot(sx / 540, sy / 168);
      if (u > 1) {
        const gain = (1 + 0.14 * tanh((u - 1) * 0.6)) / u;
        sx *= gain;
        sy *= gain;
      }
      return [960 + sx, 238 + sy];
    });
  }

  // Invert the old renderer's Home y-compression, preserving orbital aspect.
  const encode = ([x, y]) => dec(x) + ' ' + dec(510 + (y - 348) / .72);
  // Keep the final beacon at its recorded sky position on extinction.
  function cut(seq) {
    return seq.map((o, i) => (i > 0 && seq[i - 1].number !== o.number) ||
      (i < seq.length - 1 && seq[i + 1].number !== o.number) ? { ...o, scene: 0 } : o);
  }
  function adapt(o) {
    const pts = project(o);
    const pulsePt = (o.deceased && o.originXY) ? o.originXY : pts[3];
    const q = { ...o, point: encode(pts[3]), pulse: encode(pulsePt) };
    for (let i = 0; i < 3; i++) {
      q['s' + i] = encode(pts[i]);
      const light = o.lum ? sqrt(o.lum[i]) : 1;
      const exposure = 1 + .26 * (pts[i][1] / 396) ** 2;
      // Gently dim stars resting near the distant perimeter sightline rim
      const edgeU = hypot((pts[i][0] - 960) / 540, (pts[i][1] - 238) / 168);
      const edgeScale = edgeU > 1 ? max(0.58, 1 - 0.38 * sat((edgeU - 1) / 0.14)) : 1;
      q['r' + i] = dec((.48 + .38 * light + .25 * o['r' + i]) * exposure * edgeScale);
    }
    // Ring is a beacon indicator in this view, not a literal light-front radius.
    q.rad = dec(o.deceased ? 4 + o.after * 2.6 : min(360, o.rad * .87));
    q.echo = dec(o.echo * (o.deceased ? 1 : .87));
    return q;
  }

  function upperView(seq, seconds, sky, originalBuildStars) {
    const render = originalBuildStars || root.buildStars;
    // Lift the galactic dust. Its lower edge lies below the host's fully faded area.
    // The host alone supplies the gradient into empty space.
    const dust = '<g transform="translate(0 -129) scale(1 1.12)">' + sky + '</g>';
    const svg = render(cut(seq).map(adapt), seconds, dust, { variant: 'home', loop: false });
    // Lift faint trails against the host mask. Leave stellar cores unclipped.
    return svg.replace(/(<use xlink:href="#tr[0-3](?:_\d+)?"[^>]*? opacity=")([.\d]+)"/g,
      (_, prefix, alpha) => prefix + dec(min(.79, +alpha * 1.48)) + '"')
      .replace('<g id="planetBlue">', '<g id="planetBlue" transform="scale(1.25)">')
      .replaceAll('translate(1458 ', 'translate(1490 ')
      .replaceAll('x="1458"', 'x="1490"').replaceAll('x="1444"', 'x="1476"');
  }
  upperView.cut = cut;
  upperView.project = project;
  root.upperView = upperView;
})(globalThis);
