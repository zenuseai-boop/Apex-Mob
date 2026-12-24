/* Apex Cut mobile - "3D Tracking" effect (Effect Browser > Other)
   Solve  : the clip is analysed from the playhead frame forward AND backward. ~48 corner features are followed with pyramidal Lucas-Kanade optical flow
            (forward-backward checked). From the tracked points a camera move (similarity fit, RANSAC) is estimated for every frame.
   Result : coloured cubes that stay glued to the footage (drawn by the normal effect pipeline, so preview and export match).
            Average Error = mean re-projection error of the inlier points, Completeness = share of point/frame samples that were tracked.
   Apply  : writes the solved camera move as a motion track on the clip (layer.trk) -> select any layer, menu > Attach to Track.
   Data   : effect value v.t3 (positions packed as Int16 base64). Sliders: Threshold (min. point quality shown/used), Focal Length (depth perspective of the cubes), Point Size, Show Points. */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,MD=A.MD,FX=A.FX,$=function(s,r){return (r||document).querySelector(s)};
var T3=A.T3={};
var WL=480,LV=3,HW=7,NP=48,Q16=30000,BAD=-32768,THR=2.5;
var busy=false,cancel=false,bar=null,msg=null,CACHE={};

var st=document.createElement("style");
st.textContent=[
".t3c{margin:1rem 0 1.4rem;padding:2.2rem 2.6rem 2.6rem;border-radius:4rem;background:rgba(0,0,0,.26);border:1px solid rgba(255,255,255,.12)}",
".t3k{display:flex;align-items:center;justify-content:space-between;gap:2rem;padding:.9rem 0;font-size:3.5rem;font-weight:700;color:var(--text-dim)}",
".t3k b{color:#fff;font-weight:800;font-variant-numeric:tabular-nums}",
".t3k.two b{margin-left:1.2rem}",
".t3m{display:flex;align-items:center;gap:2rem;margin:1.6rem 0;padding:2.2rem 2.6rem;border-radius:3rem;background:rgba(0,0,0,.4);font-size:3.5rem;font-weight:700;color:#fff;line-height:1.3}",
".t3m i{flex:none;font-style:normal;font-size:4.2rem;color:#30d158}",
".t3m.w i{color:#ff9f0a}.t3m.n i{color:#8e8e93}",
".t3b{display:flex;gap:2rem}",
".t3b button{flex:1;height:10rem;border-radius:3.6rem;font-size:3.8rem;font-weight:800;color:#fff;background-color:var(--tile-bg);border:var(--inset-edge);box-shadow:var(--inset-sh);transition:transform 72ms,opacity .15s}",
".t3b button:active{transform:scale(.97)}",
".t3b button.t3ap{background-color:transparent;background-image:var(--grad);box-shadow:var(--glow-soft),inset 0 1px 0 rgba(255,255,255,.25)}",
".t3b button.dis{opacity:.38;pointer-events:none}",
".t3-bar{position:absolute;left:6px;right:6px;top:6px;z-index:60;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:12px;background:rgba(14,18,28,.86);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff;font:600 12px/1.25 system-ui,sans-serif;touch-action:auto}",
".t3-bar span{flex:1;min-width:0}",
".t3-bar button{border:0;border-radius:9px;padding:7px 11px;font:700 12px system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.16)}"
].join("\n");
document.head.appendChild(st);

/* ====================================================== image helpers ====================================================== */
function gray(v,cx,w,h){
 cx.drawImage(v,0,0,w,h);var d=cx.getImageData(0,0,w,h).data,g=new Float32Array(w*h),i,j;
 for(i=0,j=0;i<g.length;i++,j+=4)g[i]=(d[j]*77+d[j+1]*150+d[j+2]*29)/256;return g}
function pyr(g,w,h){
 var P=[{g:g,w:w,h:h}],i,x,y;
 for(i=1;i<LV;i++){var a=P[i-1],nw=a.w>>1,nh=a.h>>1,o=new Float32Array(nw*nh);
  for(y=0;y<nh;y++)for(x=0;x<nw;x++){var j=2*y*a.w+2*x;o[y*nw+x]=(a.g[j]+a.g[j+1]+a.g[j+a.w]+a.g[j+a.w+1])*.25}
  P.push({g:o,w:nw,h:nh})}
 return P}
