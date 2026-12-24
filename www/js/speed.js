/* Apex Cut mobile - VIDEO SPEED engine: constant speed, speed ramp (curve), reverse, frame blending, optical flow
   Layer data:  l.sp = { v: 1 (speed multiplier 0.1..10), rv: 0|1 (reverse), rs: [129 numbers] (ramp curve = speed multiplier over the clip, 1 = base speed, built from kf), kf: [{x:0..1, v:0.1..10, e:1 smooth|0 linear}] (ramp keyframes, After Effects time-remap style), fm: "off"|"blend"|"flow" }
   l.o is the START of the source range the layer plays, l.d is the length on the timeline.
   Source time at local time u:   forward  o + s(u)     reverse  o + R - s(u)        s(u) = integral of  v * ramp(x/d)  (x = time),  R = s(d)
   Everything that plays, exports or trims a video layer goes through srcT / setLen / shiftIn / avail so all of them stay in sync. */
(function(){
"use strict";
var A=window.AX;if(!A||!A.E||!A.MD)return;
var E=A.E,MD=A.MD,SPD=A.SPD={},NS=129,PI=Math.PI,MAXT=600;
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
function V(l){return l.sp&&l.sp.v>0?l.sp.v:1}
function RS(l){var r=l.sp&&l.sp.rs;return r&&r.length>1?r:null}
SPD.on=function(l){var s=l&&l.sp;return !!(s&&(Math.abs((s.v||1)-1)>1e-6||s.rv||RS(l)))};
/* ---------- ramp curve maths (piecewise linear over NS samples) ---------- */
function rAt(l,x){var rs=RS(l);if(!rs)return 1;if(x<=0)return rs[0];if(x>=1)return rs[rs.length-1];var f=x*(rs.length-1),i=Math.floor(f);return rs[i]+(rs[i+1]-rs[i])*(f-i)}
function Cx(l,x){ /* integral of the ramp from 0 to x (0..1) */
 var rs=RS(l);if(!rs)return x;var n=rs.length-1,h=1/n,f=clamp(x,0,1)*n,i=Math.min(n-1,Math.floor(f)),sum=0,k,fr=f-i;
 for(k=0;k<i;k++)sum+=(rs[k]+rs[k+1])/2*h;
 return sum+h*fr*(rs[i]+(rs[i+1]-rs[i])*fr/2)}
function sOf(l,u){var d=l.d,v=V(l);if(d<=0)return 0;var x=u/d;
 if(x<0)return v*rAt(l,0)*u;
 if(x>1)return v*d*Cx(l,1)+v*rAt(l,1)*(u-d);
 return v*d*Cx(l,x)}
function range(l){return V(l)*l.d*Cx(l,1)}
SPD.range=range;
SPD.srcT=function(l,u){var o=l.o||0;if(!SPD.on(l))return o+u;var s=sOf(l,u);return l.sp.rv?o+range(l)-s:o+s};
SPD.rate=function(l,u){var d=l.d;if(!SPD.on(l)||d<=0)return 1;return Math.max(.01,V(l)*rAt(l,clamp(u/d,0,1)))};
SPD.avgSpeed=function(l){return l.d>0?range(l)/l.d:1};
function resample(l,x0,x1){var o=[],i;for(i=0;i<NS;i++)o.push(+rAt(l,x0+(x1-x0)*i/(NS-1)).toFixed(4));return o}
/* ---------- ramp keyframes (After Effects time-remap style): x = position over the clip (0..1), v = speed, e = 1 smooth (ease) / 0 linear ---------- */
var KMIN=.008;
function hermite(a,b,t){if(a.eb&&window.ApexCurve){var yy=window.ApexCurve(clamp(t,0,1),a.eb);return a.v+(b.v-a.v)*yy}var dv=b.v-a.v,m0=a.e===0?dv:0,m1=b.e===0?dv:0,t2=t*t,t3=t2*t;return (2*t3-3*t2+1)*a.v+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b.v+(t3-t2)*m1}
function build(kf){var o=[],i,j=0;for(i=0;i<NS;i++){var x=i/(NS-1);while(j<kf.length-2&&x>kf[j+1].x)j++;var a=kf[j],b=kf[j+1],t=b.x>a.x?clamp((x-a.x)/(b.x-a.x),0,1):0;o.push(+clamp(hermite(a,b,t),.1,10).toFixed(4))}return o}
function normKf(kf){
 var k=kf.map(function(q){var r={x:clamp(+q.x||0,0,1),v:+clamp(+q.v||1,.1,10).toFixed(4),e:q.e===0?0:1};if(q.eb)r.eb=q.eb;return r}).sort(function(a,b){return a.x-b.x}),o=[],i;
 if(!k.length||k[0].x>0)k.unshift({x:0,v:k.length?k[0].v:1,e:1});else k[0].x=0;
 if(k[k.length-1].x<1)k.push({x:1,v:k[k.length-1].v,e:1});else k[k.length-1].x=1;
 for(i=0;i<k.length;i++){var q=k[i];if(i>0&&i<k.length-1&&(q.x-o[o.length-1].x<KMIN/2||k[k.length-1].x-q.x<KMIN/2))continue;q.x=+q.x.toFixed(4);o.push(q)}
 return o}
/* legacy ramps (only the sampled curve was stored): keep the end points and every place where the curve turns or starts / stops being flat */
function deriveKf(rs){
 var n=rs.length,o=[{x:0,v:rs[0],e:1}],i,tol=1e-4;
 function sg(d){return Math.abs(d)<tol?0:d>0?1:-1}
 for(i=1;i<n-1;i++){if(sg(rs[i]-rs[i-1])!==sg(rs[i+1]-rs[i]))o.push({x:i/(n-1),v:rs[i],e:1})}
 o.push({x:1,v:rs[n-1],e:1});return normKf(o)}
SPD.kf=function(l){var k=l.sp&&l.sp.kf;if(k&&k.length>1)return k.map(function(q){var r={x:q.x,v:q.v,e:q.e===0?0:1};if(q.eb)r.eb=q.eb;return r});var rs=RS(l);return rs?deriveKf(rs):[{x:0,v:1,e:1},{x:1,v:1,e:1}]};
SPD.KMIN=KMIN;
/* the stored keyframes of the part [x0,x1] of the old clip, re-scaled to 0..1 of the new clip (x1 > 1 = the clip was extended) */
function remapKf(l,x0,x1){
 var old=SPD.kf(l),w=x1-x0,o=[],i,e0=1,e1=1,b0=null,b1=null;if(w<=1e-6)return null;
 old.forEach(function(q){if(q.x<=x0+1e-6){e0=q.e;b0=q.eb||null}if(q.x>=x1-1e-6&&e1===1&&q.x<=x1+1e-6){e1=q.e;b1=q.eb||null}});
 o.push({x:0,v:+rAt(l,x0).toFixed(4),e:e0,eb:b0||undefined});
 old.forEach(function(q){if(q.x>x0+KMIN/2&&q.x<Math.min(1,x1)-KMIN/2)o.push({x:(q.x-x0)/w,v:q.v,e:q.e,eb:q.eb||undefined})});
 o.push({x:1,v:+rAt(l,x1).toFixed(4),e:e1,eb:b1||undefined});return normKf(o)}
function rebase(l,x0,x1){var rs=resample(l,x0,x1),kf=remapKf(l,x0,x1);l.sp.rs=rs;if(kf)l.sp.kf=kf}
/* ---------- keep the layer on a free row after its length changed ---------- */
function fit(l,nd){
 var M=E.M();l.d=+Math.max(.05,Math.min(MAXT-l.s,nd)).toFixed(4);if(!M)return;
 var L=M.L;function clash(r){return L.some(function(o){return o!==l&&(o.k==="aud")===(l.k==="aud")&&o.r===r&&l.s<o.s+o.d-.01&&l.s+l.d>o.s+.01})}
 if(clash(l.r)){var mx=-1,r=null,i;L.forEach(function(o){if((o.k==="aud")===(l.k==="aud"))mx=Math.max(mx,o.r)});
  for(i=l.r+1;i<=mx+1;i++){if(!clash(i)){r=i;break}}if(r==null)r=mx+1;l.r=r}}
/* ---------- editing API ---------- */
SPD.setSpeed=function(l,v){var s=l.sp||(l.sp={v:1}),R=range(l);s.v=+clamp(+v||1,.1,10).toFixed(3);fit(l,R/(s.v*Cx(l,1)))};
SPD.setRev=function(l,b){var s=l.sp||(l.sp={v:1});s.rv=b?1:0};
SPD.setFm=function(l,m){var s=l.sp||(l.sp={v:1});s.fm=m||"off"};
SPD.setRamp=function(l,rs,kf){var s=l.sp||(l.sp={v:1}),R=range(l);if(rs&&rs.length>1){s.rs=rs.map(function(x){return +clamp(x,.1,10).toFixed(4)});if(kf)s.kf=kf;else delete s.kf}else{delete s.rs;delete s.kf}fit(l,R/(V(l)*Cx(l,1)))};
/* set the ramp from keyframes (the engine curve is rebuilt from them; the layer length follows so the same footage still plays) */
SPD.setKf=function(l,kf){kf=normKf(kf);SPD.setRamp(l,build(kf),kf);return kf};
/* add a keyframe at x (0..1) on the current curve; returns its index */
SPD.addKf=function(l,x){var kf=SPD.kf(l),i;x=clamp(x,0,1);for(i=0;i<kf.length;i++)if(Math.abs(kf[i].x-x)<KMIN)return i;var inh=null;for(i=0;i<kf.length-1;i++)if(kf[i].x<x&&kf[i+1].x>x)inh=kf[i].eb||null;var nk={x:x,v:+rAt(l,x).toFixed(3),e:1};if(inh)nk.eb=inh;kf.push(nk);kf.sort(function(a,b){return a.x-b.x});for(i=0;i<kf.length;i++)if(kf[i].x===x)break;SPD.setKf(l,kf);return i};
SPD.reset=function(l,what){var s=l.sp;if(!s)return;if(what==="ramp")SPD.setRamp(l,null);else{SPD.setSpeed(l,1);s.fm="off"}};
/* trim the END of the layer to new length nd (also used to extend) */
SPD.setLen=function(l,nd){
 if(!SPD.on(l)){l.d=nd;return}
 nd=Math.max(.05,nd);var d=l.d,o=l.o||0,R=range(l),sE=sOf(l,nd);
 if(RS(l))rebase(l,0,nd/d);
 if(l.sp.rv)l.o=+Math.max(0,o+R-sE).toFixed(4);
 l.d=+nd.toFixed(4)};
/* trim the START by sh seconds (negative = extend); called right after l.d was already changed by sh */
SPD.shiftIn=function(l,sh){
 var dNew=l.d,dOld=dNew+sh;l.d=dOld;
 var o=l.o||0,s0=sOf(l,sh);
 if(RS(l))rebase(l,sh/dOld,1);
 if(!l.sp.rv)l.o=+Math.max(0,o+s0).toFixed(4);
 l.d=dNew};
/* how many timeline seconds the layer can still be extended at its start ("in") or end ("out") before the footage runs out */
SPD.avail=function(l,w){
 var m=l.md||1e9,o=l.o||0,R=range(l),rv=!!(l.sp&&l.sp.rv),v=V(l);
 if(w==="in")return Math.max(0,(rv?m-(o+R):o)/(v*Math.max(.05,rAt(l,0))));
 return Math.max(0,(rv?o:m-(o+R))/(v*Math.max(.05,rAt(l,1))))};
/* ---------- ramp presets / custom curve ---------- */
function curve(pts){var o=[],i,j;for(i=0;i<NS;i++){var x=i/(NS-1);for(j=0;j<pts.length-2&&x>pts[j+1][0];j++);
  var a=pts[j],b=pts[j+1],t=b[0]>a[0]?clamp((x-a[0])/(b[0]-a[0]),0,1):0,tt=(1-Math.cos(PI*t))/2;o.push(+(a[1]+(b[1]-a[1])*tt).toFixed(4))}return o}
SPD.PRESETS=[
 ["none","None",null],
 ["mont","Montage",[[0,.5],[.3,3],[.7,3],[1,.5]]],
 ["hero","Hero",[[0,1],[.3,1],[.45,.25],[.6,.25],[.75,1],[1,1]]],
 ["bull","Bullet",[[0,1],[.4,1],[.5,.1],[.6,1],[1,1]]],
 ["jump","Jump Cut",[[0,1],[.4,1],[.5,4],[.9,4],[1,1]]],
 ["fin","Flash In",[[0,5],[.4,1],[1,1]]],
 ["fout","Flash Out",[[0,1],[.6,1],[1,5]]],
 ["puls","Pulse",[[0,1],[.25,3],[.5,.4],[.75,3],[1,1]]]];
SPD.preset=function(l,key){var p=SPD.PRESETS.filter(function(q){return q[0]===key})[0];if(!p)return;if(!p[2]){SPD.setRamp(l,null);return}SPD.setKf(l,p[2].map(function(q){return {x:q[0],v:q[1],e:1}}))};
SPD.CTL=7;
SPD.ctl=function(l){var o=[],i;for(i=0;i<SPD.CTL;i++)o.push(+rAt(l,i/(SPD.CTL-1)).toFixed(3));return o};
SPD.setCtl=function(l,c){var pts=c.map(function(v,i){return [i/(c.length-1),v]});SPD.setRamp(l,curve(pts))};
SPD.curveSamples=function(l){var o=[],i;for(i=0;i<NS;i++)o.push(rAt(l,i/(NS-1)));return o};

/* ---------- frame blending / optical flow (slow motion only, where source frames repeat) ---------- */
function probe(el,m){ /* learn the real frame rate of the clip once while it plays */
 if(!m||m.sf||m.pb||!el.requestVideoFrameCallback)return;m.pb=1;var last=null,ds=[],n=0;
 function cb(now,md){if(last!=null){var d=md.mediaTime-last;if(d>.002&&d<.2)ds.push(d)}last=md.mediaTime;
  if(++n<24)el.requestVideoFrameCallback(cb);else{if(ds.length>4){ds.sort(function(a,b){return a-b});m.sf=clamp(Math.round(1/ds[Math.floor(ds.length/2)]),10,120)}m.pb=0}}
 try{el.requestVideoFrameCallback(cb)}catch(x){m.pb=0}}
function cv(w,h){var c=document.createElement("canvas");c.width=w;c.height=h;return c}
function grab(el,w,h,into){var c=into||cv(w,h);if(c.width!==w||c.height!==h){c.width=w;c.height=h}var x=c.getContext("2d");x.clearRect(0,0,w,h);x.drawImage(el,0,0,w,h);return c}
var FW=128,WB=8,ST=4,SR=3;
function lum(c,w,h){var d=c.getContext("2d").getImageData(0,0,w,h).data,o=new Uint8Array(w*h),i;for(i=0;i<w*h;i++)o[i]=(d[i*4]*77+d[i*4+1]*150+d[i*4+2]*29)>>8;return o}
function med(a){a.sort(function(x,y){return x-y});return a[a.length>>1]}
/* block matching between two frames (prev -> cur), vectors in 128-wide frame pixels, 3x3 median smoothed */
function flow(prev,cur,aspect){
 var w=FW,h=Math.max(16,Math.round(FW/aspect)),sa=cv(w,h),sb=cv(w,h);
 sa.getContext("2d").drawImage(prev,0,0,w,h);sb.getContext("2d").drawImage(cur,0,0,w,h);
 var A0=lum(sa,w,h),B0=lum(sb,w,h),gx=Math.floor((w-WB)/ST)+1,gy=Math.floor((h-WB)/ST)+1,vx=new Float32Array(gx*gy),vy=new Float32Array(gx*gy),bx,by,dx,dy,x,y,sad,best,bdx,bdy,i,j;
 for(by=0;by<gy;by++)for(bx=0;bx<gx;bx++){
  var ox=bx*ST,oy=by*ST;best=1e9;bdx=0;bdy=0;
  for(dy=-SR;dy<=SR;dy++)for(dx=-SR;dx<=SR;dx++){
   if(ox+dx<0||oy+dy<0||ox+dx+WB>w||oy+dy+WB>h)continue;sad=0;
   for(y=0;y<WB;y+=1){var ra=(oy+y)*w+ox,rb=(oy+y+dy)*w+ox+dx;for(x=0;x<WB;x++)sad+=Math.abs(A0[ra+x]-B0[rb+x])}
   sad+=(Math.abs(dx)+Math.abs(dy))*3; /* small bias to "no motion" so flat areas stay still */
   if(sad<best){best=sad;bdx=dx;bdy=dy}}
  vx[by*gx+bx]=bdx;vy[by*gx+bx]=bdy}
 var sx=new Float32Array(gx*gy),sy=new Float32Array(gx*gy);
 for(by=0;by<gy;by++)for(bx=0;bx<gx;bx++){var ax=[],ay=[];
  for(j=-1;j<=1;j++)for(i=-1;i<=1;i++){var nx=clamp(bx+i,0,gx-1),ny=clamp(by+j,0,gy-1);ax.push(vx[ny*gx+nx]);ay.push(vy[ny*gx+nx])}
  sx[by*gx+bx]=med(ax);sy[by*gx+bx]=med(ay)}
 return {gx:gx,gy:gy,vx:sx,vy:sy,w:w,h:h}}
function warpDraw(mx,src,F,W,H,t,sign){ /* draw `src` shifted along the motion field: dest block D shows src at D + sign*t*v */
 var kx=W/F.w,ky=H/F.h,ex=Math.max(1,kx*.6),ey=Math.max(1,ky*.6),bx,by;
 for(by=0;by<F.gy;by++)for(bx=0;bx<F.gx;bx++){
  var ix=by*F.gx+bx,sx=F.vx[ix]*kx*t*sign,sy=F.vy[ix]*ky*t*sign;
  var x0=(bx*ST+(WB-ST)/2)*kx,y0=(by*ST+(WB-ST)/2)*ky,x1=x0+ST*kx,y1=y0+ST*ky; /* the 4x4 block at the centre of the 8x8 match window */
  if(bx===0)x0=0;if(by===0)y0=0;if(bx===F.gx-1)x1=W;if(by===F.gy-1)y1=H;
  x0=Math.max(0,x0-ex);y0=Math.max(0,y0-ey);x1=Math.min(W,x1+ex);y1=Math.min(H,y1+ey);
  var a=x0+sx,b=y0+sy,c2=x1+sx,d2=y1+sy;
  if(a<0){x0-=a;a=0}if(b<0){y0-=b;b=0}if(c2>W){x1-=c2-W}if(d2>H){y1-=d2-H}
  if(x1-x0<.5||y1-y0<.5)continue;
  mx.drawImage(src,a,b,x1-x0,y1-y0,x0,y0,x1-x0,y1-y0)}}
SPD.draw=function(c,el,l,sz,tl,cx,p){
 var s=l.sp;if(!s||!s.fm||s.fm==="off"||!SPD.on(l)||!p)return false;
 var u=tl-l.s,rate=SPD.rate(l,u);if(rate>=.999)return false; /* only slow motion shows repeated frames */
 var m=MD.meta(l.mid);probe(el,m);var fd=1/((m&&m.sf)||30),T=SPD.srcT(l,u),rv=!!s.rv,fi=T/fd,n=Math.floor(fi+1e-6),q=rv?(n+1)-fi:fi-n;q=clamp(q,0,1);
 var W=Math.max(2,Math.round(sz[0])),H=Math.max(2,Math.round(sz[1])),K=Math.min(1,1280/Math.max(W,H)),w=Math.max(2,Math.round(W*K)),h=Math.max(2,Math.round(H*K));
 var st=p.spd;if(!st||st.w!==w||st.h!==h||st.mid!==l.mid){st=p.spd={n:null,cur:null,prev:null,mix:cv(w,h),F:null,w:w,h:h,mid:l.mid}}
 if(st.n!==n){
  if(st.cur&&Math.abs(n-st.n)===1){var t0=st.prev;st.prev=st.cur;st.cur=grab(el,w,h,t0)}
  else{st.cur=grab(el,w,h,st.cur);st.prev=grab(st.cur,w,h,st.prev)}
  st.n=n;st.F=null}
 var mx=st.mix.getContext("2d");mx.setTransform(1,0,0,1,0,0);mx.globalAlpha=1;mx.clearRect(0,0,w,h);
 if(s.fm==="flow"){
  if(!st.F)st.F=flow(st.prev,st.cur,w/h);
  mx.drawImage(st.prev,0,0);                                  /* base layer: the older frame as it is ...            */
  warpDraw(mx,st.prev,st.F,w,h,q,-1);                         /* ... moved forward along the motion by q              */
  mx.globalAlpha=q;warpDraw(mx,st.cur,st.F,w,h,1-q,1);mx.globalAlpha=1}  /* newer frame moved back by (1-q), faded in */
 else{mx.drawImage(st.prev,0,0);mx.globalAlpha=q;mx.drawImage(st.cur,0,0);mx.globalAlpha=1}
 c.drawImage(st.mix,-sz[0]/2,-sz[1]/2,sz[0],sz[1]);return true};
})();
