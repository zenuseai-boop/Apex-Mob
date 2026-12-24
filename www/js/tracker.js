/* Apex Cut mobile - MOTION TRACKER (After Effects style "Track Motion" -> "Attach to Track")
   1) Select a video layer, put the playhead on a frame, menu (3 dots) -> Track Motion, tap a feature (tap a 2nd one for rotation + scale), press Start.
      The point(s) are followed forward AND backward through the clip with normalised cross-correlation template matching (sub-pixel, template adapts slowly).
      The result is stored on the video layer (layer.trk), in source-video pixels, so later moves of the video layer itself are handled.
   2) Select any other layer, place it on the feature at the playhead, menu -> Attach to Track: position (and rotation / scale for 2 points) keyframes are written.
   The proxy copy (if it exists) is used for tracking, so seeking is instant. */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,MD=A.MD,$=function(s,r){return (r||document).querySelector(s)};
var T=A.TRK={};
var WL=640,R=22,PR=9,P=2*PR+1,PN=P*P,MINS=.5;
var ov=null,bar=null,msg=null,pts=[],busy=false,cancel=false,tgt=null;

var st=document.createElement("style");
st.textContent=".trk-ov{position:absolute;left:0;top:0;right:0;bottom:0;z-index:60;touch-action:none;cursor:crosshair}"+
".trk-pt{position:absolute;width:38px;height:38px;margin:-19px 0 0 -19px;border:2px solid #4fb8ff;border-radius:50%;pointer-events:none;box-shadow:0 0 0 1px rgba(0,0,0,.55),0 0 10px rgba(79,184,255,.7)}"+
".trk-pt:after{content:'';position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px 0 0 -2px;border-radius:50%;background:#fff}"+
".trk-pt.b{border-color:#ffd95a}"+
".trk-bar{position:absolute;left:6px;right:6px;top:6px;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;background:rgba(14,18,28,.82);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font:600 12px/1.25 system-ui,sans-serif;touch-action:auto}"+
".trk-bar span{flex:1;min-width:0}"+
".trk-bar button{border:0;border-radius:9px;padding:7px 11px;font:700 12px system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.16)}"+
".trk-bar button.go{background:#2a7be4}";
document.head.appendChild(st);

/* ====================================================== image helpers ====================================================== */
var buf=new Float32Array(PN),buf2=new Float32Array(PN);
function gray(v,cx,w,h){
 cx.drawImage(v,0,0,w,h);var d=cx.getImageData(0,0,w,h).data,g=new Float32Array(w*h),i,j;
 for(i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)/256;return g}
/* zero-mean, unit-norm patch around (x,y) into out; false when the patch would leave the frame */
function patch(g,w,h,x,y,out){
 if(x<PR||y<PR||x>=w-PR||y>=h-PR)return false;
 var k=0,s=0,yy,xx,i,q=0,m;
 for(yy=y-PR;yy<=y+PR;yy++){var o=yy*w;for(xx=x-PR;xx<=x+PR;xx++){var v=g[o+xx];out[k++]=v;s+=v}}
 m=s/PN;for(i=0;i<PN;i++){out[i]-=m;q+=out[i]*out[i]}
 q=Math.sqrt(q);if(q<1e-3){for(i=0;i<PN;i++)out[i]=0;return true}
 for(i=0;i<PN;i++)out[i]/=q;return true}
function score(g,w,h,t,x,y){
 if(!patch(g,w,h,x,y,buf))return -2;var s=0,i;for(i=0;i<PN;i++)s+=buf[i]*t[i];return s}
/* coarse (stride 2) then fine (+-2) search around the predicted position, then a parabola for sub-pixel */
function search(g,w,h,t,px,py){
 var cx=Math.max(PR,Math.min(w-PR-1,Math.round(px))),cy=Math.max(PR,Math.min(h-PR-1,Math.round(py))),best=-2,bx=cx,by=cy,x,y,s;
 for(y=cy-R;y<=cy+R;y+=2)for(x=cx-R;x<=cx+R;x+=2){s=score(g,w,h,t,x,y);if(s>best){best=s;bx=x;by=y}}
 var fx=bx,fy=by;
 for(y=fy-2;y<=fy+2;y++)for(x=fx-2;x<=fx+2;x++){s=score(g,w,h,t,x,y);if(s>best){best=s;bx=x;by=y}}
 var l=score(g,w,h,t,bx-1,by),r=score(g,w,h,t,bx+1,by),u=score(g,w,h,t,bx,by-1),d=score(g,w,h,t,bx,by+1),sx=0,sy=0,den;
 if(l>-2&&r>-2){den=l-2*best+r;if(den<-1e-6)sx=Math.max(-.5,Math.min(.5,.5*(l-r)/den))}
 if(u>-2&&d>-2){den=u-2*best+d;if(den<-1e-6)sy=Math.max(-.5,Math.min(.5,.5*(u-d)/den))}
 return {x:bx+sx,y:by+sy,s:best}}
