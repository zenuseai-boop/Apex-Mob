/* Apex Cut mobile - draggable add switch + horizontal / vertical tool tab
   - drag the blue switch anywhere (position remembered as a ratio of the editor)
   - tool tab can be horizontal or vertical (Project Settings / App Settings)
   - tool icons that scroll behind the switch fade out instead of poking through it */
(function(){
"use strict";
var A=window.AX,$=function(s){return document.querySelector(s)};
var tools=$("#tools"),pill=$("#toolPill"),fab=$("#btnAdd"),KEY="apexcut.dock.v1";
if(!A||!tools||!pill||!fab)return;
var st={free:false,v:false,rx:0,ry:1};
try{var j=JSON.parse(localStorage.getItem(KEY)||"null");if(j)for(var k in j)st[k]=j[k]}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify({free:st.free,v:st.v,rx:st.rx,ry:st.ry}))}catch(e){}}
function rem(){var p=window.__apexRemProbe;if(!p||!p.isConnected){p=window.__apexRemProbe=document.createElement("div");p.style.cssText="position:absolute;left:-9999px;top:0;width:100rem;height:0;visibility:hidden;pointer-events:none";(document.body||document.documentElement).appendChild(p)}var w=p.getBoundingClientRect().width/100;return w>0?w:4}
var FS0=11.6,PH=13.5,D=1,ZONE=14,EDGE=1.5,GAP=2.2,PAD=1.2;
function fsz(){var c=A.FAN&&A.FAN.cfg&&A.FAN.cfg.get();return FS0*((c&&c.sc)||1)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}

/* icons that slide under the switch fade out (never half-hidden behind it) */
function fade(){
 if(A.FAN&&A.FAN.on)return;
 var f=fab.getBoundingClientRect(),u=rem(),g=.6*u,kids=pill.children;
 for(var i=0;i<kids.length;i++){var b=kids[i],r=b.getBoundingClientRect();
  if(!r.width||!f.width){b.style.opacity="";b.style.pointerEvents="";continue}
  var ox=Math.min(r.right,f.right+g)-Math.max(r.left,f.left-g),oy=Math.min(r.bottom,f.bottom+g)-Math.max(r.top,f.top-g);
  if(ox<=0||oy<=0){if(b.style.opacity)b.style.opacity="";if(b.style.pointerEvents)b.style.pointerEvents="";continue}
  var fr=clamp(Math.min(ox/r.width,oy/r.height)*1.6,0,1);
  b.style.opacity=String(+(1-fr).toFixed(2));b.style.pointerEvents=fr>.35?"none":""}}
pill.addEventListener("scroll",fade,{passive:true});

function reset0(){tools.classList.remove("free","vert","rev","drag");["--fx","--fy","--px","--py","--pw","--ph","--pg"].forEach(function(n){tools.style.removeProperty(n)})}

function layout(){layoutCore();if(A.FAN&&A.FAN.place)A.FAN.place()}
function layoutCore(){
 var FS=fsz();
 if(!st.free){
  if(st.v){if(!enterFree())return;return}
  reset0();fade();return}
 tools.classList.add("free");
 var r=tools.getBoundingClientRect(),u=rem();if(!r.width||!r.height||!u)return;
 var W=r.width/u,H=r.height/u,s=tools.style;
 var x=EDGE+clamp(st.rx,0,1)*Math.max(0,W-FS-2*EDGE),y=EDGE+clamp(st.ry,0,1)*Math.max(0,H-FS-2*EDGE);
 var n=Math.max(pill.children.length,1),k=Math.min(n,4),span=ZONE+PAD+k*FS+(k-1)*GAP+(n>4?5.5:0),rev=false;
 tools.classList.toggle("vert",!!st.v);
 s.setProperty("--fx",(x*u)+"px");s.setProperty("--fy",(y*u)+"px");s.setProperty("--pg",(GAP*u)+"px");
 if(!st.v){
  var left=x-D,avail=W-EDGE-left;
  if(span>avail){var right=x+FS+D,availL=right-EDGE;
   if(span<=availL||availL>avail){rev=true;span=Math.min(span,availL);left=right-span}else span=avail}
  s.setProperty("--px",(left*u)+"px");s.setProperty("--py",((y+FS/2-PH/2)*u)+"px");s.setProperty("--pw",(span*u)+"px");s.removeProperty("--ph")}
 else{
  var top=y-D,availB=H-EDGE-top;
  if(span>availB){var bot=y+FS+D,availT=bot-EDGE;
   if(span<=availT||availT>availB){rev=true;span=Math.min(span,availT);top=bot-span}else span=availB}
  s.setProperty("--px",((x+FS/2-PH/2)*u)+"px");s.setProperty("--py",(top*u)+"px");s.setProperty("--ph",(span*u)+"px");s.removeProperty("--pw")}
 tools.classList.toggle("rev",rev);
 fade()}

