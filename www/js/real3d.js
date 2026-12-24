/* Apex Cut mobile - REAL 3D (mesh) renderer
   A layer is no longer a pile of stacked planes. Its flat picture is turned into a real solid:
     1. the alpha silhouette is traced (marching squares, sub-pixel) into closed outlines - letters, shapes, rounded photos, holes in an "O"
     2. outlines are simplified, sorted into outer loops / holes and the front + back caps are triangulated (earcut)
     3. side walls and bevel rings (Angular / Concave / Convex) are built as real triangles with proper normals
   Everything is drawn in ONE WebGL scene with a depth buffer, so several 3D layers truly cut through each other.
   Lighting (key light + head light, specular, metal) is per pixel in the fragment shader.
   Camera = After Effects default comp camera (39.6 deg, distance 1.389 x width). +Z points AWAY from the camera. */
(function(root){
"use strict";
var EC=root.earcut||(typeof require!=="undefined"?require("earcut"):null);
var R3={};

/* ---------------------------------------------------------------- helpers */
function fnv(a){var h=2166136261>>>0;for(var i=0;i<a.length;i++){h^=a[i];h=Math.imul(h,16777619)>>>0}return h}
function area2(p){var a=0,n=p.length/2,i,j;for(i=0;i<n;i++){j=(i+1)%n;a+=p[2*i]*p[2*j+1]-p[2*j]*p[2*i+1]}return a/2}
function inPoly(p,x,y){var n=p.length/2,c=false,i,j;for(i=0,j=n-1;i<n;j=i++){var xi=p[2*i],yi=p[2*i+1],xj=p[2*j],yj=p[2*j+1];
 if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))c=!c}return c}

/* ---------------------------------------------------------------- marching squares
   al = padded alpha grid (w*h, zero border), returns closed loops as flat [x,y,...] in grid coordinates */
function trace(al,w,h,iso){
 var N=w*h*2,n1=new Int32Array(N).fill(-1),n2=new Int32Array(N).fill(-1),x,y;
 function link(a,b){if(n1[a]<0)n1[a]=b;else n2[a]=b;if(n1[b]<0)n1[b]=a;else n2[b]=a}
 for(y=0;y<h-1;y++)for(x=0;x<w-1;x++){
  var i0=y*w+x,tl=al[i0]>=iso?1:0,tr=al[i0+1]>=iso?1:0,br=al[i0+w+1]>=iso?1:0,bl=al[i0+w]>=iso?1:0,c=tl*8+tr*4+br*2+bl;
  if(c===0||c===15)continue;
  var T=i0*2,B=(i0+w)*2,L=i0*2+1,Rr=(i0+1)*2+1;
  switch(c){
   case 1:case 14:link(L,B);break;
   case 2:case 13:link(B,Rr);break;
   case 3:case 12:link(L,Rr);break;
   case 4:case 11:link(T,Rr);break;
   case 6:case 9:link(T,B);break;
   case 7:case 8:link(T,L);break;
   case 5:case 10:{var ce=(al[i0]+al[i0+1]+al[i0+w]+al[i0+w+1])/4>=iso;
    if(c===5){if(ce){link(T,L);link(B,Rr)}else{link(T,Rr);link(L,B)}}
    else{if(ce){link(T,Rr);link(L,B)}else{link(T,L);link(B,Rr)}}break}}}
 function pt(id){var k=id>>1,px=k%w,py=(k-px)/w;
  if(id&1){var v0=al[k],v1=al[k+w];return [px,py+(iso-v0)/(v1-v0)]}
  var u0=al[k],u1=al[k+1];return [px+(iso-u0)/(u1-u0),py]}
 var seen=new Uint8Array(N),loops=[],s;
 for(s=0;s<N;s++){
  if(n1[s]<0||seen[s])continue;
  var out=[],prev=-1,cur=s,guard=0,ok=true;
  while(guard++<400000){
   seen[cur]=1;var p=pt(cur);out.push(p[0],p[1]);
   var nx=prev<0?n1[cur]:(n1[cur]===prev?n2[cur]:n1[cur]);
   if(nx<0){ok=false;break}
   prev=cur;cur=nx;if(cur===s)break}
  if(ok&&out.length>=6)loops.push(out)}
 return loops}

