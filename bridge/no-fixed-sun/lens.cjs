'use strict';
// Driven by one stream of snapshots. Require this after the original simulation and renderer.
require('./surface.js');
require('./home.js');
require('./pass.js');
const smallSky = require('./compact-sky.cjs');
let cached, compact, lastSeed;
function render(seq,seconds,sky,seed){
 if(!cached||lastSeed!==seed){cached=smallSky(seed);compact=null;lastSeed=seed}
 const home=upperView(seq,seconds,sky,buildStars);
 let chat=Portside.portView(seq,seconds,cached,buildStars);
 if(Buffer.byteLength(chat)>508000){
  if(!compact)compact=smallSky(seed,105000);
  chat=Portside.portView(seq,seconds,compact,buildStars);
 }
 if(Buffer.byteLength(chat)>524288){
  // Preserve the close-up before sacrificing it to size. Retain the vector foreground sky.
  chat=Portside.portView(seq,seconds,'<rect width="1920" height="1080" fill="#070a10"/>'+cached.replace(/<image[^>]*\/>/,''),buildStars);
 }
 if([home,chat].some(svg=>Buffer.byteLength(svg)>524288))throw Error('No Fixed Sun: oversize. Do not publish this pair.');
 return {home,chat};
}
module.exports={render,sample:Portside.sample};
