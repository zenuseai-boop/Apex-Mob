/* Apex Pro - 3D Workspace (layer list menu > "Switch 3D Workspace")
   A separate workspace with a free camera, like After Effects' Custom View: every layer of the comp is shown as a plane / solid in one depth-buffered scene
   (the same renderer as the 3D layers, real3d.js) and you fly around it with your finger:
     1 finger drag = Orbit (or Pan / Zoom, whichever tool is lit)     2 fingers = Pinch to zoom + drag to pan     tap = select a layer     double tap = frame it
     mouse: left drag = tool, right / middle / Shift drag = pan, wheel = zoom
   The selected layer gets a move gizmo (X / Y / Z arrows) - drag an arrow to move the layer along that axis (undo-able, keyframe aware, same rules as the layer menu).
   View menu: Perspective, Active Camera, Front, Back, Left, Right, Top, Bottom. The free view is a view only - it is never saved into the project or the export.
   CAMERA LAYERS (camera.js) are drawn here as a teal frustum (lens pyramid + frame + up marker), a body at the Position and a target at the Point of Interest.
   Tap one to select it (gizmo on the camera AND on its target), the camera button in the bar adds a camera from the current view, and the Active Camera view shows exactly what the active camera sees (the real comp render, like the preview).
   World = comp pixels from the frame centre, +X right, +Y down, +Z away from the viewer (AE). Layer scene comes from MD.scene3 (media.js). */
(function(){
"use strict";
var A=window.AX,E=A&&A.E,S=A&&A.S,MD=A&&A.MD,X=A&&A.X,$=function(s,r){return (r||document).querySelector(s)};
var app=$("#app"),ed=$("#editor");
if(!app||!ed||!E||!MD||!MD.scene3||!window.R3)return;

var VIEWS=[["persp","Perspective",-32,18],["cam","Active Camera",0,0],["front","Front",0,0],["back","Back",180,0],["left","Left",-90,0],["right","Right",90,0],["top","Top",0,90],["bottom","Bottom",0,-90]];
var AXC=["#ff5c5c","#4fe08a","#4aa8ff"],AXN=["X","Y","Z"];
var D2R=Math.PI/180;

/* ------------------------------------------------------------------ state */
var root=null,cv=null,cx=null,vp=null,menu=null,chip=null,hint=null,tmr=null,sc=null,pb=null,d3b=null;
var isOpen=false,raf=0,dirtyScene=true,dirtyCam=true,dpr=1,cw=300,ch=300,D=420,Ws=960,Hs=540,kk=1;
var C={yaw:-32,pitch:18,s:.5,tx:0,ty:0,tz:0},view="persp",tool="orbit",grid=true;
var scene=[],anim=null,inert=null,ptrs={},gest=null,tapT=0,tapX=0,tapY=0,hintT=0,lastPlay=null,lastSel=-2;
var lastCsig="",V=null,Rr=null,Rcm=null,lastFrame=0,cams=[],camCv=null;

/* ------------------------------------------------------------------ small math (all matrices column-major, like real3d.js) */
function rem(){return parseFloat(getComputedStyle(document.documentElement).fontSize)||4.4}
function rotRows(){var cy=Math.cos(C.yaw*D2R),sy=Math.sin(C.yaw*D2R),cp=Math.cos(C.pitch*D2R),sp=Math.sin(C.pitch*D2R);
 return [cy,0,sy, sp*sy,cp,-sp*cy, -cp*sy,sp,cp*cy]}        /* R = Rx(pitch) . Ry(yaw): yaw > 0 = camera on the right, pitch > 0 = camera above */
function buildCam(){
 var r=rotRows(),s=C.s,v=new Float32Array(16),c,i;Rr=r;
 for(c=0;c<3;c++)for(i=0;i<3;i++)v[c*4+i]=s*r[i*3+c];
 for(i=0;i<3;i++)v[12+i]=-s*(r[i*3]*C.tx+r[i*3+1]*C.ty+r[i*3+2]*C.tz);
 v[15]=1;V=v;Rcm=new Float32Array(9);for(c=0;c<3;c++)for(i=0;i<3;i++)Rcm[i+3*c]=r[i*3+c]}
function toView(p){return [V[0]*p[0]+V[4]*p[1]+V[8]*p[2]+V[12],V[1]*p[0]+V[5]*p[1]+V[9]*p[2]+V[13],V[2]*p[0]+V[6]*p[1]+V[10]*p[2]+V[14]]}
function toScr(v){var w=D+v[2];if(w<=D*.03)return null;var f=D/w;return [cw/2+v[0]*f,ch/2+v[1]*f]}
function proj(p){return toScr(toView(p))}
function xf(m,x,y,z){return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]}
function inv4(m){ /* general 4x4 inverse (Gauss-Jordan) */
 var a=[],i,j,k,r;for(i=0;i<4;i++){a[i]=[];for(j=0;j<4;j++)a[i][j]=m[j*4+i];for(j=0;j<4;j++)a[i][4+j]=i===j?1:0}
 for(i=0;i<4;i++){var p=i;for(r=i+1;r<4;r++)if(Math.abs(a[r][i])>Math.abs(a[p][i]))p=r;
  if(Math.abs(a[p][i])<1e-12)return null;var t=a[i];a[i]=a[p];a[p]=t;var d=a[i][i];for(j=0;j<8;j++)a[i][j]/=d;
  for(r=0;r<4;r++){if(r===i)continue;var f=a[r][i];if(f)for(j=0;j<8;j++)a[r][j]-=f*a[i][j]}}
 var o=new Float32Array(16);for(i=0;i<4;i++)for(j=0;j<4;j++)o[j*4+i]=a[i][4+j];return o}
function v2w(p){var s=C.s,a=p[0]/s,b=p[1]/s,c=p[2]/s;return [Rr[0]*a+Rr[3]*b+Rr[6]*c+C.tx,Rr[1]*a+Rr[4]*b+Rr[7]*c+C.ty,Rr[2]*a+Rr[5]*b+Rr[8]*c+C.tz]}
function ease(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function accent(){return (getComputedStyle(document.documentElement).getPropertyValue("--accent-c1").trim()||"#3aa4ff")}
function light(){return document.documentElement.getAttribute("data-ui")==="light"}

/* ------------------------------------------------------------------ camera layers */
var CAMC="#38e8cc";
/* camera colour follows the layer: its colour tag (layer.lc) > the Camera colour in Settings > Layer colors > the default teal */
function hexOk(c){return typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c)}
function mixc(a,b,t){var x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16),o=0,i,sh;for(i=0;i<3;i++){sh=16-8*i;var p=(x>>sh)&255,q=(y>>sh)&255;o=(o<<8)|Math.round(p+(q-p)*t)}return "#"+("000000"+o.toString(16)).slice(-6)}
function camBase(l){var c=l&&l.lc;if(hexOk(c))return c.toLowerCase();c=A.LC&&A.LC.get?A.LC.get("cam"):null;return hexOk(c)?c.toLowerCase():null}
function camCol(cm,lt){var b=camBase(cm&&cm.l);
 if(!b)return lt?(cm&&cm.active?"#0c9c86":"#4c8d84"):(cm&&cm.active?CAMC:"#6fb7ad");
 if(lt)return cm&&cm.active?mixc(b,"#000000",.22):mixc(b,"#808080",.3);
 return cm&&cm.active?b:mixc(b,"#9aa4a4",.3)}