/* closed-polyline Douglas-Peucker */
function simplify(p,eps){
 var n=p.length/2;if(n<=4)return p;
 var far=0,fd=-1,i;for(i=1;i<n;i++){var d=(p[2*i]-p[0])*(p[2*i]-p[0])+(p[2*i+1]-p[1])*(p[2*i+1]-p[1]);if(d>fd){fd=d;far=i}}
 var keep=new Uint8Array(n);keep[0]=1;keep[far]=1;
 function seg(a,b){ /* a..b indices on the ring (b may wrap to n => point 0) */
  var st=[[a,b]],e2=eps*eps;
  while(st.length){var r=st.pop(),i0=r[0],i1=r[1];if(i1-i0<2)continue;
   var ax=p[2*i0],ay=p[2*i0+1],j1=i1%n,bx=p[2*j1],by=p[2*j1+1],dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy,m=-1,md=-1;
   for(var k=i0+1;k<i1;k++){var px=p[2*k]-ax,py=p[2*k+1]-ay,d2;
    if(L<1e-12)d2=px*px+py*py;else{var t=Math.max(0,Math.min(1,(px*dx+py*dy)/L)),qx=px-t*dx,qy=py-t*dy;d2=qx*qx+qy*qy}
    if(d2>md){md=d2;m=k}}
   if(md>e2){keep[m]=1;st.push([i0,m],[m,i1])}}}
 seg(0,far);seg(far,n);
 var o=[];for(i=0;i<n;i++)if(keep[i])o.push(p[2*i],p[2*i+1]);return o}

/* light [1 2 1] smoothing of a closed traced outline: removes the pixel stair-steps so walls and bevels come out round, not faceted */
function smoothLoop(p,it){
 var n=p.length/2,i,k;if(n<8)return p;
 for(k=0;k<it;k++){var o=new Array(p.length);
  for(i=0;i<n;i++){var a=(i+n-1)%n,b=(i+1)%n;o[2*i]=.25*p[2*a]+.5*p[2*i]+.25*p[2*b];o[2*i+1]=.25*p[2*a+1]+.5*p[2*i+1]+.25*p[2*b+1]}
  p=o}
 return p}

/* ---------------------------------------------------------------- outlines -> loops with roles */
function organise(raw){
 var L=raw.map(function(p){return {p:p,A:area2(p)}}).filter(function(l){return Math.abs(l.A)>0}).sort(function(a,b){return Math.abs(b.A)-Math.abs(a.A)}).slice(0,160),i,j;
 for(i=0;i<L.length;i++){
  var l=L[i];l.depth=0;l.par=-1;var best=1e30;
  for(j=0;j<i;j++){if(inPoly(L[j].p,l.p[0],l.p[1])){l.depth++;var a=Math.abs(L[j].A);if(a<best){best=a;l.par=j}}}}
 L.forEach(function(l){l.hole=(l.depth&1)===1;
  var want=l.hole?-1:1;if((l.A>0?1:-1)!==want){var q=[],n=l.p.length/2,k;for(k=n-1;k>=0;k--)q.push(l.p[2*k],l.p[2*k+1]);l.p=q;l.A=-l.A}});
 return L}

/* per-vertex frame of a loop: unit "away from the solid" normals of the two edges, their bisector and miter length */
function frames(p){
 var n=p.length/2,f={n:n,bx:new Float64Array(n),by:new Float64Array(n),ms:new Float64Array(n),px:new Float64Array(n),py:new Float64Array(n),qx:new Float64Array(n),qy:new Float64Array(n),sm:new Uint8Array(n)},i;
 for(i=0;i<n;i++){
  var a=(i+n-1)%n,b=(i+1)%n,
   e1x=p[2*i]-p[2*a],e1y=p[2*i+1]-p[2*a+1],l1=Math.hypot(e1x,e1y)||1,
   e2x=p[2*b]-p[2*i],e2y=p[2*b+1]-p[2*i+1],l2=Math.hypot(e2x,e2y)||1;
  var n1x=e1y/l1,n1y=-e1x/l1,n2x=e2y/l2,n2y=-e2x/l2,sx=n1x+n2x,sy=n1y+n2y,sl=Math.hypot(sx,sy);
  if(sl<1e-6){sx=n2x;sy=n2y;sl=1}
  var bx=sx/sl,by=sy/sl,dt=bx*n2x+by*n2y;
  f.bx[i]=bx;f.by[i]=by;f.ms[i]=1/Math.max(.45,dt);if(f.ms[i]>2.4)f.ms[i]=2.4;
  f.px[i]=n1x;f.py[i]=n1y;f.qx[i]=n2x;f.qy[i]=n2y;f.sm[i]=(n1x*n2x+n1y*n2y)>.766?1:0}
 return f}

