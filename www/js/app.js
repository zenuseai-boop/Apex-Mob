/* Apex Cut mobile — UI layer (home / new-project glass panel / editor shell) */
(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};

var RATIOS=[["16:9",16,9],["9:16",9,16],["1:1",1,1],["4:3",4,3],["4:5",4,5],["3:4",3,4],["21:9",21,9],["Custom",1,1]];
var RES=["720p","1080p","2K","4K"], FPS=["24fps","30fps","60fps","90fps","120fps"];
var KEY="apexcut.projects.v1";
var PPS=9.8; /* design px per second (matches 0.98rem/s in css) */

var seeds=[]; /* no demo projects: Recent Projects starts empty */
var BGS=["linear-gradient(#1c1a44,#352c70)","linear-gradient(135deg,#0f3d6e,#2b1a6b)","linear-gradient(135deg,#4a1d5e,#1a2a6e)"];

var S={projects:load(),panel:{ratio:0,res:"1080p",fps:"90fps",custom:null},cur:null,t:0,playing:false,raf:0,last:0,layers:[]};

function load(){try{var v=JSON.parse(localStorage.getItem(KEY));if(v&&v.length){v=v.filter(function(p){if(!/^s[1-4]$/.test(p.id))return true;try{return !!localStorage.getItem("apexcut.tl."+p.id)}catch(e){return false}});return v}}catch(e){}return seeds.slice()}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S.projects))}catch(e){}}

/* ---------- toast ---------- */
var tt;function toast(m){var t=$("#toast");t.textContent=m;t.classList.add("on");void t.offsetWidth;requestAnimationFrame(function(){try{if(window.AX&&AX.redraw)AX.redraw()}catch(e){}});clearTimeout(tt);tt=setTimeout(function(){t.classList.remove("on")},1600)}

/* ---------- history / layers (Android back) ---------- */
function pushLayer(n){S.layers.push(n);history.pushState({l:n},"")}
window.addEventListener("popstate",function(){if(S.layers[S.layers.length-1]==="editor"&&window.AX&&AX.E&&AX.E.backStep&&AX.E.backStep()){history.pushState({l:"editor"},"");return}var n=S.layers.pop();if(n==="panel")hidePanel();else if(n==="settings")hideSet();else if(n==="editor")hideEditor()});

/* ---------- home ---------- */
function ratioOf(p){var m=/^(\d+):(\d+)$/.exec(p.ratio);return m?[+m[1],+m[2]]:[16,9]}
function durOf(p){ /* project length = end of the last top-level layer (saved by the timeline) */
 try{var m=JSON.parse(localStorage.getItem("apexcut.tl."+p.id));if(m&&m.L&&m.L.length){var e=0;m.L.forEach(function(l){e=Math.max(e,(+l.s||0)+(+l.d||0))});return e}}catch(x){}
 return 0}
