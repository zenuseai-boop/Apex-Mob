/* Apex Cut mobile - 3D MODEL support for the Assets folders (.glb / .gltf / .obj / .stl).
   Pure WebGL, no libraries: parser -> flat mesh list, a small lit renderer (key + fill light, specular, simple metal reflection,
   base-colour textures, alpha), thumbnail renderer and an orbit viewer (drag = rotate, pinch = zoom, double tap = reset). */
(function(){
"use strict";
var A=window.AX||(window.AX={}),M3=A.M3={};
M3.EXT=/\.(glb|gltf|obj|stl)$/i;
M3.isModel=function(f){return !!f&&M3.EXT.test(f.name||"")};

/* ---------- tiny matrix helpers (column-major) ---------- */
function mmul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
function ident(){var o=new Float32Array(16);o[0]=o[5]=o[10]=o[15]=1;return o}
function trs(t,q,s){var x=q[0],y=q[1],z=q[2],w=q[3],o=new Float32Array(16),
 xx=x*x,yy=y*y,zz=z*z,xy=x*y,xz=x*z,yz=y*z,wx=w*x,wy=w*y,wz=w*z;
 o[0]=(1-2*(yy+zz))*s[0];o[1]=(2*(xy+wz))*s[0];o[2]=(2*(xz-wy))*s[0];
 o[4]=(2*(xy-wz))*s[1];o[5]=(1-2*(xx+zz))*s[1];o[6]=(2*(yz+wx))*s[1];
 o[8]=(2*(xz+wy))*s[2];o[9]=(2*(yz-wx))*s[2];o[10]=(1-2*(xx+yy))*s[2];
 o[12]=t[0];o[13]=t[1];o[14]=t[2];o[15]=1;return o}
function det3(m){return m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2])}
/* inverse-transpose of the upper 3x3 (for normals) */
function nmat(m){var a=m[0],b=m[4],c=m[8],d=m[1],e=m[5],f=m[9],g=m[2],h=m[6],i=m[10],
 A0=e*i-f*h,B0=f*g-d*i,C0=d*h-e*g,D=a*A0+b*B0+c*C0;if(Math.abs(D)<1e-12)return [1,0,0,0,1,0,0,0,1];D=1/D;
 return [A0*D,B0*D,C0*D,(c*h-b*i)*D,(a*i-c*g)*D,(b*g-a*h)*D,(b*f-c*e)*D,(c*d-a*f)*D,(a*e-b*d)*D]}
function persp(fov,asp,n,f){var t=1/Math.tan(fov/2),o=new Float32Array(16);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function rotXY(px,py){var cx=Math.cos(px),sx=Math.sin(px),cy=Math.cos(py),sy=Math.sin(py);
 /* R = Rx(px) * Ry(py)  (column-major 3x3) */
 return [cy,sx*sy,-cx*sy, 0,cx,sx, sy,-sx*cy,cx*cy]}

/* ---------- normals when the file has none ---------- */
function calcNormals(pos,idx){
 var n=new Float32Array(pos.length),cnt=idx?idx.length:pos.length/3,i,a,b,c;
 for(i=0;i<cnt;i+=3){a=(idx?idx[i]:i)*3;b=(idx?idx[i+1]:i+1)*3;c=(idx?idx[i+2]:i+2)*3;
  var ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],
   nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz;n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz;n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz}
 for(i=0;i<n.length;i+=3){var l=Math.hypot(n[i],n[i+1],n[i+2])||1;n[i]/=l;n[i+1]/=l;n[i+2]/=l}return n}