function camActiveCol(lt){var i;for(i=0;i<cams.length;i++)if(cams[i].active)return camCol(cams[i],lt);return lt?"#0c9c86":CAMC}
function v3(a,b,s){return [a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s]}
function tr3(p){var m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;m[12]=p[0];m[13]=p[1];m[14]=p[2];return m}
function camMode(){return view==="cam"&&cams.some(function(c){return c.active})}
function selCamItem(){var l=E.sel()!=null&&!E.msel().length?E.find(E.sel()):null;if(!l||l.k!=="cam")return null;for(var i=0;i<cams.length;i++)if(cams[i].l===l)return cams[i];return null}
function camFrustum(cm){ /* lens pyramid: apex = camera, base = the comp frame carried to the distance of the point of interest */
 var o=cm.o,P=o.P,T=o.T,dist=Math.max(1,Math.hypot(T[0]-P[0],T[1]-P[1],T[2]-P[2])),s=dist/o.D,hw=Ws/2*s,hh=Hs/2*s,c0=v3(P,o.f,dist);
 var pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(function(q){return v3(v3(c0,o.r,q[0]*hw),o.d,q[1]*hh)});
 return {P:P,T:T,pts:pts,c0:c0,hw:hw,hh:hh,r:o.r,d:o.d,f:o.f,dist:dist}}
function camItems(){ /* move gizmos of the selected camera: one on the camera, one on its point of interest */
 var cm=selCamItem();if(!cm)return [];var fr=camFrustum(cm);
 return [{l:cm.l,prop:"pos",mt:tr3(fr.P),ax:0,ay:0,d3:true},{l:cm.l,prop:"poi",mt:tr3(fr.T),ax:0,ay:0,d3:true}]}
function camBounds(){
 var cm=selCamItem();if(!cm)return null;var fr=camFrustum(cm),pts=fr.pts.concat([fr.P,fr.T]),mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],j;
 pts.forEach(function(p){for(j=0;j<3;j++){if(p[j]<mn[j])mn[j]=p[j];if(p[j]>mx[j])mx[j]=p[j]}});
 return {c:[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2],r:Math.max(1,Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])/2)}}
function drawBody(ctx,pp,r,col,isSel,lt){
 var w=3.8*r,h=2.7*r,x=pp[0]-w/2-.6*r,y=pp[1]-h/2,px=Math.max(1,dpr);
 ctx.globalAlpha=1;ctx.fillStyle=lt?"#ffffff":"#0e1a1c";ctx.strokeStyle=col;ctx.lineWidth=2*px;
 ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,w,h,.7*r);else ctx.rect(x,y,w,h);ctx.fill();ctx.stroke();
 ctx.beginPath();ctx.moveTo(x+w+.3*r,pp[1]-.5*r);ctx.lineTo(x+w+2*r,pp[1]-1.35*r);ctx.lineTo(x+w+2*r,pp[1]+1.35*r);ctx.lineTo(x+w+.3*r,pp[1]+.5*r);ctx.closePath();ctx.fillStyle=col;ctx.fill();
 if(isSel){ctx.beginPath();ctx.arc(pp[0],pp[1],3.6*r,0,7);ctx.globalAlpha=.5;ctx.stroke();ctx.globalAlpha=1}}
function drawCams(ctx){
 if(!cams.length)return;
 var lt=light(),px=Math.max(1,dpr),r=rem()*dpr,sel=selCamItem();
 cams.forEach(function(cm){
  var fr=camFrustum(cm),isSel=!!sel&&sel.l===cm.l,col=camCol(cm,lt),al=isSel?1:(cm.active?.92:.55);
  ctx.save();ctx.strokeStyle=col;ctx.fillStyle=col;ctx.globalAlpha=al;ctx.lineWidth=(isSel?2.3:1.5)*px;ctx.lineJoin="round";ctx.lineCap="round";
  ctx.beginPath();fr.pts.forEach(function(p){seg(ctx,fr.P,p)});ctx.stroke();
  if(poly(ctx,fr.pts,true)){ctx.stroke();ctx.globalAlpha=al*.07;ctx.fill();ctx.globalAlpha=al}
  var tc=v3(fr.c0,fr.d,-fr.hh),ap=v3(tc,fr.d,-fr.hh*.3);       /* up marker above the top edge */
  if(poly(ctx,[v3(tc,fr.r,-fr.hw*.1),v3(tc,fr.r,fr.hw*.1),ap],true)){ctx.globalAlpha=al*.9;ctx.fill();ctx.globalAlpha=al}
  ctx.setLineDash([5*dpr,5*dpr]);ctx.beginPath();seg(ctx,fr.P,fr.T);ctx.stroke();ctx.setLineDash([]);   /* camera -> point of interest */
  var pt=proj(fr.T);
  if(pt){ctx.beginPath();ctx.arc(pt[0],pt[1],1.1*r,0,7);ctx.stroke();ctx.beginPath();ctx.moveTo(pt[0]-1.9*r,pt[1]);ctx.lineTo(pt[0]+1.9*r,pt[1]);ctx.moveTo(pt[0],pt[1]-1.9*r);ctx.lineTo(pt[0],pt[1]+1.9*r);ctx.stroke()}
  var pp=proj(fr.P);if(pp)drawBody(ctx,pp,r,col,isSel,lt);
  ctx.restore()})}