function bi(g,w,x,y){var ix=x|0,iy=y|0,fx=x-ix,fy=y-iy,i=iy*w+ix;return (g[i]*(1-fx)+g[i+1]*fx)*(1-fy)+(g[i+w]*(1-fx)+g[i+w+1]*fx)*fy}
function box(a,w,h,r){ /* separable box blur */
 var t=new Float32Array(a.length),o=new Float32Array(a.length),x,y,k,s,c;
 for(y=0;y<h;y++){for(x=0;x<w;x++){s=0;c=0;for(k=-r;k<=r;k++){var xx=x+k;if(xx>=0&&xx<w){s+=a[y*w+xx];c++}}t[y*w+x]=s/c}}
 for(x=0;x<w;x++){for(y=0;y<h;y++){s=0;c=0;for(k=-r;k<=r;k++){var yy=y+k;if(yy>=0&&yy<h){s+=t[yy*w+x];c++}}o[y*w+x]=s/c}}
 return o}
/* Shi-Tomasi corners, best one per grid cell so the points cover the whole frame */
function detect(g,w,h){
 var N=w*h,Ix=new Float32Array(N),Iy=new Float32Array(N),i,x,y;
 for(y=1;y<h-1;y++)for(x=1;x<w-1;x++){i=y*w+x;Ix[i]=(g[i+1]-g[i-1])*.5;Iy[i]=(g[i+w]-g[i-w])*.5}
 var a=new Float32Array(N),b=new Float32Array(N),c=new Float32Array(N);
 for(i=0;i<N;i++){a[i]=Ix[i]*Ix[i];b[i]=Ix[i]*Iy[i];c[i]=Iy[i]*Iy[i]}
 a=box(a,w,h,2);b=box(b,w,h,2);c=box(c,w,h,2);
 var lam=new Float32Array(N),mx=0;
 for(i=0;i<N;i++){var p=(a[i]+c[i])/2,q=Math.sqrt(Math.max(0,((a[i]-c[i])/2)*((a[i]-c[i])/2)+b[i]*b[i]));lam[i]=p-q;if(lam[i]>mx)mx=lam[i]}
 var mg=HW+6,cols=Math.max(3,Math.round(Math.sqrt(NP*w/h))),rows=Math.max(3,Math.ceil(NP/cols)),cw=(w-2*mg)/cols,ch=(h-2*mg)/rows,out=[],cx,cy,thr=Math.max(mx*.012,25);
 for(cy=0;cy<rows;cy++)for(cx=0;cx<cols;cx++){
  var x0=Math.round(mg+cx*cw),x1=Math.round(mg+(cx+1)*cw),y0=Math.round(mg+cy*ch),y1=Math.round(mg+(cy+1)*ch),best=thr,bx=-1,by=-1;
  for(y=y0;y<y1;y++)for(x=x0;x<x1;x++){var l=lam[y*w+x];if(l>best){best=l;bx=x;by=y}}
  if(bx>=0)out.push([bx,by])}
 return out}