/* ---------------------------------------------------------------- bevel profile
   returns strips [f0,z0,nr0,nz0, f1,z1,nr1,nz1] from the front cap to the back cap
   f = inset fraction (1 = full bevel width, 0 = original outline), z = depth, (nr,nz) = normal in the (outward, depth) plane */
function profile(E,b,bs){
 if(!(b>0)||!bs)return [[0,0,1,0,0,E,1,0]];
 if(b*2>E)b=E/2;
 var front=[],nb=bs===1?1:5,j,S=Math.SQRT1_2;
 for(j=0;j<nb;j++){
  var t0=j/nb,t1=(j+1)/nb,a0=t0*Math.PI/2,a1=t1*Math.PI/2,s;
  if(bs===1){s=[1-t0,b*t0,S,-S,1-t1,b*t1,S,-S]}
  else if(bs===3){s=[1-Math.sin(a0),b*(1-Math.cos(a0)),Math.sin(a0),-Math.cos(a0),1-Math.sin(a1),b*(1-Math.cos(a1)),Math.sin(a1),-Math.cos(a1)]}
  else{s=[Math.cos(a0),b*Math.sin(a0),Math.cos(a0),-Math.sin(a0),Math.cos(a1),b*Math.sin(a1),Math.cos(a1),-Math.sin(a1)]}
  front.push(s)}
 var out=front.slice();
 if(E-2*b>.01)out.push([0,b,1,0,0,E-b,1,0]);
 for(j=nb-1;j>=0;j--){var s2=front[j];out.push([s2[4],E-s2[5],s2[6],-s2[7],s2[0],E-s2[1],s2[2],-s2[3]])}
 return out}

/* ---------------------------------------------------------------- mesh
   vertex = x y z | nx ny nz | u v kind   (kind 0 = textured cap, 1 = side / bevel)
   loops: [{p,hole,par}] in centred layer pixels (y down), thick(x,y,nx,ny) = room inside the shape along -n */
