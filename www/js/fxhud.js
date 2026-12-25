/* Apex Cut mobile - Border & Shadow in the notched dark-tint glass sheet (same shell + animation as the transform panel, tfhud.js)
   - the blue orb (layers icon) flies in from the blue switch; tap it = fan with the two pages (Border / Shadow)
   - title + on/off switch, ruler slider with the value above it, colour swatches, tabs (Width / Corner / Opacity  |  Opacity / Blur / Offset X / Offset Y)
   - the three-dots switch: Border position (Outside / Center / Inside) + Reset
   Values / undo / colours go through the same helpers as the old panel (A.XP.api in fxpanel.js). */
(function(){
"use strict";
var A=window.AX,E=A&&A.E,$=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var ed=$("#editor"),tools=$("#tools"),pill=$("#toolPill"),fab=$("#btnAdd");
if(!A||!E||!ed||!tools||!A.XP||!A.XP.api)return;
var api=A.XP.api,FX=api.FX,SWC=api.SWC.slice(0,8);
var PATH="M0 11.5Q0 5.1 6.5 5.1H35.5C41 5.1 41.5 0 47 0H53C58.5 0 59 5.1 64.5 5.1H93.5Q100 5.1 100 11.5V76H0Z";
var PITCH=4.2,D=Math.PI/180,SVGNS="http://www.w3.org/2000/svg";
var DEF={"bd.w":{min:0,max:80,tk:5},"bd.r":{min:0,max:300,tk:20},"bd.o":{min:0,max:100,tk:10},
 "sd.o":{min:0,max:100,tk:10},"sd.b":{min:0,max:120,tk:10},"sd.x":{min:-150,max:150,tk:10,notch:0,nz:3},"sd.y":{min:-150,max:150,tk:10,notch:0,nz:3}};
var PG={b:{title:"Border",pre:"bd",kind:"border",tabs:[["w","Width"],["r","Corner"],["o","Opacity"]]},
        s:{title:"Shadow",pre:"sd",kind:"shadow",tabs:[["o","Opacity"],["b","Blur"],["x","Offset X"],["y","Offset Y"]]}};
var page="b",tabOf={b:"w",s:"o"},on=false,dragging=false,swT=0,swT2=0,flyT=0,fanOn=false,popOn=false,tabSig="",endDrag=null,lastTick=null,colEdit=false;

/* ---------- DOM ---------- */
var h=document.createElement("div");h.className="tfh fxh";h.id="fxh";h.setAttribute("aria-hidden","true");
h.innerHTML='<div class="tfh-sh"><i class="tfh-bg"></i>'+
 '<svg class="tfh-ln" viewBox="0 0 100 76" preserveAspectRatio="none"><path d="'+PATH+'"/></svg>'+
 '<div class="tfh-hit" id="fxHit"></div>'+
 '<button type="button" class="tfh-bk" id="fxBack" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 4.5L7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
 '<button type="button" class="tfh-axb fxh-more" id="fxMore" aria-label="More"><svg><use href="#i-vdots"/></svg></button>'+
 '<div class="fxh-main" id="fxMain">'+
  '<div class="fxh-ttl" id="fxTtl">Border</div>'+
  '<button type="button" class="fxh-tg" id="fxTg" role="switch" aria-checked="false" aria-label="On / off"></button>'+
  '<div class="tfh-rl" id="fxRl"><i class="tfh-tk" id="fxTk"><i class="tfh-z" id="fxZ"></i></i></div>'+
  '<svg class="tfh-ph" id="fxPh" viewBox="0 0 30 96"><path d="M13 0H17V68C17 74 20 78 25 86Q28 92 22 94H8Q2 92 5 86C10 78 13 74 13 68Z"/></svg>'+
  '<output class="tfh-val" id="fxV">0</output>'+
  '<div class="fxh-sws" id="fxSw"></div>'+
  '<div class="tfh-tabs" id="fxTabs"></div>'+
 '</div></div>'+
 '<div class="pnh-fan" id="fxFan" aria-hidden="true">'+[["b","Border"],["s","Shadow"]].map(function(p){return '<button type="button" class="pfw" data-p="'+p[0]+'" aria-label="'+p[1]+'"></button>'}).join("")+'</div>'+
 '<button type="button" class="tfh-ob fxh-ob" id="fxOb" aria-label="Border and Shadow pages"><svg><use href="#i-border"/></svg></button>'+
 '<div class="fxh-pop" id="fxPop" aria-hidden="true"></div>';
ed.appendChild(h);
(function(){var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 76" preserveAspectRatio="none"><path d="'+PATH+'" fill="#000"/></svg>',
 u='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")',bg=$(".tfh-bg",h);bg.style.webkitMaskImage=u;bg.style.maskImage=u})();
var hit=$("#fxHit"),back=$("#fxBack"),more=$("#fxMore"),main=$("#fxMain"),ttl=$("#fxTtl"),tg=$("#fxTg"),rl=$("#fxRl"),tk=$("#fxTk"),zt=$("#fxZ"),ph=$("#fxPh"),vOut=$("#fxV"),sw=$("#fxSw"),tabsEl=$("#fxTabs"),
    orb=$("#fxOb"),fan=$("#fxFan"),pop=$("#fxPop"),sel=null;

function rem(){var p=window.__apexRemProbe;if(!p||!p.isConnected){p=window.__apexRemProbe=document.createElement("div");p.style.cssText="position:absolute;left:-9999px;top:0;width:100rem;height:0;visibility:hidden;pointer-events:none";(document.body||document.documentElement).appendChild(p)}var w=p.getBoundingClientRect().width/100;return w>0?w:(parseFloat(getComputedStyle(document.documentElement).fontSize)||4)}
function L1(){return api.targets()[0]||null}
function isMed(){return api.targets().some(function(x){return x.k==="vid"||x.k==="img"})}
function allTxt(){var t=api.targets();return t.length&&t.every(function(x){return x.k==="txt"})}
function avail(p){return api.targets().some(function(x){return api.can(PG[p].kind,x)})}
function canCorner(){return api.targets().some(function(x){return x.k==="vid"||x.k==="img"||x.k==="sol"||x.k==="txt"})}
function tabsFor(){return PG[page].tabs.filter(function(t){return !(page==="b"&&t[0]==="r"&&!canCorner())})}
function tabKey(){var ts=tabsFor(),k=tabOf[page];if(!ts.some(function(t){return t[0]===k})){k=ts[0][0];tabOf[page]=k}return k}
function vid(){return PG[page].pre+"."+tabKey()}
function featOn(l){var o=l&&l[PG[page].pre];return !!(o&&o.on)}
function curCol(l){var o=l&&l[PG[page].pre];return (o&&o.on&&o.c)||(page==="b"?FX.BD.c:FX.SD.c)}
function label(){var t=tabsFor().filter(function(x){return x[0]===tabKey()})[0];return PG[page].title+" "+(t?t[1]:"")}

/* ---------- ruler paint: identical ticks scroll under the fixed blue pin (same as tfhud) ---------- */
function paintRl(v,anim){
 var d=DEF[vid()],r=rem(),w=PITCH*r,n=(d.max-d.min)/d.tk,bl=.5*r,p0=(0-d.min)/d.tk*w+bl,left=(d.min-v)/d.tk*w-bl;
 tk.style.transition=anim?"left .42s cubic-bezier(.2,.9,.3,1)":"none";
 tk.style.width=(n*w+2*bl).toFixed(2)+"px";
 tk.style.left="calc(50% + "+left.toFixed(2)+"px)";
 tk.style.backgroundSize=w.toFixed(2)+"px 3.7rem";
 tk.style.backgroundPosition=(p0-w/2).toFixed(2)+"px 50%";
 zt.style.left=(p0-.15*r).toFixed(2)+"px"}
function fmt(v){return String(Math.round(v*10)/10)}
var vRaf=0;
function setV(v){cancelAnimationFrame(vRaf);var t=fmt(v),n=t.length;vOut.textContent=t;vOut.style.fontSize=(n<=4?4.4:n===5?3.8:n===6?3.3:2.8)+"rem"}
function tweenV(a,b){cancelAnimationFrame(vRaf);var t0=performance.now(),Dd=340;
 (function f(now){var k=Math.min(1,(now-t0)/Dd),e=1-Math.pow(1-k,3),v=a+(b-a)*e,t=fmt(v),n=t.length;vOut.textContent=t;
  vOut.style.fontSize=(n<=4?4.4:n===5?3.8:n===6?3.3:2.8)+"rem";if(k<1)vRaf=requestAnimationFrame(f)})(t0)}
function placeSel(anim){var b=$(".tfh-t.on",h);if(!b||!sel)return;
 sel.style.transition=anim?"":"none";sel.style.left=b.offsetLeft+"px";sel.style.width=b.offsetWidth+"px";
 if(!anim){void sel.offsetWidth;sel.style.transition=""}}

/* ---------- build / refresh the page ---------- */
function swatchHTML(cur){
 var lc=String(cur).toLowerCase(),inSet=SWC.indexOf(lc)>=0;
 return '<div class="fxh-sp">'+SWC.map(function(c){return '<button type="button" class="fxh-c'+(c===lc?" on":"")+'" data-c="'+c+'" style="background:'+c+'" aria-label="'+c+'"></button>'}).join("")+'</div>'+
  '<label class="fxh-c cust'+(inSet?"":" on")+'" aria-label="Custom colour"><input type="color" id="fxIn" value="'+(/^#[0-9a-f]{6}$/i.test(cur)?cur:"#ffffff")+'"><svg><use href="#i-plus"/></svg></label>'}
function buildTabs(){
 var ts=tabsFor(),sig=page+"|"+ts.map(function(t){return t[0]}).join("");
 if(sig===tabSig)return false;tabSig=sig;
 tabsEl.innerHTML='<i class="tfh-sel" id="fxSel"></i>'+ts.map(function(t){return '<button type="button" class="tfh-t" data-t="'+t[0]+'">'+t[1]+'</button>'}).join("");
 sel=$("#fxSel");return true}
function paint(anim){
 var l=L1();if(!l)return;
 var P=PG[page],feat=featOn(l),k=tabKey(),d=DEF[vid()],v=+api.getVal(vid())||0;
 buildTabs();
 $$(".tfh-t",h).forEach(function(b){b.classList.toggle("on",b.dataset.t===k)});
 ttl.textContent=P.title;tg.classList.toggle("on",feat);tg.setAttribute("aria-checked",feat?"true":"false");h.classList.toggle("off",!feat);
 var col=String(curCol(l)).toLowerCase(),ck=page+"|"+col;
 if(!colEdit&&sw.dataset.key!==ck){sw.dataset.key=ck;sw.innerHTML=swatchHTML(col)}
 $$("#fxFan .pfw").forEach(function(b){b.classList.toggle("on",b.dataset.p===page);b.classList.toggle("dis",!avail(b.dataset.p))});
 if(!rl.classList.contains("tfh-swp"))placeSel(anim);
 paintRl(v,anim);setV(v);lastTick=Math.round(v/d.tk)}

/* ---------- ruler drag (same recipe as the transform panel: tall grab zone, safe capture, lost-pointerup recovery) ---------- */
function askValue(){
 var l=L1();if(!l||!on||h.classList.contains("off"))return;
 var id=vid(),d=DEF[id];
 A.askText(label(),String(api.getVal(id))).then(function(x){
  var v=parseFloat(x);if(x==null||isNaN(v))return;
  v=Math.max(d.min,Math.min(d.max,Math.round(v)));api.setVal(id,v);api.done();paint(true)})}
function startDrag(e){
 var l=L1();if(!l||!on||h.classList.contains("off"))return;
 if(e.pointerType==="mouse"&&e.button!==0)return;
 e.preventDefault();closePop();
 if(endDrag)endDrag(true);
 var id=vid(),d=DEF[id],v0=+api.getVal(id)||0,raw=v0,x0=e.clientX,pitchPx=PITCH*rem(),raf=0,px=x0,wasSnap=false,edge=false,pid=e.pointerId,fin=false,moved=false,touched=false,fromVal=(e.currentTarget===vOut);
 dragging=true;ph.classList.add("drag");document.body.classList.add("sliding");tk.style.transition="none";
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
  touched=true;paintRl(v,false);setV(v);api.setVal(id,v)}
 function move(ev){if(ev.pointerId!==pid)return;px=ev.clientX;if(!moved&&Math.abs(px-x0)>6)moved=true;if(!raf)raf=requestAnimationFrame(function(){raf=0;apply(px)})}
 function finish(cancel){
  if(fin)return;fin=true;endDrag=null;
  if(raf){cancelAnimationFrame(raf);raf=0;if(moved||!fromVal)apply(px)}
  document.body.classList.remove("sliding");ph.classList.remove("drag");
  hit.removeEventListener("pointermove",move);hit.removeEventListener("pointerup",up);hit.removeEventListener("pointercancel",up);hit.removeEventListener("lostpointercapture",up);
  try{hit.releasePointerCapture(pid)}catch(z){}
  dragging=false;if(touched)api.done();paint(false);
  if(fromVal&&!moved&&!cancel)askValue()}
 function up(ev){if(ev&&ev.pointerId!=null&&ev.pointerId!==pid)return;finish(ev&&ev.type==="pointercancel")}
 endDrag=finish;
 hit.addEventListener("pointermove",move);hit.addEventListener("pointerup",up);hit.addEventListener("pointercancel",up);hit.addEventListener("lostpointercapture",up)}
hit.addEventListener("pointerdown",startDrag);
vOut.addEventListener("pointerdown",startDrag);
hit.addEventListener("contextmenu",function(e){e.preventDefault()});

/* ---------- tabs ---------- */
function setTab(k){
 if(k===tabKey())return;
 var ts=tabsFor(),idx=function(x){for(var i=0;i<ts.length;i++)if(ts[i][0]===x)return i;return 0},dir=idx(k)>idx(tabKey())?1:-1,from=+api.getVal(vid())||0;
 tabOf[page]=k;closePop();rl.classList.add("tfh-swp");clearTimeout(swT);clearTimeout(swT2);
 $$(".tfh-t",h).forEach(function(b){b.classList.toggle("on",b.dataset.t===k)});placeSel(true);
 tk.style.transition="opacity .13s ease,transform .15s ease";tk.style.opacity="0";tk.style.transform="translateX("+(-dir*6)+"rem)";
 swT=setTimeout(function(){
  rl.classList.remove("tfh-swp");paint(false);rl.classList.add("tfh-swp");tweenV(from,+api.getVal(vid())||0);
  tk.style.transition="none";tk.style.transform="translateX("+(dir*6)+"rem)";void tk.offsetWidth;
  tk.style.transition="opacity .3s ease,transform .42s cubic-bezier(.2,1,.3,1)";tk.style.opacity="1";tk.style.transform="";
  swT2=setTimeout(function(){tk.style.transition="none";rl.classList.remove("tfh-swp")},440)},140)}
tabsEl.addEventListener("click",function(e){var b=e.target.closest(".tfh-t");if(!b||!on||dragging)return;if(window.HX&&HX.tick)HX.tick();setTab(b.dataset.t)});

/* ---------- page change (Border <-> Shadow): the whole sheet content slides + fades ---------- */
function setPage(p){
 setFan(false);
 if(p===page)return;
 if(!avail(p)){A.toast&&A.toast(PG[p].title+" isn't available for this layer");return}
 var dir=p==="s"?1:-1;page=p;closePop();tabSig="";
 main.style.setProperty("--sx",(-dir*5)+"rem");main.classList.add("swap");
 clearTimeout(swT);clearTimeout(swT2);rl.classList.remove("tfh-swp");
 swT=setTimeout(function(){
  sw.dataset.key="";paint(false);
  main.style.transition="none";main.style.setProperty("--sx",(dir*5)+"rem");void main.offsetWidth;main.style.transition="";
  main.classList.remove("swap");requestAnimationFrame(function(){placeSel(false)})},150)}

/* ---------- on / off switch, colours, position, reset ---------- */
tg.addEventListener("click",function(){
 if(!on)return;var k=PG[page];E.push();
 api.each(k.kind,function(l){var o=l[k.pre];if(o&&o.on)o.on=false;else l[k.pre]=Object.assign({},page==="b"?FX.BD:FX.SD,o||{},{on:true})});
 E.save();A.redraw();if(window.HX&&HX.snap)HX.snap();paint(true)});
function setColor(c){var k=PG[page];api.each(k.kind,function(l){l[k.pre]=Object.assign({},page==="b"?FX.BD:FX.SD,l[k.pre]||{});l[k.pre].c=c;l[k.pre].on=true})}
sw.addEventListener("click",function(e){
 var b=e.target.closest(".fxh-c[data-c]");if(!b||!on)return;
 E.push();setColor(b.dataset.c);E.save();A.redraw();if(window.HX&&HX.tick)HX.tick();sw.dataset.key="";paint(false)});
sw.addEventListener("input",function(e){if(e.target.id!=="fxIn")return;colEdit=true;api.gesture();setColor(e.target.value);api.changed();
 var cu=$(".fxh-c.cust",sw);if(cu)cu.classList.add("on");$$(".fxh-c[data-c]",sw).forEach(function(b){b.classList.remove("on")});
 var ln=PG[page];h.classList.remove("off");tg.classList.add("on")});
sw.addEventListener("change",function(e){if(e.target.id!=="fxIn")return;colEdit=false;api.done();sw.dataset.key="";paint(false)});

function popHTML(){
 var l=L1(),h2="";
 if(page==="b"){var cur=(l&&l.bd&&l.bd.on&&l.bd.p)||FX.BD.p;
  h2+=[["o","Outside"],["c","Center"],["i","Inside"]].map(function(q){return '<button type="button" data-bp="'+q[0]+'" class="'+(cur===q[0]?"on":"")+'">'+q[1]+'</button>'}).join("")}
 return h2+'<button type="button" data-rs="1" class="rs">Reset '+PG[page].title.toLowerCase()+'</button>'}
function openPop(){popOn=true;pop.innerHTML=popHTML();pop.classList.add("on");pop.setAttribute("aria-hidden","false");more.classList.add("dn")}
function closePop(){if(!popOn)return;popOn=false;pop.classList.remove("on");pop.setAttribute("aria-hidden","true");more.classList.remove("dn")}
more.addEventListener("click",function(){if(!on)return;if(window.HX&&HX.tick)HX.tick();setFan(false);popOn?closePop():openPop()});
pop.addEventListener("click",function(e){
 var b=e.target.closest("button");if(!b)return;
 if(b.dataset.bp){E.push();api.each("border",function(l){l.bd=Object.assign({},FX.BD,l.bd||{});l.bd.p=b.dataset.bp;l.bd.on=true});E.save();A.redraw();if(window.HX&&HX.snap)HX.snap();closePop();paint(false)}
 else if(b.dataset.rs){var k=PG[page];E.push();api.targets().forEach(function(l){delete l[k.pre]});E.save();E.render();A.redraw();closePop();sw.dataset.key="";paint(true)}});
document.addEventListener("pointerdown",function(e){
 if(!on)return;var t=e.target;
 if(popOn&&!(t.closest&&(t.closest("#fxPop")||t.closest("#fxMore"))))closePop();
 if(fanOn&&!(t.closest&&(t.closest("#fxFan")||t.closest("#fxOb"))))setFan(false)},true);

/* ---------- the fan with the two pages (curved labels) ---------- */
var FP={r1:10.6,r2:22.7,cr:1.6,gap:1.15,step:82};
function placeFan(){
 var u=rem(),W=A.FAN&&A.FAN.wedge;if(!u||!W)return;
 var ws=$$(".pfw",fan),N=ws.length,base=90+(N-1)*FP.step/2,names={b:"Border",s:"Shadow"};
 ws.forEach(function(b,i){
  var th=base-i*FP.step,w=W(FP.r1,FP.r2,FP.cr,FP.gap,th,FP.step/2,u),s=b.style;
  s.left=w.bx+"px";s.top=w.by+"px";s.width=w.bw+"px";s.height=w.bh+"px";
  var pth="path('"+w.d+"')";s.clipPath=pth;s.webkitClipPath=pth;s.transformOrigin=(-w.bx)+"px "+(-w.by)+"px";
  s.setProperty("--d",(th-base).toFixed(2)+"deg");s.setProperty("--i",i);s.setProperty("--n",N);
  var fs=5*u,rt=(FP.r1+FP.r2)/2*u-.36*fs,hh=FP.step/2*.8,a0=(th+hh)*D,a1=(th-hh)*D,
   x0=rt*Math.cos(a0)-w.bx,y0=-rt*Math.sin(a0)-w.by,x1=rt*Math.cos(a1)-w.bx,y1=-rt*Math.sin(a1)-w.by,
   aid="fxArc"+i;
  b.innerHTML='<svg class="fw" viewBox="0 0 '+w.bw+' '+w.bh+'"><path d="'+w.d+'"/><defs><path id="'+aid+'" d="M'+x0.toFixed(1)+' '+y0.toFixed(1)+'A'+rt.toFixed(1)+' '+rt.toFixed(1)+' 0 0 1 '+x1.toFixed(1)+' '+y1.toFixed(1)+'"/></defs>'+
   '<text font-size="'+fs.toFixed(1)+'"><textPath href="#'+aid+'" startOffset="50%" text-anchor="middle">'+names[b.dataset.p]+'</textPath></text></svg>'});
 }
function setFan(o){fanOn=!!o&&on;h.classList.toggle("fanon",fanOn);fan.setAttribute("aria-hidden",fanOn?"false":"true")}
orb.addEventListener("click",function(){if(!on)return;if(window.HX&&HX.tick)HX.tick();closePop();if(!fanOn)placeFan();setFan(!fanOn)});
orb.addEventListener("contextmenu",function(e){e.preventDefault()});
fan.addEventListener("click",function(e){var b=e.target.closest(".pfw");if(!b||!on)return;if(window.HX&&HX.snap)HX.snap();setPage(b.dataset.p)});

/* ---------- the orb flies between the blue switch and the notch (FLIP, same as the transform panel) ---------- */
function fabClean(){clearTimeout(flyT);if(fab){fab.style.transition="";fab.style.opacity=""}}
function orbTo(fr){var or=orb.getBoundingClientRect();orb.style.transform="translate("+(fr.left+fr.width/2-or.left-or.width/2).toFixed(1)+"px,"+(fr.top+fr.height/2-or.top-or.height/2).toFixed(1)+"px) scale("+(fr.width/or.width).toFixed(3)+")"}
function flyIn(fr){orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
 fabClean();orb.classList.remove("live");orb.style.transition="none";orb.style.transform="";
 if(!fr||fr.width<4){orb.classList.add("show");orb.style.transition="";requestAnimationFrame(function(){orb.classList.add("live")});return}
 orbTo(fr);orb.classList.add("show");void orb.offsetWidth;
 orb.style.transition="transform .64s cubic-bezier(.2,1,.3,1),opacity .18s ease,box-shadow .2s ease";orb.style.transform="";
 flyT=setTimeout(function(){orb.style.transition="";orb.classList.add("live")},560)}
function flyOut(){
 fab.style.transition="none";fab.style.opacity="0";tools.classList.remove("mv");tools.classList.add("open");pill&&pill.setAttribute("aria-hidden","false");
 void fab.offsetWidth;var fr=fab.getBoundingClientRect();orb.classList.remove("live");
 if(fr.width<4){orb.classList.remove("show");fabClean();return}
 orb.style.transition="transform .46s cubic-bezier(.32,.72,0,1)";orbTo(fr);var F=fab;F.style.opacity="";if(F.animate){F.animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],460);orb.animate([{opacity:1},{opacity:1,offset:.45},{opacity:0}],{duration:460,fill:"forwards"})}
 flyT=setTimeout(function(){fab.style.transition="none";fab.style.opacity="";orb.style.transition="none";orb.classList.remove("show");orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
  void orb.offsetWidth;orb.style.transform="";orb.style.transition="";fab.style.transition=""},470)}
function orbOff(){clearTimeout(flyT);orb.classList.remove("live","show");orb.style.transition="";orb.style.transform="";fabClean()}

/* ---------- open / close / sync ---------- */
function open(){orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
 var T=api.targets();if(!T.length)return;
 if(on)return;
 page=avail("b")?"b":"s";tabSig="";sw.dataset.key="";
 var fr=fab?fab.getBoundingClientRect():null;
 on=true;h.classList.add("on");h.setAttribute("aria-hidden","false");ed.classList.add("fxh-on");tools.classList.add("mv");
 main.classList.remove("swap");paint(false);placeFan();flyIn(fr);requestAnimationFrame(function(){placeSel(false)})}
function close(restore){
 if(!on)return;
 if(endDrag)endDrag(true);
 on=false;closePop();setFan(false);
 h.classList.remove("on");h.setAttribute("aria-hidden","true");ed.classList.remove("fxh-on");
 if(restore!==false&&fab)flyOut();
 else{tools.classList.remove("mv");orbOff()}}
function sync(){
 if(!on)return;
 if(!api.targets().length){close(false);return}
 if(!avail(page)){var o=page==="b"?"s":"b";if(avail(o)){page=o;tabSig="";sw.dataset.key=""}else{close(false);return}}
 if(!dragging&&!rl.classList.contains("tfh-swp")&&!main.classList.contains("swap"))paint(false)}
back.addEventListener("click",function(){if(window.HX&&HX.tick)HX.tick();close(true)});
window.addEventListener("resize",function(){if(on){placeFan();paint(false)}});
var pr=A.onRender;A.onRender=function(){if(pr)pr.apply(this,arguments);if(on)sync()};
A.FXH={open:open,close:close,sync:sync,isOn:function(){return on}};
})();