function seek(v,t){
 return new Promise(function(res){
  t=Math.max(0,Math.min(t,(v.duration||t)-.001));
  if(Math.abs(v.currentTime-t)<1e-3&&v.readyState>=2){res();return}
  var done=false,tm=setTimeout(f,4000);
  function f(){if(done)return;done=true;clearTimeout(tm);v.removeEventListener("seeked",f);res()}
  v.addEventListener("seeked",f);v.currentTime=t})}
function frame(){return new Promise(function(r){requestAnimationFrame(function(){r()})})}

/* ====================================================== the tracking run ====================================================== */
async function run(l,src,onProg,opt){
 opt=opt||{};cancel=false;R=opt.R||22;MINS=opt.minS!=null?opt.minS:.5;var AD=opt.ad!=null?opt.ad:.07,DIR=opt.dir||0,ONE=!!opt.one;
 var m=MD.meta(l.mid);if(!m||!m.w)throw new Error("no media");
 var url=null;try{url=m.px?await MD.pxUrl(l.mid):null}catch(x){}
 if(!url)url=await MD.blobUrl(l.mid);if(!url)throw new Error("no media");
 var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;
 await new Promise(function(res,rej){var tm=setTimeout(function(){rej(new Error("load"))},20000);v.onloadeddata=function(){clearTimeout(tm);res()};v.onerror=function(){clearTimeout(tm);rej(new Error("load"))}});
 try{
  var vw=v.videoWidth,vh=v.videoHeight,sc=Math.min(1,WL/Math.max(vw,vh)),w=Math.max(32,Math.round(vw*sc)),h=Math.max(32,Math.round(vh*sc)),
   cv=document.createElement("canvas");cv.width=w;cv.height=h;var cx=cv.getContext("2d",{willReadFrequently:true}),
   fps=parseFloat((S.cur&&S.cur.fps)||30)||30,dt=1/Math.min(30,fps),
   o=l.o||0,tRef=(S.t-l.s)+o,tA=o,tB=Math.min(o+l.d,v.duration-.05);
  tRef=Math.max(tA,Math.min(tB,tRef));
  var total=ONE?1:Math.max(1,Math.round((tB-tA)/dt/(DIR?2:1))),n=0;
  await seek(v,tRef);await frame();
  var g0=gray(v,cx,w,h),tr=src.map(function(p){
   var x=p[0]/m.w*w,y=p[1]/m.h*h,t=new Float32Array(PN);
   if(!patch(g0,w,h,Math.round(x),Math.round(y),t))throw new Error("edge");
   return {t:t,x:x,y:y,vx:0,vy:0,out:[{t:tRef,x:x,y:y}]}});
  var lost=null;
  async function pass(dir){
   var ts=tr.map(function(q){return {t:Float32Array.from(q.t),x:q.out[0].x,y:q.out[0].y,vx:0,vy:0}}),t=tRef+dir*dt,res=tr.map(function(){return []});
   while(dir>0?t<=tB+1e-6:t>=tA-1e-6){
    if(cancel)return res;
    await seek(v,t);
    var g=gray(v,cx,w,h),ok=true,i,rr=[];
    for(i=0;i<ts.length;i++){
     var q=ts[i],r=search(g,w,h,q.t,q.x+q.vx,q.y+q.vy);
     if(r.s<MINS){ok=false;break}rr.push(r)}
    if(!ok){lost=t;return res}
    for(i=0;i<ts.length;i++){
     var q2=ts[i],r2=rr[i];
     q2.vx=(r2.x-q2.x)*.6+q2.vx*.4;q2.vy=(r2.y-q2.y)*.6+q2.vy*.4;q2.x=r2.x;q2.y=r2.y;
     res[i].push({t:t,x:r2.x,y:r2.y});
     if(AD>0&&r2.s>.75&&patch(g,w,h,Math.round(r2.x),Math.round(r2.y),buf2)){var a=0,j;for(j=0;j<PN;j++){q2.t[j]=q2.t[j]*(1-AD)+buf2[j]*AD;a+=q2.t[j]*q2.t[j]}a=Math.sqrt(a)||1;for(j=0;j<PN;j++)q2.t[j]/=a}}
    n++;if(onProg&&(n%4===0))onProg(Math.min(1,n/total));
    if(ONE)return res;
    if(n%3===0)await frame();
    t+=dir*dt}
   return res}
  var fw=DIR<0?tr.map(function(){return []}):await pass(1),bw=(cancel||DIR>0)?null:await pass(-1);
  if(cancel)return null;
  var outl=[];
  tr.forEach(function(q,i){q.all=(bw?bw[i].slice().reverse():[]).concat(q.out).concat(fw[i])});
  var len=Math.min.apply(null,tr.map(function(q){return q.all.length})),k;
  for(k=0;k<len;k++){var line=[tr[0].all[k].t];tr.forEach(function(q){line.push(q.all[k].x/w*m.w,q.all[k].y/h*m.h)});outl.push(line)}
  return {rows:outl,lost:lost,tRef:tRef,dt:dt}}
 finally{try{v.pause();v.removeAttribute("src");v.load()}catch(x){}}}