function finish(meshes){
 var mn=[1e30,1e30,1e30],mx=[-1e30,-1e30,-1e30],tris=0;
 meshes.forEach(function(m){var p=m.pos;for(var i=0;i<p.length;i+=3)for(var k=0;k<3;k++){if(p[i+k]<mn[k])mn[k]=p[i+k];if(p[i+k]>mx[k])mx[k]=p[i+k]}
  tris+=(m.idx?m.idx.length:m.pos.length/3)/3});
 if(!meshes.length||mn[0]>mx[0])throw new Error("empty");
 var c=[(mn[0]+mx[0])/2,(mn[1]+mx[1])/2,(mn[2]+mx[2])/2],r=0;
 meshes.forEach(function(m){var p=m.pos;for(var i=0;i<p.length;i+=3){var d=Math.hypot(p[i]-c[0],p[i+1]-c[1],p[i+2]-c[2]);if(d>r)r=d}});r=r||1;
 /* centre + scale to a unit sphere so every model frames the same way */
 meshes.forEach(function(m){var p=m.pos;for(var i=0;i<p.length;i+=3){p[i]=(p[i]-c[0])/r;p[i+1]=(p[i+1]-c[1])/r;p[i+2]=(p[i+2]-c[2])/r}
  if(!m.nor)m.nor=calcNormals(p,m.idx)});
 return {meshes:meshes,tris:Math.round(tris)}}

/* ---------- glTF / GLB ---------- */
function b64(u){var s=atob(u),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a.buffer}
function loadImg(blob){return new Promise(function(res){var im=new Image(),u=URL.createObjectURL(blob);
 im.onload=function(){URL.revokeObjectURL(u);res(im)};im.onerror=function(){URL.revokeObjectURL(u);res(null)};im.src=u})}
var CT={5120:[Int8Array,1,127],5121:[Uint8Array,1,255],5122:[Int16Array,2,32767],5123:[Uint16Array,2,65535],5125:[Uint32Array,4,0],5126:[Float32Array,4,0]},
 NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT2:4,MAT3:9,MAT4:16};