function buildMesh(loops,W,H,E,b,bs,thick,sd){
 var V=[],i,j,k;
 function vtx(x,y,z,nx,ny,nz,u,v,kd){V.push(x,y,z,nx,ny,nz,u,v,kd)}
 if(b*2>E)b=E/2;if(!bs)b=0;
 var strips=profile(E,b,bs),capIn=b>0?1:0,info=[];
 loops.forEach(function(l){
  var fr=frames(l.p),n=fr.n,al=new Float64Array(n);
  for(i=0;i<n;i++){var th=thick?thick(l.p[2*i],l.p[2*i+1],fr.bx[i],fr.by[i]):1e9;al[i]=Math.min(b,.45*th)}
  for(k=0;k<2;k++){var t=new Float64Array(n);for(i=0;i<n;i++)t[i]=.25*al[(i+n-1)%n]+.5*al[i]+.25*al[(i+1)%n];al=t}
  info.push({l:l,fr:fr,al:al})});
 function ringPt(inf,i,f){var fr=inf.fr,d=inf.al[i]*f*fr.ms[i];return [inf.l.p[2*i]-fr.bx[i]*d,inf.l.p[2*i+1]-fr.by[i]*d]}
 /* walls + bevel rings */
 info.forEach(function(inf){
  var fr=inf.fr,n=fr.n;
  strips.forEach(function(s){
   for(i=0;i<n;i++){
    j=(i+1)%n;
    var A0=ringPt(inf,i,s[0]),A1=ringPt(inf,i,s[4]),B0=ringPt(inf,j,s[0]),B1=ringPt(inf,j,s[4]);
    /* normals: smooth corners use the bisector, sharp corners the edge normal */
    var ni_x=fr.sm[i]?fr.bx[i]:fr.qx[i],ni_y=fr.sm[i]?fr.by[i]:fr.qy[i],nj_x=fr.sm[j]?fr.bx[j]:fr.px[j],nj_y=fr.sm[j]?fr.by[j]:fr.py[j];
    function U(P,nx,ny){return [(P[0]-nx*sd+W/2)/W,(P[1]-ny*sd+H/2)/H]}
    var a0=U(A0,ni_x,ni_y),a1=U(A1,ni_x,ni_y),b0=U(B0,nj_x,nj_y),b1=U(B1,nj_x,nj_y);
    function push(P,z,nx,ny,nr,nz,uv){vtx(P[0],P[1],z,nx*nr,ny*nr,nz,uv[0],uv[1],1)}
    push(A0,s[1],ni_x,ni_y,s[2],s[3],a0);push(A1,s[5],ni_x,ni_y,s[6],s[7],a1);push(B0,s[1],nj_x,nj_y,s[2],s[3],b0);
    push(B0,s[1],nj_x,nj_y,s[2],s[3],b0);push(A1,s[5],ni_x,ni_y,s[6],s[7],a1);push(B1,s[5],nj_x,nj_y,s[6],s[7],b1)}})});
 /* caps: every outer loop with the holes that belong to it */
 var idx=loops.map(function(l,ix){return ix});
 info.forEach(function(inf,ix){
  if(inf.l.hole)return;
  var co=[],hs=[],cnt=0,mem=[inf];
  info.forEach(function(h){if(h.l.hole&&loops[h.l.par]===inf.l)mem.push(h)});
  mem.forEach(function(m,mi){if(mi>0)hs.push(cnt);for(i=0;i<m.fr.n;i++){var P=ringPt(m,i,capIn);co.push(P[0],P[1]);cnt++}});
  var tr=EC(co,hs,2);
  for(i=0;i<tr.length;i+=3){
   for(j=0;j<3;j++){var q=tr[i+j],x=co[2*q],y=co[2*q+1];vtx(x,y,0,0,0,-1,(x+W/2)/W,(y+H/2)/H,0)}
   for(j=0;j<3;j++){var q2=tr[i+(2-j)],x2=co[2*q2],y2=co[2*q2+1];vtx(x2,y2,E,0,0,1,(x2+W/2)/W,(y2+H/2)/H,0)}}});
 return new Float32Array(V)}

/* ---------------------------------------------------------------- silhouettes */
function rectLoops(w,h){var x=w/2,y=h/2;return [{p:[-x,-y,x,-y,x,y,-x,y],hole:false,par:-1,A:w*h}]}

/* alpha mask (padded grid) -> loops in centred layer px, plus the thickness probe used to keep bevels inside thin strokes */
function maskLoops(al,mw,mh,W,H,eps){
 var w=mw+2,h=mh+2,sx=W/mw,sy=H/mh,raw=trace(al,w,h,128),out=[];
 raw.forEach(function(p){
  var q=[],n=p.length/2,i;
  for(i=0;i<n;i++)q.push(p[2*i]-1+.5,p[2*i+1]-1+.5);
  q=smoothLoop(q,2);q=simplify(q,eps);if(q.length<6)return;
  var c=[];for(i=0;i<q.length/2;i++)c.push(q[2*i]*sx-W/2,q[2*i+1]*sy-H/2);
  /* drop duplicate neighbours */
  var d=[c[0],c[1]];for(i=1;i<c.length/2;i++){if(Math.hypot(c[2*i]-d[d.length-2],c[2*i+1]-d[d.length-1])>1e-3)d.push(c[2*i],c[2*i+1])}
  if(d.length>=6)out.push(d)});
 var loops=organise(out);
 function sample(u,v){ /* bilinear alpha from the padded grid, u,v in padded grid units */
  var x=Math.max(0,Math.min(w-1.001,u)),y=Math.max(0,Math.min(h-1.001,v)),x0=x|0,y0=y|0,fx=x-x0,fy=y-y0,i=y0*w+x0;
  return (al[i]*(1-fx)+al[i+1]*fx)*(1-fy)+(al[i+w]*(1-fx)+al[i+w+1]*fx)*fy}
 function thick(x,y,nx,ny){
  var step=.5,s=step,max=Math.max(sx,sy)*Math.max(60,130/Math.max(sx,sy));
  for(;s<max;s+=step*Math.max(sx,sy)){
   var px=x-nx*s,py=y-ny*s,u=(px+W/2)/sx+.5,v=(py+H/2)/sy+.5;
   if(sample(u,v)<128)return s}
  return 1e9}
 return {loops:loops,thick:thick}}