/* ====================================================== pyramidal Lucas-Kanade ====================================================== */
var tpl=new Float32Array((2*HW+1)*(2*HW+1)),tix=new Float32Array(tpl.length),tiy=new Float32Array(tpl.length);
function lk(P0,P1,x0,y0){
 var vx=0,vy=0,lv,e0=0;
 for(lv=LV-1;lv>=0;lv--){
  var a=P0[lv],b=P1[lv],w=a.w,h=a.h,s=1/(1<<lv),cx=x0*s,cy=y0*s,skip=false;
  if(cx<HW+3||cy<HW+3||cx>w-HW-4||cy>h-HW-4)skip=true;
  var k=0,gxx=0,gxy=0,gyy=0,dx,dy,det=0;
  if(!skip){
   for(dy=-HW;dy<=HW;dy++)for(dx=-HW;dx<=HW;dx++){
    var xx=cx+dx,yy=cy+dy;tpl[k]=bi(a.g,w,xx,yy);
    var ix=(bi(a.g,w,xx+1,yy)-bi(a.g,w,xx-1,yy))*.5,iy=(bi(a.g,w,xx,yy+1)-bi(a.g,w,xx,yy-1))*.5;
    tix[k]=ix;tiy[k]=iy;gxx+=ix*ix;gxy+=ix*iy;gyy+=iy*iy;k++}
   det=gxx*gyy-gxy*gxy;var tr=gxx+gyy,l2=tr/2-Math.sqrt(Math.max(0,tr*tr/4-det));
   if(l2<k*.6||det<1e-6)skip=true}
  if(skip){if(lv===0)return null;vx*=2;vy*=2;continue}
  var it,er=0;
  for(it=0;it<10;it++){
   var ox=cx+vx,oy=cy+vy;
   if(ox-HW<0||oy-HW<0||ox+HW>w-2||oy+HW>h-2){if(lv===0)return null;break}
   var bx=0,by=0,ea=0;k=0;
   for(dy=-HW;dy<=HW;dy++)for(dx=-HW;dx<=HW;dx++){var e=bi(b.g,w,ox+dx,oy+dy)-tpl[k];bx+=e*tix[k];by+=e*tiy[k];ea+=Math.abs(e);k++}
   var ux=-(gyy*bx-gxy*by)/det,uy=-(gxx*by-gxy*bx)/det;vx+=ux;vy+=uy;er=ea/k;
   if(ux*ux+uy*uy<.0009)break}
  if(lv===0)e0=er;else{vx*=2;vy*=2}}
 if(e0>40)return null;
 return {x:x0+vx,y:y0+vy,e:e0}}

/* ====================================================== video access ====================================================== */
function seek(v,t){
 return new Promise(function(res){
  t=Math.max(0,Math.min(t,(v.duration||t)-.001));
  if(Math.abs(v.currentTime-t)<1e-3&&v.readyState>=2){res();return}
  var done=false,tm=setTimeout(f,4000);
  function f(){if(done)return;done=true;clearTimeout(tm);v.removeEventListener("seeked",f);res()}
  v.addEventListener("seeked",f);v.currentTime=t})}
function frame(){return new Promise(function(r){requestAnimationFrame(function(){r()})})}

/* ====================================================== camera fit (similarity: x' = a x - b y + tx, y' = b x + a y + ty) ====================================================== */
function fitSim(P,Q,ids){
 var n=ids.length,mx=0,my=0,nx=0,ny=0,k,j;
 for(k=0;k<n;k++){j=ids[k];mx+=P[2*j];my+=P[2*j+1];nx+=Q[2*j];ny+=Q[2*j+1]}
 mx/=n;my/=n;nx/=n;ny/=n;
 var sa=0,sb=0,sd=0;
 for(k=0;k<n;k++){j=ids[k];var px=P[2*j]-mx,py=P[2*j+1]-my,qx=Q[2*j]-nx,qy=Q[2*j+1]-ny;sa+=px*qx+py*qy;sb+=px*qy-py*qx;sd+=px*px+py*py}
 if(sd<1e-6)return null;
 var a=sa/sd,b=sb/sd;return [a,b,nx-(a*mx-b*my),ny-(b*mx+a*my)]}
function resid(M,P,Q,j){var x=P[2*j],y=P[2*j+1];return Math.hypot(M[0]*x-M[1]*y+M[2]-Q[2*j],M[1]*x+M[0]*y+M[3]-Q[2*j+1])}
function ransac(P,Q,ids,thr){
 var n=ids.length;if(n<3)return null;
 var best=null,bc=-1,it=n<9?n*n:60,t,k,i1,i2,M;
 for(t=0;t<it;t++){
  i1=ids[(Math.random()*n)|0];i2=ids[(Math.random()*n)|0];if(i1===i2)continue;
  M=fitSim(P,Q,[i1,i2]);if(!M)continue;var s2=M[0]*M[0]+M[1]*M[1];if(s2<.2||s2>5)continue;
  var c=0;for(k=0;k<n;k++)if(resid(M,P,Q,ids[k])<thr)c++;
  if(c>bc){bc=c;best=M}}
 if(!best)return null;
 var inl=[];
 for(t=0;t<3;t++){
  inl=ids.filter(function(j){return resid(best,P,Q,j)<thr});if(inl.length<3)return null;
  var M2=fitSim(P,Q,inl);if(!M2)break;best=M2}
 inl=ids.filter(function(j){return resid(best,P,Q,j)<thr});if(inl.length<3)return null;
 var e=0;inl.forEach(function(j){e+=resid(best,P,Q,j)});
 return {M:best,inl:inl,err:e/inl.length}}