async function parseGltf(js,bin){
 var req=js.extensionsRequired||[];
 for(var q=0;q<req.length;q++)if(/draco|meshopt/i.test(req[q]))throw new Error("compressed");
 var bufs=(js.buffers||[]).map(function(b,i){
  if(b.uri){if(/^data:/.test(b.uri))return b64(b.uri.split(",")[1]);throw new Error("external")}
  return bin});
 function view(i){var v=js.bufferViews[i],b=bufs[v.buffer];if(!b)throw new Error("nobuf");return {b:b,o:v.byteOffset||0,l:v.byteLength,s:v.byteStride||0}}
 function acc(i,asF){
  var a=js.accessors[i],ct=CT[a.componentType],nc=NC[a.type],out,n=a.count,k,j;
  var T=asF?Float32Array:ct[0];out=new T(n*nc);
  if(a.bufferView!=null){var v=view(a.bufferView),dv=new DataView(v.b),off=v.o+(a.byteOffset||0),st=v.s||ct[1]*nc;
   for(k=0;k<n;k++)for(j=0;j<nc;j++){var p=off+k*st+j*ct[1],x;
    switch(a.componentType){case 5126:x=dv.getFloat32(p,true);break;case 5125:x=dv.getUint32(p,true);break;case 5123:x=dv.getUint16(p,true);break;case 5122:x=dv.getInt16(p,true);break;case 5121:x=dv.getUint8(p);break;default:x=dv.getInt8(p)}
    if(asF&&a.normalized&&ct[2])x=Math.max(-1,x/ct[2]);out[k*nc+j]=x}}
  return out}
 /* images + textures */
 var imgs=await Promise.all((js.images||[]).map(async function(im){
  try{var blob;if(im.bufferView!=null){var v=view(im.bufferView);blob=new Blob([new Uint8Array(v.b,v.o,v.l)],{type:im.mimeType||"image/png"})}
   else if(im.uri&&/^data:/.test(im.uri)){var ty=(im.uri.match(/^data:([^;,]+)/)||[])[1]||"image/png";blob=new Blob([b64(im.uri.split(",")[1])],{type:ty})}
   else return null;return await loadImg(blob)}catch(e){return null}}));
 var mats=(js.materials||[]).map(function(m){
  var p=m.pbrMetallicRoughness||{},bt=p.baseColorTexture,tex=null;
  if(bt&&js.textures&&js.textures[bt.index]&&js.textures[bt.index].source!=null)tex=imgs[js.textures[bt.index].source]||null;
  var e=m.emissiveFactor||[0,0,0];
  return {c:p.baseColorFactor||[1,1,1,1],tex:tex,met:p.metallicFactor==null?1:p.metallicFactor,rough:p.roughnessFactor==null?1:p.roughnessFactor,
   em:e,mode:m.alphaMode||"OPAQUE",cut:m.alphaCutoff==null?.5:m.alphaCutoff}});
 var defMat={c:[.78,.8,.84,1],tex:null,met:0,rough:.6,em:[0,0,0],mode:"OPAQUE",cut:.5};
 var out=[];
 function mesh(mi,W){
  var me=js.meshes[mi];(me.primitives||[]).forEach(function(pr){
   var mode=pr.mode==null?4:pr.mode;if(mode<4||!pr.attributes||pr.attributes.POSITION==null)return;
   var pos=acc(pr.attributes.POSITION,true),nor=pr.attributes.NORMAL!=null?acc(pr.attributes.NORMAL,true):null,
    uv=pr.attributes.TEXCOORD_0!=null?acc(pr.attributes.TEXCOORD_0,true):null,idx=null,i;
   if(pr.indices!=null){var ia=acc(pr.indices,false);idx=new Uint32Array(ia.length);for(i=0;i<ia.length;i++)idx[i]=ia[i]}
   if(mode!==4){ /* strip / fan -> triangle list */
    var n=idx?idx.length:pos.length/3,t=[];
    for(i=2;i<n;i++){var a=idx?idx[i-2]:i-2,b=idx?idx[i-1]:i-1,c=idx?idx[i]:i;
     if(mode===5){if(i%2)t.push(b,a,c);else t.push(a,b,c)}else t.push(idx?idx[0]:0,b,c)}
    idx=new Uint32Array(t)}
   /* node transform baked into the vertices */
   var vc=pos.length/3,np=new Float32Array(pos.length),nn=nor?new Float32Array(nor.length):null,N=nmat(W);
   for(i=0;i<vc;i++){var x=pos[i*3],y=pos[i*3+1],z=pos[i*3+2];
    np[i*3]=W[0]*x+W[4]*y+W[8]*z+W[12];np[i*3+1]=W[1]*x+W[5]*y+W[9]*z+W[13];np[i*3+2]=W[2]*x+W[6]*y+W[10]*z+W[14];
    if(nn){var a0=nor[i*3],b0=nor[i*3+1],c0=nor[i*3+2],nx=N[0]*a0+N[3]*b0+N[6]*c0,ny=N[1]*a0+N[4]*b0+N[7]*c0,nz=N[2]*a0+N[5]*b0+N[8]*c0,l=Math.hypot(nx,ny,nz)||1;
     nn[i*3]=nx/l;nn[i*3+1]=ny/l;nn[i*3+2]=nz/l}}
   if(det3(W)<0&&idx){for(i=0;i+2<idx.length;i+=3){var tmp=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=tmp}}
   else if(det3(W)<0&&!idx){idx=new Uint32Array(vc);for(i=0;i<vc;i++)idx[i]=i;for(i=0;i+2<idx.length;i+=3){var t2=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t2}}
   out.push({pos:np,nor:nn,uv:uv,idx:idx,mat:pr.material!=null&&mats[pr.material]?mats[pr.material]:defMat})})}
 function walk(ni,P,depth){
  if(depth>64)return;var nd=js.nodes[ni];if(!nd)return;
  var L=nd.matrix?new Float32Array(nd.matrix):trs(nd.translation||[0,0,0],nd.rotation||[0,0,0,1],nd.scale||[1,1,1]),W=mmul(P,L);
  if(nd.mesh!=null&&js.meshes&&js.meshes[nd.mesh])mesh(nd.mesh,W);
  (nd.children||[]).forEach(function(c){walk(c,W,depth+1)})}
 var sc=js.scenes&&js.scenes[js.scene||0];
 if(js.nodes&&(sc&&sc.nodes||js.nodes.length)){var roots=sc&&sc.nodes?sc.nodes:js.nodes.map(function(_,i){return i}),I=ident();
  if(!sc||!sc.nodes){var ch={};js.nodes.forEach(function(n){(n.children||[]).forEach(function(c){ch[c]=1})});roots=roots.filter(function(i){return !ch[i]})}
  roots.forEach(function(r){walk(r,I,0)})}
 else if(js.meshes)js.meshes.forEach(function(_,i){mesh(i,ident())});
 return finish(out)}