R3.trace=trace;R3.simplify=simplify;R3.organise=organise;R3.buildMesh=buildMesh;R3.maskLoops=maskLoops;R3.rectLoops=rectLoops;R3.profile=profile;

/* ---------------------------------------------------------------- WebGL scene */
var G=null,GF=0,CACHE={},CK=[],MK=null,MKx=null;
var VS="attribute vec3 aP;attribute vec3 aN;attribute vec3 aT;uniform mat4 M;uniform mat3 NM;uniform vec2 S;uniform float D,ZA,ZB;varying vec3 vN;varying vec3 vW;varying vec3 vT;"+
 "void main(){vec4 p=M*vec4(aP,1.0);vW=p.xyz;vN=NM*aN;vT=aT;float d=D+p.z;gl_Position=vec4(p.x/(S.x*0.5),-p.y/(S.y*0.5),(ZA*d+ZB)/D,d/D);}";
var FS="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n"+
 "varying vec3 vN;varying vec3 vW;varying vec3 vT;uniform sampler2D T;uniform vec4 C;uniform vec3 AVG;uniform vec4 WC;uniform vec3 LD;uniform vec4 P1;uniform vec3 CAM;"+
 "void main(){vec4 t=texture2D(T,vT.xy);float wall=vT.z;vec3 N=normalize(vN);vec3 V=normalize(CAM-vW);if(dot(N,V)<0.0)N=-N;"+
 "vec3 base;float a;"+
 "if(wall>0.5){vec3 u=(t.a>0.55)?t.rgb/t.a:AVG;base=mix(u,WC.rgb,WC.a);a=1.0;}else{a=t.a;base=(t.a>0.003)?t.rgb/t.a:vec3(0.0);}"+
 "if(a<0.004)discard;"+
 "vec3 col=base;"+
 "if(P1.x>0.5){float nd=max(dot(N,LD),0.0);float fd=max(dot(N,V),0.0);float lit=0.42+0.55*nd+0.28*fd;float ref=0.42+0.55*max(-LD.z,0.0)+0.28;float k=lit/ref;"+
 "if(wall>0.5){k=clamp(k,0.3,1.25);}else{k=mix(1.0,clamp(k,0.5,1.15),0.4);}"+
 "col=base*k;vec3 H=normalize(LD+V);float sp=pow(max(dot(N,H),0.0),P1.z)*P1.y*((wall>0.5)?0.85:0.4);vec3 sc=mix(vec3(1.0),base,P1.w);col+=sc*sp;}"+
 "if(P1.w>0.001){vec3 Nm=normalize(N+vec3(vW.x,vW.y,0.0)*((wall>0.5)?0.0:0.0007));vec3 R=reflect(-V,Nm);float u=-R.y;"+
 "vec3 env=mix(vec3(0.04,0.05,0.08),vec3(0.9,0.94,1.0),smoothstep(-0.7,0.9,u));env*=mix(0.28,1.0,smoothstep(-0.15,0.08,u));"+
 "float b1=1.0-smoothstep(0.0,0.42,length(vec2(R.x-0.4,u-0.5)));float b2=(1.0-smoothstep(0.0,0.14,abs(R.x+0.55)))*(1.0-smoothstep(0.2,1.0,abs(u)));float b3=(1.0-smoothstep(0.0,0.3,length(vec2(R.x+0.1,u+0.45))))*0.5;"+
 "env+=vec3(1.4*b1+0.9*b2+b3);vec3 tint=mix(vec3(1.0),min(base*1.25,vec3(1.0)),0.9);col=mix(col*(1.0-0.5*P1.w),env*tint,P1.w*0.9);}"+
 "col=min(col,vec3(1.0));gl_FragColor=vec4(col*a,a)*C.a;}";

