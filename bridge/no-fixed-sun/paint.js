'use strict';
// No Fixed Sun · Pure CSS @keyframes SVG Renderer (zero SMIL -> low CPU in Chromium <img>)
// Features:
// - 1920x1080 crisp intrinsic sizing (no 4K software raster overhead, no full-screen mix-blend-mode saveLayer)
// - Tapered, arc-length-locked 3D orbital trails for all 3 stars + living planet
// - Sculpted photographic star diffraction optics
// - Home (lifted above fade mask) vs Chat (centered cosmos + outer-margin telemetry + chatColumn compatible)
// - Whisper-thin α/β/γ live star-distance bars & Three-Body Era / Temperature observatory chronicle
// - Native @media (prefers-reduced-motion: reduce) static frame fallback

globalThis.buildStars = function buildStars(seq, seconds = 0, sky = '', opts = {}) {
  const variant = opts.variant === 'home' ? 'home' : 'chat';
  const loop = !!opts.loop;
  const isHome = variant === 'home';
  const fillMode = loop ? 'infinite' : 'forwards';
  const dur = seconds > 0 ? Number(seconds.toFixed(2)) : 16;

  const r1 = x => Number(x.toFixed(1));
  const r2 = x => Number(x.toFixed(2));
  const r3 = x => Number(x.toFixed(3));
  const pct = (i, total) => (i === 0 ? '0%' : i === total - 1 ? '100%' : Number((i * 100 / (total - 1)).toFixed(2)) + '%');

  function mapXY(str) {
    const [x, y] = str.split(' ').map(Number);
    if (!isHome) return [r1(x), r1(y)];
    return [r1(x), r1(348 + (y - 510) * 0.72)];
  }
  function mapScale(v) {
    return r3(Number(v) * (isHome ? 0.90 : 0.96));
  }

  let css = '.still{display:none}@media (prefers-reduced-motion:reduce){*{animation:none!important}.motion{display:none}.still{display:inline}.ax-scene{opacity:1!important}}';
  const N = seq.length;

  // Compact CSS keyframe builder: emits only stops where value changes (+ endpoints)
  function addKeyframes(name, values, fn, timing = 'linear') {
    const first = fn(values[0]);
    if (values.every(v => fn(v) === first)) {
      return { animated: false, initial: first };
    }
    const stops = [];
    for (let i = 0; i < N; i++) {
      const cur = fn(values[i]);
      if (i === 0 || i === N - 1 || cur !== fn(values[i - 1]) || cur !== fn(values[i + 1])) {
        stops.push(pct(i, N) + '{' + cur + '}');
      }
    }
    css += '@keyframes ' + name + '{' + stops.join('') + '}';
    css += '.' + name + '{animation:' + name + ' ' + dur + 's ' + timing + ' ' + fillMode + '}';
    return { animated: true, initial: first };
  }

  // Build cumulative arc-length-locked tapered orbital trails for stars 0..2 + planet
  const bodyKeys = ['s0', 's1', 's2', 'point'];
  const trailColors = ['#ffdcb0', '#ffa05c', '#a8ceff', '#7ce2ff'];
  const trailDefs = [];
  let trailsSvg = '';

  // New civilizations begin at unrelated coordinates, sometimes inside one SVG.
  // Keep their lengths, splines and dash animations completely independent.
  function appendTrails(start, end, run) {
    if (end - start < 2) return;
    const frames = seq.slice(start, end);
    const suffix = run === 0 ? '' : '_' + run;
    let ribbons = '';
    for (let b = 0; b < 4; b++) {
      const pts = frames.map(s => mapXY(s[bodyKeys[b]]));
      const cum = [0];
      let totalLen = 0;
      for (let i = 1; i < pts.length; i++) {
        totalLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        cum.push(totalLen);
      }
      if (totalLen < 4) continue;

      // Normalize arc length to 0..1000 matching pathLength="1000"
      // Pad with endpoint values, so each short path follows the global clock.
      const norm = seq.map((_, i) => i < start ? 0 : i >= end ? 1000 : r1(cum[i - start] * 1000 / totalLen));
      // A spline may only consult neighbours from its own civilization.
      const dParts = ['M' + pts[0][0] + ' ' + pts[0][1]];
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        if (p1[0] === p2[0] && p1[1] === p2[1]) continue;
        const c1x = r1(p1[0] + (p2[0] - p0[0]) / 6);
        const c1y = r1(p1[1] + (p2[1] - p0[1]) / 6);
        const c2x = r1(p2[0] - (p3[0] - p1[0]) / 6);
        const c2y = r1(p2[1] - (p3[1] - p1[1]) / 6);
        dParts.push('C' + c1x + ' ' + c1y + ' ' + c2x + ' ' + c2y + ' ' + p2[0] + ' ' + p2[1]);
      }
      const tag = b + suffix, pid = 'tr' + tag;
      trailDefs.push('<path id="' + pid + '" d="' + dParts.join('') + '" pathLength="1000"/>');

      // Two overlapping tapered ribbons (luminous leading head + gossamer fading tail)
      // D = L - cum_norm locks leading tip strictly to exact accelerating star position!
      const isPlanet = b === 3;
      const headL = isPlanet ? 32 : 46;
      const tailL = isPlanet ? 115 : 165;
      const opScale = isHome ? 1.0 : 0.85;

      const kfHead = addKeyframes('th' + tag, norm, v => 'stroke-dashoffset:' + r1(headL - v));
      const kfTail = addKeyframes('tt' + tag, norm, v => 'stroke-dashoffset:' + r1(tailL - v));

      ribbons += '<use xlink:href="#' + pid + '" fill="none" stroke="' + trailColors[b] + '" stroke-linecap="round" '
        + 'stroke-width="' + (isPlanet ? 0.95 : 1.35) + '" opacity="' + r2((isPlanet ? 0.28 : 0.14) * opScale) + '" '
        + 'stroke-dasharray="' + tailL + ' 2000" class="' + (kfTail.animated ? 'tt' + tag : '') + '" style="' + kfTail.initial + '"/>';
      ribbons += '<use xlink:href="#' + pid + '" fill="none" stroke="' + trailColors[b] + '" stroke-linecap="round" '
        + 'stroke-width="' + (isPlanet ? 1.55 : 2.15) + '" opacity="' + r2((isPlanet ? 0.56 : 0.34) * opScale) + '" '
        + 'stroke-dasharray="' + headL + ' 2000" class="' + (kfHead.animated ? 'th' + tag : '') + '" style="' + kfHead.initial + '"/>';
    }
    if (!ribbons) return;
    if (start === 0 && end === N) {
      trailsSvg += ribbons;
      return;
    }
    // Exactly one trail group can be visible at a time. A single switch drives
    // all four bodies, including in clients that keep painting a finished SVG.
    const gate = 'tg' + run;
    const visible = seq.map((_, i) => +(i >= start && i < end));
    const kf = addKeyframes(gate, visible, v => 'opacity:' + v, 'steps(1,end)');
    trailsSvg += '<g class="' + gate + '" style="' + kf.initial + '">' + ribbons + '</g>';
  }

  for (let start = 0, run = 0; start < N; run++) {
    let end = start + 1;
    while (end < N && seq[end].number === seq[start].number) end++;
    appendTrails(start, end, run);
    start = end;
  }

  // Sculpted photographic star optics (clean corona + core + 4 primary diffraction spikes + 2 subtle diagonals)
  const rad = (id, arr) => '<radialGradient id="' + id + '">' + arr.map(([p, c, o = 1]) => '<stop offset="' + p + '" stop-color="' + c + '" stop-opacity="' + o + '"/>').join('') + '</radialGradient>';
  const halo = (name, c) => rad(name, [[0, c], [.05, c, .86], [.12, c, .56], [.24, c, .28], [.44, c, .11], [.70, c, .03], [1, c, 0]]);
  const cir = (r, c, o = 1, x = 0, y = 0) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" opacity="' + o + '" fill="' + (c[0] === '#' ? c : 'url(#' + c + ')') + '"/>';
  const ell = (w, h, c, o = 1, tilt = 0) => '<ellipse cx="0" cy="0" rx="' + w + '" ry="' + h + '" opacity="' + o + '" fill="url(#' + c + ')"' + (tilt ? ' transform="rotate(' + tilt + ')"' : '') + '/>';

  let defs = halo('pearl', '#ffecd6') + halo('aqua', '#86dcff') + halo('fire', '#ff9d56') + halo('ice', '#d5eeff');
  const starColors = [
    ['#ffe6ca', '#fff3e2', '#ffcba3'], // α Ivory Gold
    ['#ff994f', '#ffd8a9', '#ff9759'], // β Warm Amber
    ['#c2ddff', '#f3faff', '#9fc5fa'], // γ Sapphire White
  ];

  let starsSvg = '';
  for (let i = 0; i < 3; i++) {
    const [c, tip, b] = starColors[i], w = 'w' + i, h = 'h' + i, s = 's' + i;
    defs += halo(w, c)
      + rad(h, [[0, '#ffffff'], [.04, '#ffffff'], [.10, tip, .92], [.20, c, .58], [.36, b, .24], [.64, b, .06], [1, b, 0]])
      + rad(s, [[0, '#ffffff'], [.34, '#fffdf8'], [.62, tip, .86], [.86, c, .20], [1, c, 0]]);
    // 11 clean primitives per star (down from 52 -> razor-sharp & 5x faster!)
    const psf = cir(196, w, .20) + cir(98, w, .32) + cir(48, h, .48) + cir(17, s, .78) + cir(8.8, s, 1)
      + ell(118, .65, h, .36, 0) + ell(92, .55, h, .30, 90)
      + ell(76, 1.9, h, .13, 0) + ell(56, 1.6, h, .10, 90)
      + ell(52, .42, h, .16, 45) + ell(52, .42, h, .16, -45)
      + cir(3.3, '#fffef8', .99);
    defs += '<g id="psf' + i + '">' + psf + '</g>';

    const kf = addKeyframes('st' + i, seq, o => {
      const [x, y] = mapXY(o['s' + i]);
      return 'transform:translate(' + x + 'px,' + y + 'px) scale(' + mapScale(o['r' + i]) + ')';
    });
    starsSvg += '<g class="' + (kf.animated ? 'st' + i : '') + '" style="' + kf.initial + '"><use xlink:href="#psf' + i + '"/></g>';
  }

  // Living planet (cyan ocean when 浸泡, dims to warm ochre when 脱水, flare on extreme burn)
  const blueBody = cir(44, 'aqua', .66) + cir(18, 'aqua', .86) + cir(5.4, 'ice', 1) + cir(2.9, '#9de8ff', 1) + cir(1.45, '#fff', 1);
  defs += '<g id="planetBlue">' + blueBody + '</g>';
  defs += trailDefs.join('');

  const kfPt = addKeyframes('ptm', seq, o => {
    const [x, y] = mapXY(o.point);
    return 'transform:translate(' + x + 'px,' + y + 'px)';
  });
  const kfBlue = addKeyframes('ptb', seq, o => 'opacity:' + r2(Number(o.blue)));
  const kfAsh = addKeyframes('pta', seq, o => 'opacity:' + r2(Number(o.ash)));
  const kfBurn = addKeyframes('ptf', seq, o => 'opacity:' + r2(Number(o.burn) * (isHome ? 0.85 : 0.45)));

  const dying = '<g class="' + (kfAsh.animated ? 'pta' : '') + '" style="' + kfAsh.initial + '">'
    + cir(14, 'fire', .36) + cir(5.2, 'fire', .92) + cir(1.9, '#e0a272', 1) + '</g>';
  const blue = '<g class="' + (kfBlue.animated ? 'ptb' : '') + '" style="' + kfBlue.initial + '"><use xlink:href="#planetBlue"/></g>';
  const burn = '<g class="' + (kfBurn.animated ? 'ptf' : '') + '" style="' + kfBurn.initial + '">'
    + cir(isHome ? 360 : 250, 'fire', .24) + cir(140, 'fire', .44) + cir(52, 'pearl', .52) + cir(16, 'pearl', .92) + '</g>';
  const planetSvg = '<g class="' + (kfPt.animated ? 'ptm' : '') + '" style="' + kfPt.initial + '">' + dying + blue + burn + '</g>';

  // Expanding radio pulse / final light cone (pure CSS transform scale + non-scaling-stroke!)
  const kfPulsePos = addKeyframes('plp', seq, o => {
    const [x, y] = mapXY(o.pulse);
    const sc = r3(Math.max(0.02, Number(o.rad) * (isHome ? 0.72 : 1.0) / 100));
    return 'transform:translate(' + x + 'px,' + y + 'px) scale(' + sc + ')';
  });
  const kfPulseOp = addKeyframes('plo', seq, o => 'opacity:' + r2(Number(o.echo)));
  const pulseSvg = '<g class="' + (kfPulseOp.animated ? 'plo' : '') + '" style="' + kfPulseOp.initial + '">'
    + '<g class="' + (kfPulsePos.animated ? 'plp' : '') + '" style="' + kfPulsePos.initial + '">'
    + '<circle cx="0" cy="0" r="100" fill="none" stroke="#acdcff" stroke-width="1.15" vector-effect="non-scaling-stroke"/>'
    + '<circle cx="0" cy="0" r="100" fill="none" stroke="#c6eaff" stroke-width="6" opacity=".13" vector-effect="non-scaling-stroke"/>'
    + '</g></g>';

  // Scene master opacity (smooth birth fade-in & demise fade-out)
  const kfScene = addKeyframes('scn', seq, o => 'opacity:' + r2(Number(o.scene)));

  // Discrete text timeline helper using pure CSS steps(1,end) (zero SMIL <set>!)
  let txtSeqId = 0;
  function cssLabel(key, x, y, size, color, space, anchor, minRunFrames = 1, onlyWhenForm2 = false) {
    // Coarsen text changes slightly (every minRunFrames) so numbers update calmly like an astronomical clock
    // Restart the text hold at each birth, even midway through a numeric bucket.
    let bucket = 0;
    const vals = seq.map((o, idx) => {
      if (o.number !== seq[bucket].number || o.outcome !== seq[bucket].outcome || o.deceased !== seq[bucket].deceased || ((o.deceased || o.survived) && o.caption !== seq[bucket].caption) || idx - bucket >= minRunFrames) bucket = idx;
      return seq[bucket][key] || '';
    });
    let out = '', a = 0;
    for (let j = 1; j <= N; j++) {
      if (j === N || vals[j] !== vals[a]) {
        const val = vals[a];
        if (val && (!onlyWhenForm2 || seq.slice(a, j).some(o => o.form2 > 0.05))) {
          const p0 = Number((a * 100 / (N - 1)).toFixed(2));
          const p1 = Number(((j >= N ? N - 1 : j) * 100 / (N - 1)).toFixed(2));
          if (a === 0 && j === N) {
            out += '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" fill="' + color + '" letter-spacing="' + space + '">' + val + '</text>';
          } else {
            const cls = 'tx' + (txtSeqId++);
            let kfs = '';
            if (a === 0) kfs = '0%{opacity:1}' + p1 + '%{opacity:0}100%{opacity:0}';
            else if (j === N) kfs = '0%{opacity:0}' + p0 + '%{opacity:1}100%{opacity:1}';
            else kfs = '0%{opacity:0}' + p0 + '%{opacity:1}' + p1 + '%{opacity:0}100%{opacity:0}';
            css += '@keyframes ' + cls + '{' + kfs + '}.' + cls + '{animation:' + cls + ' ' + dur + 's steps(1,end) ' + fillMode + '}';
            out += '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + anchor + '" fill="' + color + '" letter-spacing="' + space + '" class="' + cls + '" style="opacity:' + (a === 0 ? 1 : 0) + '">' + val + '</text>';
          }
        }
        a = j;
      }
    }
    return out;
  }

  // Editorial typography placement (Home: upper sky inside 4:3 safe bounds; Chat: outer margins away from prose & composer)
  const mfont = '"Cambria Math",Cambria,"Times New Roman",serif';
  const cfont = '"STSong","Songti SC","SimSun","Noto Serif CJK SC",serif';
  const monoFont = 'Consolas,"Cascadia Mono",monospace';
  const glyph = (x, y, s, str, style = '', anchor = 'middle') => '<text x="' + x + '" y="' + y + '" font-size="' + s + '" text-anchor="' + anchor + '" ' + style + '>' + str + '</text>';
  const tspan = (a, sty = '') => '<tspan ' + sty + '>' + a + '</tspan>';
  const it = str => tspan(str, 'font-style="italic"');
  const v = str => tspan(str, 'font-style="italic" font-weight="bold"');
  const sub = str => tspan(str, 'baseline-shift="sub" font-size="65%"');
  const sup = str => tspan(str, 'baseline-shift="super" font-size="64%"');
  const fraction = (x, w, n, d) => glyph(x, -12, 27, n) + glyph(x, 28, 27, d) + '<path d="M' + (x - w / 2) + ' 0h' + w + '" stroke="currentColor" stroke-width="1.12"/>';
  const sum = x => glyph(x, -24, 17, '3') + glyph(x, 12, 37, '∑') + glyph(x, 35, 16, it('i') + ' = 1');

  const eqX = isHome ? 1515 : 1664;
  const eqY = isHome ? 96 : 122;
  const eqScale = isHome ? 0.68 : 0.66;
  const formula = b => '<g transform="translate(' + eqX + ' ' + eqY + ') scale(' + eqScale + ')"><g style=\'font-family:' + mfont + ';color:#e8d8bc;fill:currentColor\'>' + b + '</g></g>';

  const starLaw = formula(glyph(-154, 9, 33, v('r') + sub('p')) + cir(1.7, '#e8d8bc', 1, -164, -13) + cir(1.7, '#e8d8bc', 1, -156, -13) + glyph(-98, 9, 32, '= ' + it('G')) + sum(-42) + fraction(81, 173, it('M') + sub('i') + ' (' + v('r') + sub('i') + ' − ' + v('r') + sub('p') + ')', '|' + v('r') + sub('i') + ' − ' + v('r') + sub('p') + '|' + sup('3')));
  const radiance = formula(glyph(-91, 8, 32, it('F') + '(' + it('t') + ') =') + sum(-14) + fraction(75, 111, it('L') + sub('i'), '4π ' + it('d') + sub('i') + sup('2') + '(' + it('t') + ')'));
  const signal = formula(glyph(0, 8, 35, it('r') + ' = ' + it('c') + ' (' + it('t') + ' − ' + it('t') + sub('0') + ')'));
  const balanced = formula(glyph(0, 8, 30, it('T') + sub('eq') + ' ∝ ' + it('F') + sup('1/4')));

  const kfF1 = addKeyframes('fm1', seq, o => 'opacity:' + r2(o.form1));
  const kfF2 = addKeyframes('fm2', seq, o => 'opacity:' + r2(o.form2));
  const kfF3 = addKeyframes('fm3', seq, o => 'opacity:' + r2(o.form3));
  const kfF4 = addKeyframes('fm4', seq, o => 'opacity:' + r2(o.form4));

  const ratioY = isHome ? 158 : 182;
  const minTxtFrames = Math.max(1, Math.round(N / 28));
  const diagSvg = '<g class="' + (kfF1.animated ? 'fm1' : '') + '" style="' + kfF1.initial + '">' + starLaw + '</g>'
    + '<g class="' + (kfF2.animated ? 'fm2' : '') + '" style="' + kfF2.initial + '">' + radiance
    + '<g style=\'font-family:' + monoFont + '\'>' + cssLabel('ratio', eqX, ratioY, 13, '#ffdeba', 0.8, 'middle', minTxtFrames, true) + '</g></g>'
    + '<g class="' + (kfF3.animated ? 'fm3' : '') + '" style="' + kfF3.initial + '">' + balanced + '</g>'
    + '<g class="' + (kfF4.animated ? 'fm4' : '') + '" style="' + kfF4.initial + '">' + signal + '</g>';

  // Whisper-thin α / β / γ live star-distance bars (SYKM-inspired telemetry in outer right margin)
  const barX = isHome ? 1458 : 1600;
  const barY = isHome ? 196 : 954;
  const barW = 112;
  const barLabels = ['α', 'β', 'γ'];
  const barColors = ['#f4dcb8', '#f2a468', '#a6ccfa'];
  let barsSvg = '<g opacity="' + (isHome ? 0.62 : 0.56) + '">';
  for (let i = 0; i < 3; i++) {
    const yy = barY + i * 16;
    const kfB = addKeyframes('br' + i, seq, o => 'transform:scaleX(' + r3(o['b' + i]) + ')');
    barsSvg += '<text x="' + (barX - 14) + '" y="' + (yy + 4) + '" font-size="11" fill="' + barColors[i] + '" text-anchor="end" style=\'font-family:' + mfont + '\'>' + barLabels[i] + '</text>';
    barsSvg += '<rect x="' + barX + '" y="' + yy + '" width="' + barW + '" height="1.4" rx="0.7" fill="' + barColors[i] + '" opacity="0.18"/>';
    barsSvg += '<g transform="translate(' + barX + ' ' + yy + ')"><rect x="0" y="0" width="' + barW + '" height="1.5" rx="0.75" fill="' + barColors[i] + '" class="' + (kfB.animated ? 'br' + i : '') + '" style="' + kfB.initial + '"/></g>';
  }
  barsSvg += '</g>';

  // Editorial Civilization Chronicle (Era · State · °C + Event / Longevity record)
  const diaryX = isHome ? 276 : 86;
  const headY = isHome ? 80 : 962;
  const capY = isHome ? 112 : 996;
  const kfHeadA = addKeyframes('hda', seq, o => 'opacity:' + r2(Number(o.headA) * (isHome ? 1.0 : 0.84)));
  const kfMsgA = addKeyframes('msa', seq, o => 'opacity:' + r2(Number(o.msgA) * (isHome ? 1.0 : 0.84)));
  const diarySvg = '<g style=\'font-family:' + cfont + '\'>'
    + '<g class="' + (kfHeadA.animated ? 'hda' : '') + '" style="' + kfHeadA.initial + '">'
    + cssLabel('heading', diaryX, headY, 15, '#e8d7bc', 1.8, 'start', minTxtFrames, false) + '</g>'
    + '<g class="' + (kfMsgA.animated ? 'msa' : '') + '" style="' + kfMsgA.initial + '">'
    + cssLabel('caption', diaryX, capY, 17, '#dfe9f1', 2.2, 'start', Math.max(1, Math.round(N / 40)), false) + '</g></g>';

  const starGroupOp = isHome ? '1' : '0.88';
  const motionLayer = '<g class="motion ' + (kfScene.animated ? 'scn' : '') + '" style="' + kfScene.initial + '">'
    + '<g opacity="' + starGroupOp + '">' + trailsSvg + pulseSvg + starsSvg + planetSvg + '</g>'
    + diagSvg + barsSvg + diarySvg + '</g>';

  // Crisp static fallback for @media (prefers-reduced-motion: reduce)
  const sf = seq[Math.min(N - 1, Math.floor(N * 0.25))];
  let stillStars = '';
  for (let i = 0; i < 3; i++) {
    const [x, y] = mapXY(sf['s' + i]);
    stillStars += '<g transform="translate(' + x + ' ' + y + ') scale(' + mapScale(sf['r' + i]) + ')"><use xlink:href="#psf' + i + '"/></g>';
  }
  const [px, py] = mapXY(sf.point);
  const stillLayer = '<g class="still">'
    + '<g opacity="' + starGroupOp + '">'
    + '<circle cx="' + px + '" cy="' + py + '" r="46" fill="none" stroke="#acdcff" stroke-width="1.1" opacity="0.24"/>'
    + stillStars + '<g transform="translate(' + px + ' ' + py + ')"><use xlink:href="#planetBlue"/></g></g>'
    + '<g style=\'font-family:' + cfont + '\' opacity="0.76">'
    + '<text x="' + diaryX + '" y="' + headY + '" font-size="15" text-anchor="start" fill="#e8d7bc" letter-spacing="1.8">' + sf.heading + '</text>'
    + '<text x="' + diaryX + '" y="' + capY + '" font-size="17" text-anchor="start" fill="#dfe9f1" letter-spacing="2.2">' + sf.caption + '</text>'
    + '</g></g>';

  const skyWrapped = isHome ? '<g transform="translate(0 -52) scale(1 1.048)">' + sky + '</g>' : sky;

  return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1920" height="1080" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">'
    + '<style>' + css + '</style><defs>' + defs + '</defs>'
    + skyWrapped + motionLayer + stillLayer + '</svg>';
};