/* ====================================================== packing ====================================================== */
function enc(i16){var u=new Uint8Array(i16.buffer),s="",k;for(k=0;k<u.length;k+=8192)s+=String.fromCharCode.apply(null,u.subarray(k,k+8192));return btoa(s)}
function dec(d){
 var c=CACHE[d.id];if(c)return c;
 var bs=atob(d.b),u=new Uint8Array(bs.length),k;for(k=0;k<bs.length;k++)u[k]=bs.charCodeAt(k);
 c=new Int16Array(u.buffer);var ks=Object.keys(CACHE);if(ks.length>4)delete CACHE[ks[0]];CACHE[d.id]=c;return c}

/* ====================================================== the solve ====================================================== */
async function run(l,m,prog){
 var url=null;try{url=m.px?await MD.pxUrl(l.mid):null}catch(x){}
 if(!url)url=await MD.blobUrl(l.mid);if(!url)throw new Error("no media");
 var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;
 await new Promise(function(res,rej){var tm=setTimeout(function(){rej(new Error("load"))},20000);v.onloadeddata=function(){clearTimeout(tm);res()};v.onerror=function(){clearTimeout(tm);rej(new Error("load"))}});
 try{
  var vw=v.videoWidth,vh=v.videoHeight,sc=Math.min(1,WL/Math.max(vw,vh)),w=Math.max(64,Math.round(vw*sc)),h=Math.max(64,Math.round(vh*sc)),
   cv=document.createElement("canvas");cv.width=w;cv.height=h;var cx=cv.getContext("2d",{willReadFrequently:true}),
   fps=parseFloat((S.cur&&S.cur.fps)||30)||30,o=l.o||0,tA=o,tB=Math.min(o+l.d,v.duration-.05),
   dt=Math.max(1/Math.min(20,fps),(tB-tA)/700),n=Math.floor((tB-tA)/dt)+1;
  if(n<4)throw new Error("short");
  var ri=Math.max(0,Math.min(n-1,Math.round(((S.t-l.s)+o-tA)/dt)));
  await seek(v,tA+ri*dt);await frame();
  var g0=gray(v,cx,w,h),P0=pyr(g0,w,h),pts=detect(g0,w,h);
  if(pts.length<8)throw new Error("flat");
  var np=pts.length,pos=new Int16Array(n*np*2),done=0,tot=Math.max(1,n-1),errS=new Float32Array(np),errC=new Int32Array(np),j;
  pos.fill(BAD);
  function put(i,jj,x,y){var p=(i*np+jj)*2;pos[p]=Math.round(x/w*Q16);pos[p+1]=Math.round(y/h*Q16)}
  for(j=0;j<np;j++)put(ri,j,pts[j][0],pts[j][1]);
  async function pass(dir){
   var cur=pts.map(function(p){return {x:p[0],y:p[1],a:true}}),prev=P0,i=ri+dir;
   while(i>=0&&i<n){
    if(cancel)return false;
    await seek(v,tA+i*dt);
    var Pc=pyr(gray(v,cx,w,h),w,h),any=false,jj;
    for(jj=0;jj<np;jj++){
     var q=cur[jj];if(!q.a)continue;
     var r=lk(prev,Pc,q.x,q.y);if(!r){q.a=false;continue}
     var bk=lk(Pc,prev,r.x,r.y);if(!bk||Math.hypot(bk.x-q.x,bk.y-q.y)>1.5){q.a=false;continue}
     q.x=r.x;q.y=r.y;errS[jj]+=r.e;errC[jj]++;any=true;put(i,jj,r.x,r.y)}
    prev=Pc;done++;prog(Math.min(.97,done/tot));if(done%3===0)await frame();
    if(!any)break;i+=dir}
   return true}
  if(!(await pass(1)))return null;
  if(!(await pass(-1)))return null;
  /* keep the points that were followed long enough */
  var keep=[],vf=[];
  for(j=0;j<np;j++){var c=0,i;for(i=0;i<n;i++)if(pos[(i*np+j)*2]!==BAD)c++;if(c/n>=.15){keep.push(j);vf.push(c/n)}}
  if(keep.length<6)throw new Error("few");
  var np2=keep.length,pos2=new Int16Array(n*np2*2),q=[],k2,i2;
  for(k2=0;k2<np2;k2++){var jo=keep[k2];
   for(i2=0;i2<n;i2++){pos2[(i2*np2+k2)*2]=pos[(i2*np+jo)*2];pos2[(i2*np2+k2)*2+1]=pos[(i2*np+jo)*2+1]}
   var me=errC[jo]?errS[jo]/errC[jo]:0;q.push(Math.max(1,Math.round(100*vf[k2]*(1-.5*Math.min(1,me/20)))))}
  /* camera fit for every frame -> Average Error, Completeness, parallax (nearness) of every point */
  var P=new Float32Array(np2*2),Q=new Float32Array(np2*2),par=new Float32Array(np2),pc=new Int32Array(np2),errSum=0,errN=0,valid=0,all=ids(np2),i3,j3;
  function ids(c){var a=[],z;for(z=0;z<c;z++)a.push(z);return a}
  for(j3=0;j3<np2;j3++){P[2*j3]=pos2[(ri*np2+j3)*2]/Q16*w;P[2*j3+1]=pos2[(ri*np2+j3)*2+1]/Q16*h}
  for(i3=0;i3<n;i3++){
   var vi=[];
   for(j3=0;j3<np2;j3++){var p=(i3*np2+j3)*2;if(pos2[p]!==BAD){valid++;Q[2*j3]=pos2[p]/Q16*w;Q[2*j3+1]=pos2[p+1]/Q16*h;vi.push(j3)}}
   if(i3===ri)continue;
   var R=ransac(P,Q,vi,THR);if(!R)continue;
   errSum+=R.err;errN++;
   vi.forEach(function(jj){par[jj]+=resid(R.M,P,Q,jj);pc[jj]++})}
  if(!errN)throw new Error("fit");
  var pv=[],z;for(z=0;z<np2;z++){par[z]=pc[z]?par[z]/pc[z]:0;pv.push(par[z])}
  pv.sort(function(a,b){return a-b});var p90=Math.max(.5,pv[Math.min(pv.length-1,Math.floor(pv.length*.9))]),zz=[];
  for(z=0;z<np2;z++)zz.push(Math.round(100*Math.max(0,Math.min(1,par[z]/p90))));
  var err=errSum/errN,comp=100*valid/(n*np2);
  return {id:"t"+Date.now().toString(36),b:enc(pos2),n:n,np:np2,dt:dt,o:o,ri:ri,aw:w,ah:h,mw:m.w,mh:m.h,q:q,z:zz,
   err:+err.toFixed(3),comp:Math.round(comp),
   stat:(comp>=60&&err<2.5)?"Solving completed.":"Solved, but with low confidence."}}
 finally{try{v.pause();v.removeAttribute("src");v.load()}catch(x){}}}