function mmss(s){s=Math.round(s);return ("0"+Math.floor(s/60)).slice(-2)+":"+("0"+(s%60)).slice(-2)}
window.ApexPhotoProj=function(id,m){var p=S.projects.filter(function(x){return x.id===id})[0];if(!p){p={id:id,kind:"photo",name:"Photo "+(S.projects.filter(function(x){return x.kind==="photo"}).length+1)};S.projects.unshift(p)}p.pid=id;p.snap=m.snap;p.w=m.w;p.h=m.h;save();renderGrid()};
function renderGrid(){
 $("#grid").innerHTML=S.projects.map(function(p){
  var icon="";
  if(p.kind==="photo")return '<div class="card" data-id="'+p.id+'"><div class="thumb real" style="background:#05070b url('+p.snap+') center/contain no-repeat"><span class="cdur">Photo</span></div><div class="cinfo"><div class="ctx"><div class="cname">'+esc(p.name)+'</div><div class="cmeta">'+p.w+' \u00d7 '+p.h+'</div></div><button class="cdots" data-dots="'+p.id+'" aria-label="More"><svg><use href="#i-dots"/></svg></button></div></div>';
  var d=mmss(durOf(p));
  return '<div class="card" data-id="'+p.id+'">'+
   '<div class="thumb'+(p.snap?" real":"")+'" style="'+(p.snap?"background:#05070b url("+p.snap+") center/"+(ratioOf(p)[0]/ratioOf(p)[1]>=1.3?"cover":"contain")+" no-repeat":"background:#000")+'">'+icon+
   '<span class="cdur">'+d+'</span></div>'+
   '<div class="cinfo"><div class="ctx"><div class="cname">'+esc(p.name)+'</div>'+
   '<div class="cmeta">'+d+' \u00b7 '+esc(p.res||"1080p")+' \u00b7 '+esc(p.fps||"30fps")+'</div></div>'+
   '<button class="cdots" data-dots="'+p.id+'" aria-label="More"><svg><use href="#i-dots"/></svg></button></div></div>';
 }).join("");
}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
$("#grid").addEventListener("click",function(e){
 var d=e.target.closest("[data-dots]");
 if(d){e.stopPropagation();openCardMenu(d,d.dataset.dots);return}
 var c=e.target.closest(".card");if(c){var p=S.projects.filter(function(x){return x.id===c.dataset.id})[0];if(p&&p.kind==="photo")openPhoto(p);else if(p)openEditor(p)}
});
var menuFor=null;
function openCardMenu(btn,id){
 var m=$("#cardMenu"),r=btn.getBoundingClientRect(),ar=$("#app").getBoundingClientRect();
 m.dataset.sure="";m.innerHTML='<button data-a="rename">Rename</button><button data-a="del" class="danger">Delete</button>';
 m.style.left=Math.max(8,Math.min(r.left+r.width/2-ar.left-80,ar.width-170))+"px";
 m.style.top=(r.bottom+4)+"px";menuFor=id;m.classList.add("on");
}
$("#cardMenu").addEventListener("click",function(e){
 var a=e.target.dataset.a;if(!a)return;if(a==="del"&&!this.dataset.sure){this.dataset.sure="1";e.target.textContent="Tap again";e.target.classList.add("sure");return}this.classList.remove("on");
 var i=S.projects.findIndex(function(x){return x.id===menuFor});if(i<0)return;
 if(a==="del"){S.projects.splice(i,1);save();renderGrid()}
 else{var pr=S.projects[i];askText("Rename",pr.name).then(function(n){if(n){pr.name=n.slice(0,24);save();renderGrid()}})}
});
document.addEventListener("pointerdown",function(e){if(!e.target.closest("#cardMenu")&&!e.target.closest("[data-dots]"))$("#cardMenu").classList.remove("on");
 if(!e.target.closest(".prow")&&!e.target.closest(".gmenu"))closeMenus()});

function openPhoto(p){if(window.ApexPhoto)return ApexPhoto(p);if(window._phL)return;window._phL=1;var c=document.createElement("link");c.rel="stylesheet";c.href="css/photo.css";var j=document.createElement("script");j.src="js/photo.js";j.onerror=function(){window._phL=0};c.onload=function(){document.head.appendChild(j)};j.onload=function(){ApexPhoto(p)};c.onerror=function(){window._phL=0};document.head.appendChild(c)}
$("#btnFiles").onclick=function(){openPhoto()};
$("#btnAll").onclick=function(){var g=$("#grid");g.scrollTo({top:0,behavior:"smooth"})};

/* ---------- app settings panel (gear) : blurred backdrop like New Project ---------- */
function arOn(){try{return localStorage.getItem("apexcut.autoArrange")!=="0"}catch(e){return true}}
function lbOff(){try{return localStorage.getItem("apex-nolabels")==="1"}catch(e){return false}}
function vtOn(){return !!(window.AX&&AX.DOCK&&AX.DOCK.isVert())}
function syncSet(){$("#setVt").classList.toggle("on",vtOn());$("#setAr").classList.toggle("on",arOn());$("#setLb").classList.toggle("on",!lbOff())}
function showSet(){syncSet();$("#setScrim").classList.add("on")}
function hideSet(){$("#setScrim").classList.remove("on")}
$("#btnSettings").onclick=function(){showSet();pushLayer("settings")};
$("#setX").onclick=function(){history.back()};
$("#setScrim").addEventListener("click",function(e){if(e.target===this)history.back()});
$("#setAr").onclick=function(){try{localStorage.setItem("apexcut.autoArrange",arOn()?"0":"1")}catch(e){}syncSet()};
$("#setVt").onclick=function(){if(AX.DOCK)AX.DOCK.setVert(!vtOn());syncSet()};
$("#setLb").onclick=function(){var off=!lbOff();document.body.classList.toggle("nolabels",off);try{localStorage.setItem("apex-nolabels",off?"1":"0")}catch(e){}syncSet()};

