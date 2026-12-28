/* No Fixed Sun • limb camera. All distances come from the same epoch snapshot.
   The local shot is a tracking composition, not another gravitating body. */
(function(root){
'use strict';
const {cos,sin,sqrt,hypot,exp,min,max,PI,log}=Math;
const sat=x=>max(0,min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x)),num=(x,n=2)=>+x.toFixed(n);
const move=(x,y)=>'translate('+num(x,1)+'px,'+num(y,1)+'px)';
const grad=(id,stops,x='50%',y='50%',r='50%')=>'<radialGradient id="'+id+'" cx="'+x+'" cy="'+y+'" r="'+r+'">'+stops.map(([d,c,o])=>'<stop offset="'+d+'" stop-color="'+c+'" stop-opacity="'+o+'"/>').join('')+'</radialGradient>';
const ball=(id,r,alpha=1)=>'<circle r="'+r+'" opacity="'+alpha+'" fill="url(#'+id+')"/>';
const X=1580,Y=675;
function sample(sim,s){
 const e=sim.e;
 const o={...s,xyz:e.s.p.map(v=>v.slice()),lum:e.s.lum.slice(),clock:e.clock,number:e.number,tempC:e.tempC,seed:e.seed,flux:e.s.flux};
 // Persist a tiny visual snapshot only. No feedback into the integrator.
 // Surviving departures keep live city lighting and never anchor an extinction radio echo.
 if(!s.deceased) e.portLight=s.blue>.5?1:.18;
 if(s.deceased&&!e.portEcho)e.portEcho=root.upperView.project(o)[3];
 o.lightBefore=e.portLight??.18;
 o.originXY=s.deceased?e.portEcho:null;
 return o;
}
// Tangent camera centred on the initial host star. Survey the simulated directions,
// not an invented second orbit. Horizontal FOV is adapted for the narrow port window.
function companions(d,flux,x,y,R,sx,sy,a){
 const unit=v=>{const r=hypot(...v)||1;return v.map(w=>w/r)};
 const dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
 const g=unit(d[2]),U=unit([-g[1],g[0],0]);
 const V=[-g[2]*U[1],g[2]*U[0],g[0]*U[1]-g[1]*U[0]];

 const c=cos(a+1.40),s=sin(a+1.40);
 return [0,1].map(i=>{
  const w=unit(d[i]),q=dot(w,g);
  const u=dot(w,U)*418/max(.42,q),v=dot(w,V)*418/max(.42,q);
  // Full front-hemisphere test, projected horizon, vignette, and separation from glare.
  const X=sx+c*u-s*v,Y=sy+s*u+c*v,h=hypot(X-x,Y-y)-R;
  const inside=ease((q-.51)/.19)*ease((X-25)/90)*ease((526-X)/90)*ease((Y-38)/88)*ease((692-Y)/125)*ease((h+5)/28)*ease((hypot(u,v)-11)/32);
  const power=sat(flux[i]**.27);
  return {x:num(max(-200,min(664,X)),1),y:num(max(-165,min(830,Y)),1),
   alpha:num(inside*(.26+.74*power)),mag:num(.45+.63*power),h};
 });
}
function closeup(o){
 const t=o.clock,p=o.xyz,d=p.slice(0,3).map(q=>q.map((x,i)=>x-p[3][i]));
 const f=d.map((q,i)=>o.lum[i]/max(.000001,q.reduce((a,x)=>a+x*x,0))),F=f[0]+f[1]+f[2];
 const r=hypot(...d[2])||1;
 // The ship keeps the original host sun gamma in its port window. Angular
 // offsets and the camera's orbit are illustrative. No random scene triggers.
 const lx=d[2][0]/r,ly=d[2][1]/r,lz=d[2][2]/r;
 const u=t*.0021,v=t*.00118;
 const R=687+335*(1-exp(-t/260))+125*sin(v-.59)+48*sin(u);
 const right=394+32*sin(v)+45*(1-exp(-t/160));
 const x=right-R,y=684+66*sin(v-.42)+31*sin(u);
 const angle=-Math.asin(min(.77,(y-278-53*sin(u*.84))/R)),zoom=R/900;
 const bend=37+35*lx+33*ly+12*lz+20*sin(u);
 const sx=x+(R+bend)*cos(angle),sy=y+(R+bend)*sin(angle);
 const bright=ease((bend+2)/18);
 const heat=sat((o.tempC-39)/108),frost=sat((-20-o.tempC)/85);
 const light=sat(.55+.21*log(max(.004,F)))+.03;
 const mag=.73+.49*sat(sqrt(f[2])*.67)+.34*sat((f[2]-1.5)*.31);
 const signal=o.deceased?(o.lightBefore??.18):(o.blue>.5?1:.18);
 const lanterns=[0,1,2,3].map(i=>signal*(o.deceased?1-ease((o.after-15*i)/38):1));
 const others=companions(d,f,x,y,R,sx,sy,angle);
 const glint=exp(-((bend-4)**2)/160)*sat(sqrt(f[2]));
 return {x,y,R,sx,sy,tilt:sin(t*.0014)*11-2,zoom,bright,mag,
  rim:sat(.2+sqrt(f[2])*.44+bright*.31),hot:sat(heat*.74+f[1]/F*.41),ice:frost,signal,lanterns,others,glint,
  shade:sat(.52-.49*light+.23*frost),shine:bright*sat(.18+sqrt(f[2])*.74),scene:o.scene};
}
function inset(o){
 const a=root.upperView.project(o),xy=a.map(([x,y])=>[X+(x-960)*.38,Y+(y-238)*.38].map(a=>num(a,1)).join(' '));
 const origin=(o.deceased&&o.originXY)?moveEcho(o.originXY):xy[3];
 const m={...o,point:xy[3],pulse:origin,rad:num(o.deceased?4+o.after*1.3:min(o.rad*.36,178)),burn:o.burn*.33};
 for(let i=0;i<3;i++){m['s'+i]=xy[i];m['r'+i]=num(.43+.29*sqrt(o.lum[i]))}
 return m;
}
function moveEcho([x,y]){return num(X+(x-960)*.38,1)+' '+num(Y+(y-238)*.38,1)}
function portView(seq,sec,sky,render){
 seq=root.upperView.cut(seq);
 const poses=seq.map(closeup),N=seq.length;
 let styles='',uid=0;
 function anim(key,fn,inside,stride=2,extraClass=''){
  const name='ax'+uid++,pts=[];
  for(let i=0;i<N;i++){if(i%stride&&i<N-1&&seq[i].scene!==0&&seq[i].number===seq[i-1].number&&seq[i].number===seq[i+1].number)continue;pts.push([i,fn(poses[i])])}
  const initial=pts[0][1],changed=pts.some(([,v])=>v!==initial);
  let frames='';
  if(changed){
   for(let k=0;k<pts.length;k++){
    const [i,v]=pts[k];
    if(k===0||k===pts.length-1||v!==pts[k-1][1]||v!==pts[k+1][1]){
     frames+=num(i*100/(N-1))+'%{'+key+':'+v+'}';
    }
   }
   styles+='@keyframes '+name+'{'+frames+'}.'+name+'{animation:'+name+' '+sec+'s linear forwards}';
  }
  const cls=extraClass?(name+' '+extraClass):name;
  return '<g class="'+cls+'" style="'+key+':'+initial+'">'+inside+'</g>';
 }
 const op=(fn,item,stride,extraClass)=>anim('opacity',p=>num(sat(fn(p))),item,stride,extraClass);
 const tf=(fn,item,stride)=>anim('transform',fn,item,stride);
 let defs=grad('air',[[0,'#5b90bc',0],[.838,'#6099d0',0],[.87,'#7db4df',.05],[.885,'#72baff',.15],[.893,'#96cfff',.67],[.902,'#55a6ff',.18],[.922,'#4367ac',.045],[1,'#304578',0]])
  +grad('rimline',[[0,'#8ed6ff',0],[.948,'#72bdff',0],[.981,'#88c9ff',.22],[.994,'#96e4ff',.68],[.998,'#ecfaff',1],[1,'#c8edff',.25]])
  +grad('portTint',[[0,'#fff2d4',.87],[.21,'#ffc991',.45],[.53,'#df6535',.26],[1,'#b00e02',0]],'90%','17%','66%')
  +grad('dawn',[[0,'#ffffff',1],[.018,'#fffffc',1],[.04,'#f2faff',.94],[.086,'#d3e9ff',.62],[.19,'#a9d2ff',.31],[.4,'#87b2ed',.098],[.74,'#9ac6e8',.026],[1,'#6b5380',0]])
  +grad('sunSpill',[[0,'#ffecd2',.86],[.135,'#f9e0c5',.45],[.52,'#fabc97',.09],[1,'#83547a',0]])
  +grad('blaze',[[0,'#fff',1],[.29,'#fffffa',1],[.52,'#fff7e1',.78],[1,'#ffddbf',0]])
  +grad('iceField',[[0,'#78cdf5',0],[.88,'#ace1fe',.15],[.98,'#d1f4ff',.47],[1,'#c4efff',.55]])
  +'<clipPath id="world"><circle r="900"/></clipPath>'
  +'<linearGradient id="bay" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#060a11" stop-opacity="0"/><stop offset=".55" stop-color="#060a11" stop-opacity=".66"/><stop offset="1" stop-color="#05080d" stop-opacity=".99"/></linearGradient>'
  +'<linearGradient id="edge" x1="0" x2="1" y1="0" y2="0"><stop stop-color="#53809a" stop-opacity=".4"/><stop offset=".32" stop-color="#b0dbf4" stop-opacity=".7"/><stop offset="1" stop-color="#47799c" stop-opacity=".07"/></linearGradient>';
 const texture=i=>'<image x="0" y="-900" width="900" height="1800" preserveAspectRatio="none" xlink:href="'+root.portMaterial[i]+'"/>';
 // The four swaths refer to one embedded city texture; no image duplication.
 defs+='<g id="settlements">'+texture(1)+'</g>';
 const bands=[-920,-242,-54,122,920];
 let districts='';
 for(let j=0;j<4;j++){
   defs+='<clipPath id="belt'+j+'"><rect x="0" y="'+bands[j]+'" width="900" height="'+(bands[j+1]-bands[j])+'"/></clipPath>';
   districts+=op(p=>p.lanterns[j],'<g clip-path="url(#belt'+j+')"><use xlink:href="#settlements"/></g>',1);
 }
 const terrain='<circle r="900" fill="#060a12"/><g clip-path="url(#world)">'+tf(p=>'rotate('+num(p.tilt)+'deg)',texture(0)+op(p=>p.shade,'<circle r="900" fill="#040912"/>',4)+districts,3)+op(p=>p.hot,ball('portTint',900),3)+op(p=>p.ice,ball('iceField',900),3)+'</g>';
 const globe=tf(p=>move(p.x,p.y)+' scale('+num(p.zoom,4)+')',ball('air',1007,.87)+terrain+op(p=>p.rim,ball('rimline',900)),2);
 const glare=ball('sunSpill',216,.30)+ball('dawn',294,.93)+ball('dawn',124,.73)+ball('blaze',17)+
   '<ellipse rx="265" ry="1.7" fill="url(#sunSpill)" opacity=".64"/><ellipse rx="370" ry="10" fill="url(#sunSpill)" opacity=".14"/><ellipse rx="1" ry="85" fill="url(#sunSpill)" opacity=".53"/><ellipse rx="94" ry=".78" transform="rotate(34)" fill="url(#blaze)" opacity=".29"/><circle r="5" fill="#fffff8"/>';
 const spill=tf(p=>move(p.x+p.R*(p.sx-p.x)/hypot(p.sx-p.x,p.sy-p.y),p.y+p.R*(p.sy-p.y)/hypot(p.sx-p.x,p.sy-p.y)),op(p=>.66*p.shine,ball('sunSpill',154)),3);const star=tf(p=>move(p.sx,p.sy)+' scale('+num(p.mag,3)+')',op(p=>p.shine,glare),1);
 const reflection=tf(p=>move(714-.38*p.sx,382-.3*p.sy),op(p=>p.shine*.35,'<ellipse rx="43" ry="37" fill="url(#sunSpill)" opacity=".16"/><circle r="28" cx="44" cy="20" fill="#95bcff" opacity=".03"/>',4),5);
 let suns='';
 for(let i=0;i<2;i++){
  // Freeze transforms while invisible. Coordinates keep moving only during the transit.
  const spots=poses.map(p=>p.others[i]);
  if(!spots.some(q=>q.alpha>0))continue;
  const id='side'+i,bodyColor=i===0?'#ffedcd':'#ffb36d';
  defs+=grad(id,[[0,'#fff',1],[.045,'#fff',1],[.085,bodyColor,.86],[.145,bodyColor,.52],[.30,bodyColor,.18],[.53,bodyColor,.062],[1,bodyColor,0]]);
  const source=ball(id,155,.42)+ball(id,88,.78)+ball(id,36,1)+
   '<circle r="4" fill="#fffdf2"/><ellipse rx="112" ry="1" fill="url(#'+id+')" opacity=".49"/><ellipse rx="1" ry="69" fill="url(#'+id+')" opacity=".31"/>';
  for(let j=0;j<N;j++){
   const q=spots[j];
   if(q.alpha===0&&!(spots[j-1]?.alpha||spots[j+1]?.alpha))
     q.tf=j?spots[j-1].tf:'translate(0px,0px) scale(1)';
   else q.tf=move(q.x,q.y)+' scale('+q.mag+')';
  }
  suns+=tf(p=>p.others[i].tf,op(p=>p.others[i].alpha,source,1),1);
 }
 const kiss=tf(p=>move(p.sx,p.sy),op(p=>.68*p.glint,
   '<ellipse rx="187" ry="4.2" opacity=".42" fill="url(#dawn)"/><ellipse rx="94" ry="2" fill="url(#blaze)"/>'+ball('dawn',66,.84),1),1);
 const shade='<rect x="0" y="705" width="1920" height="375" fill="url(#bay)"/>';
 let scope='<g fill="none" stroke="#bad5e8" stroke-width="1" opacity=".29">';
 for(let i=0;i<4;i++)scope+='<path transform="translate('+X+' '+Y+') scale('+(i%2?-1:1)+' '+(i>1?-1:1)+')" d="M196 81v12h-12"/>';
 scope+='</g>';
 let cockpit='<path fill="#06090ef7" d="M0,976 L196,1022 Q217,1027 244,1028 L654,1050 654,1080 0,1080 Z"/><path fill="none" stroke="url(#edge)" stroke-width="1.1" d="M0,976 196,1022 Q217,1027 244,1028 L654,1050"/><path fill="none" stroke="url(#edge)" opacity=".24" stroke-width="3" d="M0,982 196,1028 Q217,1033 244,1034 L654,1056"/>';
 for(let i=0;i<19;i++)cockpit+='<path d="M'+(262+i*12)+' '+(1042+i*.65)+'v'+(i%6?3:6)+'" stroke="#9cccea" stroke-opacity="'+(i%6?.18:.45)+'"/>';
 const shields=cockpit+'<g transform="translate(1920 0) scale(-1 1)">'+cockpit+'</g>';
 const glass=op(p=>p.scene,suns+globe+spill+star+kiss+reflection+scope,1,'ax-scene')+shade+shields;
 let svg=render(seq.map(inset),sec,sky+'<defs>'+defs+'</defs>'+glass,{variant:'chat',loop:false});
 svg=svg.replace('</style>',styles+'</style>')
   .replaceAll('translate(1664 122) scale(0.66)','translate(1580 848) scale(0.75)')
   .replaceAll('x="1664" y="182"','x="1580" y="903"')
   .replaceAll('x="86" y="962"','x="92" y="919"').replaceAll('x="86" y="996"','x="92" y="955"')
   .replaceAll('x="1600"', 'x="1524"').replaceAll('translate(1600 ','translate(1524 ').replaceAll('x="1586"','x="1510"')
   .replaceAll('opacity="0.88"','opacity="1"').replaceAll('opacity="0.56"','opacity="0.81"')
   .replace(/(<use xlink:href="#tr[0-3](?:_\d+)?"[^>]*? opacity=")([.\d]+)"/g,(_,p,a)=>p+num(min(.78,+a*1.81))+'"');
 return svg;
}
root.Portside={sample,closeup,portView};
})(globalThis);
