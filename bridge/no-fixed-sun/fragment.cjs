'use strict';
require('./free.js');
require('./sky.js');
require('./epoch.js');
require('./paint.js');
const lens = require('./lens.cjs');
const sky = require('./sky-png.cjs');

module.exports = function make(seed) {
  const state = NoFixedSunEpoch.create(seed);
  const background = sky(seed);
  return function next(seconds = 180) {
    if (!(seconds > 0 && seconds <= 240)) throw Error('Invalid segment length');
    const daysPerSec = 18;
    const stepSec = 1.0;
    const n = Math.max(16, Math.round(seconds / stepSec));
    const seq = [lens.sample(state, state.sample())];
    for (let i = 0; i < n; i++) seq.push(lens.sample(state, state.advance(daysPerSec * stepSec)));
    seq[0] = { ...seq[0], scene: 0 };
    seq[seq.length - 1] = { ...seq[seq.length - 1], scene: 0 };
    const actualSec = Number((n * stepSec).toFixed(2));
    return {
      ...lens.render(seq, actualSec, background, seed),
      durationSec: actualSec,
      headingStart: seq[0].heading,
      headingEnd: seq[n].heading,
    };
  };
};
