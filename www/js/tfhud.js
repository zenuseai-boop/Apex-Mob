/* Apex Cut mobile - bottom transform panel (opens when the blue switch is held on a selected layer)
   Notched dark-tint glass sheet: the blue orb flies from the blue switch into the notch (tap it = keyframe),
   back switch (left), axis switch (right, tap = next axis, hold = Y / X (/ Z) pill), value above the ruler slider,
   Position / Scale / Rotation / Opacity tabs.  Opening fades the layer glass bar away; closing brings it back. */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,X=A.TFX,$=function(s,r){return (r||document).querySelector(s)};
var ed=$("#editor"),tools=$("#tools"),pill=$("#toolPill"),fab=$("#btnAdd");
if(!ed||!X)return;

var PITCH=4.2;   /* rem between two ruler ticks */
/* per property: ruler range, value change per tick, magnet window around the default notch */
var DEF={
 pos:{min:-5000,max:5000,tk:20,notch:0,nz:8},
 scl:{min:0,max:800,tk:10,notch:100,nz:5},
 rot:{min:-720,max:720,tk:10,notch:0,nz:5},
 opa:{min:0,max:100,tk:10,notch:null,nz:0}};
var TABS=[["pos","Position"],["scl","Scale"],["rot","Rotation"],["opa","Opacity"]];
var ROTI={X:1,Y:2,Z:0},POSI={X:0,Y:1,Z:2};
var prop="pos",axP="X",axR="Z";
var PATH="M0 11.5Q0 5.1 6.5 5.1H35.5C41 5.1 41.5 0 47 0H53C58.5 0 59 5.1 64.5 5.1H93.5Q100 5.1 100 11.5V55H0Z";

var h=document.createElement("div");h.className="tfh";h.id="tfh";h.setAttribute("aria-hidden","true");
h.innerHTML='<div class="tfh-sh"><i class="tfh-bg"></i>'+
 '<svg class="tfh-ln" viewBox="0 0 100 55" preserveAspectRatio="none"><path d="'+PATH+'"/></svg>'+
 '<div class="tfh-hit" id="tfhHit"></div>'+
 '<button type="button" class="tfh-bk" id="tfhBack" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 4.5L7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
 '<button type="button" class="tfh-axb" id="tfhAx" aria-label="Axis"><b id="tfhAxT">X</b></button>'+
 '<div class="tfh-rl" id="tfhRl"><i class="tfh-tk" id="tfhTk"><i class="tfh-z" id="tfhZ"></i></i></div>'+
 '<svg class="tfh-ph" id="tfhPh" viewBox="0 0 30 96"><path d="M13 0H17V68C17 74 20 78 25 86Q28 92 22 94H8Q2 92 5 86C10 78 13 74 13 68Z"/></svg>'+
 '<output class="tfh-val" id="tfhV">0</output>'+
 '<div class="tfh-tabs"><i class="tfh-sel" id="tfhSel"></i>'+TABS.map(function(t){return '<button type="button" class="tfh-t" data-p="'+t[0]+'">'+t[1]+'</button>'}).join("")+'</div></div>'+
 '<button type="button" class="tfh-ob" id="tfhOb" aria-label="Keyframe"><svg class="o-tf"><use href="#i-movetf"/></svg><svg class="o-st"><use href="#i-star"/></svg></button>'+
 '<div class="tfh-mn" id="tfhMenu"></div>';
ed.appendChild(h);
/* sheet glass is clipped to the notched shape */
(function(){var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 55" preserveAspectRatio="none"><path d="'+PATH+'" fill="#000"/></svg>',
 u='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")',bg=$(".tfh-bg",h);bg.style.webkitMaskImage=u;bg.style.maskImage=u})();

var sel=$("#tfhSel"),tk=$("#tfhTk"),zt=$("#tfhZ"),rl=$("#tfhRl"),ph=$("#tfhPh"),ax=$("#tfhAx"),axT=$("#tfhAxT"),vOut=$("#tfhV"),menu=$("#tfhMenu"),back=$("#tfhBack"),orb=$("#tfhOb");
var on=false,dragging=false,swT=0,lastTick=null,flyT=0;

