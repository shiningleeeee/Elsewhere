// All coordinates are in the fixed stellar background, independent of the moving system.
globalThis.galaxyRaster = function galaxyRaster(W, H, seed, withStars) {
  'use strict';
  if (!W || !H) return new Uint8ClampedArray(0);
  let key = 2166136261;
  for (const c of String(seed)) key = Math.imul(key ^ c.charCodeAt(0), 16777619);
  function rand() {
    key = key + 0x6d2b79f5 | 0;
    let r = key;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  }
  const noise = new Float32Array(256 * 256);
  for (let i = 0; i < noise.length; i++) noise[i] = 2 * rand() - 1;
  function n(x, y) {
    const a = Math.floor(x), b = Math.floor(y);
    let u = x - a, v = y - b;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const j = a & 255, k = (a + 1) & 255, r = (b & 255) << 8, s = ((b + 1) & 255) << 8;
    return ((1 - u) * noise[r + j] + u * noise[r + k]) * (1 - v)
      + ((1 - u) * noise[s + j] + u * noise[s + k]) * v;
  }
  function fbm(x, y, count) {
    let weight = .58, res = 0;
    for (let i = 0; i < count; i++) {
      res += weight * n(x, y);
      const x2 = x * 1.77 + y * 1.07 + 68;
      y = y * 1.77 - x * 1.07 + 57;
      x = x2;
      weight *= .648;
    }
    return res;
  }
  const bell = x => Math.exp(-x * x);
  const inc = .378 + .073 * rand(), off = .486 + rand() * .046;
  const phase = (rand() - .5) * .75;
  const band = x => off + inc * (x - .5) - .055 * Math.sin(6.7 * x + phase);
  const w = Math.min(W, 1112), h = Math.min(H, Math.max(2, Math.round(H * w / W)));
  const field = new Float32Array(3 * (w + 1) * (h + 1));
  const stride = (w + 1) * 3;
  for (let i = 0; i <= w; i++) {
    const x = i / w, mid = band(x), X = x * 16 + 46;
    const gold = bell((x - .184) * 3.8), ice = bell((x - .88) * 4.3);
    const intensity = 13 + 15 * gold + 10 * ice;
    const glint = 1 + .36 * Math.sin(31 * x + phase) + .13 * Math.cos(47 * x);
    const edge = 1 - .24 * Math.pow(2 * x - 1, 4);
    for (let j = 0; j <= h; j++) {
      const y = j / h, d = y - mid, idx = j * stride + i * 3;
      const vign = edge * (1 - .22 * Math.pow(2 * y - 1, 4));
      const haze = bell(d * 4.5);
      let hot = 0, glow = 0, blue = 0, dust = 0;
      if (Math.abs(d) < .45) {
        const Y = d * 10 + 26;
        const U = X + .51 * fbm(X * .49, Y * .47, 4);
        const V = Y + .46 * fbm(X * .48 + 15, Y * .58 + 10, 5);
        const rift = fbm(U * 1.5, V * 2.1, 6);
        const cloud = fbm(U * .98 + 140, V * 1.1, 7);
        const fil = fbm(U * 4.07 + 5, V * 5.11 + 7, 5);
        const far = d + .028 * cloud;
        const near = (V - 26) + .31 * rift + .094 * fil;
        const opaque = bell(near * 4.7) + .45 * bell((near - .58 - .23 * cloud) * 6.0);
        const dim = Math.exp(-opaque * (1.94 + .82 * rift) - Math.max(0, rift + .2 * fil) * 1.39);
        const luminous = Math.exp(.92 * cloud + .32 * fil);
        glow = intensity * bell(far * 10.7) * luminous * dim * glint;
        dust = (4.5 + 2 * cloud) * haze * (.5 + .5 * dim);
        hot = Math.max(0, fil + .41 * rift - .5) * 15 * bell(near * 2.4);
        blue = ice * (.36 + .62 * Math.abs(cloud)) * glow;
      }
      field[idx] = vign * (3.7 + dust + glow * (1.03 + .24 * gold) + hot - blue * .20);
      field[idx + 1] = vign * (4.65 + .86 * dust + glow * (.85 + .07 * ice) + hot * .15);
      field[idx + 2] = vign * (7.45 + .91 * dust + glow * (.68 - .16 * gold) + blue * .84 + hot * .32);
    }
  }
  // Bilinear sampling lets the small-scale grain survive even in 4K output.
  const px = new Uint8ClampedArray(4 * W * H);
  const column = new Uint32Array(W), blend = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    const x = (i + .5) * w / W;
    column[i] = Math.floor(x) * 3;
    blend[i] = x - Math.floor(x);
  }
  let grainSeed = key | 1;
  for (let y = 0, k = 0; y < H; y++) {
    const Y = (y + .5) * h / H, row = Math.floor(Y) * stride, v = Y - Math.floor(Y);
    for (let x = 0; x < W; x++, k += 4) {
      const u = blend[x], p = row + column[x];
      grainSeed = (Math.imul(grainSeed, 1664525) + 1013904223) | 0;
      const g = ((grainSeed >>> 12) / 1048576 - .5) * (1.75 + .225 * field[p]);
      for (let c = 0; c < 3; c++) {
        const m = p + c;
        px[k + c] = g + (field[m] * (1 - u) + field[m + 3] * u) * (1 - v)
          + (field[m + stride] * (1 - u) + field[m + stride + 3] * u) * v;
      }
      px[k + 3] = 255;
    }
  }
  if (!withStars) return px;
  const scale = Math.sqrt(W * H / 2073600);
  function spot(x, y, radius, strength, red, green, blue) {
    const range = radius * 2.75, inv = -.5 / (radius * radius);
    const lo = Math.max(0, Math.ceil(x - range)), hi = Math.min(W - 1, Math.floor(x + range));
    for (let row = Math.max(0, Math.ceil(y - range)); row <= Math.min(H - 1, y + range); row++) {
      const dy = (row - y) * (row - y);
      for (let col = lo; col <= hi; col++) {
        const a = strength * Math.exp(inv * (dy + (col - x) * (col - x)));
        const p = 4 * (row * W + col);
        px[p] += red * a; px[p + 1] += green * a; px[p + 2] += blue * a;
      }
    }
  }
  for (let j = 0; j < 11; j++) {
    const x = .08 + .85 * rand(), y = band(x) + .095 * (rand() - .5), sz = (.0027 + .006 * rand()) * W;
    spot(x * W, y * H, sz, 5 + 10 * rand(), 1, .13, .22);
    spot(x * W, y * H, sz / 3, 9 + 14 * rand(), 1, .21, .18);
    spot(x * W, y * H, Math.max(.46, scale * .74), 62 + 62 * rand(), 1, .38, .22);
  }
  const count = 14500 * Math.max(.42, scale);
  for (let i = 0; i < count * 4.5; i++) {
    const x = rand(), bandStar = i >= count;
    const y = bandStar ? band(x) + (rand() + rand() + rand() - 1.5) * .136 : rand();
    if (y < 0 || y >= 1) continue;
    const depth = field[(Math.floor(y * h) * (w + 1) + Math.floor(x * w)) * 3];
    if (bandStar && rand() * 42 > depth) continue;
    const q = rand(), t = rand(), c = rand();
    const red = .66 + .50 * c, green = .81 + .16 * t, blue = 1.21 - .58 * c;
    const bright = bandStar ? 6 + 10 * t + 26 * q ** 10 : 10 + 14 * t + 165 * q ** 21;
    const radius = Math.max(.36, scale * (bandStar ? .31 + .18 * t : .34 + .22 * t + .19 * q ** 17));
    spot(x * W, y * H, radius, bright, red, green, blue);
    if (bright > 128) spot(x * W, y * H, radius * 3.2, bright * .056, red, green, blue);
  }
  return px;
};
globalThis.paintSpace = function paintSpace(canvas, seed) {
  const W = canvas.width, H = canvas.height;
  if (!W || !H) return;
  const pixels = globalThis.galaxyRaster(W, H, seed, true);
  canvas.getContext('2d').putImageData(new ImageData(pixels, W, H), 0, 0);
};