/* ====================================================== floating progress bar ====================================================== */
function showBar(){
 var host=$("#canvas");if(!host)return;hideBar();
 bar=document.createElement("div");bar.className="t3-bar";msg=document.createElement("span");msg.textContent="Solving 3D camera... 0%";
 var cn=document.createElement("button");cn.type="button";cn.textContent="Cancel";
 bar.addEventListener("pointerdown",function(e){e.stopPropagation()});
 cn.addEventListener("click",function(){cancel=true;if(msg)msg.textContent="Cancelling..."});
 bar.appendChild(msg);bar.appendChild(cn);host.appendChild(bar)}
function hideBar(){if(bar&&bar.parentNode)bar.parentNode.removeChild(bar);bar=msg=null}

/* ====================================================== actions ====================================================== */
function lyr(){var s=E.sel(),l=s!=null?E.find(s):null;if(!l){var m=E.msel();l=m&&m.length?E.find(m[0]):null}return l}
function refresh(){A.redraw();if(A.XP&&A.XP.sync)A.XP.sync()}
async function solve(l,idx){
 var e=l.fx&&l.fx[idx],m=l.mid?MD.meta(l.mid):null;
 if(l.k!=="vid"||!m||!m.w){A.toast("3D Tracking needs a video layer");return}
 if(S.t<l.s||S.t>l.s+l.d){A.toast("Move the playhead onto the clip first");return}
 if(S.playing){var pb=$("#playIco");pb=pb&&pb.closest("button");if(pb)pb.click()}
 busy=true;cancel=false;showBar();refresh();
 var res=null,bad=null;
 try{res=await run(l,m,function(f){if(msg)msg.textContent="Solving 3D camera... "+Math.round(f*100)+"%"})}
 catch(x){bad=x&&x.message}
 hideBar();busy=false;
 if(bad){A.toast(bad==="flat"||bad==="few"||bad==="fit"?"Not enough detail to track - try a frame with more texture":"Solving failed on this clip");refresh();return}
 if(!res){refresh();return}
 if(!e||e.t!=="trk3d"||!l.fx||l.fx.indexOf(e)<0){refresh();return}
 E.push();e.v.t3=res;E.save();refresh()}