/* ---------- new project panel ---------- */
function renderRatios(){
 $("#ratios").innerHTML=RATIOS.map(function(r,i){
  var custom=r[0]==="Custom",label=custom&&S.panel.custom?S.panel.custom:r[0],ic;
  if(!custom){var s=5/Math.max(r[1],r[2]);ic='<b style="width:'+(r[1]*s)+'rem;height:'+(r[2]*s)+'rem"></b>'}
  else ic='<b class="dash" style="width:4.4rem;height:4.4rem"></b>';
  return '<button class="rt'+(i===S.panel.ratio?" sel":"")+'" data-i="'+i+'" type="button"><div class="ico">'+ic+'</div>'+label+'</button>';
 }).join("");
}
$("#ratios").addEventListener("click",function(e){
 var b=e.target.closest(".rt");if(!b)return;var i=+b.dataset.i;
 if(RATIOS[i][0]==="Custom"){
  askText("Custom ratio (W:H)",S.panel.custom||"5:7").then(function(v){
   var m=v&&/^\s*(\d{1,3})\s*[:x\/]\s*(\d{1,3})\s*$/.exec(v);
   if(!m){if(v)toast("Use W:H, e.g. 5:7");return}
   S.panel.custom=(+m[1])+":"+(+m[2]);S.panel.ratio=i;renderRatios()});
  return;
 }
 S.panel.ratio=i;renderRatios();
});
function buildMenu(id,list,key,out){
 var m=$("#"+id);
 m.innerHTML=list.map(function(o){return '<button type="button" class="'+(o===S.panel[key]?"cur":"")+'">'+o+'</button>'}).join("");
 $$("button",m).forEach(function(b){b.onclick=function(e){e.stopPropagation();S.panel[key]=b.textContent;$("#"+out).textContent=b.textContent;m.classList.remove("on");buildMenu(id,list,key,out)}});
}
function closeMenus(){$$(".gmenu:not(.card-menu)").forEach(function(m){m.classList.remove("on")})}
function toggleMenu(id){var m=$("#"+id),was=m.classList.contains("on");closeMenus();if(was)return;
 var b=$(id==="menuRes"?"#selRes":"#selFps").getBoundingClientRect(),ar=$("#app").getBoundingClientRect();
 m.style.left=(b.left-ar.left)+"px";m.style.width=b.width+"px";m.style.top=(b.bottom-ar.top+6)+"px";m.classList.add("on");
 if(m.getBoundingClientRect().bottom>ar.bottom-8)m.style.top=(b.top-ar.top-m.offsetHeight-6)+"px"}
$("#selRes").onclick=function(e){e.stopPropagation();toggleMenu("menuRes")};
$("#selFps").onclick=function(e){e.stopPropagation();toggleMenu("menuFps")};
$("#panel").addEventListener("pointerdown",function(e){if(!e.target.closest(".prow"))closeMenus()});
$("#pname").addEventListener("input",function(){$("#pCreate").classList.toggle("ready",this.value.trim().length>0)});