function pickCam(p){
 var r=rem()*dpr,best=null,bd=1e9;
 cams.forEach(function(cm){
  var fr=camFrustum(cm),pp=proj(fr.P),d=1e9,i;
  if(pp)d=Math.hypot(p[0]-pp[0],p[1]-pp[1])-3*r;                       /* the body is a fat target */
  var pr=fr.pts.map(proj);
  if(pr.every(Boolean)){for(i=0;i<4;i++){d=Math.min(d,distSeg(p,pr[i],pr[(i+1)%4]));if(pp)d=Math.min(d,distSeg(p,pp,pr[i]))}}
  if(d<2.8*r&&d<bd){bd=d;best=cm}});
 return best?{l:best.l,cam:true}:null}
/* what the active camera sees = the real comp render (same as the preview / export), letterboxed in the workspace */
function drawCamView(ctx){
 var lt=light(),s=fitS(),w=Ws*s,h=Hs*s,x=(cw-w)/2,y=(ch-h)/2,px=Math.max(1,dpr),r=rem()*dpr;
 ctx.clearRect(0,0,cw,ch);
 if(!camCv)camCv=document.createElement("canvas");
 if(camCv.width!==Ws||camCv.height!==Hs){camCv.width=Ws;camCv.height=Hs}
 var c2=camCv.getContext("2d");c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,Ws,Hs);
 try{MD.draw(c2,Ws,Hs,S.t,"export")}catch(e){}
 ctx.drawImage(camCv,x,y,w,h);
 var ac=camActiveCol(lt);ctx.strokeStyle=ac;ctx.lineWidth=2.2*px;ctx.strokeRect(x,y,w,h);
 var lab="Active Camera",n=cams.length;ctx.font="700 "+(2.5*r)+"px Roboto,sans-serif";ctx.textBaseline="middle";ctx.textAlign="left";
 var tw=ctx.measureText(lab).width,bx=x,by=y-4.6*r;
 ctx.fillStyle=lt?"rgba(255,255,255,.9)":"rgba(14,26,28,.85)";ctx.beginPath();if(ctx.roundRect)ctx.roundRect(bx,by,tw+5.6*r,3.6*r,1.8*r);else ctx.rect(bx,by,tw+5.6*r,3.6*r);ctx.fill();
 ctx.fillStyle=ac;ctx.beginPath();ctx.arc(bx+1.9*r,by+1.8*r,.7*r,0,7);ctx.fill();
 ctx.fillStyle=lt?"#101114":"#fff";ctx.fillText(lab,bx+3.2*r,by+1.85*r)}
function addCamFromView(){ /* a new camera that sees what the workspace sees right now, then orbit away so the frustum shows */
 if(!A.CAM)return;buildCam();
 var eye=v2w([0,0,-D]).map(function(v){return v/kk}),tg=[C.tx/kk,C.ty/kk,C.tz/kk];
 if(view==="cam"||view==="persp"){}
 var l=A.CAM.fromView(eye,tg,39.6);
 if(l){dirtyScene=true;go({yaw:C.yaw+52,pitch:C.pitch,s:C.s*.55},560);showHint("Camera added from this view - drag to look around, drag its arrows to move it",4200)}}

/* ------------------------------------------------------------------ scene helpers */
function surf(){var wh=X.canvasWH(),f=Math.min(1,960/Math.max(wh[0],wh[1]));Ws=Math.max(64,Math.round(wh[0]*f));Hs=Math.max(64,Math.round(wh[1]*f));kk=Hs/wh[1]}
function fitS(){return Math.min(cw*.86/Ws,ch*.58/Hs)}
function selL(){var i=E.sel();return i!=null&&!E.msel().length?E.find(i):null}
function selItem(){var l=selL();if(!l)return null;for(var i=0;i<scene.length;i++)if(scene[i].l===l)return scene[i];return null}
function corners(o){var w=o.w/2,h=o.h/2;return [[-w,-h],[w,-h],[w,h],[-w,h]].map(function(c){return xf(o.mt,c[0],c[1],0)})}
function boundsOf(list,withComp){
 var mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9],pts=[],j;
 list.forEach(function(o){pts=pts.concat(corners(o))});
 if(withComp||!pts.length)pts.push([-Ws/2,-Hs/2,0],[Ws/2,Hs/2,0]);
 pts.forEach(function(p){for(j=0;j<3;j++){if(p[j]<mn[j])mn[j]=p[j];if(p[j]>mx[j])mx[j]=p[j]}});
 return {c:[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2],r:Math.max(1,Math.hypot(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2])/2)}}
function frameTo(sel,ms,extra){
 var it=sel?selItem():null,cb=(sel&&!it)?camBounds():null,b=it?boundsOf([it],false):(cb||boundsOf(scene,true)),m=Math.min(cw,ch),t=extra||{};
 if(!it&&!cb&&cams.length){var cc=b.c.slice(),rr=b.r;cams.forEach(function(cm){var P=cm.o.P,c2=[(cc[0]+P[0])/2,(cc[1]+P[1])/2,(cc[2]+P[2])/2];rr=Math.max(rr+Math.hypot(c2[0]-cc[0],c2[1]-cc[1],c2[2]-cc[2]),Math.hypot(P[0]-c2[0],P[1]-c2[1],P[2]-c2[2]));cc=c2});b={c:cc,r:rr}}
 t.tx=b.c[0];t.ty=b.c[1];t.tz=b.c[2];
 t.s=(it||cb)?.74*m/(2*b.r):Math.min(fitS(),.9*m/(2*b.r));
 go(t,ms)}
