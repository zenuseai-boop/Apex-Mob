/* Apex - TRACKER panel (v24 layout: notch + round Apply with progress ring, "<" close, "P" toggles the Position/Rotation/Scale card, side switch slides between [Motion Source / Current Task / Track type] and [Analyze + Edit Target / Options]; Reset lives in Options)
   Apex - TRACKER panel (After-Effects style, in the Apex glass design).
   Opened by the crosshair icon in the bottom tool tab (video layer selected).
   Track Camera / Warp Stabilizer = automatic solves, Track Motion / Stabilize Motion = manual point trackers.
   Motion Source, Current Track, Track Type (Stabilize / Transform / Parallel corner pin / Perspective corner pin / Raw),
   Position / Rotation / Scale, Motion Target + Edit Target, Options, Analyze (1 frame back / back / forward / 1 frame forward), Reset, Apply.
   Data per source layer: l.trkS = [{id,nm,ty,P,R,S,tg,o,pt,k}], l.trkA = active id, l.trk = data of the active track (so "Attach to Track" keeps working). */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,MD=A.MD,FX=A.FX,T=A.TRK,$=function(s,r){return (r||document).querySelector(s)};
if(!T||!T.run||!$("#mp"))return;
var TP=A.TP={};
var TYPES=[["stabilize","Stabilize"],["transform","Transform"],["pcorner","Parallel corner pin"],["ppin","Perspective corner pin"],["raw","Raw"]];
var NOTE={pcorner:"Corner pin is applied as position + rotation + scale",ppin:"Corner pin is applied as position + rotation + scale",raw:"Raw keeps the track data only - no keyframes are written",stabilize:"Stabilize counter-moves the source layer itself"};
var IC={chev:'<svg viewBox="0 0 24 24"><path d="M6.500 9.500L12 15l5.500-5.500" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 ck:'<svg viewBox="0 0 24 24"><path d="M5.500 12.500l4.200 4.200L18.800 7.600" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 fw:'<svg viewBox="0 0 24 24"><path d="M8 5.500v13l11-6.500z" fill="currentColor"/></svg>',
 bw:'<svg viewBox="0 0 24 24"><path d="M16 5.500v13L5 12z" fill="currentColor"/></svg>',
 sf:'<svg viewBox="0 0 24 24"><path d="M5.500 5.500v13l9-6.500z" fill="currentColor"/><rect x="16.800" y="5" width="2.600" height="14" rx="1.200" fill="currentColor"/></svg>',
 sb:'<svg viewBox="0 0 24 24"><path d="M18.500 5.500v13l-9-6.500z" fill="currentColor"/><rect x="4.600" y="5" width="2.600" height="14" rx="1.200" fill="currentColor"/></svg>',
 stop:'<svg viewBox="0 0 24 24"><rect x="6.500" y="6.500" width="11" height="11" rx="2.600" fill="currentColor"/></svg>',
 x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round"/></svg>',
 cam:'<svg viewBox="0 0 24 24"><path d="M3.500 8.500h4l1.500-2.500h6l1.500 2.500h4v10h-17z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="13.200" r="3.200" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
 wrp:'<svg viewBox="0 0 24 24"><path d="M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>',
 tm:'<svg><use href="#i-track"/></svg>',
 sm:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3.500" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3.500 2.800"/><circle cx="12" cy="12" r="2.400" fill="currentColor"/></svg>'};

/* ------------------------------------------------ DOM ------------------------------------------------ */
var ed=$("#editor")||$("#mp").parentNode,tools=$("#tools");
var HH=84; /* sheet height in rem (1 rem = screen width / 100) */
var PATH="M0 11.5Q0 5.1 6.5 5.1H35.5C41 5.1 41.5 0 47 0H53C58.5 0 59 5.1 64.5 5.1H93.5Q100 5.1 100 11.5V"+HH+"H0Z";
var el=document.createElement("div");el.className="tfh trkh";el.id="trkp";el.setAttribute("aria-hidden","true");
el.innerHTML=
'<div class="tfh-sh"><i class="tfh-bg"></i>'+
 '<svg class="tfh-ln" viewBox="0 0 100 '+HH+'" preserveAspectRatio="none"><path d="'+PATH+'"/></svg>'+
 '<button type="button" class="tfh-bk" id="tpX" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M15 4.5L7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
 '<button type="button" class="tfh-axb" id="tpP" aria-label="Position, Rotation, Scale"><b>P</b></button>'+
 '<div class="tk-bd">'+
  '<div class="tp-card"><div class="tp-vw">'+
   '<div class="tp-v tp-v1">'+
    '<div class="tp-f"><span class="tp-l">Motion Source</span><button class="tp-sel" type="button" id="tpSrc"><span></span>'+IC.chev+'</button></div>'+
    '<div class="tp-f"><span class="tp-l">Current Task</span><button class="tp-sel" type="button" id="tpCur"><span></span>'+IC.chev+'</button></div>'+
    '<div class="tp-f"><span class="tp-l">Track type</span><button class="tp-sel" type="button" id="tpTy"><span></span>'+IC.chev+'</button></div></div>'+
   '<div class="tp-v tp-v2">'+
    '<div class="tp-f tp-anrow"><div class="tp-an">'+
     '<button type="button" data-a="-1:1" aria-label="Analyze 1 frame backward">'+IC.sb+'</button><button type="button" data-a="-1:0" aria-label="Analyze backward">'+IC.bw+'</button>'+
     '<button type="button" data-a="1:0" aria-label="Analyze forward">'+IC.fw+'</button><button type="button" data-a="1:1" aria-label="Analyze 1 frame forward">'+IC.sf+'</button></div></div>'+
    '<div class="tp-f tp-two"><button class="tp-b sm" type="button" id="tpEdit">Edit Target...</button><button class="tp-b sm" type="button" id="tpOpt">Options...</button></div></div>'+
  '</div><button class="tp-sw" id="tpSw" type="button" aria-label="Switch view">'+IC.chev+'</button></div>'+
  '<div class="tp-modes">'+
   '<button class="tp-b" type="button" data-m="cam">'+IC.cam+'<span>Track Camera</span></button>'+
   '<button class="tp-b" type="button" data-m="warp">'+IC.wrp+'<span>Warp Stabilizer</span></button>'+
   '<button class="tp-b" type="button" data-m="transform">'+IC.tm+'<span>Track Motion</span></button>'+
   '<button class="tp-b" type="button" data-m="stabilize">'+IC.sm+'<span>Stabilize Motion</span></button></div>'+
 '</div>'+
 '<div class="tp-pos" id="tpPos" aria-hidden="true"><button class="tp-ck" type="button" data-c="P"><i>'+IC.ck+'</i>Position</button><button class="tp-ck" type="button" data-c="R"><i>'+IC.ck+'</i>Rotation</button><button class="tp-ck" type="button" data-c="S"><i>'+IC.ck+'</i>Scale</button></div>'+
 '<div class="tp-hint hide" id="tpHint"></div>'+
'</div>'+
'<button type="button" class="tfh-ob star dis" id="tpApply" aria-label="Apply"><svg class="tp-rg" viewBox="0 0 100 100"><circle class="tp-rt" cx="50" cy="50" r="46"/><circle class="tp-rp" cx="50" cy="50" r="46"/></svg><svg class="o-tf"><use href="#i-track"/></svg><svg class="o-st"><use href="#i-star"/></svg></button>';
ed.appendChild(el);
/* sheet glass is clipped to the same notched shape as the transform panel */
(function(){var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 '+HH+'" preserveAspectRatio="none"><path d="'+PATH+'" fill="#000"/></svg>',
 u='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")',bg=$(".tfh-bg",el);bg.style.webkitMaskImage=u;bg.style.maskImage=u})();

var mini=false,on=false,srcId=null,busy=false,runDir=null,ov=null,menu=null,menuAnchor=null,warp=50,hintMsg="",dver=0,drag=null;

/* ------------------------------------------------ data ------------------------------------------------ */
function allL(){var r=[];(function w(a){a.forEach(function(x){r.push(x);if(x.ch)w(x.ch)})})((E.M()||{L:[]}).L);return r}
function byId(i){return allL().filter(function(x){return x.i===i})[0]||null}
function vids(){return allL().filter(function(x){return x.k==="vid"&&x.mid})}
function src(){return srcId==null?null:byId(srcId)}
function lname(l){return (E.lname&&E.lname(l))||l.mn||("Layer "+l.i)}
function mk(l,ty){
 var n=0;(l.trkS||[]).forEach(function(q){var m=/^Tracker (\d+)$/.exec(q.nm);if(m)n=Math.max(n,+m[1])});
 return {id:"k"+Date.now().toString(36)+Math.floor(Math.random()*1e3),nm:"Tracker "+(n+1),ty:ty||"transform",P:true,R:false,S:false,tg:null,o:{R:22,m:50,a:7},pt:null,k:null}}
function ensure(l){
 if(!l.trkS||!l.trkS.length){l.trkS=[];var t=mk(l);l.trkS.push(t);
  if(l.trk){l.trkA=t.id;if(l.trk.n>1){t.R=true;t.S=true}}else l.trkA=t.id}
 var c=l.trkS.filter(function(q){return q.id===l.trkA})[0];
 if(!c){c=l.trkS[0];l.trkA=c.id;if(c.k){l.trk=c.k;c.k=null}}
 return c}
function K(l,tr){return l.trkA===tr.id?(l.trk||null):tr.k}
function setK(l,tr,k){if(l.trkA===tr.id){if(k)l.trk=k;else delete l.trk}else tr.k=k||null}
function activate(l,tr){
 if(l.trkA===tr.id)return;
 var c=l.trkS.filter(function(q){return q.id===l.trkA})[0];
 if(c){c.k=l.trk||null}
 delete l.trk;l.trkA=tr.id;if(tr.k){l.trk=tr.k;tr.k=null}
 S.lastTrk=l.i}
function cur(l){return l?ensure(l):null}
function np(tr){return tr.ty==="ppin"?4:tr.ty==="pcorner"?3:(tr.R||tr.S)?2:1}
function fpsDt(){var f=parseFloat((S.cur&&S.cur.fps)||30)||30;return 1/Math.min(30,f)}
function toast(m){A.toast(m)}
function rows(k){var out=[];if(!k||!k.d)return out;var st=1+2*k.n,c=Math.floor(k.d.length/st),i,j;
 for(i=0;i<c;i++){var r=[];for(j=0;j<st;j++)r.push(k.d[i*st+j]);out.push(r)}return out}
function flat(rs){var f=[];rs.forEach(function(r){r.forEach(function(v,i){f.push(i?+v.toFixed(2):+v.toFixed(4))})});return f}
function pause(){if(S.playing){var pb=$("#playIco");pb=pb&&pb.closest("button");if(pb)pb.click()}}
function srcT(l){return (S.t-l.s)+(l.o||0)}

/* ------------------------------------------------ rendering of the panel ------------------------------------------------ */
function render(){
 var l=src();if(!l)return;var tr=cur(l),k=K(l,tr),n=np(tr),ty=tr.ty,pin=ty==="pcorner"||ty==="ppin";
 $("#tpSrc span").textContent=lname(l);$("#tpCur span").textContent=tr.nm;
 $("#tpTy span").textContent=(TYPES.filter(function(q){return q[0]===ty})[0]||TYPES[1])[1];
 [].forEach.call(el.querySelectorAll(".tp-ck"),function(b){var c=b.dataset.c,v=pin?true:tr[c];b.classList.toggle("on",!!v);b.classList.toggle("dis",pin||(ty==="raw"&&c!=="P"&&false))});
   $("#tpEdit").classList.toggle("dis",ty==="stabilize"||ty==="raw"||busy);
 [].forEach.call(el.querySelectorAll(".tp-b[data-m]"),function(b){var m=b.dataset.m;b.classList.toggle("on",(m==="transform"||m==="stabilize")&&m===ty&&!busy);b.classList.toggle("dis",busy)});
 [].forEach.call(el.querySelectorAll(".tp-an button"),function(b){var run=busy&&b.dataset.a===runDir;b.classList.toggle("dis",busy&&!run);b.classList.toggle("run",run);
  var a=b.dataset.a.split(":");b.innerHTML=run?IC.stop:(a[0]==="1"?(a[1]==="1"?IC.sf:IC.fw):(a[1]==="1"?IC.sb:IC.bw))});
 var nf=k?k.d.length/(1+2*k.n):0;
 $("#tpApply").classList.toggle("dis",busy||!k);if(!busy)ring(k?1:0);
 var h=hintMsg;
 if(!h){var pt=tr.pt&&Math.abs(tr.pt.t-S.t)<fpsDt()*.6?tr.pt.s.length:0;
  if(busy)h="Tracking...";
  else if(pt&&pt<n)h="Tap the video to place point "+(pt+1)+" of "+n;
  else if(!k&&!pt)h=n>1?"Tap the video to place "+n+" track points":"Tap the video to place the track point";
  else if(!k)h="Press play to analyze forward";
  else h=NOTE[ty]||"Press Apply to write the keyframes";
  if(k&&k.n!==n&&!busy)h="Track has "+k.n+" point(s), this type needs "+n+" - place them and analyze again"}
 dver++}
function ring(f){var c=$(".tp-rp",el);if(c)c.style.strokeDashoffset=(289.03*(1-Math.max(0,Math.min(1,f)))).toFixed(2)}
function prog(f){ring(f)}
function setHint(t){hintMsg=t||"";render()}

/* ------------------------------------------------ menus ------------------------------------------------ */
function closeMenu(){if(menu&&menu.parentNode)menu.parentNode.removeChild(menu);menu=menuAnchor=null}
function place(m,anchor){
 var host=ed;host.appendChild(m);var hr=host.getBoundingClientRect(),ar=anchor.getBoundingClientRect();
 m.style.left=Math.max(0,ar.left-hr.left)+"px";m.style.minWidth=ar.width+"px";m.style.bottom=(hr.bottom-ar.top+10)+"px";
 var mr=m.getBoundingClientRect();if(mr.right>hr.right-8)m.style.left=Math.max(0,hr.width-mr.width-8)+"px"}
function pop(anchor,items,pick,del){
 var same=menu&&menuAnchor===anchor;closeMenu();if(same)return;
 var m=document.createElement("div");m.className="glass tp-menu";
 items.forEach(function(it,i){var r=document.createElement("div");r.className="tp-mi"+(it.on?" on":"");
  r.innerHTML='<button type="button" class="tp-mb"><i>'+(it.on?IC.ck:"")+'</i><span></span></button>'+(del&&it.del!==false?'<button type="button" class="tp-md" aria-label="Delete">'+IC.x+'</button>':"");
  r.querySelector("span").textContent=it.t;
  r.querySelector(".tp-mb").addEventListener("click",function(){closeMenu();pick(it,i)});
  var d=r.querySelector(".tp-md");if(d)d.addEventListener("click",function(){closeMenu();del(it,i)});
  m.appendChild(r)});
 menu=m;menuAnchor=anchor;place(m,anchor)}
function stepRow(lbl,get,set,lo,hi,st,fmt){
 var r=document.createElement("div");r.className="tp-st";r.innerHTML='<span>'+lbl+'</span><button type="button" data-d="-1">-</button><b></b><button type="button" data-d="1">+</button>';
 var b=r.querySelector("b");function sh(){b.textContent=fmt(get())}sh();
 r.addEventListener("click",function(e){var x=e.target.closest("button");if(!x)return;var v=Math.max(lo,Math.min(hi,get()+(+x.dataset.d)*st));set(v);sh()});return r}
function optMenu(anchor){
 var same=menu&&menuAnchor===anchor;closeMenu();if(same)return;var l=src();if(!l)return;var tr=cur(l);
 var m=document.createElement("div");m.className="glass tp-menu tp-opts";
 m.appendChild(stepRow("Search range",function(){return tr.o.R},function(v){tr.o.R=v;E.save()},10,50,4,function(v){return v+" px"}));
 m.appendChild(stepRow("Min. match",function(){return tr.o.m},function(v){tr.o.m=v;E.save()},30,90,5,function(v){return v+"%"}));
 m.appendChild(stepRow("Adapt template",function(){return tr.o.a},function(v){tr.o.a=v;E.save()},0,20,1,function(v){return v+"%"}));
 m.appendChild(stepRow("Warp smoothness",function(){return warp},function(v){warp=v},0,100,10,function(v){return v+"%"}));
 var rs=document.createElement("button");rs.type="button";rs.className="tp-rst";rs.textContent="Reset track";
 rs.addEventListener("click",function(){closeMenu();reset()});m.appendChild(rs);
 menu=m;menuAnchor=anchor;place(m,anchor)}
document.addEventListener("pointerdown",function(e){if(menu&&!menu.contains(e.target)&&!(menuAnchor&&menuAnchor.contains(e.target)))closeMenu()},true);

/* ------------------------------------------------ analyze ------------------------------------------------ */
async function analyze(dir,one){
 var l=src();if(!l)return;
 if(busy){T.stop();setHint("Stopping...");return}
 var tr=cur(l);
 if(S.t<l.s||S.t>l.s+l.d){toast("Move the playhead onto the clip first");return}
 pause();
 var n=np(tr),dt=fpsDt(),k=K(l,tr),start=null;
 if(tr.pt&&Math.abs(tr.pt.t-S.t)<dt*.6&&tr.pt.s.length>=n)start=tr.pt.s.slice(0,n);
 else if(k&&k.n===n){var ts=srcT(l),best=null,bd=1e9;rows(k).forEach(function(r){var dd=Math.abs(r[0]-ts);if(dd<bd){bd=dd;best=r}});
  if(best&&bd<dt*.75){start=[];for(var i=0;i<n;i++)start.push([best[1+2*i],best[2+2*i]])}}
 if(!start){toast(n>1?"Place "+n+" track points on this frame first":"Place the track point on this frame first");return}
 busy=true;runDir=dir+":"+(one?1:0);hintMsg="";prog(0);setMini(true);render();
 var res=null,bad=null;
 try{res=await T.run(l,start,function(f){prog(f);0},{dir:dir,one:one,R:tr.o.R,minS:tr.o.m/100,ad:tr.o.a/100})}
 catch(x){bad=x&&x.message}
 busy=false;runDir=null;prog(0);
 if(!on||!byId(l.i)){return}
 if(bad){toast(bad==="edge"?"Pick a point further from the edge":"Tracking failed on this clip");render();return}
 if(!res||res.rows.length<1){render();return}
 var old=(k&&k.n===n)?rows(k):[],lo=res.rows[0][0],hi=res.rows[res.rows.length-1][0];
 var merged=old.filter(function(r){return r[0]<lo-1e-4||r[0]>hi+1e-4}).concat(res.rows).sort(function(a,b){return a[0]-b[0]});
 E.push();setK(l,tr,{r:+res.tRef.toFixed(4),n:n,d:flat(merged)});S.lastTrk=l.i;E.save();
 if(one&&A.setT){A.setT(Math.max(l.s,Math.min(l.s+l.d,S.t+dir*dt)))}
 if(res.lost!=null)toast("Lost the feature at "+res.lost.toFixed(1)+"s");
 render()}

/* ------------------------------------------------ automatic: Track Camera / Warp Stabilizer ------------------------------------------------ */
async function auto(warpMode){
 var l=src(),T3=A.T3;if(!l||busy)return;
 if(!T3||!T3.solve||!T3.apply||!FX||!FX.mk){toast("3D camera solver is not available");return}
 if(S.t<l.s||S.t>l.s+l.d){toast("Move the playhead onto the clip first");return}
 pause();E.push();
 var tr=mk(l,warpMode?"stabilize":"transform");tr.R=true;tr.S=true;l.trkS.push(tr);activate(l,tr);
 l.fx=l.fx||[];var e=FX.mk("trk3d");l.fx.push(e);E.save();
 busy=true;runDir=null;render();
 try{await T3.solve(l,l.fx.indexOf(e))}catch(x){}
 var ok=!!(l.fx.indexOf(e)>=0&&e.v&&e.v.t3);
 if(ok)T3.apply(l,l.fx.indexOf(e));
 var ix=l.fx.indexOf(e);if(ix>=0)l.fx.splice(ix,1);
 busy=false;
 if(!ok||!l.trk){var q=l.trkS.indexOf(tr);if(q>=0)l.trkS.splice(q,1);delete l.trk;
  var f=l.trkS[0];if(f){l.trkA=f.id;if(f.k){l.trk=f.k;f.k=null}}
  E.save();A.redraw&&A.redraw();render();return}
 E.save();
 if(warpMode){T.attach(l,{sl:l,data:l.trk,stab:true,smooth:.2+warp/100*2.8,pos:true,rot:true,scl:true})}
 else toast("Camera solved - choose a Motion Target, then Apply");
 A.redraw&&A.redraw();render()}

/* ------------------------------------------------ apply / reset ------------------------------------------------ */
function apply(){
 var l=src();if(!l||busy)return;var tr=cur(l),k=K(l,tr);
 if(!k){toast("Analyze the track first");return}
 var ty=tr.ty,pin=ty==="pcorner"||ty==="ppin";
 if(ty==="raw"){toast("Raw track data is stored on the layer - no keyframes written");return}
 if(ty==="stabilize"){T.attach(l,{sl:l,data:k,stab:true,smooth:0,pos:tr.P,rot:tr.R,scl:tr.S});render();return}
 var tg=byId(tr.tg);if(!tg||tg===l||tg.k==="aud"){toast("Choose a Motion Target with Edit Target...");return}
 T.attach(tg,{sl:l,data:k,pos:pin?true:tr.P,rot:pin?true:tr.R,scl:pin?true:tr.S});render()}
function reset(){
 var l=src();if(!l||busy)return;var tr=cur(l);if(!K(l,tr)&&!tr.pt)return;
 E.push();setK(l,tr,null);tr.pt=null;E.save();hintMsg="";render()}

/* ------------------------------------------------ minimize / maximize ------------------------------------------------ */
function setMini(v){v=!!v;if(v===mini&&el.classList.contains("v2")===v)return;mini=v;closeMenu();el.classList.toggle("v2",v);dver++;draw()}
/* ------------------------------------------------ buttons ------------------------------------------------ */
function newTrack(ty){
 var l=src();if(!l)return;var tr=cur(l);
 if(K(l,tr)||tr.pt){tr=mk(l,ty);l.trkS.push(tr);activate(l,tr)}else{tr.ty=ty}
 tr.P=true;tr.R=false;tr.S=false;E.save();hintMsg="";render()}
el.addEventListener("click",function(e){
 var b=e.target.closest("button");if(!b||!el.contains(b))return;var l=src();
 if(b.id==="tpX"){TP.close(true);return}
 if(b.id==="tpSw"){setMini(!mini);return}
 if(b.id==="tpP"){var po=$("#tpPos"),sh=po.classList.toggle("on");po.setAttribute("aria-hidden",sh?"false":"true");b.classList.toggle("pon",sh);return}
 if(!l)return;
 if(b.classList.contains("dis"))return;
 var tr=cur(l);
 if(b.dataset.m){var m=b.dataset.m;closeMenu();if(m==="cam")auto(false);else if(m==="warp")auto(true);else newTrack(m);return}
 if(b.dataset.a){var a=b.dataset.a.split(":");closeMenu();analyze(+a[0],a[1]==="1");return}
 if(b.dataset.c){var c=b.dataset.c;tr[c]=!tr[c];if(tr.pt&&tr.pt.s.length>np(tr))tr.pt.s.length=np(tr);E.save();render();return}
 if(b.id==="tpApply"){closeMenu();apply();return}
 if(b.id==="tpOpt"){optMenu(b);return}
 if(b.id==="tpSrc"){pop(b,vids().map(function(x){return {t:lname(x),on:x.i===srcId,id:x.i}}),function(it){srcId=it.id;hintMsg="";render();draw()});return}
 if(b.id==="tpCur"){pop(b,l.trkS.map(function(q){return {t:q.nm,on:q.id===l.trkA,id:q.id}}),
   function(it){var q=l.trkS.filter(function(z){return z.id===it.id})[0];if(q){activate(l,q);E.save();hintMsg="";render();draw()}},
   function(it){var q=l.trkS.filter(function(z){return z.id===it.id})[0];if(!q)return;E.push();
    if(l.trkA===q.id)delete l.trk;l.trkS.splice(l.trkS.indexOf(q),1);
    if(!l.trkS.length){var n=mk(l);l.trkS.push(n);l.trkA=n.id}else if(l.trkA===q.id){var f=l.trkS[0];l.trkA=f.id;if(f.k){l.trk=f.k;f.k=null}}
    E.save();hintMsg="";render();draw()});return}
 if(b.id==="tpTy"){pop(b,TYPES.map(function(q){return {t:q[1],on:q[0]===tr.ty,id:q[0]}}),function(it){
   tr.ty=it.id;if(tr.pt&&tr.pt.s.length>np(tr))tr.pt.s.length=np(tr);E.save();hintMsg="";render();draw()});return}
 if(b.id==="tpEdit"){var L=allL().filter(function(x){return x!==l&&x.k!=="aud"});
  if(!L.length){toast("Add another layer to use as the target");return}
  pop(b,L.map(function(x){return {t:lname(x),on:x.i===tr.tg,id:x.i}}),function(it){tr.tg=it.id;E.save();render()});return}
});

/* ------------------------------------------------ track points on the canvas ------------------------------------------------ */
function shown(l,tr){
 var n=np(tr),dt=fpsDt();
 if(tr.pt&&Math.abs(tr.pt.t-S.t)<dt*.6&&tr.pt.s.length)return tr.pt.s;
 var k=K(l,tr);if(k&&S.t>=l.s&&S.t<=l.s+l.d){var ts=srcT(l),best=null,bd=1e9;rows(k).forEach(function(r){var d=Math.abs(r[0]-ts);if(d<bd){bd=d;best=r}});
  if(best&&bd<dt*.8){var o=[];for(var i=0;i<k.n;i++)o.push([best[1+2*i],best[2+2*i]]);return o}}
 return []}
function fitOv(){
 if(!ov)return;var cv=$("#canvas");if(!cv)return;var c=cv.getBoundingClientRect(),p=el.getBoundingClientRect(),b=0;
 if(on&&p.height>0&&p.top<c.bottom&&p.bottom>c.top)b=Math.max(0,Math.min(c.height,c.bottom-p.top));
 ov.style.bottom=b+"px"}
function draw(){
 if(!ov)return;fitOv();var l=src();var tr=l&&cur(l),pts=l?shown(l,tr):[],r=ov.getBoundingClientRect(),i;
 while(ov.children.length>pts.length)ov.removeChild(ov.lastChild);
 while(ov.children.length<pts.length){var d=document.createElement("div");d.className="tp-pt";d.innerHTML="<i></i><u></u>";ov.appendChild(d)}
 for(i=0;i<pts.length;i++){var c=MD.srcToComp(l,S.t,pts[i][0],pts[i][1]),p=c&&MD.compToTap(c[0],c[1]),d2=ov.children[i];
  if(!p){d2.style.display="none";continue}d2.style.display="";d2.dataset.i=i;d2.classList.toggle("b",i%2===1);
  d2.style.left=(p[0]-r.left)+"px";d2.style.top=(p[1]-r.top)+"px"}}
function pointFromEvent(e,l){
 var c=MD.tapToComp(e.clientX,e.clientY);if(!c)return null;var s=MD.compToSrc(l,S.t,c[0],c[1]),m=MD.meta(l.mid);
 if(!s||!m||s[0]<0||s[1]<0||s[0]>=m.w||s[1]>=m.h)return null;return s}
function mkOv(){
 var host=$("#canvas");if(!host)return;rmOv();
 ov=document.createElement("div");ov.className="tp-ov";host.appendChild(ov);
 ov.addEventListener("pointerdown",function(e){
  var l=src();if(!l||busy)return;e.preventDefault();e.stopPropagation();closeMenu();
  if(S.t<l.s||S.t>l.s+l.d){toast("Move the playhead onto the clip first");return}
  var tr=cur(l),n=np(tr),s=pointFromEvent(e,l);if(!s){toast("Tap on the video");return}
  var cur0=shown(l,tr);
  /* grab the nearest existing point */
  var r=ov.getBoundingClientRect(),bi=-1,bd=1e9;
  [].forEach.call(ov.children,function(d,i){var x=r.left+parseFloat(d.style.left),y=r.top+parseFloat(d.style.top),dd=Math.hypot(e.clientX-x,e.clientY-y);if(dd<bd){bd=dd;bi=i}});
  var here=tr.pt&&Math.abs(tr.pt.t-S.t)<fpsDt()*.6;
  if(!here){tr.pt={t:S.t,s:cur0.slice(0,n)}}
  if(bi>=0&&bd<60){drag={i:bi,id:e.pointerId}}
  else if(tr.pt.s.length<n){tr.pt.s.push(s);drag={i:tr.pt.s.length-1,id:e.pointerId}}
  else{var k=bi>=0?bi:0;tr.pt.s[k]=s;drag={i:k,id:e.pointerId}}
  try{ov.setPointerCapture(e.pointerId)}catch(x){}
  setMini(true);hintMsg="";render();draw()});
 ov.addEventListener("pointermove",function(e){
  if(!drag||e.pointerId!==drag.id)return;var l=src();if(!l)return;var tr=cur(l),s=pointFromEvent(e,l);if(!s||!tr.pt)return;
  tr.pt.s[drag.i]=s;draw()});
 var up=function(e){if(drag&&e.pointerId===drag.id){drag=null;E.save();render()}};
 ov.addEventListener("pointerup",up);ov.addEventListener("pointercancel",up)}
function rmOv(){if(ov&&ov.parentNode)ov.parentNode.removeChild(ov);ov=null;drag=null}

/* keep the points glued to the footage while scrubbing / playing */
var lastSig="";
function loop(){
 if(!on)return;var cv=$("#canvas"),r=cv&&cv.getBoundingClientRect(),pb=el.getBoundingClientRect(),sig=S.t+"|"+(r?r.left+","+r.top+","+r.width+","+r.height:"")+"|"+Math.round(pb.top)+"|"+dver;
 if(sig!==lastSig){lastSig=sig;draw()}requestAnimationFrame(loop)}
var pr0=A.onRender;A.onRender=function(){if(pr0)pr0.apply(this,arguments);if(on){if(!src()){TP.close();return}if(!busy)render()}};

/* ------------------------------------------------ the orb flies between the blue switch and the notch (same FLIP as the transform panel) ------------------------------------------------ */
var orb=$("#tpApply"),fab=$("#btnAdd"),pill=$("#toolPill"),flyT=0;
function fabClean(){clearTimeout(flyT);if(fab){fab.style.transition="";fab.style.opacity=""}}
function orbTo(fr){var or=orb.getBoundingClientRect();
 orb.style.transform="translate("+(fr.left+fr.width/2-or.left-or.width/2).toFixed(1)+"px,"+(fr.top+fr.height/2-or.top-or.height/2).toFixed(1)+"px) scale("+(fr.width/or.width).toFixed(3)+")"}
function flyIn(fr){orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
 fabClean();orb.classList.remove("live");orb.classList.add("star");orb.style.transition="none";orb.style.transform="";
 if(!fr||fr.width<4){orb.classList.add("show");orb.style.transition="";requestAnimationFrame(function(){orb.classList.remove("star");orb.classList.add("live")});return}
 orbTo(fr);orb.classList.add("show");void orb.offsetWidth;
 orb.style.transition="transform .64s cubic-bezier(.2,1,.3,1),opacity .18s ease,box-shadow .2s ease";
 orb.style.transform="";orb.classList.remove("star");
 flyT=setTimeout(function(){orb.style.transition="";orb.classList.add("live")},560)}
function flyOut(){
 if(!fab){hideOrb();return}
 fab.style.transition="none";fab.style.opacity="0";tools.classList.remove("mv");tools.classList.add("open");if(pill)pill.setAttribute("aria-hidden","false");
 void fab.offsetWidth;var fr=fab.getBoundingClientRect();
 orb.classList.remove("live");
 if(fr.width<4){orb.classList.remove("show");fabClean();return}
 orb.style.transition="transform .46s cubic-bezier(.32,.72,0,1)";orbTo(fr);var F=fab;F.style.opacity="";if(F.animate){F.animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],460);orb.animate([{opacity:1},{opacity:1,offset:.45},{opacity:0}],{duration:460,fill:"forwards"})}orb.classList.add("star");
 flyT=setTimeout(function(){fab.style.transition="none";fab.style.opacity="";orb.style.transition="none";orb.classList.remove("show");orb.getAnimations&&orb.getAnimations().forEach(function(a){a.cancel()});
  void orb.offsetWidth;orb.style.transform="";orb.style.transition="";fab.style.transition=""},470)}