function clear(l,idx){
 var e=l.fx&&l.fx[idx];if(!e||!e.v.t3)return;E.push();
 if(l.trk&&l.trk.t3===e.v.t3.id)delete l.trk;
 delete e.v.t3;E.save();refresh()}
function apply(l,idx){
 var e=l.fx&&l.fx[idx],d=e&&e.v.t3;if(!d)return;
 var pos=dec(d),np=d.np,n=d.n,th=e.v.th||0,use=[],j,i;
 for(j=0;j<np;j++)if(d.q[j]>=th)use.push(j);
 if(use.length<3){A.toast("Too few points - lower the Threshold");return}
 var P=new Float32Array(np*2),Q=new Float32Array(np*2),aw=d.aw,ah=d.ah,sx=d.mw/aw,sy=d.mh/ah,rows=[];
 for(j=0;j<np;j++){P[2*j]=pos[(d.ri*np+j)*2]/Q16*aw;P[2*j+1]=pos[(d.ri*np+j)*2+1]/Q16*ah}
 var A0=[aw*.5,ah*.5],B0=[aw*.7,ah*.5];
 for(i=0;i<n;i++){
  var vi=[];
  for(j=0;j<np;j++){if(d.q[j]<th)continue;var p=(i*np+j)*2;if(pos[p]!==BAD){Q[2*j]=pos[p]/Q16*aw;Q[2*j+1]=pos[p+1]/Q16*ah;vi.push(j)}}
  if(vi.length<3)continue;
  var R=i===d.ri?{M:[1,0,0,0]}:ransac(P,Q,vi,THR);if(!R)continue;
  var M=R.M,ax=M[0]*A0[0]-M[1]*A0[1]+M[2],ay=M[1]*A0[0]+M[0]*A0[1]+M[3],bx=M[0]*B0[0]-M[1]*B0[1]+M[2],by=M[1]*B0[0]+M[0]*B0[1]+M[3];
  rows.push([d.o+i*d.dt,ax*sx,ay*sy,bx*sx,by*sy])}
 if(rows.length<2){A.toast("Could not build a camera track - lower the Threshold");return}
 var flat=[];rows.forEach(function(r){r.forEach(function(x,k){flat.push(k?+x.toFixed(2):+x.toFixed(4))})});
 E.push();l.trk={r:+(d.o+d.ri*d.dt).toFixed(4),n:2,d:flat,t3:d.id};S.lastTrk=l.i;E.save();
 A.toast("Camera applied - select a layer, menu > Attach to Track")}

document.addEventListener("click",function(ev){
 var b=ev.target.closest&&ev.target.closest("[data-t3]");if(!b||!$("#xpB")||!$("#xpB").contains(b))return;
 var box=b.closest("[data-t3i]"),idx=box?+box.dataset.t3i:-1,l=lyr();if(!l||idx<0||busy)return;
 var a=b.dataset.t3;if(a==="solve")solve(l,idx);else if(a==="clear")clear(l,idx);else if(a==="apply")apply(l,idx)});