function go(t,ms){
 killAnim();inert=null;
 var f={yaw:C.yaw,pitch:C.pitch,s:C.s,tx:C.tx,ty:C.ty,tz:C.tz};
 if(t.yaw!=null){var d=((t.yaw-C.yaw)%360+540)%360-180;t.yaw=C.yaw+d}
 var to={};Object.keys(f).forEach(function(k){to[k]=t[k]!=null?t[k]:f[k]});
 if(!ms){for(var k in to)C[k]=to[k];dirtyCam=true;return}
 anim={f:f,to:to,t0:performance.now(),ms:ms};dirtyCam=true}
function killAnim(){anim=null}
function setView(id,ms){
 var v=VIEWS.filter(function(x){return x[0]===id})[0];if(!v)return;view=id;if(chip)$("b",chip).textContent=v[1];
 var t={yaw:v[2],pitch:v[3]};
 if(id==="cam"){t.tx=0;t.ty=0;t.tz=0;t.s=fitS()}
 go(t,ms==null?420:ms);syncMenu()}

/* ------------------------------------------------------------------ drawing */
function seg(ctx,a,b){ /* 3D segment, clipped to the near plane, drawn as one 2D line */
 var va=toView(a),vb=toView(b),n=-D*.97;
 if(va[2]<n&&vb[2]<n)return;
 if(va[2]<n){var t=(n-va[2])/(vb[2]-va[2]);va=[va[0]+(vb[0]-va[0])*t,va[1]+(vb[1]-va[1])*t,n]}
 else if(vb[2]<n){var t2=(n-vb[2])/(va[2]-vb[2]);vb=[vb[0]+(va[0]-vb[0])*t2,vb[1]+(va[1]-vb[1])*t2,n]}
 var p=toScr(va),q=toScr(vb);if(!p||!q)return;ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1])}
function poly(ctx,pts,close){
 var s=pts.map(proj);if(s.some(function(p){return !p}))return false;
 ctx.beginPath();s.forEach(function(p,i){i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])});if(close)ctx.closePath();return true}
/* Infinite floor grid (Blender style): three spacing levels (x1, x10, x100) that cross-fade as you zoom, centred under the camera target so it never ends,
   every line fades out with its distance from that centre (horizon) - one gradient stroke per line */
function gridLine(ctx,a,b,base,cx0,cz0,Rl,rgb){
 var va=toView(a),vb=toView(b),n=-D*.97,t0=0,t1=1;
 if(va[2]<n&&vb[2]<n)return;
 if(va[2]<n)t0=(n-va[2])/(vb[2]-va[2]);else if(vb[2]<n)t1=(n-va[2])/(vb[2]-va[2]);
 function P(t){return [a[0]+(b[0]-a[0])*t,a[1],a[2]+(b[2]-a[2])*t]}
 var A0=P(t0),A1=P(t1),p0=proj(A0),p1=proj(A1);if(!p0||!p1)return;
 var dx=p1[0]-p0[0],dy=p1[1]-p0[1],L=dx*dx+dy*dy;if(L<4)return;
 var g=ctx.createLinearGradient(p0[0],p0[1],p1[0],p1[1]),K=10,last=0,any=false;
 for(var k=0;k<=K;k++){
  var t=t0+(t1-t0)*k/K,q=P(t),sp=proj(q);if(!sp)continue;
  var f=Math.max(last,Math.min(1,((sp[0]-p0[0])*dx+(sp[1]-p0[1])*dy)/L));last=f;
  var d=Math.hypot(q[0]-cx0,q[2]-cz0),al=base*Math.pow(Math.max(0,1-d/Rl),2.4);if(al>.004)any=true;
  g.addColorStop(f,"rgba("+rgb+","+al.toFixed(3)+")")}
 if(!any)return;
 ctx.strokeStyle=g;ctx.beginPath();ctx.moveTo(p0[0],p0[1]);ctx.lineTo(p1[0],p1[1]);ctx.stroke()}
function infGrid(ctx,lt,gy){
 var dist=D/C.s,e=Math.log(dist/5)/Math.LN10,fl=Math.floor(e),t=e-fl,m=Math.pow(10,fl),rgb=lt?"20,24,34":"255,255,255",N=40;
 ctx.lineWidth=Math.max(1,dpr);
 [[m,.26*(1-t)],[m*10,.32],[m*100,.32*t]].forEach(function(lv){
  var g=lv[0],base=lv[1];if(base<.01)return;
  var cx0=Math.round(C.tx/g)*g,cz0=Math.round(C.tz/g)*g,R=N*g;
  for(var i=-N;i<=N;i++){
   if(g===m*100&&false)continue;
   gridLine(ctx,[cx0-R,gy,cz0+i*g],[cx0+R,gy,cz0+i*g],base,C.tx,C.tz,Math.min(R*.92,dist*4),rgb);
   gridLine(ctx,[cx0+i*g,gy,cz0-R],[cx0+i*g,gy,cz0+R],base,C.tx,C.tz,Math.min(R*.92,dist*4),rgb)}})}
function drawBack(ctx){
 var lt=light(),ac=accent(),px=Math.max(1,dpr),gy=Hs/2;
 ctx.clearRect(0,0,cw,ch);ctx.lineCap="round";ctx.lineJoin="round";
 if(grid)infGrid(ctx,lt,gy);
 /* comp frame: the stage the layers live on */
 var fr=[[-Ws/2,-Hs/2,0],[Ws/2,-Hs/2,0],[Ws/2,Hs/2,0],[-Ws/2,Hs/2,0]];
 if(poly(ctx,fr,true)){ctx.fillStyle=lt?"rgba(20,24,34,.05)":"rgba(255,255,255,.04)";ctx.fill();
  ctx.setLineDash([6*dpr,5*dpr]);ctx.strokeStyle=ac;ctx.globalAlpha=.7;ctx.lineWidth=1.6*px;ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1}
 /* world axes through the frame centre */
 var L=Math.max(Ws,Hs)*.34;
 [[1,0,0],[0,1,0],[0,0,1]].forEach(function(a,k){ctx.strokeStyle=AXC[k];ctx.globalAlpha=.55;ctx.lineWidth=1.6*px;ctx.beginPath();seg(ctx,[0,0,0],[a[0]*L,a[1]*L,a[2]*L]);ctx.stroke()});
 ctx.globalAlpha=1}