/* ====================================================== pick UI ====================================================== */
function closeUI(){if(ov&&ov.parentNode)ov.parentNode.removeChild(ov);ov=bar=msg=null;pts=[];busy=false;cancel=false;tgt=null}
function setMsg(t){if(msg)msg.textContent=t}
function drawPts(){
 if(!ov)return;[].slice.call(ov.querySelectorAll(".trk-pt")).forEach(function(e){e.parentNode.removeChild(e)});
 pts.forEach(function(p,i){var d=document.createElement("div");d.className="trk-pt"+(i?" b":"");d.style.left=p.px+"px";d.style.top=p.py+"px";ov.appendChild(d)})}
T.begin=function(l){
 if(busy||!l||l.k!=="vid"||!l.mid)return;
 if(S.t<l.s||S.t>l.s+l.d){A.toast("Move the playhead onto the clip first");return}
 if(S.playing){var pb=$("#playIco");pb=pb&&pb.closest("button");if(pb)pb.click()}
 var host=$("#canvas");if(!host)return;closeUI();tgt=l;
 ov=document.createElement("div");ov.className="trk-ov";
 bar=document.createElement("div");bar.className="trk-bar";
 msg=document.createElement("span");msg.textContent="Tap the feature to track (tap a 2nd point for rotation + scale)";
 var go=document.createElement("button");go.type="button";go.className="go";go.textContent="Start";
 var cn=document.createElement("button");cn.type="button";cn.textContent="Cancel";
 bar.addEventListener("pointerdown",function(e){e.stopPropagation()});
 bar.appendChild(msg);bar.appendChild(go);bar.appendChild(cn);ov.appendChild(bar);host.appendChild(ov);
 ov.addEventListener("pointerdown",function(e){
  if(busy||e.target.closest(".trk-bar"))return;e.preventDefault();e.stopPropagation();
  var c=MD.tapToComp(e.clientX,e.clientY),r=ov.getBoundingClientRect();if(!c)return;
  var s=MD.compToSrc(l,S.t,c[0],c[1]),m=MD.meta(l.mid);
  if(!s||!m||s[0]<0||s[1]<0||s[0]>=m.w||s[1]>=m.h){A.toast("Tap on the video");return}
  if(pts.length>=2)pts=[];
  pts.push({src:s,px:e.clientX-r.left,py:e.clientY-r.top});drawPts();
  setMsg(pts.length===1?"1 point - tap a 2nd point for rotation + scale, or press Start":"2 points - press Start")},true);
 cn.addEventListener("click",function(){if(busy){cancel=true;setMsg("Cancelling...")}else closeUI()});
 go.addEventListener("click",async function(){
  if(busy)return;if(!pts.length){A.toast("Tap a feature first");return}
  busy=true;cancel=false;go.style.display="none";cn.textContent="Cancel";setMsg("Tracking... 0%");
  var res=null;
  try{res=await run(l,pts.map(function(p){return p.src}),function(f){setMsg("Tracking... "+Math.round(f*100)+"%")})}
  catch(x){A.toast(x&&x.message==="edge"?"Pick a point further from the edge":"Tracking failed on this clip");closeUI();return}
  if(!res||res.rows.length<2){closeUI();if(!cancel)A.toast("Could not follow that point - pick a sharper feature");return}
  E.push();
  var flat=[];res.rows.forEach(function(r){r.forEach(function(v,i){flat.push(i?+v.toFixed(2):+v.toFixed(4))})});
  l.trk={r:+res.tRef.toFixed(4),n:pts.length,d:flat};
  S.lastTrk=l.i;E.save();
  var cnt=res.rows.length,lost=res.lost;closeUI();
  A.toast("Tracked "+cnt+" frames"+(lost!=null?" (lost the feature at "+lost.toFixed(1)+"s)":"")+" - select a layer, menu > Attach to Track")}) };