function rem(){var p=window.__apexRemProbe;if(!p||!p.isConnected){p=window.__apexRemProbe=document.createElement("div");p.style.cssText="position:absolute;left:-9999px;top:0;width:100rem;height:0;visibility:hidden;pointer-events:none";(document.body||document.documentElement).appendChild(p)}var w=p.getBoundingClientRect().width/100;return w>0?w:(parseFloat(getComputedStyle(document.documentElement).fontSize)||4)}
function L(){var l=X.curL();return l||null}
function idx(l){return prop==="pos"?POSI[axPos(l)]:prop==="rot"?ROTI[axRot(l)]:0}
function axPos(l){return (axP==="Z"&&!X.is3(l))?"X":axP}
function axRot(l){return X.is3(l)?axR:"Z"}
function cur(l){return +X.vals(l,prop)[idx(l)]||0}
function axLabel(l){return prop==="pos"?axPos(l):prop==="rot"?axRot(l):prop==="scl"?"XY":"%"}
function canMenu(l){return prop==="pos"||(prop==="rot"&&X.is3(l))}
function nm(){return TABS.filter(function(t){return t[0]===prop})[0][1]}

/* ---- ruler paint: identical ticks scroll under the fixed blue pin ---- */
function paintRl(v,anim){
 var d=DEF[prop],r=rem(),w=PITCH*r,n=(d.max-d.min)/d.tk,bl=.5*r,p0=(0-d.min)/d.tk*w+bl,left=(d.min-v)/d.tk*w-bl;
 tk.style.transition=anim?"left .42s cubic-bezier(.2,.9,.3,1)":"none";
 tk.style.width=(n*w+2*bl).toFixed(2)+"px";
 tk.style.left="calc(50% + "+left.toFixed(2)+"px)";
 tk.style.backgroundSize=w.toFixed(2)+"px 3.7rem";
 tk.style.backgroundPosition=(p0-w/2).toFixed(2)+"px 50%";
 zt.style.left=(p0-.15*r).toFixed(2)+"px"}
function fmt(v){return String(Math.round(v*10)/10)}
var vRaf=0;
function setVal(v){cancelAnimationFrame(vRaf);var t=fmt(v),n=t.length;vOut.textContent=t;
 vOut.style.fontSize=(n<=4?4.4:n===5?3.8:n===6?3.3:2.8)+"rem"}
function tweenVal(a,b){cancelAnimationFrame(vRaf);var t0=performance.now(),D=340;
 (function f(now){var k=Math.min(1,(now-t0)/D),e=1-Math.pow(1-k,3),v=a+(b-a)*e,t=fmt(v),n=t.length;vOut.textContent=t;
  vOut.style.fontSize=(n<=4?4.4:n===5?3.8:n===6?3.3:2.8)+"rem";if(k<1)vRaf=requestAnimationFrame(f)})(t0)}
function placeSel(anim){var b=h.querySelector(".tfh-t.on");if(!b)return;
 sel.style.transition=anim?"":"none";sel.style.left=b.offsetLeft+"px";sel.style.width=b.offsetWidth+"px";
 if(!anim){void sel.offsetWidth;sel.style.transition=""}}

function refresh(anim){
 var l=L();if(!l){return}
 var d=DEF[prop],v=cur(l);
 [].forEach.call(h.querySelectorAll(".tfh-t"),function(b){b.classList.toggle("on",b.dataset.p===prop)});
 axT.textContent=axLabel(l);axT.className=axT.textContent.length>1?"sm":"";
 orb.classList.toggle("kf",!!X.kfOn(prop));if(!rl.classList.contains("tfh-swp"))placeSel(anim);paintRl(v,anim);setVal(v);lastTick=Math.round(v/d.tk)}

/* ---- ruler drag (relative: the ticks follow the finger) ----
   The grab zone is a tall invisible strip (tfh-hit) around the ruler, the value read-out also starts a drag (a plain tap on it = type a number),
   the pointer is captured with a safe fallback and a drag whose pointerup got lost can never block the next one. */
var hit=$("#tfhHit"),endDrag=null;
function askValue(){
 var l=L();if(!l||!on)return;
 var d=DEF[prop],i=idx(l);
 A.askText(nm()+" "+axLabel(l),String(cur(l))).then(function(x){
  var v=parseFloat(x);if(x==null||isNaN(v))return;
  v=Math.max(d.min,Math.min(d.max,v));X.begin();X.apply(l,prop,i,v);X.end();refresh(true)})}