function parseGlb(buf){
 var dv=new DataView(buf);if(dv.getUint32(0,true)!==0x46546C67)throw new Error("bad glb");
 var len=Math.min(dv.getUint32(8,true),buf.byteLength),p=12,js=null,bin=null;
 while(p+8<=len){var cl=dv.getUint32(p,true),ct=dv.getUint32(p+4,true);p+=8;
  if(ct===0x4E4F534A)js=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,p,cl)));
  else if(ct===0x004E4942&&!bin)bin=buf.slice(p,p+cl);p+=cl+((4-cl%4)%4)}
 if(!js)throw new Error("no json");return parseGltf(js,bin)}

/* ---------- OBJ ---------- */
function parseObj(buf){
 var tx=new TextDecoder().decode(new Uint8Array(buf)).split(/\r?\n/),V=[],VN=[],VT=[],pos=[],nor=[],uv=[],hasN=false,hasT=false;
 function vert(tok){var p=tok.split("/"),vi=parseInt(p[0],10),ti=p[1]?parseInt(p[1],10):0,ni=p[2]?parseInt(p[2],10):0;
  vi=vi<0?V.length/3+vi:vi-1;var o=vi*3;pos.push(V[o],V[o+1],V[o+2]);
  if(ni){ni=ni<0?VN.length/3+ni:ni-1;nor.push(VN[ni*3],VN[ni*3+1],VN[ni*3+2]);hasN=true}else nor.push(0,0,0);
  if(ti){ti=ti<0?VT.length/2+ti:ti-1;uv.push(VT[ti*2],VT[ti*2+1]);hasT=true}else uv.push(0,0)}
 for(var i=0;i<tx.length;i++){var s=tx[i];if(!s||s[0]==="#")continue;var t=s.trim().split(/\s+/),k=t[0];
  if(k==="v")V.push(+t[1],+t[2],+t[3]);else if(k==="vn")VN.push(+t[1],+t[2],+t[3]);else if(k==="vt")VT.push(+t[1],1-(+t[2]||0));
  else if(k==="f"){for(var j=2;j<t.length-1;j++){vert(t[1]);vert(t[j]);vert(t[j+1])}}}
 if(!pos.length)throw new Error("empty");
 var P=new Float32Array(pos),N=hasN?new Float32Array(nor):null;
 return finish([{pos:P,nor:N,uv:hasT?new Float32Array(uv):null,idx:null,mat:{c:[.78,.8,.84,1],tex:null,met:0,rough:.55,em:[0,0,0],mode:"OPAQUE",cut:.5}}])}

/* ---------- STL (binary + ascii) ---------- */
function parseStl(buf){
 var dv=new DataView(buf),n=buf.byteLength>=84?dv.getUint32(80,true):0,pos;
 if(buf.byteLength>=84&&84+n*50===buf.byteLength){pos=new Float32Array(n*9);
  for(var i=0;i<n;i++){var o=84+i*50+12;for(var k=0;k<9;k++)pos[i*9+k]=dv.getFloat32(o+k*4,true)}}
 else{var tx=new TextDecoder().decode(new Uint8Array(buf)),re=/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g,m,a=[];
  while((m=re.exec(tx)))a.push(+m[1],+m[2],+m[3]);pos=new Float32Array(a)}
 if(pos.length<9)throw new Error("empty");
 return finish([{pos:pos,nor:null,uv:null,idx:null,mat:{c:[.78,.8,.84,1],tex:null,met:.1,rough:.5,em:[0,0,0],mode:"OPAQUE",cut:.5}}])}