function gizmoOf(o){ /* screen-space handles of the selected layer: origin + one arrow per axis */
 var l=o.l,O=xf(o.mt,o.ax||0,o.ay||0,0),so=proj(O);if(!so)return null;
 var len=Math.max(26*dpr,9*rem()*dpr*.62),U=Math.max(Ws,Hs)*.06,ax=[];
 for(var k=0;k<(o.d3?3:2);k++){
  var P=[O[0],O[1],O[2]];P[k]+=U;var sp=proj(P);if(!sp)continue;
  var dx=sp[0]-so[0],dy=sp[1]-so[1],ln=Math.hypot(dx,dy);if(ln<1.2)continue;
  ax.push({k:k,u:[dx/ln,dy/ln],wpp:U/ln,e:[so[0]+dx/ln*len,so[1]+dy/ln*len],o:so})}
 return {o:so,ax:ax,movable:l.pr==null}}
function drawFront(ctx){
 var ac=accent(),px=Math.max(1,dpr),it=selItem(),r=rem()*dpr,lt=light();
var gl=it?[it]:camItems();
 if(it){
  var cs=corners(it);
  if(poly(ctx,cs,true)){ctx.strokeStyle=ac;ctx.lineWidth=2.2*px;ctx.stroke();ctx.fillStyle=ac;ctx.globalAlpha=.07;ctx.fill();ctx.globalAlpha=1}
}
 gl.forEach(function(it){
  var g=gizmoOf(it);
  if(g){
   if(g.movable)g.ax.forEach(function(a){
    ctx.strokeStyle=AXC[a.k];ctx.fillStyle=AXC[a.k];ctx.lineWidth=2.6*px;ctx.beginPath();ctx.moveTo(a.o[0],a.o[1]);ctx.lineTo(a.e[0],a.e[1]);ctx.stroke();
    var ang=Math.atan2(a.u[1],a.u[0]),h=2.4*r;ctx.beginPath();ctx.moveTo(a.e[0]+Math.cos(ang)*h*.9,a.e[1]+Math.sin(ang)*h*.9);
    ctx.lineTo(a.e[0]+Math.cos(ang+2.5)*h,a.e[1]+Math.sin(ang+2.5)*h);ctx.lineTo(a.e[0]+Math.cos(ang-2.5)*h,a.e[1]+Math.sin(ang-2.5)*h);ctx.closePath();ctx.fill();
    ctx.font="700 "+(2.6*r)+"px Roboto,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(AXN[a.k],a.e[0]+a.u[0]*3.6*r,a.e[1]+a.u[1]*3.6*r)});
   ctx.beginPath();ctx.arc(g.o[0],g.o[1],1.5*r,0,7);ctx.fillStyle=lt?"#fff":"#10141e";ctx.fill();ctx.lineWidth=2.4*px;ctx.strokeStyle=ac;ctx.stroke()}});
 /* orientation triad (bottom-left) */
 var bx=7*r,by=ch-34*r,len=4.6*r;
 [[0,0],[1,1],[2,2]].map(function(a){var k=a[0],vx=Rr[k],vy=Rr[3+k],vz=Rr[6+k];return {k:k,x:vx,y:vy,z:vz}}).sort(function(a,b){return b.z-a.z}).forEach(function(a){
  var ex=bx+a.x*len,ey=by+a.y*len;ctx.strokeStyle=AXC[a.k];ctx.lineWidth=2.2*px;ctx.globalAlpha=a.z>0?.55:1;ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(ex,ey);ctx.stroke();
  ctx.fillStyle=AXC[a.k];ctx.beginPath();ctx.arc(ex,ey,1.05*r,0,7);ctx.fill();ctx.globalAlpha=1;
  ctx.font="800 "+(1.9*r)+"px Roboto,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle=lt?"#101114":"#fff";ctx.fillText(AXN[a.k],bx+a.x*(len+2.2*r),by+a.y*(len+2.2*r))})}
function draw(){
 if(!cx)return;
 buildCam();
 if(dirtyScene){scene=MD.scene3(Ws,Hs,S.t)||[];cams=MD.cams?(MD.cams(Ws,Hs,S.t)||[]):[];dirtyScene=false;syncSel()}
 if(camMode()){drawCamView(cx);dirtyCam=false;return}
 drawBack(cx);
 var its=scene.map(function(o){return o.it}),res=null;
 if(its.length)res=R3.render(its,Ws,Hs,"preview",{w:cw,h:ch,D:D,V:V,R:Rcm});
 if(res)cx.drawImage(res,0,0);
 drawCams(cx);
 drawFront(cx);dirtyCam=false}

/* ------------------------------------------------------------------ loop */
function tick(now){
 if(!isOpen)return;raf=requestAnimationFrame(tick);
 if(ed.classList.contains("off-r")){close(true);return}
 var dt=Math.min(64,now-(lastFrame||now));lastFrame=now;
 if(anim){var t=Math.min(1,(now-anim.t0)/anim.ms),e=ease(t);for(var k in anim.to)C[k]=anim.f[k]+(anim.to[k]-anim.f[k])*e;dirtyCam=true;if(t>=1)anim=null}
 if(inert){C.yaw+=inert.y*dt;C.pitch=Math.max(-89.9,Math.min(89.9,C.pitch+inert.p*dt));var f=Math.exp(-dt/240);inert.y*=f;inert.p*=f;dirtyCam=true;
  if(Math.abs(inert.y)+Math.abs(inert.p)<.004)inert=null}
 if(lastPlay!==S.playing){lastPlay=S.playing;if(pb)pb.innerHTML='<svg><use href="#i-'+(S.playing?"pause":"play")+'"/></svg>'}
 var csig=cams.map(function(c){return camBase(c.l)||"-"}).join(",");if(csig!==lastCsig){lastCsig=csig;dirtyCam=true}   /* layer colour changed -> repaint the camera */
 if(dirtyScene||dirtyCam)draw()}

/* ------------------------------------------------------------------ UI */
function fmtT(t){t=Math.max(0,t);var m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(1)}
function updTime(){
 if(!root)return;var T=$(".ws3-time",root),end=Math.max(1,MD.endT?MD.endT():10),f=Math.max(0,Math.min(1,S.t/end));
 if(T)T.textContent=fmtT(S.t);if(sc)sc.style.setProperty("--f",f)}
function syncSel(){
 if(!root)return;var l=selL(),any=!!l&&l.k!=="aud";
 var isCam=!!l&&l.k==="cam";d3b.classList.toggle("dis",!any);d3b.classList.toggle("cur",any&&!isCam&&E.is3d(l));
 var u=d3b.querySelector("use");if(u)u.setAttribute("href",isCam?"#i-camera":"#i-3d");d3b.setAttribute("aria-label",isCam?"Camera options":"3D layer");
 var n3=0;scene.forEach(function(o){if(o.d3)n3++});
 root.classList.toggle("has3",n3>0)}
function syncMenu(){if(!menu)return;[].forEach.call(menu.querySelectorAll("button"),function(b){b.classList.toggle("cur",b.dataset.v===view)})}
function showHint(txt,ms){hint.textContent=txt;hint.classList.add("on");clearTimeout(hintT);hintT=setTimeout(function(){hint.classList.remove("on")},ms||3200)}
function build(){
 root=document.createElement("section");root.className="ws3";root.id="ws3";root.setAttribute("aria-hidden","true");
 root.innerHTML=
  '<header class="ws3-top"><button class="gbtn" id="ws3Back" type="button" aria-label="Back"><svg><use href="#i-back"/></svg></button><h2>3D Workspace</h2>'+
  '<button class="gbtn" id="ws3Reset" type="button" aria-label="Reset view"><svg><use href="#i-rotate"/></svg></button></header>'+
  '<div class="ws3-vp" id="ws3Vp"><canvas class="ws3-cv" id="ws3Cv"></canvas>'+
  '<button class="glass ws3-chip" id="ws3Chip" type="button"><b>Perspective</b><svg><use href="#i-chev"/></svg></button>'+
  '<div class="glass ws3-tm"><span class="ws3-time">0:00.0</span></div>'+
  '<div class="glass ws3-hint" id="ws3Hint"></div>'+
  '<div class="ws3-sc" id="ws3Sc"><i class="ws3-tr"></i><i class="ws3-fl"></i><b class="ws3-th"></b></div>'+
  '<div class="glass ws3-bar" id="ws3Bar">'+
   '<button class="ws3-b cur" type="button" data-t="orbit" aria-label="Orbit"><svg><use href="#i-orbit"/></svg></button>'+
   '<button class="ws3-b" type="button" data-t="pan" aria-label="Pan"><svg><use href="#i-movetf"/></svg></button>'+
   '<button class="ws3-b" type="button" data-t="zoom" aria-label="Zoom"><svg><use href="#i-zoom"/></svg></button>'+
   '<span class="ws3-sp"></span>'+
   '<button class="ws3-b" type="button" data-a="frame" aria-label="Frame layer"><svg><use href="#i-fitc"/></svg></button>'+
   '<button class="ws3-b cur" type="button" data-a="grid" aria-label="Grid"><svg><use href="#i-grid3"/></svg></button>'+
   '<span class="ws3-sp"></span>'+
   '<button class="ws3-b" type="button" data-a="camadd" aria-label="Add camera from this view"><svg><use href="#i-camera"/></svg></button>'+
   '<button class="ws3-b dis" type="button" data-a="d3" aria-label="3D layer"><svg><use href="#i-3d"/></svg></button>'+
   '<button class="ws3-b ws3-play" type="button" data-a="play" aria-label="Play"><svg><use href="#i-play"/></svg></button>'+
  '</div></div>'+
  '<div class="gmenu pmenu ws3-menu" id="ws3Menu">'+VIEWS.map(function(v){return '<button type="button" data-v="'+v[0]+'">'+v[1]+'</button>'}).join("")+'</div>';
 app.appendChild(root);
 vp=$("#ws3Vp",root);cv=$("#ws3Cv",root);cx=cv.getContext("2d");chip=$("#ws3Chip",root);hint=$("#ws3Hint",root);menu=$("#ws3Menu",root);sc=$("#ws3Sc",root);
 pb=$(".ws3-play",root);d3b=$('[data-a="d3"]',root);
 if(window.ResizeObserver)new ResizeObserver(resize).observe(vp);else window.addEventListener("resize",resize);

 $("#ws3Back",root).onclick=function(){if(S.layers[S.layers.length-1]==="ws3")history.back();else close()};
 $("#ws3Reset",root).onclick=function(){hx("snap");view="persp";$("b",chip).textContent="Perspective";frameTo(false,460,{yaw:-32,pitch:18});syncMenu()};
 chip.onclick=function(e){e.stopPropagation();if(menu.classList.contains("on"))menu.classList.remove("on");else openMenu()};
 menu.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;menu.classList.remove("on");hx("snap");setView(b.dataset.v)});
 root.addEventListener("pointerdown",function(e){if(menu.classList.contains("on")&&!e.target.closest(".ws3-menu")&&!e.target.closest("#ws3Chip"))menu.classList.remove("on")},true);
 $("#ws3Bar",root).addEventListener("click",function(e){
  var b=e.target.closest(".ws3-b");if(!b)return;
  if(b.dataset.t){tool=b.dataset.t;[].forEach.call(root.querySelectorAll("[data-t]"),function(x){x.classList.toggle("cur",x===b)});hx("tick");return}
  var a=b.dataset.a;
  if(a==="frame"){hx("snap");frameTo(!!selItem(),420)}
  else if(a==="grid"){grid=!grid;b.classList.toggle("cur",grid);dirtyCam=true}
  else if(a==="d3")toggle3d();
  else if(a==="camadd"){hx("snap");addCamFromView()}
  else if(a==="play"){var p=$("#btnPlay");if(p)p.click()}});
 sc.addEventListener("pointerdown",function(e){
  e.preventDefault();sc.setPointerCapture(e.pointerId);
  function mv(ev){var r=sc.getBoundingClientRect(),f=Math.max(0,Math.min(1,(ev.clientX-r.left)/Math.max(1,r.width)));A.setT(f*Math.max(1,MD.endT?MD.endT():10))}
  function up(){sc.removeEventListener("pointermove",mv);sc.removeEventListener("pointerup",up);sc.removeEventListener("pointercancel",up)}
  sc.addEventListener("pointermove",mv);sc.addEventListener("pointerup",up);sc.addEventListener("pointercancel",up);mv(e)});
 bindView()}
function openMenu(){
 syncMenu();var r=chip.getBoundingClientRect(),ar=app.getBoundingClientRect(),sx=ar.width/(app.offsetWidth||ar.width)||1;
 menu.style.left=Math.max(6,(r.left-ar.left)/sx)+"px";menu.style.top=((r.bottom-ar.top)/sx+6)+"px";menu.style.right="auto";menu.classList.add("on")}
function hx(n){try{window.HX&&HX[n]&&HX[n]()}catch(x){}}
function toggle3d(){
 var l=selL();if(!l||l.k==="aud")return;
 if(l.k==="cam"){if(A.CAM)A.CAM.open();return}E.push();l.d3=!E.is3d(l);E.save();E.render();if(A.redraw)A.redraw();hx("snap");
 A.toast(l.d3?"3D layer on":"3D layer off");dirtyScene=true}
function resize(){
 if(!vp||!isOpen)return;var r=vp.getBoundingClientRect();if(!r.width||!r.height)return;
 var sx=r.width/(vp.offsetWidth||r.width)||1;dpr=Math.min(2,(window.devicePixelRatio||1)*sx);
 var w=Math.max(80,Math.round(vp.offsetWidth*dpr)),h=Math.max(80,Math.round(vp.offsetHeight*dpr)),first=!cw||w!==cw||h!==ch;
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 var ow=cw,oh=ch;cw=w;ch=h;D=1.389*cw;
 if(ow&&oh&&(ow!==cw||oh!==ch)&&!anim)C.s*=Math.min(cw/ow,ch/oh);   /* rotating the phone / resizing: keep the same part of the scene in view */
 dirtyCam=true}

/* ------------------------------------------------------------------ gestures */
function dev(e){var r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cw/Math.max(1,r.width),(e.clientY-r.top)*ch/Math.max(1,r.height)]}
function nPtr(){return Object.keys(ptrs).length}
function distSeg(p,a,b){var dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)):0;return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t)}
function hitGizmo(p){
 var si=selItem(),list=si?[si]:camItems(),best=null,bd=5.2*rem()*dpr*.62*1.5;
 list.forEach(function(it){var g=gizmoOf(it);if(!g||!g.movable)return;
  g.ax.forEach(function(a){var d=distSeg(p,a.o,a.e);if(d<bd){bd=d;best={a:a,it:it}}})});
 return best}
