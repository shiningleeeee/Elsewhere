'use strict';
const { deflateSync } = require('node:zlib');
const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let j = 0; j < 8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
  return n >>> 0;
});
function chunk(tag, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(tag, 4, 4, 'ascii');
  data.copy(out, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < out.length - 4; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ out[i]) & 255];
  out.writeUInt32BE(~crc >>> 0, out.length - 4);
  return out;
}
function skyPNG(w, h, seed) {
  // galaxyRaster(..., withStars=true) already bakes 14,500+ stars directly into the Milky Way PNG
  const rgba = globalThis.galaxyRaster(w, h, seed, true);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(w, 0); header.writeUInt32BE(h, 4);
  header[8] = 8; header[9] = 3;
  const table = Buffer.alloc(768), acc = new Float64Array(1024);
  const scan = Buffer.alloc((w + 1) * h);
  for (let y = 0, j = 0, p = 0; y < h; y++) {
    j++;
    for (let x = 0; x < w; x++, p += 4) {
      const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2];
      const l = (r + 2 * g + b) * 0.25;
      const tone = Math.min(31, Math.round(2.69 * Math.sqrt(l)));
      const hue = Math.max(0, Math.min(7, Math.floor(3.85 + (r - b) * 5.1 / (l + 6))));
      const id = tone * 8 + hue, k = id * 4;
      scan[j++] = id;
      acc[k] += r; acc[k + 1] += g; acc[k + 2] += b; acc[k + 3]++;
    }
  }
  for (let k = 0; k < 256; k++) {
    const count = acc[k * 4 + 3];
    if (count) for (let c = 0; c < 3; c++) table[k * 3 + c] = Math.round(acc[k * 4 + c] / count);
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('PLTE', table),
    chunk('IDAT', deflateSync(scan, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
function foregroundStars(seed) {
  // Crisp bright pinpoint foreground stars only (~280 strokes instead of 3,210 -> 11x lighter CPU!)
  let rng = 123456789;
  for (const c of String(seed)) rng = Math.imul(rng ^ c.charCodeAt(0), 16777619);
  const rand = () => ((rng = Math.imul(rng, 1664525) + 1013904223 >>> 0) / 4294967296);
  const colors = ['#d6e5ff', '#fdf6eb', '#ffd2a3'];
  const groups = Array.from({ length: 6 }, () => '');
  for (let j = 0; j < 280; j++) {
    const x = Math.floor(rand() * 1920);
    const y = Math.floor(rand() * 1080);
    const color = rand(), m = rand();
    const bucket = m < 0.72 ? 0 : 1;
    groups[bucket * 3 + (color < 0.44 ? 0 : color < 0.83 ? 1 : 2)] += 'M' + x + ' ' + y + 'v.1';
  }
  const paths = groups.map((d, i) => {
    const k = i / 3 | 0;
    return '<path stroke="' + colors[i % 3] + '" stroke-width="' + [1.15, 1.75][k] + '" opacity="' + [0.34, 0.62][k] + '" d="' + d + '"/>';
  });
  return '<g fill="none" stroke-linecap="round">' + paths.join('') + '</g>';
}
module.exports = function renderSkyLayer(seed, limit = 159000) {
  const points = foregroundStars(seed);
  for (const width of (limit < 159000 ? [512,480,448,384,320] : [640,592,544,448,384,320])) {
    const buf = skyPNG(width, width * 9 / 16, seed);
    const part = '<image xmlns:xlink="http://www.w3.org/1999/xlink" width="1920" height="1080" preserveAspectRatio="none" xlink:href="data:image/png;base64,'
      + buf.toString('base64') + '"/>' + points;
    if (Buffer.byteLength(part) < limit) return part;
  }
  throw new Error('Sky layer exceeded byte limit');
};