/* name + bytes -> model */
M3.parse=async function(name,buf){
 var n=String(name||"").toLowerCase();
 if(/\.glb$/.test(n))return parseGlb(buf);
 if(/\.gltf$/.test(n))return parseGltf(JSON.parse(new TextDecoder().decode(new Uint8Array(buf))),null);
 if(/\.obj$/.test(n))return parseObj(buf);
 if(/\.stl$/.test(n))return parseStl(buf);
 throw new Error("type")};

/* ---------- renderer ---------- */
var VS="attribute vec3 aP;attribute vec3 aN;attribute vec2 aT;uniform mat4 uProj;uniform mat3 uR;uniform float uD;varying vec3 vN;varying vec3 vP;varying vec2 vT;\n"+
 "void main(){vec3 p=uR*aP;vP=p+vec3(0.,0.,-uD);vN=uR*aN;vT=aT;gl_Position=uProj*vec4(vP,1.);}",
 FS="precision mediump float;varying vec3 vN;varying vec3 vP;varying vec2 vT;uniform vec4 uC;uniform sampler2D uTex;uniform float uHas,uMet,uRough,uCut,uOp;uniform vec3 uEm;\n"+
 "void main(){vec4 b=uC;if(uHas>.5){vec4 t=texture2D(uTex,vT);b.rgb*=pow(t.rgb,vec3(2.2));b.a*=t.a;}\n"+
 "if(uCut>0.&&b.a<uCut)discard;vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(-vP);\n"+
 "vec3 l1=normalize(vec3(-.45,.75,.55));vec3 l2=normalize(vec3(.75,.05,.45));float d1=max(dot(n,l1),0.),d2=max(dot(n,l2),0.)*.35;\n"+
 "vec3 amb=mix(vec3(.10,.09,.11),vec3(.34,.38,.46),n.y*.5+.5);vec3 h=normalize(l1+v);\n"+
 "float sp=pow(max(dot(n,h),0.),mix(10.,110.,1.-uRough))*(1.-uRough*.8)*.7;vec3 diff=b.rgb*(1.-uMet*.85);\n"+
 "vec3 col=diff*(amb+vec3(1.,.97,.92)*d1*1.15+vec3(.5,.6,1.)*d2);\n"+
 "vec3 r=reflect(-v,n);vec3 env=mix(vec3(.05,.05,.07),vec3(.85,.9,1.),smoothstep(-.2,.9,r.y*.5+.5))+vec3(.9)*pow(max(dot(r,l1),0.),24.);\n"+
 "col+=mix(vec3(sp),b.rgb*env*1.15,uMet);col+=uEm;col=pow(col,vec3(1./2.2));float a=mix(b.a,1.,uOp);gl_FragColor=vec4(col*a,a);}";