function panBy(dx,dy){ /* device px -> move the target so the scene follows the finger */
 var s=C.s,a=-dx/s,b=-dy/s;C.tx+=Rr[0]*a+Rr[3]*b;C.ty+=Rr[1]*a+Rr[4]*b;C.tz+=Rr[2]*a+Rr[5]*b;dirtyCam=true}
function zoomBy(f,fx,fy){
 var o=C.s,n=Math.max(.02,Math.min(40,o*f));C.s=n;dirtyCam=true}
function pick(p){
 var cp=pickCam(p);if(cp)return cp;
 buildCam();var O=v2w([0,0,-D]),P=v2w([p[0]-cw/2,p[1]-ch/2,0]);   /* eye + the point of the ray that sits on the view-space Z = 0 plane */
 var best=null,bt=1e30;
 scene.forEach(function(o){
  var iv=inv4(o.mt);if(!iv)return;var lo=xf(iv,O[0],O[1],O[2]),lp=xf(iv,P[0],P[1],P[2]),dz=lp[2]-lo[2];if(Math.abs(dz)<1e-7)return;
  var t=-lo[2]/dz;if(t<=0)return;var hx=lo[0]+(lp[0]-lo[0])*t,hy=lo[1]+(lp[1]-lo[1])*t;
  if(Math.abs(hx)<=o.w/2&&Math.abs(hy)<=o.h/2&&t<bt){bt=t;best=o}});
 return best}