/* switch from the default bottom-left spot to a free position, starting exactly where it is now */
function enterFree(){
 var FS=fsz();
 if(st.free)return true;
 var par=tools.offsetParent,u=rem();if(!par||!u)return false;
 var r=par.getBoundingClientRect(),f=fab.getBoundingClientRect();if(!r.width||!f.width)return false;
 var W=r.width/u,H=r.height/u,x=(f.left-r.left)/u,y=(f.top-r.top)/u;
 st.rx=clamp((x-EDGE)/Math.max(1,W-FS-2*EDGE),0,1);st.ry=clamp((y-EDGE)/Math.max(1,H-FS-2*EDGE),0,1);
 st.free=true;save();layout();return true}

/* ---- drag ---- */
var dr=null,moved=false,mvT=0,raf=0;
function down(e){moved=false;if(e.pointerType==="mouse"&&e.button>0){dr=null;return}dr={id:e.pointerId,x:e.clientX,y:e.clientY,on:false};try{fab.setPointerCapture(e.pointerId)}catch(x){}}
function move(e){
 var FS=fsz();
 if(!dr||e.pointerId!==dr.id)return false;
 if(!dr.on){
  if(Math.hypot(e.clientX-dr.x,e.clientY-dr.y)<10)return false;
  if(!enterFree()){dr=null;return false}
  var f=fab.getBoundingClientRect();dr.dx=f.left-dr.x;dr.dy=f.top-dr.y;dr.on=true;moved=true;
  tools.classList.add("drag");try{if(window.HX&&HX.tick)HX.tick()}catch(x){}}
 var par=tools.getBoundingClientRect(),u=rem(),W=par.width/u,H=par.height/u;
 var nx=(e.clientX+dr.dx-par.left)/u,ny=(e.clientY+dr.dy-par.top)/u;
 st.rx=clamp((nx-EDGE)/Math.max(1,W-FS-2*EDGE),0,1);st.ry=clamp((ny-EDGE)/Math.max(1,H-FS-2*EDGE),0,1);
 if(!raf)raf=requestAnimationFrame(function(){raf=0;layout()});
 return true}
function up(e){
 if(!dr)return;var was=dr.on;dr=null;
 if(was){tools.classList.remove("drag");save();layout();clearTimeout(mvT);mvT=setTimeout(function(){moved=false},400)}}

/* ---- API ---- */
function setVert(v){
 st.v=!!v;save();
 if(st.v&&!st.free){enterFree()}else layout();
 pill.scrollLeft=0;pill.scrollTop=0;fade()}
function resetPos(){st.free=false;st.rx=0;st.ry=1;save();reset0();layout();pill.scrollLeft=0;pill.scrollTop=0}
A.DOCK={down:down,move:move,up:up,wasDrag:function(){return moved},dragging:function(){return !!(dr&&dr.on)},
 isFree:function(){return !!st.free},isVert:function(){return !!st.v},setVert:setVert,reset:resetPos,layout:layout,fade:fade};

window.addEventListener("resize",function(){layout()});
if(window.ResizeObserver){new ResizeObserver(function(){layout()}).observe(tools)}
if(window.MutationObserver){var mt=0;new MutationObserver(function(){cancelAnimationFrame(mt);mt=requestAnimationFrame(function(){layout();pill.scrollLeft=0;pill.scrollTop=0;fade()})}).observe(pill,{childList:true})}
tools.addEventListener("transitionend",function(e){if(e.target===pill)fade()});
layout();
})();
