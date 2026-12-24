/* Apex - fan (radial) tool tab
   The tool buttons in #toolPill are drawn as wedges of a ring around the blue switch (#btnAdd).
   - the ring opens towards the side that has room (it turns away from the screen edges while the switch is dragged)
   - "Object" wedge opens a second outer fan: Null / Adjustment layer / Camera / Empty group
   Everything else (buildPanel in extras.js, click handling on #toolPill) keeps working on the same buttons. */
(function(){
"use strict";
var A=window.AX,$=function(s){return document.querySelector(s)};
var tools=$("#tools"),pill=$("#toolPill"),fab=$("#btnAdd"),ed=$("#editor")||document.body;
if(!A||!tools||!pill||!fab)return;

var D=Math.PI/180,SVGNS="http://www.w3.org/2000/svg";
/* sizes in rem (1rem = 1% of the editor width) */
var C={r1:7.9,r2:15.9,cr:1.6,gap:1.15,step:39.1,      /* main ring */
       r3:16.8,r4:23.4,scr:1.5,sstep:29,               /* outer ring (Object) */
       isz:3.9};
var st={g:null,key:"",sub:false,subV:false};
/* user config: size of the switch + fan (60..160 %) and a fixed direction (auto = turns away from the screen edges) */
var CK="apexcut.fan.v1",CFG={sc:1,dir:"auto"};
try{var cj=JSON.parse(localStorage.getItem(CK)||"null");if(cj){if(+cj.sc>0)CFG.sc=Math.max(.6,Math.min(1.6,+cj.sc));if(typeof cj.dir==="string")CFG.dir=cj.dir}}catch(e){}
/* direction the fan opens towards -> angle of the gap (the gap faces the opposite side) */
var DIRG={u:270,ur:225,r:180,dr:135,d:90,dl:45,l:0,ul:315};
tools.style.setProperty("--fsc",CFG.sc);

/* ---- outer fan (Object) ---- */
var SUBS=[["nul","i-null","Null"],["adj","i-adjl","Adjustment layer"],["cam","i-camera","Camera"],["grp","i-group","Empty group"]];
var sub=document.createElement("div");sub.id="toolSub";sub.setAttribute("aria-hidden","true");
sub.innerHTML=SUBS.map(function(s){return '<button type="button" class="fanb" data-s="'+s[0]+'" aria-label="'+s[2]+'"><svg><use href="#'+s[1]+'"/></svg></button>'}).join("");
tools.appendChild(sub);
/* second outer fan on the Vector wedge (hold it): Pen / Convert Vertex / Mask Feather */
var SUBV=[["pen","i-pen","Pen Tool"],["conv","i-penconv","Convert Vertex Tool"],["feather","i-penfeather","Mask Feather Tool"]];
var subV=document.createElement("div");subV.id="toolSubV";subV.setAttribute("aria-hidden","true");
subV.innerHTML=SUBV.map(function(s){return '<button type="button" class="fanb" data-t="'+s[0]+'" aria-label="'+s[2]+'"><svg><use href="#'+s[1]+'"/></svg></button>'}).join("");
tools.appendChild(subV);

function rem(){var p=window.__apexRemProbe;if(!p||!p.isConnected){p=window.__apexRemProbe=document.createElement("div");p.style.cssText="position:absolute;left:-9999px;top:0;width:100rem;height:0;visibility:hidden;pointer-events:none";(document.body||document.documentElement).appendChild(p)}var w=p.getBoundingClientRect().width/100;return w>0?w:4}

/* ---- wedge geometry (all values px, origin = centre of the switch, y down in the result) ----
   a ring sector between radii rI..rO around angle th (deg, counter-clockwise), half-width h (deg),
   with parallel gaps of gp between neighbours and corners rounded by cr */
function wedge(rI,rO,cr,gp,th,h,u){
 rI*=u;rO*=u;cr*=u;gp*=u;
 var d=gp/2+cr,ro=rO-cr,ri=rI+cr,t0=th*D,hh=h*D;
 function side(phi,sg){
  var ux=Math.cos(phi),uy=Math.sin(phi),lx=-Math.sin(phi)*sg,ly=Math.cos(phi)*sg;   /* (lx,ly) = normal pointing into the wedge */
  function P(R){var t=Math.sqrt(R*R-d*d);return{c:[t*ux+d*lx,t*uy+d*ly],t:[t*ux+gp/2*lx,t*uy+gp/2*ly]}}
  return{o:P(ro),i:P(ri)}}
 var S=side(t0-hh,1),E=side(t0+hh,-1),k1=rO/ro,k2=rI/ri;
 var pOS=[S.o.c[0]*k1,S.o.c[1]*k1],pOE=[E.o.c[0]*k1,E.o.c[1]*k1],pIE=[E.i.c[0]*k2,E.i.c[1]*k2],pIS=[S.i.c[0]*k2,S.i.c[1]*k2];
 /* bounding box of the sector */
 var x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
 for(var k=0;k<=14;k++){var a=t0-hh+2*hh*k/14;[rI,rO].forEach(function(R){var x=R*Math.cos(a),y=-R*Math.sin(a);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y})}
 x0=Math.floor(x0)-1;y0=Math.floor(y0)-1;x1=Math.ceil(x1)+1;y1=Math.ceil(y1)+1;
 function f(p){return(p[0]-x0).toFixed(1)+" "+(-p[1]-y0).toFixed(1)}
 var dd="M"+f(pOS)+"A"+rO.toFixed(1)+" "+rO.toFixed(1)+" 0 0 0 "+f(pOE)+
  "A"+cr.toFixed(1)+" "+cr.toFixed(1)+" 0 0 0 "+f(E.o.t)+"L"+f(E.i.t)+
  "A"+cr.toFixed(1)+" "+cr.toFixed(1)+" 0 0 0 "+f(pIE)+
  "A"+rI.toFixed(1)+" "+rI.toFixed(1)+" 0 0 1 "+f(pIS)+
  "A"+cr.toFixed(1)+" "+cr.toFixed(1)+" 0 0 0 "+f(S.i.t)+"L"+f(S.o.t)+
  "A"+cr.toFixed(1)+" "+cr.toFixed(1)+" 0 0 0 "+f(pOS)+"Z";
 var rm=(rI+rO)/2;
 return{d:dd,bx:x0,by:y0,bw:x1-x0,bh:y1-y0,ix:rm*Math.cos(t0),iy:-rm*Math.sin(t0)}}

function apply(b,w,i,n,dd,u){
 var s=b.style;
 s.left=w.bx+"px";s.top=w.by+"px";s.width=w.bw+"px";s.height=w.bh+"px";
 var p="path('"+w.d+"')";s.clipPath=p;s.webkitClipPath=p;
 s.transformOrigin=(-w.bx)+"px "+(-w.by)+"px";
 s.setProperty("--d",dd.toFixed(2)+"deg");s.setProperty("--i",i);s.setProperty("--n",n);
 b.classList.add("fanb");
 var fw=b.querySelector(":scope>svg.fw");
 if(!fw){fw=document.createElementNS(SVGNS,"svg");fw.setAttribute("class","fw");fw.appendChild(document.createElementNS(SVGNS,"path"));b.insertBefore(fw,b.firstChild)}
 fw.setAttribute("viewBox","0 0 "+w.bw+" "+w.bh);fw.firstChild.setAttribute("d",w.d);
 var ic=b.querySelector(":scope>svg:not(.fw)");
 if(ic){var is=C.isz*u;ic.style.width=ic.style.height=is+"px";ic.style.left=(w.ix-w.bx-is/2)+"px";ic.style.top=(w.iy-w.by-is/2)+"px"}}

/* ---- which way should the ring open? (gap faces the side without room) ---- */
/* editor-local coordinates (offsetLeft/Top are not affected by the slide-in transform of the editor) */
function frame(cx,cy){
 var par=tools.offsetParent;
 if(par&&par.clientWidth)return{b:{l:0,t:0,r:par.clientWidth,b:par.clientHeight},ax:tools.offsetLeft+cx,ay:tools.offsetTop+cy};
 var r=ed.getBoundingClientRect(),tr=tools.getBoundingClientRect();
 return{b:{l:0,t:0,r:r.width,b:r.height},ax:tr.left-r.left+cx,ay:tr.top-r.top+cy}}
function cost(g,N,step,oi,u,b,ax,ay,vi){
 var c=0,base=g+180-(N-1)*step/2;
 function chk(r,th){var x=ax+r*Math.cos(th*D),y=ay-r*Math.sin(th*D);c+=Math.max(0,b.l-x)+Math.max(0,x-b.r)+Math.max(0,b.t-y)+Math.max(0,y-b.b)}
 var i,j,k;
 for(i=0;i<N;i++){var th=base+i*step;for(k=-1;k<=1;k++)chk(C.r2*u,th+k*step*.5)}
 if(oi>=0){var tp=base+oi*step;for(j=0;j<SUBS.length;j++){var ts=tp+(j-(SUBS.length-1)/2)*C.sstep;for(k=-1;k<=1;k++)chk(C.r4*u,ts+k*C.sstep*.5)}}
 if(vi>=0){var tq=base+vi*step;for(j=0;j<SUBV.length;j++){var tz=tq+(j-(SUBV.length-1)/2)*C.sstep;for(k=-1;k<=1;k++)chk(C.r4*u,tz+k*C.sstep*.5)}}
 return c}
function angd(a,b){var d=Math.abs(((a-b)%360+540)%360-180);return d}

function place(){
 var u=rem()*CFG.sc;if(!u||!fab.offsetWidth)return;
 tools.style.setProperty("--fsc",CFG.sc);
 var cx=fab.offsetLeft+fab.offsetWidth/2,cy=fab.offsetTop+fab.offsetHeight/2;
 tools.style.setProperty("--fcx",cx+"px");tools.style.setProperty("--fcy",cy+"px");
 var kids=pill.children,N=kids.length;if(!N)return;
 var oi=-1,vi=-1,i;for(i=0;i<N;i++){if(kids[i].dataset&&kids[i].dataset.a==="obj")oi=i;if(kids[i].dataset&&kids[i].dataset.a==="vec")vi=i}
 var step=Math.min(C.step,300/N);
 var fr=frame(cx,cy),ax=fr.ax,ay=fr.ay,b=fr.b;
 var mx=(b.l+b.r)/2,my=(b.t+b.b)/2,away=(Math.hypot(ax-mx,ay-my)<6*u)?315:Math.atan2(-(ay-my),ax-mx)/D;
 var best=0,bs=1e12;
 if(DIRG[CFG.dir]!=null)best=DIRG[CFG.dir];else for(var g=0;g<360;g+=15){
  var sc=cost(g,N,step,oi,u,b,ax,ay,vi)+angd(g,away)*.004*u;
  if(st.g===g)sc-=1.5*u;
  if(sc<bs){bs=sc;best=g}}
 var key=[N,best,oi,vi,u.toFixed(2),step.toFixed(2)].join("|");
 if(key===st.key)return;
 st.key=key;st.g=best;
 var base=best+180-(N-1)*step/2,h=step/2;
 for(i=0;i<N;i++){var th=base+i*step;apply(kids[i],wedge(C.r1,C.r2,C.cr,C.gap,th,h,u),i,N,th-base,u)}
 /* outer fan sits on the Object wedge */
 var sb=sub.children,SN=sb.length;
 if(oi>=0){var tp=base+oi*step,s0=tp-(SN-1)*C.sstep/2;
  for(i=0;i<SN;i++){var ts=s0+i*C.sstep;apply(sb[i],wedge(C.r3,C.r4,C.scr,C.gap,ts,C.sstep/2,u),i,SN,ts-s0,u)}}
 else closeSub();
 var vb=subV.children,VN=vb.length;
 if(vi>=0){var tv=base+vi*step,v0=tv-(VN-1)*C.sstep/2;
  for(i=0;i<VN;i++){var tw=v0+i*C.sstep;apply(vb[i],wedge(C.r3,C.r4,C.scr,C.gap,tw,C.sstep/2,u),i,VN,tw-v0,u)}}
 else closeSubV()}

/* ---- Object fan open / close ---- */
function setSub(o){if(o)closeSubV();st.sub=!!o;tools.classList.toggle("subon",st.sub);sub.setAttribute("aria-hidden",st.sub?"false":"true")}
function closeSub(){if(st.sub)setSub(false)}
function setSubV(o){st.subV=!!o;tools.classList.toggle("subvon",st.subV);subV.setAttribute("aria-hidden",st.subV?"false":"true")}
function closeSubV(){if(st.subV){setSubV(false);hiV(null)}}
function hiV(t){[].forEach.call(subV.children,function(b){b.classList.toggle("hi",b.dataset.t===t)})}
function openSubV(cur){
 var has=false,k=pill.children;for(var i=0;i<k.length;i++)if(k[i].dataset&&k[i].dataset.a==="vec")has=true;
 if(!has||!tools.classList.contains("open")||tools.classList.contains("mv"))return false;
 closeSub();st.key="";place();
 [].forEach.call(subV.children,function(b){b.classList.toggle("on",b.dataset.t===cur)});hiV(null);setSubV(true);return true}
function toggleSub(){
 var has=false,k=pill.children;for(var i=0;i<k.length;i++)if(k[i].dataset&&k[i].dataset.a==="obj")has=true;
 if(!has){setSub(false);return}
 setSub(!st.sub)}

sub.addEventListener("click",function(e){
 var b=e.target.closest("button");if(!b)return;var a=b.dataset.s,E=A.E;if(!E)return;
 if(a==="nul"||a==="adj"){E.addLayer({k:a},true);A.toast&&A.toast((a==="nul"?"Null":"Adjustment layer")+" added")}
 else if(a==="cam"){if(A.CAM)A.CAM.add()}
 else if(a==="grp"){if(E.addEmptyGroup){E.addEmptyGroup();A.toast&&A.toast("Empty group added")}}
 closeSub()});
subV.addEventListener("click",function(e){
 var b=e.target.closest("button");if(!b)return;var t=b.dataset.t;closeSubV();
 document.dispatchEvent(new CustomEvent("apex:vecpick",{detail:t}))});
document.addEventListener("pointerdown",function(e){
 if(!st.subV)return;var t=e.target;
 if(t&&t.closest&&(t.closest("#toolSubV")||t.closest('#toolPill [data-a="vec"]')))return;
 closeSubV()},true);
document.addEventListener("pointerdown",function(e){
 if(!st.sub)return;var t=e.target;
 if(t&&t.closest&&(t.closest("#toolSub")||t.closest('#toolPill [data-a="obj"]')))return;
 closeSub()},true);

/* tool tab closed / a panel took over: fold the outer fan too */
if(window.MutationObserver){
 new MutationObserver(function(){if(!tools.classList.contains("open")||tools.classList.contains("mv")){closeSub();closeSubV()}else place()}).observe(tools,{attributes:true,attributeFilter:["class"]});
 /* buildPanel() rewrites the buttons: shape them again before the next paint */
 new MutationObserver(function(recs){
  var oldB=[],newB=[];
  recs.forEach(function(r){
   [].forEach.call(r.removedNodes,function(n){if(n.nodeType===1&&n.classList.contains("fanb"))oldB.push(n)});
   [].forEach.call(r.addedNodes,function(n){if(n.nodeType===1)newB.push(n)})});
  /* new buttons have no .fanb yet: without this they are painted "open" for a moment and then fade into the closed state (the flash on select / deselect) */
  newB.forEach(function(b){b.style.transition="none"});
  st.key="";place();swap(oldB,newB);
  void pill.offsetWidth;
  requestAnimationFrame(function(){newB.forEach(function(b){b.style.transition=""})})}).observe(pill,{childList:true})}

/* ---- selection changed -> the wedges are rebuilt: old ones fold away, new ones sweep open (instead of switching instantly) ---- */
var ghost=document.createElement("div");ghost.id="toolGhost";ghost.setAttribute("aria-hidden","true");tools.appendChild(ghost);
var swT1=0,swT2=0;
function swap(oldB,newB){
 if(!oldB.length||!newB.length||!tools.classList.contains("open")||tools.classList.contains("mv"))return;
 clearTimeout(swT1);clearTimeout(swT2);ghost.innerHTML="";
 var n=oldB.length;
 oldB.forEach(function(b,i){var c=b.cloneNode(true);c.classList.remove("on");c.style.setProperty("--i",i);c.style.setProperty("--n",n);ghost.appendChild(c)});
 newB.forEach(function(b){b.classList.add("fresh")});
 void ghost.offsetWidth;
 requestAnimationFrame(function(){ghost.classList.add("out")});
 swT1=setTimeout(function(){newB.forEach(function(b){b.classList.remove("fresh")})},150);
 swT2=setTimeout(function(){ghost.classList.remove("out");ghost.innerHTML=""},700)}
window.addEventListener("resize",function(){place()});
if(window.ResizeObserver)new ResizeObserver(function(){place()}).observe(tools);

A.FAN={on:true,wedge:wedge,place:place,toggleSub:toggleSub,closeSub:closeSub,isSub:function(){return st.sub},
 vec:{open:openSubV,close:closeSubV,hi:hiV,isOn:function(){return !!st.subV}}};
place();

/* ================= Edit switch (Project Settings > Tool tab) =================
   everything is blurred except the blue switch + the fan; drag the switch anywhere, pick size + direction, Done */
var ONE=false,hx=function(n){try{if(window.HX&&HX[n])HX[n]()}catch(e){}};
/* clip bar (trim in / split / trim out / delete): movable too, offset from its default spot kept as % of the editor */
var LK="apexcut.lyrbar.v1",LB={x:0,y:0},lbar=document.getElementById("lyrBar");
try{var lj=JSON.parse(localStorage.getItem(LK)||"null");if(lj){LB.x=+lj.x||0;LB.y=+lj.y||0}}catch(e){}
function applyLB(){if(!lbar)return;lbar.style.setProperty("--lbx",LB.x.toFixed(3)+"%");lbar.style.setProperty("--lby",LB.y.toFixed(3)+"%")}
function saveLB(){try{localStorage.setItem(LK,JSON.stringify(LB))}catch(e){}}
applyLB();
function saveCfg(){try{localStorage.setItem(CK,JSON.stringify(CFG))}catch(e){}}
function setCfg(sc,dir){
 if(sc!=null)CFG.sc=Math.max(.6,Math.min(1.6,sc));
 if(dir!=null)CFG.dir=dir;
 saveCfg();tools.style.setProperty("--fsc",CFG.sc);st.key="";
 if(A.DOCK&&A.DOCK.layout)A.DOCK.layout();else place()}
var DIRS=[["ul","\u2196"],["u","\u2191"],["ur","\u2197"],["l","\u2190"],["auto","Auto"],["r","\u2192"],["dl","\u2199"],["d","\u2193"],["dr","\u2198"]];
var bg=document.createElement("div");bg.className="swe-bg";
var card=document.createElement("div");card.className="swe-card";card.setAttribute("aria-hidden","true");
card.innerHTML='<div class="swe-l"><div class="swe-h"><b>Edit switch</b><small>Drag the blue switch or the clip bar to move them</small></div>'+
 '<div class="swe-r"><span>Size</span><input type="range" id="sweSz" min="60" max="160" step="1"><output id="sweSzV">100%</output></div>'+
 '<div class="swe-b"><button type="button" data-a="reset">Reset</button><button type="button" data-a="done" class="pri">Done</button></div></div>'+
 '<div class="swe-p"><span>Fan direction</span><div class="swe-pad">'+DIRS.map(function(d){return '<button type="button" data-d="'+d[0]+'" aria-label="'+d[0]+'"'+(d[0]==="auto"?' class="au"':'')+'>'+d[1]+'</button>'}).join("")+'</div></div>';
ed.appendChild(bg);ed.appendChild(card);
var sz=card.querySelector("#sweSz"),szV=card.querySelector("#sweSzV");
function syncCard(){
 sz.value=Math.round(CFG.sc*100);szV.textContent=Math.round(CFG.sc*100)+"%";
 [].forEach.call(card.querySelectorAll("[data-d]"),function(b){b.classList.toggle("on",b.dataset.d===CFG.dir)})}
function placeCard(){
 var r=ed.getBoundingClientRect(),f=fab.getBoundingClientRect();if(!r.height||!f.height)return;
 card.classList.toggle("bot",(f.top+f.height/2-r.top)<r.height*.5)}
function openEdit(){
 if(ONE)return;ONE=true;
 closeSub();closeSubV();
 ed.classList.add("swe-on");tools.classList.add("swe");if(lbar)lbar.classList.add("swe-show");card.setAttribute("aria-hidden","false");
 syncCard();st.key="";if(A.DOCK&&A.DOCK.layout)A.DOCK.layout();else place();
 requestAnimationFrame(placeCard)}
function closeEdit(){
 if(!ONE)return;ONE=false;
 ed.classList.remove("swe-on");tools.classList.remove("swe");if(lbar)lbar.classList.remove("swe-show");card.setAttribute("aria-hidden","true");
 st.key="";place();A.toast&&A.toast("Switch saved")}
sz.addEventListener("input",function(){setCfg(sz.value/100,null);syncCard();requestAnimationFrame(placeCard)});
card.addEventListener("click",function(e){
 var b=e.target.closest("button");if(!b)return;
 if(b.dataset.d){hx("tick");setCfg(null,b.dataset.d);syncCard();return}
 if(b.dataset.a==="done"){hx("tick");closeEdit();return}
 if(b.dataset.a==="reset"){hx("snap");if(A.DOCK)A.DOCK.reset();LB.x=0;LB.y=0;applyLB();saveLB();setCfg(1,"auto");syncCard();setTimeout(placeCard,60)}});
/* while editing: the switch only drags (no tap-to-open, no hold menu), the wedges are not clickable */
tools.addEventListener("pointerdown",function(e){
 if(!ONE||!fab.contains(e.target))return;
 e.stopPropagation();if(A.DOCK)A.DOCK.down(e)},true);
tools.addEventListener("pointermove",function(e){
 if(!ONE||!fab.contains(e.target))return;
 if(A.DOCK&&A.DOCK.move(e))e.stopPropagation()},true);
["pointerup","pointercancel"].forEach(function(n){tools.addEventListener(n,function(e){
 if(!ONE||!fab.contains(e.target))return;
 e.stopPropagation();if(A.DOCK)A.DOCK.up(e);setTimeout(placeCard,60)},true)});
tools.addEventListener("click",function(e){if(ONE){e.stopPropagation();e.preventDefault()}},true);
bg.addEventListener("pointerdown",function(e){e.stopPropagation()});
if(lbar){
 var ld=null;
 lbar.addEventListener("pointerdown",function(e){
  if(!ONE)return;if(e.pointerType==="mouse"&&e.button>0)return;
  e.stopPropagation();e.preventDefault();
  var r=ed.getBoundingClientRect();
  ld={id:e.pointerId,x:e.clientX,y:e.clientY,ox:LB.x,oy:LB.y,w:r.width,h:r.height,on:false};
  try{lbar.setPointerCapture(e.pointerId)}catch(z){}},true);
 lbar.addEventListener("pointermove",function(e){
  if(!ONE||!ld||e.pointerId!==ld.id)return;e.stopPropagation();
  if(!ld.on){if(Math.hypot(e.clientX-ld.x,e.clientY-ld.y)<8)return;ld.on=true;lbar.classList.add("swe-drag");hx("tick")}
  LB.x=ld.ox+(e.clientX-ld.x)/ld.w*100;LB.y=ld.oy-(e.clientY-ld.y)/ld.h*100;applyLB();
  /* keep the whole bar inside the editor */
  var er=ed.getBoundingClientRect(),br=lbar.getBoundingClientRect(),m=er.width*.01;
  var ox=Math.max(0,er.left+m-br.left)-Math.max(0,br.right-(er.right-m)),oy=Math.max(0,er.top+m-br.top)-Math.max(0,br.bottom-(er.bottom-m));
  if(ox||oy){LB.x+=ox/ld.w*100;LB.y-=oy/ld.h*100;applyLB()}},true);
 function lend(e){
  if(!ld||(e.pointerId!=null&&e.pointerId!==ld.id))return;
  if(ONE)e.stopPropagation();
  var was=ld.on;ld=null;lbar.classList.remove("swe-drag");try{lbar.releasePointerCapture(e.pointerId)}catch(z){}
  if(was){saveLB();hx("snap")}}
 lbar.addEventListener("pointerup",lend,true);lbar.addEventListener("pointercancel",lend,true);
 lbar.addEventListener("click",function(e){if(ONE){e.stopPropagation();e.preventDefault()}},true)}
A.SWE={open:openEdit,close:closeEdit,isOn:function(){return ONE}};
A.FAN.cfg={get:function(){return{sc:CFG.sc,dir:CFG.dir}},set:setCfg};
if(A.DOCK&&A.DOCK.layout&&CFG.sc!==1)A.DOCK.layout();
})();