function startDrag(e){
 var l=L();if(!l||!on)return;
 if(e.pointerType==="mouse"&&e.button!==0)return;
 e.preventDefault();closeMenu();
 if(endDrag)endDrag(true);
 var d=DEF[prop],p=prop,i=idx(l),v0=cur(l),raw=v0,x0=e.clientX,pitchPx=PITCH*rem(),raf=0,px=x0,wasSnap=false,edge=false,pid=e.pointerId,fin=false,moved=false,fromVal=(e.currentTarget===vOut);
 dragging=true;X.begin();ph.classList.add("drag");document.body.classList.add("sliding");tk.style.transition="none";
 try{hit.setPointerCapture(pid)}catch(z){}
 function apply(cx){
  raw=Math.max(d.min,Math.min(d.max,v0-(cx-x0)/pitchPx*d.tk));
  var v=raw,snap=false;
  if(d.notch!=null&&Math.abs(raw-d.notch)<d.nz){v=d.notch;snap=true}
  v=Math.round(v);
  var atEdge=(raw<=d.min||raw>=d.max);
  if(snap&&!wasSnap){if(window.HX&&HX.snap)HX.snap()}
  else if(atEdge&&!edge){if(window.HX&&HX.snap)HX.snap()}
  else{var t=Math.round(v/d.tk);if(t!==lastTick&&window.HX&&HX.tick)HX.tick()}
  lastTick=Math.round(v/d.tk);wasSnap=snap;edge=atEdge;
  paintRl(v,false);setVal(v);X.apply(l,p,i,v)}
 function move(ev){if(ev.pointerId!==pid)return;px=ev.clientX;if(!moved&&Math.abs(px-x0)>6)moved=true;if(!raf)raf=requestAnimationFrame(function(){raf=0;apply(px)})}
 function finish(cancel){
  if(fin)return;fin=true;endDrag=null;
  if(raf){cancelAnimationFrame(raf);raf=0;if(moved||!fromVal)apply(px)}
  document.body.classList.remove("sliding");ph.classList.remove("drag");
  hit.removeEventListener("pointermove",move);hit.removeEventListener("pointerup",up);hit.removeEventListener("pointercancel",up);hit.removeEventListener("lostpointercapture",up);
  try{hit.releasePointerCapture(pid)}catch(z){}
  dragging=false;X.end();refresh(false);
  if(fromVal&&!moved&&!cancel)askValue()}
 function up(ev){if(ev&&ev.pointerId!=null&&ev.pointerId!==pid)return;finish(ev&&ev.type==="pointercancel")}
 endDrag=finish;
 hit.addEventListener("pointermove",move);hit.addEventListener("pointerup",up);hit.addEventListener("pointercancel",up);hit.addEventListener("lostpointercapture",up)}
hit.addEventListener("pointerdown",startDrag);
vOut.addEventListener("pointerdown",startDrag);
hit.addEventListener("contextmenu",function(e){e.preventDefault()});

/* ---- Position / Scale / Rotation / Opacity tabs ---- */
function tIdx(p){for(var i=0;i<TABS.length;i++)if(TABS[i][0]===p)return i;return 0}
var swT2=0;
function setProp(p){
 if(!DEF[p]||p===prop)return;
 var dir=tIdx(p)>tIdx(prop)?1:-1,l=L(),from=l?cur(l):0;
 prop=p;A.TFP=p;A.E.render();closeMenu();rl.classList.add("tfh-swp");clearTimeout(swT);clearTimeout(swT2);
 [].forEach.call(h.querySelectorAll(".tfh-t"),function(b){b.classList.toggle("on",b.dataset.p===prop)});placeSel(true);
 /* old ticks slide away + fade, the new ruler slides in from the other side */
 tk.style.transition="opacity .13s ease,transform .15s ease";tk.style.opacity="0";tk.style.transform="translateX("+(-dir*6)+"rem)";
 swT=setTimeout(function(){
  var l2=L();if(!l2){rl.classList.remove("tfh-swp");return}
  tk.style.transition="none";tk.style.transform="translateX("+(dir*6)+"rem)";
  refresh(false);tweenVal(from,cur(l2));
  void tk.offsetWidth;
  tk.style.transition="opacity .3s ease,transform .42s cubic-bezier(.2,1,.3,1)";tk.style.opacity="1";tk.style.transform="";
  swT2=setTimeout(function(){tk.style.transition="none";rl.classList.remove("tfh-swp")},440)},140)}