function init(){
 if(GF)return G;GF=1;
 try{
  var cs=document.createElement("canvas"),op={alpha:true,premultipliedAlpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false},
   gl=cs.getContext("webgl",op)||cs.getContext("experimental-webgl",op);
  if(!gl)return null;
  function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){throw new Error(gl.getShaderInfoLog(o))}return o}
  var pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error("link");
  gl.useProgram(pg);
  var u={},names=["M","NM","S","D","ZA","ZB","T","C","AVG","WC","LD","P1","CAM"];names.forEach(function(n){u[n]=gl.getUniformLocation(pg,n)});
  G={cv:cs,gl:gl,pg:pg,u:u,aP:gl.getAttribLocation(pg,"aP"),aN:gl.getAttribLocation(pg,"aN"),aT:gl.getAttribLocation(pg,"aT"),w:0,h:0,tex:[],plane:gl.createBuffer()};
  gl.enableVertexAttribArray(G.aP);gl.enableVertexAttribArray(G.aN);gl.enableVertexAttribArray(G.aT);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  cs.addEventListener("webglcontextlost",function(e){e.preventDefault();G=null;GF=0;CACHE={};CK=[]},false);
  return G}catch(x){try{console.warn("R3 off:",x&&x.message)}catch(e){}G=null;return null}}
R3.ok=function(){var g=init();return !!g&&!g.gl.isContextLost()};

function texFor(g,i,F,key){
 var gl=g.gl,t=g.tex[i];
 if(!t){t=g.tex[i]=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);t.k=null}
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);
 if(key&&t.k===key)return;      /* same picture as last time (free-camera view while only the camera moves): no re-upload */
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,F);t.k=key||null}

/* 4x4 column-major product a*b (b is applied first) */
function mul4(a,b){var o=new Float32Array(16),i,j,k;for(j=0;j<4;j++)for(i=0;i<4;i++){var v=0;for(k=0;k<4;k++)v+=a[k*4+i]*b[j*4+k];o[j*4+i]=v}return o}
R3.mul4=mul4;

function hex3(s){var m=/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s||"");return m?[parseInt(m[1],16)/255,parseInt(m[2],16)/255,parseInt(m[3],16)/255]:null}

/* cheap per-frame fingerprint of a layer's alpha silhouette (384 px, smooth filtered); the heavy high-res trace only runs when it changes */
var SGc=null,SGx=null;
function sigOf(F){
 var fw=F.width||1,fh=F.height||1,k=Math.min(1,384/Math.max(fw,fh)),w=Math.max(8,Math.round(fw*k)),h=Math.max(8,Math.round(fh*k));
 if(!SGc)SGc=document.createElement("canvas");
 if(SGc.width!==w||SGc.height!==h){SGc.width=w;SGc.height=h;SGx=null}
 if(!SGx)SGx=SGc.getContext("2d",{willReadFrequently:true});
 SGx.setTransform(1,0,0,1,0,0);SGx.globalCompositeOperation="copy";SGx.imageSmoothingEnabled=true;try{SGx.imageSmoothingQuality="high"}catch(x){}SGx.drawImage(F,0,0,w,h);
 var d=SGx.getImageData(0,0,w,h).data,hh=2166136261>>>0,i;
 for(i=3;i<d.length;i+=4){hh^=d[i];hh=Math.imul(hh,16777619)>>>0}
 return hh.toString(36)+"."+w+"x"+h}