function showPanel(){
 buildMenu("menuRes",RES,"res","resV");buildMenu("menuFps",FPS,"fps","fpsV");
 S.panel.ratio=0;S.panel.custom=null;$("#resV").textContent=S.panel.res;$("#fpsV").textContent=S.panel.fps;
 $("#pname").value="";$("#pCreate").classList.remove("ready");renderRatios();
 $("#scrim").classList.add("on");
}
function hidePanel(){closeMenus();$("#scrim").classList.remove("on");$("#pname").blur()}
$("#btnNew").onclick=function(){showPanel();pushLayer("panel")};
$("#pCancel").onclick=function(){history.back()};
$("#pClose").onclick=function(){history.back()};
$("#scrim").addEventListener("click",function(e){if(e.target===this)history.back()});
$("#pCreate").onclick=function(){
 var name=$("#pname").value.trim();
 if(!name){var n=1;S.projects.forEach(function(p){var m=/^Project (\d+)$/.exec(p.name);if(m)n=Math.max(n,+m[1]+1)});name="Project "+n}
 var r=RATIOS[S.panel.ratio],rs=r[0]==="Custom"?S.panel.custom:r[0];
 var p={id:"p"+Date.now(),name:name.slice(0,24),ratio:rs,res:S.panel.res,fps:S.panel.fps,bg:BGS[S.projects.length%BGS.length],kind:"star"};
 S.projects.unshift(p);save();renderGrid();
 /* panel -> editor: swap the history entry */
 S.layers.pop();hidePanel();S.layers.push("editor");history.replaceState({l:"editor"},"");openEditor(p,true);
};

/* ---------- editor ---------- */
var barHeights=[10,22,32,16,28,36,20,12,26,34,18,30,38,24,14,28,34,20,10,26,32,16,24,36,18,28,22,12,30,26,16,34,20,28,14,32,22,10,26,36,18,24,30,16,28,34,20,12,26,32];
function buildTimeline(){}
function fmt(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+":"+("0"+(s%60)).slice(-2)}
/* playhead turns green while it sits on / sweeps across a marker */
var hitTm=0,holdUntil=0;
function setHit(on){var h=$("#head");if(h)h.classList.toggle("hit",on)}
function checkHit(a,b){
 var E=window.AX&&window.AX.E,M=E&&E.M&&E.M();if(!M||!M.K||!M.K.length){setHit(false);return}
 var lo=Math.min(a,b),hi=Math.max(a,b),near=false,cross=false;
 M.K.forEach(function(m){if(Math.abs(b-m)<=.06)near=true;if(a!==b&&m>=lo&&m<=hi)cross=true});
 if(cross){holdUntil=performance.now()+110;clearTimeout(hitTm);hitTm=setTimeout(function(){checkHit(S.t,S.t)},130)}
 setHit(near||performance.now()<holdUntil)}
/* --t is set ONLY on the few elements that use it (registered non-inheriting in css), so moving the playhead does not restyle every clip */
var LINS=null,RINE=null,MKLE=null;
function placeT(){var t=S.t;if(!LINS){LINS=$("#tl").getElementsByClassName("lin");RINE=$("#rin");MKLE=$("#mkl")}
 for(var i=0;i<LINS.length;i++)LINS[i].style.setProperty("--t",t);RINE.style.setProperty("--t",t);MKLE.style.setProperty("--t",t)}
function setT(v){var pv=S.t;S.t=Math.max(0,Math.min(600,v));placeT();$("#bubble").textContent=fmt(S.t);checkHit(pv,S.t);if(window.AX&&AX.onT)AX.onT()}
function fitCanvas(){
 if(!S.cur)return;var st=$("#stage"),c=$("#canvas"),r=ratioOf(S.cur),w=st.clientWidth,h=st.clientHeight;
 var cw=w,ch=w*r[1]/r[0];if(ch>h){ch=h;cw=h*r[0]/r[1]}
 c.style.width=cw+"px";c.style.height=ch+"px";
}
function openEditor(p,fresh){
 S.cur=p;$("#edTitle").textContent=p.name;buildTimeline();setT(0);if(window.AX&&AX.open)AX.open(p);
 $("#home").classList.add("off-l");$("#editor").classList.remove("off-r");
 requestAnimationFrame(fitCanvas);setTimeout(fitCanvas,260);
 if(!fresh)pushLayer("editor");
}
function snapCur(){ /* keep a real frame of the project for the home screen */
 try{var p=S.cur;if(!p||!window.AX||!AX.MD||!AX.MD.draw||!AX.E||!AX.E.M())return;var M=AX.E.M(),r=ratioOf(p);
  if(!M.L||!M.L.length){delete p.snap;save();return}
  var tm=S.t,cov=M.L.some(function(l){return !l.h&&tm>=l.s-1e-6&&tm<=l.s+l.d+1e-6});
  if(!cov)tm=Math.min.apply(0,M.L.map(function(l){return l.s}))+.05;
  var W=360,H=Math.max(2,Math.round(W*r[1]/r[0])),c=document.createElement("canvas");c.width=W;c.height=H;
  AX.MD.draw(c.getContext("2d"),W,H,tm,"export");p.snap=c.toDataURL("image/jpeg",.72);save()}catch(e){}}