h.addEventListener("click",function(e){
 var b=e.target.closest(".tfh-t");if(!b||!on)return;
 if(b.dataset.p===prop)return;
 if(window.HX&&HX.tick)HX.tick();
 setProp(b.dataset.p)});

/* ---- axis switch: tap = next axis, hold = Y / X (/ Z) pill (slide to a letter, or tap one) ---- */
var axHold=0,axHeld=false,menuOn=false;
function openMenu(){
 var l=L();if(!l||!canMenu(l))return;
 var cp=prop==="pos"?axPos(l):axRot(l),list=(prop==="pos"?(X.is3(l)?["X","Y","Z"]:["X","Y"]):["X","Y","Z"]);
 menu.innerHTML=list.slice().reverse().map(function(a){return '<button type="button" class="tfh-mi'+(a===cp?" on":"")+'" data-a="'+a+'"><b>'+a+'</b></button>'}).join("");
 menu.classList.add("on");menuOn=true;
 if(window.HX&&HX.hold)HX.hold()}
function closeMenu(){if(!menuOn)return;menuOn=false;menu.classList.remove("on")}
function pickAxis(a){
 var l=L();if(!l)return;
 if(prop==="pos")axP=a;else if(prop==="rot")axR=a;
 [].forEach.call(menu.querySelectorAll(".tfh-mi"),function(b){b.classList.toggle("on",b.dataset.a===a)});
 if(window.HX&&HX.snap)HX.snap();
 rl.classList.add("tfh-swp");clearTimeout(swT);swT=setTimeout(function(){rl.classList.remove("tfh-swp")},460);
 refresh(true);closeMenu()}
function mUnder(x,y){var el=document.elementFromPoint(x,y);return el&&el.closest?el.closest(".tfh-mi"):null}
ax.addEventListener("pointerdown",function(e){
 axHeld=false;clearTimeout(axHold);ax.classList.add("dn");
 axHold=setTimeout(function(){axHeld=true;openMenu()},380);
 try{ax.setPointerCapture(e.pointerId)}catch(z){}});
ax.addEventListener("pointermove",function(e){
 if(!menuOn)return;
 var m=mUnder(e.clientX,e.clientY);
 [].forEach.call(menu.querySelectorAll(".tfh-mi"),function(b){b.classList.toggle("hot",b===m)})});
function axUp(e){
 clearTimeout(axHold);ax.classList.remove("dn");
 if(axHeld){
  var m=menuOn?mUnder(e.clientX,e.clientY):null;
  [].forEach.call(menu.querySelectorAll(".tfh-mi"),function(b){b.classList.remove("hot")});
  if(m)pickAxis(m.dataset.a);   /* released on a letter; otherwise the pill stays open for a tap */
  return}
 var l=L();if(!l||!canMenu(l)){if(window.HX&&HX.tick)HX.tick();return}
 var list=prop==="pos"?(X.is3(l)?["X","Y","Z"]:["X","Y"]):["X","Y","Z"],c=prop==="pos"?axPos(l):axRot(l);
 pickAxis(list[(list.indexOf(c)+1)%list.length])}
ax.addEventListener("pointerup",axUp);
ax.addEventListener("pointercancel",function(){clearTimeout(axHold);ax.classList.remove("dn");axHeld=false});
ax.addEventListener("contextmenu",function(e){e.preventDefault()});
menu.addEventListener("click",function(e){var b=e.target.closest(".tfh-mi");if(b)pickAxis(b.dataset.a)});
document.addEventListener("pointerdown",function(e){if(menuOn&&!e.target.closest(".tfh-mi")&&!e.target.closest("#tfhAx"))closeMenu()},true);

/* ---- blue orb: tap = add / remove a keyframe for this property at the playhead ---- */
orb.addEventListener("click",function(){if(!on)return;if(window.HX&&HX.snap)HX.snap();X.kf(prop);orb.classList.toggle("kf",!!X.kfOn(prop))});
orb.addEventListener("contextmenu",function(e){e.preventDefault()});