function hideOrb(){orb.classList.remove("live","show");orb.style.transition="";orb.style.transform=""}

/* ------------------------------------------------ open / close ------------------------------------------------ */
TP.open=function(l){
 if(!l||l.k!=="vid"||!l.mid){var v=vids()[0];if(!v){toast("Select a video layer first");return}l=v}
 var fr0=fab?fab.getBoundingClientRect():null;srcId=l.i;ensure(l);hintMsg="";on=true;mini=false;el.classList.remove("v2");$("#tpPos").classList.remove("on");$("#tpP").classList.remove("pon");ring(0);
 el.setAttribute("aria-hidden","false");document.body.classList.add("trkp-on");ed.classList.add("trk-on");if(tools)tools.classList.add("mv");render();mkOv();lastSig="";el.classList.add("on");flyIn(fr0);requestAnimationFrame(function(){draw();loop()})};
TP.close=function(restore){
 if(!on&&!el.classList.contains("on"))return;
 on=false;closeMenu();rmOv();document.body.classList.remove("trkp-on");ed.classList.remove("trk-on");el.classList.remove("on");
 if(restore===true)flyOut();else{tools.classList.remove("mv");fabClean();hideOrb()}el.setAttribute("aria-hidden","true");
 if(busy)T.stop()};
TP.isOn=function(){return on};
})();