function hideEditor(){stop();if(window.AX&&AX.RP&&AX.RP.clear)AX.RP.clear();snapCur();renderGrid();$("#editor").classList.add("off-r");$("#home").classList.remove("off-l")}
$("#edBack").onclick=function(){if(window.AX&&AX.E&&AX.E.backStep&&AX.E.backStep())return;history.back()};
$("#edSettings").onclick=function(){toast(S.cur.ratio+" · "+S.cur.res+" · "+S.cur.fps)};
$("#edExport").onclick=function(){toast("Export — coming soon")};
window.addEventListener("resize",fitCanvas);

function play(){if(S.playing)return;
 var en=window.AX&&AX.MD?AX.MD.endT():0;if(en>0&&S.t>=en-.05)setT(0);
 if(window.AX&&AX.RP){if(AX.RP.busy()){AX.RP.halt();return}var rt=AX.RP.tryPlay();if(rt==="render")return;if(rt){S.playing=true;document.body.classList.add("fastui");$("#playIco").innerHTML='<use href="#i-pause"/>';return}} /* RAM preview cache is valid -> play it (perfectly smooth) */
 S.playing=true;document.body.classList.add("fastui");S.last=performance.now();$("#playIco").innerHTML='<use href="#i-pause"/>';if(window.AX&&AX.onPlay)AX.onPlay();
 (function loop(n){if(!S.playing)return;var d=Math.min(.25,(n-S.last)/1000);S.last=n;setT(S.t+d);
  var e2=window.AX&&AX.MD?AX.MD.endT():0;if(S.t>=600||(e2>0&&S.t>=e2)){if(e2>0&&S.t>e2)setT(e2);stop();return}S.raf=requestAnimationFrame(loop)})(S.last)}
function stop(){if(window.AX&&AX.RP&&AX.RP.halt)AX.RP.halt();var was=S.playing;S.playing=false;document.body.classList.remove("fastui");cancelAnimationFrame(S.raf);$("#playIco").innerHTML='<use href="#i-play"/>';if(was&&window.AX&&AX.onStop)AX.onStop()}
$("#btnPlay").onclick=function(){S.playing?stop():play()};
$("#btnPrev").onclick=function(){setT(S.t-1)};
$("#btnNext").onclick=function(){setT(S.t+1)};
$("#btnList").onclick=function(){toast("Layers — coming soon")};
$("#btnMark").onclick=function(){toast("Marker "+fmt(S.t))};
$("#btnUndo").onclick=function(){};$("#btnRedo").onclick=function(){};
$$(".eye").forEach(function(b){b.onclick=function(){var h=b.classList.toggle("hid");b.querySelector("use").setAttribute("href",h?"#i-eyeoff":"#i-eye");b.parentNode.classList.toggle("dim",h)}});

/* ---------- glass text dialog (replaces prompt()) ---------- */
function askText(title,val){return new Promise(function(res){
 var d=$("#dlg"),i=$("#dlgIn");$("#dlgT").textContent=title;i.value=val||"";d.classList.add("on");
 setTimeout(function(){i.focus();i.select()},260);
 function done(v){d.classList.remove("on");i.blur();d.onclick=i.onkeydown=$("#dlgOk").onclick=$("#dlgNo").onclick=null;res(v)}
 $("#dlgOk").onclick=function(){done(i.value.trim()||null)};$("#dlgNo").onclick=function(){done(null)};
 d.onclick=function(e){if(e.target===d)done(null)};
 i.onkeydown=function(e){if(e.key==="Enter")done(i.value.trim()||null)};
})}

window.AX={S:S,setT:setT,placeT:placeT,stop:stop,toast:toast,fmt:fmt,askText:askText,checkHit:checkHit};

renderGrid();
})();