function sh(g,ty,src){var s=g.createShader(ty);g.shaderSource(s,src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw new Error("shader: "+g.getShaderInfoLog(s));return s}
function pot(img){
 var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height;
 function np2(n){var p=1;while(p<n)p<<=1;return p}
 var W=Math.min(1024,np2(w)),H=Math.min(1024,np2(h));
 var c=document.createElement("canvas");c.width=W;c.height=H;c.getContext("2d").drawImage(img,0,0,W,H);return c}

M3.renderer=function(canvas,model){
 var g=canvas.getContext("webgl2",{antialias:true,alpha:true,premultipliedAlpha:true})||canvas.getContext("webgl",{antialias:true,alpha:true,premultipliedAlpha:true});
 if(!g)throw new Error("webgl");
 var is2=typeof WebGL2RenderingContext!=="undefined"&&g instanceof WebGL2RenderingContext;
 if(!is2&&!g.getExtension("OES_element_index_uint")){/* very old GPU: 16-bit indices only */}
 var pr=g.createProgram();g.attachShader(pr,sh(g,g.VERTEX_SHADER,VS));g.attachShader(pr,sh(g,g.FRAGMENT_SHADER,FS));g.linkProgram(pr);
 if(!g.getProgramParameter(pr,g.LINK_STATUS))throw new Error("link");g.useProgram(pr);
 var L={aP:g.getAttribLocation(pr,"aP"),aN:g.getAttribLocation(pr,"aN"),aT:g.getAttribLocation(pr,"aT")},U={};
 ["uProj","uR","uD","uC","uTex","uHas","uMet","uRough","uCut","uOp","uEm"].forEach(function(n){U[n]=g.getUniformLocation(pr,n)});
 var TX=[],items=[];
 function buf(arr,tg){var b=g.createBuffer();g.bindBuffer(tg,b);g.bufferData(tg,arr,g.STATIC_DRAW);return b}
 var wide=is2||!!g.getExtension("OES_element_index_uint");
 model.meshes.forEach(function(m){
  var it={vp:buf(m.pos,g.ARRAY_BUFFER),vn:buf(m.nor,g.ARRAY_BUFFER),vt:m.uv?buf(m.uv,g.ARRAY_BUFFER):null,mat:m.mat,tex:null};
  var vc=m.pos.length/3;
  if(m.idx){var big=vc>65535;
   if(big&&!wide){return} /* can't draw this part on this GPU */
   it.ib=buf(big?m.idx:new Uint16Array(m.idx),g.ELEMENT_ARRAY_BUFFER);it.n=m.idx.length;it.ty=big?g.UNSIGNED_INT:g.UNSIGNED_SHORT}
  else{it.n=vc;it.ty=0}
  if(m.mat.tex){var t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);
   try{g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,pot(m.mat.tex));g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.REPEAT);it.tex=t;TX.push(t)}catch(e){}}
  items.push(it)});
 items.sort(function(a,b){return (a.mat.mode==="BLEND"?1:0)-(b.mat.mode==="BLEND"?1:0)});
 function draw(yaw,pitch,dist){
  var w=canvas.width,h=canvas.height;g.viewport(0,0,w,h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  g.enable(g.DEPTH_TEST);g.disable(g.CULL_FACE);g.useProgram(pr);
  var as=w/Math.max(1,h),fv=40*Math.PI/180;if(as<1)fv=2*Math.atan(Math.tan(fv/2)/as); /* portrait: keep the whole model in view */
  g.uniformMatrix4fv(U.uProj,false,persp(fv,as,.05,50));g.uniformMatrix3fv(U.uR,false,rotXY(pitch,yaw));g.uniform1f(U.uD,dist);
  items.forEach(function(it){var m=it.mat,bl=m.mode==="BLEND";
   if(bl){g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE_MINUS_SRC_ALPHA);g.depthMask(false)}else{g.disable(g.BLEND);g.depthMask(true)}
   g.uniform4f(U.uC,m.c[0],m.c[1],m.c[2],m.c[3]);g.uniform1f(U.uMet,m.met);g.uniform1f(U.uRough,m.rough);g.uniform3f(U.uEm,m.em[0],m.em[1],m.em[2]);
   g.uniform1f(U.uCut,m.mode==="MASK"?m.cut:0);g.uniform1f(U.uOp,m.mode==="OPAQUE"?1:0);
   if(it.tex){g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,it.tex);g.uniform1i(U.uTex,0);g.uniform1f(U.uHas,1)}else g.uniform1f(U.uHas,0);
   g.bindBuffer(g.ARRAY_BUFFER,it.vp);g.enableVertexAttribArray(L.aP);g.vertexAttribPointer(L.aP,3,g.FLOAT,false,0,0);
   g.bindBuffer(g.ARRAY_BUFFER,it.vn);g.enableVertexAttribArray(L.aN);g.vertexAttribPointer(L.aN,3,g.FLOAT,false,0,0);
   if(it.vt){g.bindBuffer(g.ARRAY_BUFFER,it.vt);g.enableVertexAttribArray(L.aT);g.vertexAttribPointer(L.aT,2,g.FLOAT,false,0,0)}
   else{g.disableVertexAttribArray(L.aT);g.vertexAttrib2f(L.aT,0,0)}
   if(it.ty){g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,it.ib);g.drawElements(g.TRIANGLES,it.n,it.ty,0)}else g.drawArrays(g.TRIANGLES,0,it.n);
   if(bl){g.depthMask(true);g.disable(g.BLEND)}})}
 function dispose(){try{items.forEach(function(it){g.deleteBuffer(it.vp);g.deleteBuffer(it.vn);if(it.vt)g.deleteBuffer(it.vt);if(it.ib)g.deleteBuffer(it.ib)});TX.forEach(function(t){g.deleteTexture(t)});
  var e=g.getExtension("WEBGL_lose_context");if(e)e.loseContext()}catch(x){}}
 return {draw:draw,dispose:dispose}};

