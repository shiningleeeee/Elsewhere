'use strict';
// Builds or verifies bridge/no-fixed-sun/No-Fixed-Sun-Sightline.html from the single canonical
// physics, climate, sky, and dual-camera modules so the standalone preview never drifts.
// Usage:
//   node build-preview.cjs          # rebuild No-Fixed-Sun-Sightline.html in place
//   node build-preview.cjs --check  # exit 0 iff HTML matches canonical source modules
const fs = require('node:fs');
const path = require('node:path');

const DIR = __dirname;
const HTML_PATH = path.join(DIR, 'No-Fixed-Sun-Sightline.html');
const BEGIN_MARK = '/* === BEGIN_NO_FIXED_SUN_CORE === */';
const END_MARK = '/* === END_NO_FIXED_SUN_CORE === */';

const PAINT_SPACE_GLUE = `
globalThis.paintSpace = function paintSpace(canvas, seed) {
  const W = canvas.width, H = canvas.height;
  if (!W || !H) return;
  const pixels = globalThis.galaxyRaster(W, H, seed, true);
  canvas.getContext('2d').putImageData(new ImageData(pixels, W, H), 0, 0);
};
`;

const MODULES = [
  'free.js',
  'sky.js',
  '__PAINT_SPACE__',
  'epoch.js',
  'paint.js',
  'surface.js',
  'home.js',
  'pass.js',
];

function assembleCore() {
  const parts = [];
  for (const name of MODULES) {
    if (name === '__PAINT_SPACE__') {
      parts.push(PAINT_SPACE_GLUE.trim());
    } else {
      const src = fs.readFileSync(path.join(DIR, name), 'utf8').replace(/\r\n/g, '\n').trim();
      parts.push(src);
    }
  }
  return BEGIN_MARK + '\n' + parts.join('\n\n') + '\n' + END_MARK;
}

const checkOnly = process.argv.includes('--check');
const html = fs.readFileSync(HTML_PATH, 'utf8').replace(/\r\n/g, '\n');

let updated;
const i0 = html.indexOf(BEGIN_MARK);
const i1 = html.indexOf(END_MARK);

if (i0 !== -1 && i1 !== -1 && i1 > i0) {
  updated = html.slice(0, i0) + assembleCore() + html.slice(i1 + END_MARK.length);
} else {
  // First-time migration from legacy unmarked HTML
  const s0 = html.indexOf('<script>');
  const s1 = html.indexOf('</script>', s0);
  if (s0 === -1 || s1 === -1) throw Error('Could not locate core <script> block in ' + HTML_PATH);
  updated = html.slice(0, s0 + '<script>'.length) + '\n' + assembleCore() + '\n' + html.slice(s1);
}

// Normalize page title cleanly
updated = updated.replace(/<title>[^<]*<\/title>/, '<title>No Fixed Sun · 无定之日</title>');

if (checkOnly) {
  if (updated !== html) {
    console.error('DRIFT DETECTED: No-Fixed-Sun-Sightline.html is out of sync with canonical modules. Run node build-preview.cjs');
    process.exit(1);
  }
  console.log('OK: No-Fixed-Sun-Sightline.html matches canonical physics & camera modules byte-for-byte.');
  process.exit(0);
}

fs.writeFileSync(HTML_PATH, updated, 'utf8');
console.log('Rebuilt No-Fixed-Sun-Sightline.html (' + Buffer.byteLength(updated, 'utf8') + ' B) from canonical modules.');