function posArr(l,prop){var a=(E.valueAt(l,prop||"pos",S.t)||[0,0,0]).slice();while(a.length<3)a.push(0);return a}
function kfAt(l,p){var t=S.t-l.s;return ((l.kf&&l.kf[p])||[]).filter(function(k){return Math.abs(k.t-t)<.06})[0]}
function setPos(l,arr,prop){ /* same rule as the layer menu: edit the keyframe under the playhead, or add one when the property is animated (prop = pos, or poi for a camera target) */
 prop=prop||"pos";l.v=l.v||{};l.v[prop]=arr.slice();var k=kfAt(l,prop);
 if(k)k.v=arr.slice();
 else if(l.kf&&l.kf[prop]&&l.kf[prop].length){var t=S.t-l.s;if(t>=0&&t<=l.d){l.kf[prop].push({t:+t.toFixed(2),v:arr.slice()});l.kf[prop].sort(function(x,y){return x.t-y.t})}}}
function bindView(){
 cv.addEventListener("contextmenu",function(e){e.preventDefault()});
 cv.addEventListener("wheel",function(e){e.preventDefault();killAnim();inert=null;zoomBy(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0016)))},{passive:false});
 cv.addEventListener("pointerdown",function(e){
  cv.setPointerCapture(e.pointerId);var p=dev(e);
  ptrs[e.pointerId]={x:p[0],y:p[1],sx:p[0],sy:p[1],t:performance.now(),b:e.button,vy:0,vp:0};killAnim();inert=null;
  if(nPtr()===1){
   var h=(!camMode()&&(e.pointerType!=="mouse"||e.button===0))?hitGizmo(p):null;
   if(h){hx("tick");gest={m:"axis",a:h.a,l:h.it.l,prop:h.it.prop||"pos",sx:p[0],sy:p[1],pos0:posArr(h.it.l,h.it.prop),pushed:false}}
   else gest={m:"one",moved:false,mx:0}}
  else if(nPtr()===2){var k=Object.keys(ptrs),a=ptrs[k[0]],b=ptrs[k[1]];gest={m:"two",d:Math.hypot(a.x-b.x,a.y-b.y)||1,mx:(a.x+b.x)/2,my:(a.y+b.y)/2,moved:true}}});
 cv.addEventListener("pointermove",function(e){
  var q=ptrs[e.pointerId];if(!q||!gest)return;var p=dev(e),dx=p[0]-q.x,dy=p[1]-q.y,now=performance.now();
  if(gest.m==="two"&&nPtr()>=2){
   ptrs[e.pointerId]={x:p[0],y:p[1],sx:q.sx,sy:q.sy,t:q.t,b:q.b};
   var k=Object.keys(ptrs),a=ptrs[k[0]],b=ptrs[k[1]],d=Math.hypot(a.x-b.x,a.y-b.y)||1,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
   zoomBy(d/gest.d);panBy(mx-gest.mx,my-gest.my);gest.d=d;gest.mx=mx;gest.my=my;return}
  if(gest.m==="axis"){
   var g=gest,d2=(p[0]-g.sx)*g.a.u[0]+(p[1]-g.sy)*g.a.u[1];q.x=p[0];q.y=p[1];
   if(!g.pushed){if(Math.abs(d2)<4)return;E.push();g.pushed=true}
   var arr=g.pos0.slice();arr[g.a.k]=+(arr[g.a.k]+d2*g.a.wpp/kk).toFixed(1);setPos(g.l,arr,g.prop);
   dirtyScene=true;if(A.redraw)A.redraw();return}
  var tot=Math.hypot(p[0]-q.sx,p[1]-q.sy)/dpr;
  if(!gest.moved&&tot>8)gest.moved=true;
  if(gest.moved&&camMode()){setView("persp",0);showHint("Perspective view",1400)}
  var mode=(e.pointerType==="mouse"&&(q.b===2||q.b===1||e.shiftKey))?"pan":tool;
  if(mode==="orbit"){
   var dyaw=-dx/dpr*.42,dp=dy/dpr*.42;C.yaw+=dyaw;C.pitch=Math.max(-89.9,Math.min(89.9,C.pitch+dp));
   var dt=Math.max(8,now-(q.lt||q.t));q.vy=(q.vy||0)*.5+dyaw/dt*.5;q.vp=(q.vp||0)*.5+dp/dt*.5;q.lt=now;dirtyCam=true}
  else if(mode==="pan")panBy(dx,dy);
  else zoomBy(Math.exp(-dy/dpr*.0075));
  q.x=p[0];q.y=p[1]});
 function up(e){
  var q=ptrs[e.pointerId];if(!q)return;var p=dev(e);delete ptrs[e.pointerId];
  try{cv.releasePointerCapture(e.pointerId)}catch(x){}
  var g=gest;
  if(nPtr()===1&&g&&g.m==="two"){var k=Object.keys(ptrs)[0],r=ptrs[k];g={m:"one",moved:true};gest=g;r.sx=r.x;r.sy=r.y;return}
  if(nPtr()>0)return;
  gest=null;if(!g)return;
  if(g.m==="axis"){if(g.pushed){E.save();E.render();if(A.redraw)A.redraw();hx("tick")}return}
  if(camMode())return;
  if(g.m==="one"&&!g.moved&&e.type==="pointerup"&&performance.now()-q.t<420){
   var now=performance.now(),dbl=now-tapT<340&&Math.hypot(p[0]-tapX,p[1]-tapY)<24*dpr;tapT=now;tapX=p[0];tapY=p[1];
   var o=pick(p);
   if(o){if(E.sel()!==o.l.i){E.select(o.l.i);hx("tick")}if(dbl){tapT=0;frameTo(true,420)}}
   else{if(dbl){tapT=0;frameTo(false,420)}else if(E.sel()!=null){E.deselect();dirtyScene=true}}
   return}
  if(g.m==="one"&&g.moved&&tool==="orbit"){
   var vy=q.vy||0,vpp=q.vp||0;if(Math.abs(vy)+Math.abs(vpp)>.02&&performance.now()-(q.lt||0)<90)inert={y:vy,p:vpp}}}
 cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up)}