/* ====================================================== effect card ====================================================== */
function ui(i,e){
 var d=e.v.t3,ok=!!d,cls="n",ico="\u25B2",txt;
 if(busy)txt="Solving...";
 else if(!ok)txt="Not solved yet. Put the playhead on the clip and press Solve.";
 else{txt=d.stat||"Solving completed.";cls=/low/.test(txt)?"w":""}
 return '<div class="t3c" data-t3i="'+i+'">'+
  '<div class="t3k"><span>Apply to</span><b>Attach track</b></div>'+
  '<div class="t3k"><span>Average Error <b class="two">'+(ok?d.err.toFixed(3):"-")+'</b></span><span>Completeness <b class="two">'+(ok?d.comp+"%":"-")+'</b></span></div>'+
  '<div class="t3m '+cls+'"><i>'+ico+'</i><span>'+txt+'</span></div>'+
  '<div class="t3b"><button type="button" data-t3="clear" class="'+(ok&&!busy?"":"dis")+'">Clear</button>'+
  '<button type="button" data-t3="solve" class="'+(busy?"dis":"")+'">'+(ok?"Re-solve":"Solve")+'</button>'+
  '<button type="button" data-t3="apply" class="t3ap '+(ok&&!busy?"":"dis")+'">Apply</button></div></div>'}

/* ====================================================== drawing (runs inside FX.run on the layer surface) ====================================================== */
function drawPts(x,src,v,W,H,k,t){
 x.drawImage(src,0,0);
 var d=v.t3;if(!d||!v.sh)return;
 var C=FX.cur,l=C&&C.l;if(!l||!MD.srcMapper)return;
 var pos=dec(d),np=d.np,n=d.n,f=(t+(l.o||0)-d.o)/d.dt;
 if(f<-1||f>n)return;f=Math.max(0,Math.min(n-1,f));
 var i0=Math.floor(f),i1=Math.min(n-1,i0+1),u=f-i0,mp=MD.srcMapper(l,C.tl);if(!mp)return;
 var th=v.th||0,ps=(v.ps||16)*k,fl=Math.max(.25,v.fl||1),list=[],j;
 for(j=0;j<np;j++){
  if(d.q[j]<th)continue;
  var a=(i0*np+j)*2,b=(i1*np+j)*2,px,py;
  if(pos[a]===BAD&&pos[b]===BAD)continue;
  if(pos[a]===BAD){px=pos[b];py=pos[b+1]}else if(pos[b]===BAD){px=pos[a];py=pos[a+1]}else{px=pos[a]+(pos[b]-pos[a])*u;py=pos[a+1]+(pos[b+1]-pos[a+1])*u}
  var c=mp(px/Q16*d.mw,py/Q16*d.mh);
  list.push({x:W/2+c[0]*k,y:H/2+c[1]*k,z:d.z[j]/100,j:j})}
 list.sort(function(p,q){return p.z-q.z});
 x.save();x.globalAlpha=1;x.globalCompositeOperation="source-over";
 list.forEach(function(p){
  var s=ps*(.55+Math.pow(p.z,1/fl)),h=(p.j*137.508)%360,hx=p.x-s/2,hy=p.y-s/2,o=s*.24;
  x.fillStyle="hsl("+h.toFixed(0)+",85%,34%)";x.fillRect(hx+o,hy+o,s,s);
  x.fillStyle="hsl("+h.toFixed(0)+",92%,58%)";x.fillRect(hx,hy,s,s);
  x.fillStyle="rgba(255,255,255,.38)";x.fillRect(hx,hy,s,s*.26);
  x.strokeStyle="rgba(0,0,0,.45)";x.lineWidth=Math.max(1,k);x.strokeRect(hx,hy,s,s)});
 x.restore()}

/* ====================================================== register ====================================================== */
var DEF={id:"trk3d",name:"3D Tracking",cat:"oth",ui:ui,p:[
 {k:"th",t:"Threshold",min:0,max:100,v:40,u:"%"},
 {k:"fl",t:"Focal Length",min:.25,max:4,step:.05,v:1,u:"",dec:2},
 {k:"ps",t:"Point Size",min:3,max:60,v:16,u:""},
 {k:"sh",t:"Show Points",min:0,max:1,v:1,u:"",names:["Off","On"]}]};
FX.DEF.push(DEF);FX.byId[DEF.id]=DEF;FX.FN[DEF.id]=drawPts;
T3.solve=solve;T3.apply=apply;
})();