/* ====================================================== attach ====================================================== */
function allLayers(){var r=[];(function w(a){a.forEach(function(x){r.push(x);if(x.ch)w(x.ch)})})((E.M()||{L:[]}).L);return r}
function tracked(){
 var ls=allLayers(),a=ls.filter(function(x){return x.trk&&x.trk.d&&x.trk.d.length});
 if(!a.length)return null;var p=a.filter(function(x){return x.i===S.lastTrk})[0];return p||a[a.length-1]}
T.can=function(l){var s=tracked();return !!(s&&l&&l.k!=="aud"&&s!==l)};
T.items=function(l){
 var o=[];if(l&&l.k==="vid"&&l.mid)o.push(["trk","i-track","Track Motion"]);
 return o};
/* greedy decimation: keep a sample only when a straight line between the last kept one and the next would miss it */
function thin(rows,tol){
 if(rows.length<3)return rows;var out=[rows[0]],last=0,i,j,bad;
 for(i=1;i<rows.length-1;i++){
  var a=rows[last],b=rows[i+1],c=rows[i],f=(c[0]-a[0])/Math.max(1e-6,b[0]-a[0]);bad=false;
  for(j=1;j<c.length;j++){if(Math.abs(a[j]+(b[j]-a[j])*f-c[j])>tol[j-1]){bad=true;break}}
  if(bad){out.push(c);last=i}}
 out.push(rows[rows.length-1]);return out}
function cen(q){var x=0,y=0,k;for(k=0;k<q.c.length;k++){x+=q.c[k][0];y+=q.c[k][1]}return [x/q.c.length,y/q.c.length]}
/* least-squares similarity (rotation + uniform scale) of the point cloud q relative to the reference sample rf */
function sim(q,rf){
 var n=q.c.length,mq=cen(q),mr=cen(rf),uu=0,a=0,b=0,k;
 for(k=0;k<n;k++){var ux=rf.c[k][0]-mr[0],uy=rf.c[k][1]-mr[1],vx=q.c[k][0]-mq[0],vy=q.c[k][1]-mq[1];uu+=ux*ux+uy*uy;a+=ux*vx+uy*vy;b+=ux*vy-uy*vx}
 if(n<2||uu<64)return {m:mq,r:0,s:1,ok:false};
 return {m:mq,r:Math.atan2(b,a)*180/Math.PI,s:Math.hypot(a,b)/uu,ok:true}}
function smoothArr(a,hw){
 if(hw<1)return a.slice();var o=[],i,j,s,c;
 for(i=0;i<a.length;i++){s=0;c=0;for(j=i-hw;j<=i+hw;j++){var q=a[Math.max(0,Math.min(a.length-1,j))];s+=q;c++}o.push(s/c)}
 return o}