/* tap the value read-out = type an exact number (handled in startDrag / askValue) */

/* ---- the orb flies between the blue switch and the notch (FLIP) ---- */
function fabClean(){clearTimeout(flyT);fab.style.transition="";fab.style.opacity=""}
function orbTo(fr,dur,ease){
 var or=orb.getBoundingClientRect();
 orb.style.transform="translate("+(fr.left+fr.width/2-or.left-or.width/2).toFixed(1)+"px,"+(fr.top+fr.height/2-or.top-or.height/2).toFixed(1)+"px) scale("+(fr.width/or.width).toFixed(3)+")"}
function flyIn(fr){orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
 fabClean();orb.classList.remove("live","kf");orb.classList.remove("star");
 orb.style.transition="none";orb.style.transform="";
 if(!fr||fr.width<4){orb.classList.add("show");orb.style.transition="";requestAnimationFrame(function(){orb.classList.add("star","live")});return}
 orbTo(fr);orb.classList.add("show");void orb.offsetWidth;
 orb.style.transition="transform .64s cubic-bezier(.2,1,.3,1),opacity .18s ease,box-shadow .2s ease";
 orb.style.transform="";orb.classList.add("star");
 flyT=setTimeout(function(){orb.style.transition="";orb.classList.add("live");orb.classList.toggle("kf",!!X.kfOn(prop))},560)}
function flyOut(done){
 /* the blue switch comes back to its place first (hidden), the orb flies onto it, then they swap */
 fab.style.transition="none";fab.style.opacity="0";tools.classList.remove("mv");tools.classList.add("open");pill.setAttribute("aria-hidden","false");
 void fab.offsetWidth;var fr=fab.getBoundingClientRect();
 orb.classList.remove("live","kf");
 if(fr.width<4){orb.classList.remove("show");fabClean();done&&done();return}
 orb.style.transition="transform .46s cubic-bezier(.32,.72,0,1)";orbTo(fr);var F=fab;F.style.opacity="";if(F.animate){F.animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],460);orb.animate([{opacity:1},{opacity:1,offset:.45},{opacity:0}],{duration:460,fill:"forwards"})}orb.classList.remove("star");
 flyT=setTimeout(function(){
  fab.style.transition="none";fab.style.opacity="";orb.style.transition="none";orb.classList.remove("show");orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
  void orb.offsetWidth;orb.style.transform="";orb.style.transition="";fab.style.transition="";done&&done()},470)}

/* ---- open / close ---- */
function open(p){orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
 var l=L();if(!l||on)return;if(p&&DEF[p])prop=p;
 X.prep();
 if(l.k==="aud")return;
 var fr=fab.getBoundingClientRect();
 on=true;A.TFP=prop;A.E.render();h.classList.add("on");h.setAttribute("aria-hidden","false");
 ed.classList.add("tfh-on");tools.classList.add("mv");
 refresh(false);flyIn(fr);requestAnimationFrame(function(){placeSel(false)})}
function close(restore){
 if(!on)return;
 on=false;closeMenu();
 h.classList.remove("on");h.setAttribute("aria-hidden","true");
 ed.classList.remove("tfh-on");
 if(restore!==false){flyOut()}
 else{tools.classList.remove("mv");fabClean();orb.classList.remove("live","kf");orb.classList.remove("show");orb.style.transition="";orb.style.transform=""}}
back.addEventListener("click",function(){if(window.HX&&HX.tick)HX.tick();close(true)});
A.TH={open:open,close:close,setProp:setProp,isOpen:function(){return on}};

/* keep the panel in step with the playhead (animated values) and with layer selection */
var pt=A.onT;A.onT=function(){if(pt)pt.apply(this,arguments);if(on&&!dragging&&!rl.classList.contains("tfh-swp"))refresh(false)};
var pr=A.onRender;A.onRender=function(){if(pr)pr.apply(this,arguments);
 if(!on)return;var l=L();if(!l||l.k==="aud"){close(false);return}if(!dragging)refresh(false)};
var cp0=A.closePanels;A.closePanels=function(){if(cp0)cp0.apply(this,arguments);close(false)};
})();