/* geometry of one item (cached while its silhouette + settings stay the same) */
function geometry(g,it,W,H,quality){
 var gl=g.gl,E=it.E,b=it.b,bs=it.bs,key,mesh=null,avg=[.5,.5,.5];
 var ent=CACHE[it.id];
 if(it.rect){
  key="r"+it.rect[0].toFixed(1)+","+it.rect[1].toFixed(1)+"|"+E.toFixed(2)+"|"+b.toFixed(2)+"|"+bs+"|"+W+"x"+H;
  if(ent&&ent.key===key)return ent;
  var rw=it.rect[0],rh=it.rect[1],th=Math.min(rw,rh);
  mesh=buildMesh(rectLoops(rw,rh),W,H,E,b,bs,function(){return th},Math.max(1,W/400))}
 else{
  var sg=sigOf(it.F),s=(quality==="preview"?1024:1536)/Math.max(W,H);if(s>1)s=1;
  var mw=Math.max(8,Math.round(W*s)),mh=Math.max(8,Math.round(H*s)),
   lk="m"+sg+"|"+W+"x"+H+"|"+mw;
  key=lk+"|"+E.toFixed(2)+"|"+b.toFixed(2)+"|"+bs;
  if(ent&&ent.key===key)return ent;
  var ml,i,j;
  if(ent&&ent.lk===lk&&ent.ml){ml=ent.ml;avg=ent.avg}   /* same silhouette, only depth / bevel changed: no re-trace */
  else{
   if(!MK){MK=document.createElement("canvas");}
   if(MK.width!==mw||MK.height!==mh){MK.width=mw;MK.height=mh;MKx=null}
   if(!MKx)MKx=MK.getContext("2d",{willReadFrequently:true});
   MKx.setTransform(1,0,0,1,0,0);MKx.globalCompositeOperation="copy";MKx.imageSmoothingEnabled=true;try{MKx.imageSmoothingQuality="high"}catch(x){}MKx.drawImage(it.F,0,0,mw,mh);
   var id=MKx.getImageData(0,0,mw,mh).data,w=mw+2,al=new Uint8Array(w*(mh+2)),sr=0,sgc=0,sb=0,sn=0;
   for(j=0;j<mh;j++)for(i=0;i<mw;i++){var q=(j*mw+i)*4,a=id[q+3];al[(j+1)*w+i+1]=a;if(a>=128){sr+=id[q];sgc+=id[q+1];sb+=id[q+2];sn++}}
   if(sn)avg=[sr/sn/255,sgc/sn/255,sb/sn/255];
   ml=maskLoops(al,mw,mh,W,H,.3);ml.sx=W/mw;ml.sy=H/mh}
  if(!ml.loops.length)mesh=new Float32Array(0);
  else mesh=buildMesh(ml.loops,W,H,E,b,bs,ml.thick,1.5*Math.max(W/mw,H/mh))}
 if(!ent){ent=CACHE[it.id]={buf:gl.createBuffer(),n:0};CK.push(it.id);
  while(CK.length>10){var old=CK.shift(),oe=CACHE[old];if(oe){gl.deleteBuffer(oe.buf);delete CACHE[old]}}}
 ent.key=key;ent.avg=avg;ent.n=mesh.length/9;if(!it.rect){ent.lk=lk;ent.ml=ml}else{ent.lk=null;ent.ml=null}
 gl.bindBuffer(gl.ARRAY_BUFFER,ent.buf);gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
 return ent}

function cof(m){ /* cofactor of the upper-left 3x3 of a column-major 4x4 = inverse-transpose up to scale */
 var a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10];
 var c11=e*i-f*h,c12=-(d*i-f*g),c13=d*h-e*g,c21=-(b*i-c*h),c22=a*i-c*g,c23=-(a*h-b*g),c31=b*f-c*e,c32=-(a*f-c*d),c33=a*e-b*d;
 return new Float32Array([c11,c21,c31,c12,c22,c32,c13,c23,c33])}

/* items: [{id,F,mt,E,b,bs,rect,op,o:{al,si,ss,mt,wc,la,le}}] drawn far -> near in one depth-buffered scene.  Returns the GL canvas (copy it out at once) or null */
/* cam (optional) = free camera for the 3D Workspace: {w,h = output size, D = eye distance, V = world -> view matrix (rigid * uniform scale), R = its pure rotation (3x3, column-major)}
   items keep their comp-space matrices (it.mt); the view matrix is applied here, the light stays fixed in the world while the camera orbits.
   W,H stay the size of the layer surfaces (mesh + UV); the output canvas is cam.w x cam.h */