/* ------------------------------------------------------------------ open / close */
function open(){
 if(isOpen)return;
 if(!(window.R3&&R3.ok())){A.toast("3D Workspace needs WebGL on this device");return}
 if(!root)build();
 isOpen=true;root.classList.add("on");root.setAttribute("aria-hidden","false");document.body.classList.add("ws3-open");
 try{S.layers.push("ws3");history.pushState({l:"ws3"},"")}catch(x){}
 surf();cw=0;ch=0;resize();
 view="persp";$("b",chip).textContent="Perspective";syncMenu();
 C.yaw=-32;C.pitch=18;C.s=fitS();C.tx=C.ty=C.tz=0;
 dirtyScene=true;buildCam();scene=MD.scene3(Ws,Hs,S.t)||[];cams=MD.cams?(MD.cams(Ws,Hs,S.t)||[]):[];dirtyScene=false;frameTo(false,0);
 syncSel();updTime();lastPlay=null;lastFrame=0;
 var n3=scene.filter(function(o){return o.d3}).length;
 showHint(n3?"Drag to orbit, pinch to zoom, two fingers to pan":"No 3D layers yet. Select a layer and tap the 3D button.",4200);
 draw();cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
function close(silent){
 if(!isOpen)return;isOpen=false;cancelAnimationFrame(raf);anim=null;inert=null;ptrs={};gest=null;
 root.classList.remove("on");root.setAttribute("aria-hidden","true");document.body.classList.remove("ws3-open");menu.classList.remove("on");
 var i=S.layers.lastIndexOf("ws3");if(i>=0)S.layers.splice(i,1);
 scene=[];if(A.redraw)A.redraw()}
window.addEventListener("popstate",function(){if(isOpen&&S.layers.indexOf("ws3")<0)close(true)});

/* keep the workspace in step with the project */
var pT=A.onT;A.onT=function(){if(pT)pT.apply(this,arguments);if(isOpen){dirtyScene=true;updTime()}};
/* while the workspace is open the normal preview is not repainted (same GL context, and nobody sees it) */
var pR=A.redraw;if(pR)A.redraw=function(){if(isOpen){dirtyScene=true;return}return pR.apply(this,arguments)};
var pO=A.onRender;A.onRender=function(){if(pO)pO.apply(this,arguments);if(isOpen){dirtyScene=true;syncSel();updTime()}};

A.WS3={open:open,close:close,isOpen:function(){return isOpen}};
})();
