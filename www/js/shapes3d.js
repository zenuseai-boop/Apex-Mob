/* Apex Cut mobile - 3D SHAPE effects (Effects > 3D tab)
   The layer picture (image / video / text / shape ...) is wrapped onto a REAL 3D solid that is drawn with WebGL
   (depth buffer, perspective, per-pixel light + shine) and spins on its own.
   Shapes: Cube, Cylinder, Ring, Sphere, Polyhedron, Pyramid, Polygonal Prism, Star, Heart, Grid Extrusion, Cone, Exploded Cube.
   Registered as normal effects (FX.DEF / FX.FN) so preview, export, keyframes, copy / paste and the effect stack all work like any other effect. */
(function(root){
"use strict";
var A=root.AX,FX=A&&A.FX;if(!FX||!FX.FN)return;
var FN=FX.FN,PI=Math.PI;

/* ------------------------------------------------------------ small vector helpers */
function sub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function add(a,b){return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]}
function mul(a,s){return [a[0]*s,a[1]*s,a[2]*s]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function nrm(a){var l=Math.sqrt(dot(a,a))||1;return [a[0]/l,a[1]/l,a[2]/l]}

/* ------------------------------------------------------------ mesh builder: vertex = pos(3) normal(3) uv(2), plain triangle list */
function Mesh(){this.v=[]}
Mesh.prototype.vt=function(p,n,u){this.v.push(p[0],p[1],p[2],n[0],n[1],n[2],u[0],u[1])};
Mesh.prototype.tri=function(p0,p1,p2,n0,n1,n2,u0,u1,u2){this.vt(p0,n0,u0);this.vt(p1,n1,u1);this.vt(p2,n2,u2)};
Mesh.prototype.flat=function(p0,p1,p2,u0,u1,u2){var n=nrm(cross(sub(p1,p0),sub(p2,p0)));this.tri(p0,p1,p2,n,n,n,u0,u1,u2)};
/* quad given by centre + half-right + half-down vectors, uv 0..1 over the whole face, normal n */
Mesh.prototype.face=function(c,r,d,n){
 var a=sub(sub(c,r),d),b=sub(add(c,r),d),e=add(add(c,r),d),f=add(sub(c,r),d);
 this.tri(a,b,e,n,n,n,[0,0],[1,0],[1,1]);this.tri(a,e,f,n,n,n,[0,0],[1,1],[0,1])};
/* planar mapping of a convex face: picture centred on the face, upright, circumscribed */
Mesh.prototype.planar=function(pts,n){
 var c=[0,0,0],i,R=1e-6;for(i=0;i<pts.length;i++)c=add(c,pts[i]);c=mul(c,1/pts.length);
 var up=sub([0,1,0],mul(n,n[1]));if(dot(up,up)<1e-4)up=n[1]>=0?[0,0,-1]:[0,0,1];up=nrm(up);
 var rt=nrm(cross(up,n));
 for(i=0;i<pts.length;i++){var d=sub(pts[i],c);R=Math.max(R,Math.sqrt(dot(d,d)))}
 var uv=pts.map(function(p){var d=sub(p,c);return [.5+dot(d,rt)/(2*R),.5-dot(d,up)/(2*R)]});
 for(i=1;i<pts.length-1;i++)this.tri(pts[0],pts[i],pts[i+1],n,n,n,uv[0],uv[i],uv[i+1])};
/* parametric surface: fn(u,v) -> {p,n,uv}, u,v in 0..1 */
Mesh.prototype.grid=function(nu,nv,fn){
 var i,j,g=[];
 for(j=0;j<=nv;j++){g[j]=[];for(i=0;i<=nu;i++)g[j][i]=fn(i/nu,j/nv)}
 for(j=0;j<nv;j++)for(i=0;i<nu;i++){
  var a=g[j][i],b=g[j][i+1],c=g[j+1][i+1],d=g[j+1][i];
  this.tri(a.p,b.p,c.p,a.n,b.n,c.n,a.uv,b.uv,c.uv);this.tri(a.p,c.p,d.p,a.n,c.n,d.n,a.uv,c.uv,d.uv)}};

/* ------------------------------------------------------------ extrusion of a 2D outline (y up, about +-1) with front / back caps and side walls */
function area(p){var a=0,n=p.length/2,i,j;for(i=0;i<n;i++){j=(i+1)%n;a+=p[2*i]*p[2*j+1]-p[2*j]*p[2*i+1]}return a/2}
function extrude(poly,dp){
 var m=new Mesh(),n=poly.length/2,i,j;
 if(area(poly)<0){var q=[];for(i=n-1;i>=0;i--)q.push(poly[2*i],poly[2*i+1]);poly=q}
 var tr=(root.earcut||(typeof earcut!=="undefined"?earcut:null))(poly,null,2),N1=[0,0,1],N2=[0,0,-1];
 function U(x,y){return [(x+1)/2,(1-y)/2]}
 for(i=0;i<tr.length;i+=3){
  var a=tr[i],b=tr[i+1],c=tr[i+2],pa=[poly[2*a],poly[2*a+1]],pb=[poly[2*b],poly[2*b+1]],pc=[poly[2*c],poly[2*c+1]];
  var cr=(pb[0]-pa[0])*(pc[1]-pa[1])-(pb[1]-pa[1])*(pc[0]-pa[0]);if(cr<0){var t=pb;pb=pc;pc=t}   /* front = counter-clockwise */
  m.tri([pa[0],pa[1],dp],[pb[0],pb[1],dp],[pc[0],pc[1],dp],N1,N1,N1,U(pa[0],pa[1]),U(pb[0],pb[1]),U(pc[0],pc[1]));
  m.tri([pa[0],pa[1],-dp],[pc[0],pc[1],-dp],[pb[0],pb[1],-dp],N2,N2,N2,[1-U(pa[0],pa[1])[0],U(pa[0],pa[1])[1]],[1-U(pc[0],pc[1])[0],U(pc[0],pc[1])[1]],[1-U(pb[0],pb[1])[0],U(pb[0],pb[1])[1]])}
 /* walls: smooth normals on gentle corners, hard edge on sharp corners */
 function en(k){var a=poly.slice(2*k,2*k+2),b=poly.slice(2*((k+1)%n),2*((k+1)%n)+2),dx=b[0]-a[0],dy=b[1]-a[1],l=Math.sqrt(dx*dx+dy*dy)||1;return [dy/l,-dx/l,0]}
 for(i=0;i<n;i++){
  j=(i+1)%n;
  var e=en(i),ep=en((i+n-1)%n),en2=en(j),ek=en((j+1)%n),
   n0=dot(e,ep)>.7?nrm(add(e,ep)):e,n1=dot(e,ek)>.7?nrm(add(e,ek)):e,
   p0=[poly[2*i],poly[2*i+1]],p1=[poly[2*j],poly[2*j+1]],u0=U(p0[0],p0[1]),u1=U(p1[0],p1[1]);
  void en2;
  m.tri([p0[0],p0[1],dp],[p1[0],p1[1],dp],[p1[0],p1[1],-dp],n0,n1,n1,u0,u1,u1);
  m.tri([p0[0],p0[1],dp],[p1[0],p1[1],-dp],[p0[0],p0[1],-dp],n0,n1,n0,u0,u1,u0)}
 return m}

/* ------------------------------------------------------------ the 12 shapes.  every builder: (opts) -> Mesh, model size about +-1, y up, +z towards the viewer */
function sideCount(o){return Math.max(3,Math.min(24,Math.round(o.n||5)))}
var B={
 cube:function(){var m=new Mesh(),s=1,
  F=[[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,1,0],[0,-1,0]];
  F.forEach(function(n){var up=n[1]?(n[1]>0?[0,0,-1]:[0,0,1]):[0,1,0],rt=cross(up,n);m.face(mul(n,s),rt,mul(up,-1),n)});
  return m},
 cyl:function(o){var m=new Mesh(),R=.72,H=1,S=56,rp=o.rp||2,i,top=[],bot=[];
  m.grid(S,1,function(u,v){var a=(u-.5)*2*PI,x=Math.sin(a),z=Math.cos(a);return {p:[R*x,H-v*2*H,R*z],n:[x,0,z],uv:[.5+(u-.5)*rp,v]}});
  for(i=0;i<S;i++){var a0=i/S*2*PI,a1=(i+1)/S*2*PI;
   var t0=[R*Math.sin(a0),H,R*Math.cos(a0)],t1=[R*Math.sin(a1),H,R*Math.cos(a1)],b0=[t0[0],-H,t0[2]],b1=[t1[0],-H,t1[2]];
   function cu(p){return [.5+p[0]/(2*R),.5+p[2]/(2*R)]}
   m.tri([0,H,0],t1,t0,[0,1,0],[0,1,0],[0,1,0],[.5,.5],cu(t1),cu(t0));
   m.tri([0,-H,0],b0,b1,[0,-1,0],[0,-1,0],[0,-1,0],[.5,.5],cu(b0),cu(b1))}
  void top;void bot;return m},
 ring:function(o){var m=new Mesh(),R=.74,r=Math.max(.12,Math.min(.6,(o.th||30)/100))*Math.min(1,1.2);R=1-r;
  var rp=o.rp||2;
  m.grid(64,28,function(u,v){var a=(u-.5)*2*PI,b=v*2*PI,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
   return {p:[(R+r*cb)*sa,r*sb,(R+r*cb)*ca],n:[cb*sa,sb,cb*ca],uv:[.5+(u-.5)*rp,v]}});
  return m},
 sph:function(o){var m=new Mesh(),rp=o.rp||2;
  m.grid(64,32,function(u,v){var a=(u-.5)*2*PI,b=(.5-v)*PI,cb=Math.cos(b),x=Math.sin(a)*cb,y=Math.sin(b),z=Math.cos(a)*cb;
   return {p:[x,y,z],n:[x,y,z],uv:[.5+(u-.5)*rp,v]}});
  return m},
 poly:function(o){var m=new Mesh(),i;
  if(Math.round(o.s||0)===1){ /* icosahedron */
   var t=(1+Math.sqrt(5))/2,V=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(function(p){return mul(nrm(p),1.02)}),
    Fc=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
   Fc.forEach(function(f){var p=[V[f[0]],V[f[1]],V[f[2]]],n=nrm(cross(sub(p[1],p[0]),sub(p[2],p[0])));if(dot(n,p[0])<0){p=[p[0],p[2],p[1]];n=mul(n,-1)}m.planar(p,n)})}
  else{ /* octahedron */
   var R=1.18,P=[[R,0,0],[-R,0,0],[0,R,0],[0,-R,0],[0,0,R],[0,0,-R]];
   [[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]].forEach(function(f){var p=[P[f[0]],P[f[1]],P[f[2]]],n=nrm(cross(sub(p[1],p[0]),sub(p[2],p[0])));if(dot(n,p[0])<0){p=[p[0],p[2],p[1]];n=mul(n,-1)}m.planar(p,n)})}
  return m},
 pyr:function(o){var m=new Mesh(),n=sideCount(o),R=1.15,i,base=[],ap=[0,.95,0],y0=-.78;
  for(i=0;i<n;i++){var a=(i/n)*2*PI+PI/n;base.push([R*Math.sin(a),y0,R*Math.cos(a)])}
  for(i=0;i<n;i++){var p=[base[i],base[(i+1)%n],ap],nn=nrm(cross(sub(p[1],p[0]),sub(p[2],p[0])));if(dot(nn,p[0])<0){p=[p[1],p[0],p[2]];nn=mul(nn,-1)}m.planar(p,nn)}
  m.planar(base.slice().reverse(),[0,-1,0]);return m},
 prism:function(o){var m=new Mesh(),n=sideCount(o),R=.8,H=Math.max(.2,Math.min(1.6,(o.d==null?100:o.d)/100*1.0)),i,top=[],bot=[];
  H=Math.max(.25,Math.min(1.4,(o.d==null?85:o.d)/100*1.1));
  for(i=0;i<n;i++){var a=(i/n)*2*PI+PI/n;top.push([R*Math.sin(a),H,R*Math.cos(a)]);bot.push([R*Math.sin(a),-H,R*Math.cos(a)])}
  for(i=0;i<n;i++){var j=(i+1)%n,c=[(top[i][0]+top[j][0])/2,0,(top[i][2]+top[j][2])/2],nn=nrm(c),
   hl=Math.sqrt(Math.pow(top[j][0]-top[i][0],2)+Math.pow(top[j][2]-top[i][2],2))/2;
   m.face(c,mul(nrm(cross([0,1,0],nn)),hl),[0,-H,0],nn)}
  m.planar(top.slice().reverse(),[0,1,0]);m.planar(bot,[0,-1,0]);return m},
 cone:function(o){var m=new Mesh(),R=.95,H=1,S=56,rp=o.rp||2,i;
  m.grid(S,1,function(u,v){var a=(u-.5)*2*PI,x=Math.sin(a),z=Math.cos(a),r=R*v,k=R/(2*H),nn=nrm([x,k,z]);return {p:[r*x,H-v*2*H,r*z],n:nn,uv:[.5+(u-.5)*rp,v]}});
  for(i=0;i<S;i++){var a0=i/S*2*PI,a1=(i+1)/S*2*PI,b0=[R*Math.sin(a0),-H,R*Math.cos(a0)],b1=[R*Math.sin(a1),-H,R*Math.cos(a1)];
   function cu(p){return [.5+p[0]/(2*R),.5+p[2]/(2*R)]}
   m.tri([0,-H,0],b0,b1,[0,-1,0],[0,-1,0],[0,-1,0],[.5,.5],cu(b0),cu(b1))}
  return m},
 star:function(o){var p=[],i,N=5,dp=Math.max(.06,(o.d==null?30:o.d)/100*.9);
  for(i=0;i<N*2;i++){var r=i%2?.44:1,a=PI/2+i*PI/N;p.push(Math.cos(a)*r*1.0,Math.sin(a)*r*1.0-.06)}
  return extrude(p,dp)},
 heart:function(o){var p=[],i,S=72,dp=Math.max(.06,(o.d==null?30:o.d)/100*.9);
  for(i=0;i<S;i++){var t=i/S*2*PI,x=16*Math.pow(Math.sin(t),3),y=13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t);p.push(x/16,(y+2.5)/14.5)}
  return extrude(p,dp)},
 grid:function(o){var p=[],i,S=96,dp=Math.max(.06,(o.d==null?30:o.d)/100*.9);
  for(i=0;i<S;i++){var th=i/S*2*PI,c=Math.cos(th),s=Math.sin(th),se=1/Math.pow(Math.pow(Math.abs(c),4)+Math.pow(Math.abs(s),4),.25),r=se*.92;
   var d=Math.atan2(s,c);
   if(Math.abs(d)<1.15){var w=Math.cos(d/1.15*PI/2),b=.5-.5*Math.cos(d/1.15*PI*3);r*=1-.2*w*b}
   p.push(c*r,s*r)}
  return extrude(p,dp)},
 exp:function(o){var m=new Mesh(),g=1.02+(o.g==null?40:o.g)/100*.9,h=.62;
  [[0,0,1],[1,0,0],[-1,0,0],[0,0,-1],[0,1,0],[0,-1,0]].forEach(function(n){var up=n[1]?(n[1]>0?[0,0,-1]:[0,0,1]):[0,1,0],rt=cross(up,n),c=mul(n,g*.78),r=mul(rt,h),d=mul(up,-h);
   m.face(c,r,d,n);m.face(sub(c,mul(n,.06)),mul(r,-1),d,mul(n,-1))});
  return m}
};

/* ------------------------------------------------------------ WebGL scene */
var VS="attribute vec3 aP;attribute vec3 aN;attribute vec2 aU;uniform mat4 M;uniform mat3 NM;uniform vec2 S;uniform float D,ZA,ZB;varying vec3 vN;varying vec3 vW;varying vec2 vU;"+
 "void main(){vec4 p=M*vec4(aP,1.0);vW=p.xyz;vN=NM*aN;vU=aU;float d=D-p.z;gl_Position=vec4(p.x/(S.x*0.5),p.y/(S.y*0.5),(ZA*d+ZB)/D,d/D);}";
var FS="#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n"+
 "varying vec3 vN;varying vec3 vW;varying vec2 vU;uniform sampler2D T;uniform vec4 R;uniform vec4 P;uniform vec3 LD;uniform vec3 CAM;\n"+
 "void main(){vec2 q=vU;if(P.w>0.5)q.x=q.x-floor(q.x);vec2 uv=R.xy+q*R.zw;vec4 t=texture2D(T,uv);if(t.a<0.004)discard;\n"+
 "vec3 N=normalize(vN);vec3 V=normalize(CAM-vW);if(dot(N,V)<0.0)N=-N;vec3 base=t.rgb/t.a;\n"+
 "float nd=max(dot(N,LD),0.0);float fd=max(dot(N,V),0.0);float lit=0.3+0.5*nd+0.34*fd;float k=mix(1.0,clamp(lit/1.04,0.32,1.18),P.x);\n"+
 "vec3 H=normalize(LD+V);float sp=pow(max(dot(N,H),0.0),46.0)*P.y*0.7;\n"+
 "vec3 col=min(base*k+vec3(sp),vec3(1.0));gl_FragColor=vec4(col*t.a,t.a);}";
var SC={cube:.68,exp:.55,prism:.78,pyr:.82,poly:.85,cyl:.9,cone:.9};
var G=null,GF=0,CACHE={},CK=[],BB=null,BX=null;

function init(){
 if(GF)return G;GF=1;
 try{
  var cs=document.createElement("canvas"),op={alpha:true,premultipliedAlpha:true,antialias:true,depth:true,stencil:false,preserveDrawingBuffer:false},
   gl=cs.getContext("webgl",op)||cs.getContext("experimental-webgl",op);
  if(!gl)return null;
  function sh(t,src){var o=gl.createShader(t);gl.shaderSource(o,src);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o}
  var pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error("link");
  gl.useProgram(pg);
  var u={};["M","NM","S","D","ZA","ZB","T","R","P","LD","CAM"].forEach(function(n){u[n]=gl.getUniformLocation(pg,n)});
  G={cv:cs,gl:gl,u:u,aP:gl.getAttribLocation(pg,"aP"),aN:gl.getAttribLocation(pg,"aN"),aU:gl.getAttribLocation(pg,"aU"),w:0,h:0,tex:gl.createTexture()};
  gl.enableVertexAttribArray(G.aP);gl.enableVertexAttribArray(G.aN);gl.enableVertexAttribArray(G.aU);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D,G.tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  cs.addEventListener("webglcontextlost",function(e){e.preventDefault();G=null;GF=0;CACHE={};CK=[]},false);
  return G}catch(x){try{console.warn("3D shapes off:",x&&x.message)}catch(e){}G=null;return null}}

/* where the layer actually sits on its surface (alpha scan of a small copy) */
function bbox(src,W,H){
 var s=Math.min(1,128/Math.max(W,H)),w=Math.max(2,Math.round(W*s)),h=Math.max(2,Math.round(H*s)),full={x0:0,y0:0,x1:W,y1:H};
 try{if(!BB){BB=document.createElement("canvas");BX=BB.getContext("2d",{willReadFrequently:true})}
  if(BB.width!==w||BB.height!==h){BB.width=w;BB.height=h}
  BX.setTransform(1,0,0,1,0,0);BX.globalAlpha=1;BX.globalCompositeOperation="source-over";BX.clearRect(0,0,w,h);BX.drawImage(src,0,0,w,h);
  var d=BX.getImageData(0,0,w,h).data,x0=w,y0=h,x1=-1,y1=-1,x,y;
  for(y=0;y<h;y++)for(x=0;x<w;x++)if(d[(y*w+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return null;
  return {x0:x0/w*W,y0:y0/h*H,x1:(x1+1)/w*W,y1:(y1+1)/h*H}}catch(z){return full}}

function meshFor(g,id,o){
 var key=id+"|"+(o.n||0)+"|"+(o.d||0)+"|"+(o.th||0)+"|"+(o.s||0)+"|"+(o.g||0)+"|"+(o.rp||0),ent=CACHE[key];
 if(ent)return ent;
 var m=B[id](o),f=new Float32Array(m.v),gl=g.gl,sc=SC[id]||1,i;
 for(i=0;i<f.length;i+=8){f[i]*=sc;f[i+1]*=sc;f[i+2]*=sc}   /* every solid is scaled so that Size 70 % sits inside the layer box, whatever the turn */
 ent=CACHE[key]={buf:gl.createBuffer(),n:f.length/8};CK.push(key);
 gl.bindBuffer(gl.ARRAY_BUFFER,ent.buf);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);
 while(CK.length>24){var old=CK.shift(),oe=CACHE[old];if(oe){gl.deleteBuffer(oe.buf);delete CACHE[old]}}
 return ent}

function rotM(rx,ry,rz){ /* R = Rz * Rx * Ry, row-major 3x3 */
 var cx=Math.cos(rx),sx=Math.sin(rx),cy=Math.cos(ry),sy=Math.sin(ry),cz=Math.cos(rz),sz=Math.sin(rz);
 var Ry=[cy,0,sy, 0,1,0, -sy,0,cy],Rx=[1,0,0, 0,cx,-sx, 0,sx,cx],Rz=[cz,-sz,0, sz,cz,0, 0,0,1];
 function mm(a,b){var o=[],i,j,k;for(i=0;i<3;i++)for(j=0;j<3;j++){var s=0;for(k=0;k<3;k++)s+=a[i*3+k]*b[k*3+j];o.push(s)}return o}
 return mm(Rz,mm(Rx,Ry))}

/* one draw: returns the GL canvas (copy it out at once) or null */
function draw(src,id,v,W,H,t){
 var g=init();if(!g)return null;var gl=g.gl;
 try{
  if(gl.isContextLost())return null;
  var bb=bbox(src,W,H);if(!bb)return false;
  var bw=Math.max(2,bb.x1-bb.x0),bh=Math.max(2,bb.y1-bb.y0),cx=(bb.x0+bb.x1)/2,cy=(bb.y0+bb.y1)/2;
  if(g.w!==W||g.h!==H){g.cv.width=W;g.cv.height=H;g.w=W;g.h=H}
  gl.viewport(0,0,W,H);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.bindTexture(gl.TEXTURE_2D,g.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  var fit=Math.round(v.m||0)===1,q=Math.min(bw,bh),sz=Math.max(.05,(v.z==null?70:v.z)/100),
   sx=(fit?bw:q)/2*sz,sy=(fit?bh:q)/2*sz,sz3=Math.min(sx,sy),
   rd=PI/180,rx=((v.x||0)+(v.sx||0)*(t||0))*rd,ry=((v.y||0)+(v.sy||0)*(t||0))*rd,rz=(v.r||0)*rd,
   R=rotM(rx,ry,rz),tx=cx-W/2+(v.px||0)/100*bw,ty=-(cy-H/2)-(v.py||0)/100*bh;
  /* model matrix (column-major): T * R * S ; y up, z towards the viewer */
  var M=new Float32Array([R[0]*sx,R[3]*sx,R[6]*sx,0, R[1]*sy,R[4]*sy,R[7]*sy,0, R[2]*sz3,R[5]*sz3,R[8]*sz3,0, tx,ty,0,1]);
  var NM=new Float32Array([R[0]/sx,R[3]/sx,R[6]/sx, R[1]/sy,R[4]/sy,R[7]/sy, R[2]/sz3,R[5]/sz3,R[8]/sz3]);
  var pe=(v.pe==null?50:v.pe)/100,D=Math.max(W*(2.6-1.8*pe),Math.max(sx,sy,sz3)*2.4+Math.hypot(tx,ty)),n0=.02*D,f0=40*D,ZA=(f0+n0)/(f0-n0),ZB=-2*f0*n0/(f0-n0);
  gl.uniform2f(g.u.S,W,H);gl.uniform1f(g.u.D,D);gl.uniform1f(g.u.ZA,ZA);gl.uniform1f(g.u.ZB,ZB);gl.uniform3f(g.u.CAM,0,0,D);gl.uniform1i(g.u.T,0);
  gl.uniformMatrix4fv(g.u.M,false,M);gl.uniformMatrix3fv(g.u.NM,false,NM);
  var lx=-.45,ly=.62,lz=.65,ll=Math.sqrt(lx*lx+ly*ly+lz*lz);gl.uniform3f(g.u.LD,lx/ll,ly/ll,lz/ll);
  var u0,uw,v0,vh;
  if(fit){u0=bb.x0/W;uw=bw/W;v0=bb.y0/H;vh=bh/H}else{u0=(cx-q/2)/W;uw=q/W;v0=(cy-q/2)/H;vh=q/H}
  gl.uniform4f(g.u.R,u0,v0,uw,vh);
  var rp=Math.max(1,Math.round(v.rp||2)),wrap=(id==="cyl"||id==="ring"||id==="sph"||id==="cone")&&rp>1?1:0;
  gl.uniform4f(g.u.P,(v.l==null?60:v.l)/100,(v.sh==null?25:v.sh)/100,0,wrap);
  var ent=meshFor(g,id,v);gl.bindBuffer(gl.ARRAY_BUFFER,ent.buf);
  gl.vertexAttribPointer(g.aP,3,gl.FLOAT,false,32,0);gl.vertexAttribPointer(g.aN,3,gl.FLOAT,false,32,12);gl.vertexAttribPointer(g.aU,2,gl.FLOAT,false,32,24);
  gl.drawArrays(gl.TRIANGLES,0,ent.n);
  return g.cv}catch(x){try{console.warn("3D shapes render:",x&&x.message)}catch(e){}return null}}

/* ------------------------------------------------------------ effect definitions */
var CAM=[
 {k:"z",t:"Size",min:10,max:250,v:70,u:"%"},
 {k:"x",t:"Rotate X",min:-180,max:180,v:-22,u:"\u00B0",mid:0},
 {k:"y",t:"Rotate Y",min:-180,max:180,v:32,u:"\u00B0",mid:0},
 {k:"r",t:"Rotate Z",min:-180,max:180,v:0,u:"\u00B0",mid:0},
 {k:"sy",t:"Auto Spin Y",min:-360,max:360,v:40,u:"\u00B0/s",mid:0},
 {k:"sx",t:"Auto Spin X",min:-360,max:360,v:0,u:"\u00B0/s",mid:0},
 {k:"px",t:"Position X",min:-100,max:100,v:0,u:"%",mid:0},
 {k:"py",t:"Position Y",min:-100,max:100,v:0,u:"%",mid:0},
 {k:"pe",t:"Perspective",min:0,max:100,v:50,u:"%"},
 {k:"l",t:"Lighting",min:0,max:100,v:60,u:"%"},
 {k:"sh",t:"Shine",min:0,max:100,v:25,u:"%"},
 {k:"m",t:"Mapping",min:0,max:1,v:0,u:"",names:["Crop","Fit Layer"]}];
var SHAPES=[
 ["grid","grid3d","Grid Extrusion",[{k:"d",t:"Depth",min:5,max:100,v:30,u:"%"}]],
 ["cube","cube3d","Cube",[]],
 ["cyl","cyl3d","Cylinder",[{k:"rp",t:"Wrap",min:1,max:4,v:2,u:"x"}]],
 ["ring","ring3d","Ring",[{k:"th",t:"Thickness",min:12,max:60,v:30,u:"%"},{k:"rp",t:"Wrap",min:1,max:4,v:2,u:"x"}]],
 ["sph","sph3d","Sphere",[{k:"rp",t:"Wrap",min:1,max:4,v:2,u:"x"}]],
 ["poly","poly3d","Polyhedron",[{k:"s",t:"Type",min:0,max:1,v:0,u:"",names:["Octahedron","Icosahedron"]}]],
 ["pyr","pyr3d","Pyramid",[{k:"n",t:"Sides",min:3,max:12,v:4,u:""}]],
 ["prism","prism3d","Polygonal Prism",[{k:"n",t:"Sides",min:3,max:12,v:4,u:""},{k:"d",t:"Height",min:25,max:130,v:85,u:"%"}]],
 ["star","star3d","Star",[{k:"d",t:"Depth",min:5,max:100,v:30,u:"%"}]],
 ["heart","heart3d","Heart",[{k:"d",t:"Depth",min:5,max:100,v:30,u:"%"}]],
 ["cone","cone3d","Cone",[{k:"rp",t:"Wrap",min:1,max:4,v:2,u:"x"}]],
 ["exp","exp3d","Exploded Cube",[{k:"g",t:"Spread",min:0,max:100,v:40,u:"%"}]]];

FX.S3=SHAPES.map(function(s){return s[1]});
SHAPES.forEach(function(s){
 var bid=s[0],id=s[1];
 var d={id:id,name:s[2],cat:"3d",p:s[3].concat(CAM).map(function(p){return JSON.parse(JSON.stringify(p))})};FX.DEF.push(d);FX.byId[id]=d;
 FN[id]=function(x,src,v,W,H,k,t){
  var c=draw(src,bid,v,W,H,t);
  if(c)x.drawImage(c,0,0);
  else if(c===null)x.drawImage(src,0,0)}});
FX.S3draw=draw;
})(window);