R3.render=function(items,W,H,quality,cam){
 var g=init();if(!g)return null;var gl=g.gl,CW=cam?cam.w:W,CH=cam?cam.h:H;
 try{
  if(gl.isContextLost())return null;
  if(g.w!==CW||g.h!==CH){g.cv.width=CW;g.cv.height=CH;g.w=CW;g.h=CH}
  gl.viewport(0,0,CW,CH);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  var D=cam?cam.D:1.389*W,n0=.02*D,f0=40*D,ZA=(f0+n0)/(f0-n0),ZB=-2*f0*n0/(f0-n0);
  var order=items.map(function(it,i){return {it:it,i:i,mt:cam?mul4(cam.V,it.mt):it.mt}}).sort(function(a,b){return b.mt[14]-a.mt[14]||a.i-b.i});
  gl.uniform2f(g.u.S,CW,CH);gl.uniform1f(g.u.D,D);gl.uniform1f(g.u.ZA,ZA);gl.uniform1f(g.u.ZB,ZB);gl.uniform3f(g.u.CAM,0,0,-D);gl.uniform1i(g.u.T,0);
  for(var k=0;k<order.length;k++){
   var it=order[k].it,o=it.o||{},E=it.E>.4?it.E:0,hasMesh=E>0,ent=null,mt=order[k].mt;
   texFor(g,order[k].i,it.F,it.tk);
   if(hasMesh){ent=geometry(g,it,W,H,quality);if(!ent||!ent.n)continue;gl.bindBuffer(gl.ARRAY_BUFFER,ent.buf)}
   else{var x=(it.rect?it.rect[0]:W)/2,y=(it.rect?it.rect[1]:H)/2,u0=.5-x/W,u1=.5+x/W,v0=.5-y/H,v1=.5+y/H,
     q=new Float32Array([-x,-y,0,0,0,-1,u0,v0,0, x,-y,0,0,0,-1,u1,v0,0, -x,y,0,0,0,-1,u0,v1,0, -x,y,0,0,0,-1,u0,v1,0, x,-y,0,0,0,-1,u1,v0,0, x,y,0,0,0,-1,u1,v1,0]);
    gl.bindBuffer(gl.ARRAY_BUFFER,g.plane);gl.bufferData(gl.ARRAY_BUFFER,q,gl.DYNAMIC_DRAW)}
   gl.vertexAttribPointer(g.aP,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(g.aN,3,gl.FLOAT,false,36,12);gl.vertexAttribPointer(g.aT,3,gl.FLOAT,false,36,24);
   var la=(o.la==null?320:o.la)*Math.PI/180,le=(o.le==null?38:o.le)*Math.PI/180,ce=Math.cos(le);
   gl.uniformMatrix4fv(g.u.M,false,mt);gl.uniformMatrix3fv(g.u.NM,false,cof(mt));
   var lx=Math.sin(la)*ce,ly=-Math.cos(la)*ce,lz=-Math.sin(le);
   if(cam){var Rr=cam.R,tx=Rr[0]*lx+Rr[3]*ly+Rr[6]*lz,ty=Rr[1]*lx+Rr[4]*ly+Rr[7]*lz,tz=Rr[2]*lx+Rr[5]*ly+Rr[8]*lz;lx=tx;ly=ty;lz=tz}
   gl.uniform3f(g.u.LD,lx,ly,lz);
   var sp=Math.pow(Math.max(0,Math.min(1,(o.ss==null?5:o.ss)/100)),.6);
   gl.uniform4f(g.u.P1,o.al==null||o.al?1:0,(o.si==null?50:o.si)/100,4+156*sp,(o.mt==null?100:o.mt)/100);
   var wc=hex3(o.wc),av=ent?ent.avg:[.5,.5,.5];
   gl.uniform3f(g.u.AVG,av[0],av[1],av[2]);gl.uniform4f(g.u.WC,wc?wc[0]:0,wc?wc[1]:0,wc?wc[2]:0,wc?1:0);
   gl.uniform4f(g.u.C,0,0,0,it.op==null?1:it.op);
   gl.drawArrays(gl.TRIANGLES,0,hasMesh?ent.n:6)}
  return g.cv}catch(x){try{console.warn("R3 render:",x&&x.message)}catch(e){}return null}};
R3.forget=function(id){var g=G;if(!g||!CACHE[id])return;g.gl.deleteBuffer(CACHE[id].buf);delete CACHE[id];CK=CK.filter(function(k){return k!==id})};

if(typeof module!=="undefined"&&module.exports)module.exports=R3;
root.R3=R3;
})(typeof window!=="undefined"?window:globalThis);