/* o: {sl:source layer, data:{r,n,d}, pos,rot,scl:bool, stab:true -> counter-move the source itself, smooth:seconds (0 = lock to the playhead frame)} */
T.attach=function(tg,o){
 o=o||{};var sl=o.sl||tracked(),kd=o.data||(sl&&sl.trk);
 if(!sl||!kd||!kd.d||!tg||tg.k==="aud")return false;
 if(!o.stab&&tg===sl)return false;
 var d=kd.d,n=kd.n,stp=1+2*n,cnt=Math.floor(d.length/stp),i,k,s=[];
 for(i=0;i<cnt;i++){
  var t=d[i*stp],tlc=(t-(sl.o||0))+sl.s,c=[],ok=true;
  for(k=0;k<n;k++){var q=MD.srcToComp(sl,tlc,d[i*stp+1+2*k],d[i*stp+2+2*k]);if(!q){ok=false;break}c.push(q)}
  if(ok)s.push({tc:tlc,c:c})}
 if(s.length<2){A.toast("Nothing to attach");return false}
 /* light smoothing of every point */
 var sm=s.map(function(q,j){
  if(j===0||j===s.length-1)return q;var p=s[j-1],r=s[j+1];
  return {tc:q.tc,c:q.c.map(function(v,m){var u=p.c[m],w=r.c[m];return [(u[0]+2*v[0]+w[0])/4,(u[1]+2*v[1]+w[1])/4]})}});
 var ri=0,bd=1e9;sm.forEach(function(q,j){var dd=Math.abs(q.tc-S.t);if(dd<bd){bd=dd;ri=j}});
 var rf=sm[ri],mr=cen(rf),two=n>1,wP=o.pos!==false,wR=two&&(o.rot!==undefined?o.rot:true),wS=two&&(o.scl!==undefined?o.scl:true),
  p0=E.valueAt(tg,"pos",S.t),a0=E.valueAt(tg,"anc",S.t)||[0,0],r0=(E.valueAt(tg,"rot",S.t)||[0])[0],s0=(E.valueAt(tg,"scl",S.t)||[100])[0];
 var ser=sm.map(function(q){return sim(q,rf)});
 if(two){var prev=0;ser.forEach(function(e){e.r+=360*Math.round((prev-e.r)/360);prev=e.r});
  if(!ser.some(function(e){return e.ok}))two=wR=wS=false}
 var pr=[],rr=[],sr=[],j;
 if(!o.stab){
  sm.forEach(function(q,j2){var kt=q.tc-tg.s;if(kt<0||kt>tg.d)return;var e=ser[j2],kk=+kt.toFixed(3);
   pr.push([kk,p0[0]+(e.m[0]-mr[0]),p0[1]+(e.m[1]-mr[1])]);
   if(two){rr.push([kk,r0+e.r]);sr.push([kk,s0*e.s])}})}
 else{
  var dts=sm.length>1?(sm[sm.length-1].tc-sm[0].tc)/(sm.length-1):1/30,hw=Math.round((o.smooth||0)/Math.max(1e-3,dts)/2),
   mx=smoothArr(ser.map(function(e){return e.m[0]}),hw),my=smoothArr(ser.map(function(e){return e.m[1]}),hw),
   rs=smoothArr(ser.map(function(e){return e.r}),hw),ss=smoothArr(ser.map(function(e){return Math.log(e.s)}),hw),
   lock=!(o.smooth>0),P=[p0[0]+a0[0],p0[1]+a0[1]];
  sm.forEach(function(q,j2){var kt=q.tc-tg.s;if(kt<0||kt>tg.d)return;var e=ser[j2],kk=+kt.toFixed(3),
   dth=wR?(lock?-e.r:rs[j2]-e.r):0,lam=wS?Math.exp(lock?-Math.log(e.s):ss[j2]-Math.log(e.s)):1,
   tx=lock?mr[0]:mx[j2],ty=lock?mr[1]:my[j2],cs=Math.cos(dth*Math.PI/180),sn=Math.sin(dth*Math.PI/180),
   vx=e.m[0]-P[0],vy=e.m[1]-P[1];
   pr.push([kk,tx-a0[0]-lam*(cs*vx-sn*vy),ty-a0[1]-lam*(sn*vx+cs*vy)]);
   if(two){rr.push([kk,r0+dth]);sr.push([kk,s0*lam])}})}
 if(pr.length<2){A.toast("The tracked range does not overlap this layer");return false}
 E.push();tg.kf=tg.kf||{};tg.v=tg.v||{};
 function put(pn,rows,keep){
  var kept=thin(rows,keep);tg.kf[pn]=kept.map(function(r){return {t:r[0],v:pn==="pos"?[+r[1].toFixed(1),+r[2].toFixed(1),p0[2]||0]:[+r[1].toFixed(2)]}});
  tg.v[pn]=tg.kf[pn][0].v.slice()}
 if(wP)put("pos",pr,[.3,.3]);
 if(wR)put("rot",rr,[.12]);
 if(wS)put("scl",sr,[.15]);
 E.save();E.render();if(A.redraw)A.redraw();
 var w=[wP&&"position",wR&&"rotation",wS&&"scale"].filter(Boolean).join(" + ");
 A.toast((o.stab?"Stabilized: ":"Attached: ")+(w||"nothing selected"));return true};
T.run=run;T.stop=function(){cancel=true};
})();