/* thumbnail for the asset tile (square JPEG data URL) */
M3.thumb=function(model,size){
 size=size||240;var cv=document.createElement("canvas");cv.width=cv.height=size;var r=null;
 try{r=M3.renderer(cv,model);r.draw(-.62,.32,3.1);
  var o=document.createElement("canvas");o.width=o.height=size;var x=o.getContext("2d"),gr=x.createLinearGradient(0,0,0,size);
  gr.addColorStop(0,"#2a3552");gr.addColorStop(1,"#10162a");x.fillStyle=gr;x.fillRect(0,0,size,size);x.drawImage(cv,0,0);
  return o.toDataURL("image/jpeg",.82)}catch(e){return null}finally{if(r)r.dispose()}};

/* ---------- orbit viewer inside a container ---------- */
M3.viewer=function(box,model){
 var cv=document.createElement("canvas");cv.className="m3-cv";box.appendChild(cv);
 var rd=M3.renderer(cv,model),yaw=-.62,pitch=.32,dist=3.1,spin=true,dead=false,raf=0,last=performance.now(),D0=3.1,pts={},pd=0,moved=false,lastTap=0;
 function size(){var r=box.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1),w=Math.max(2,Math.round(r.width*d)),h=Math.max(2,Math.round(r.height*d));if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}}
 function frame(t){if(dead)return;var dt=Math.min(.05,(t-last)/1000);last=t;if(spin)yaw+=dt*.6;size();rd.draw(yaw,pitch,dist);raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame);
 function cnt(){return Object.keys(pts).length}
 function dd(){var k=Object.keys(pts);return Math.hypot(pts[k[0]].x-pts[k[1]].x,pts[k[0]].y-pts[k[1]].y)}
 cv.addEventListener("pointerdown",function(e){e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(x){}pts[e.pointerId]={x:e.clientX,y:e.clientY};moved=false;if(cnt()===2)pd=dd();if(api.onTouch)api.onTouch()});
 cv.addEventListener("pointermove",function(e){var p=pts[e.pointerId];if(!p)return;var dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
  if(Math.abs(dx)+Math.abs(dy)>1)moved=true;
  if(cnt()>=2){var nd=dd();if(pd>0)dist=Math.max(1.6,Math.min(8,dist*pd/nd));pd=nd}
  else{yaw+=dx*.012;pitch=Math.max(-1.45,Math.min(1.45,pitch+dy*.012))}});
 function up(e){var had=pts[e.pointerId];delete pts[e.pointerId];pd=0;
  if(had&&!moved&&cnt()===0){var n=performance.now();if(n-lastTap<320){yaw=-.62;pitch=.32;dist=D0;lastTap=0}else lastTap=n}}
 cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
 cv.addEventListener("wheel",function(e){e.preventDefault();dist=Math.max(1.6,Math.min(8,dist*(e.deltaY>0?1.1:.9)))},{passive:false});
 var api={spin:function(on){if(on==null)on=!spin;spin=!!on;return spin},reset:function(){yaw=-.62;pitch=.32;dist=D0},
  dispose:function(){dead=true;cancelAnimationFrame(raf);rd.dispose();if(cv.parentNode)cv.parentNode.removeChild(cv)},onTouch:null};
 return api};
})();
