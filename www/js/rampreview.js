/* Apex Cut mobile - RAM PREVIEW (After Effects style)
   Tap the RAM button (bottom-right of the preview): every frame of the comp is rendered ONCE with the exact export renderer
   (frame-exact video seeking, same pipeline as Turbo export) into memory, the audio is mixed offline, then the cached frames are
   played back locked to the audio clock - no decoding, no compositing while playing, so it stays perfectly smooth.
   The cache bar on the ruler (theme colour) shows what is already rendered. Any edit throws the cache away (fingerprint check).
   The normal Play button also uses the cache automatically when it is valid. */
(function(){
"use strict";
var A=window.AX;if(!A||!A.MD||!A.MD.txStart||!A.E||!A.S)return;
var S=A.S,E=A.E,MD=A.MD,$=function(s,r){return (r||document).querySelector(s)};
var RP=A.RP={on:false};
var cvh=$("#canvas"),stage=$("#stage"),ed=$("#editor"),ruler=$(".ruler");
if(!cvh||!stage||!ed||!ruler)return;

var ON=false;try{ON=localStorage.getItem("apexcut.ramOn")==="1"}catch(x){}
var C=null,busy=false,playing=false,gen=0,raf=0,src=null,loopMode=false,cvx=null;

/* ---------- helpers ---------- */
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
var mc=null,mcRes=null;
function yieldNow(){return new Promise(function(r){
 if(!mc){try{mc=new MessageChannel();mc.port1.onmessage=function(){var f=mcRes;mcRes=null;if(f)f()}}catch(x){mc=false}}
 if(!mc){setTimeout(r,0);return}mcRes=r;mc.port2.postMessage(0)})}
function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
/* everything that changes what a frame looks like (UI-only layer flag "x" = expanded is ignored) */
function fpr(){
 var M=E.M(),p=S.cur||{};if(!M)return "";var s;
 try{s=JSON.stringify(M.L,function(k,v){return(k==="x"&&this&&typeof this.k==="string"&&this.i!=null)?undefined:v})}catch(e){return ""+Math.random()}
 return [p.ratio,p.res,p.fps,p.cbg,p.pq].join("|")+"#"+s.length+"#"+hash(s)}
function mk(c){
 if(window.createImageBitmap)return createImageBitmap(c);
 var d=document.createElement("canvas");d.width=c.width;d.height=c.height;d.getContext("2d").drawImage(c,0,0);return Promise.resolve(d)}
function closeBm(b){try{if(b&&b.close)b.close()}catch(x){}}

/* ---------- UI: button, ruler cache bar, input shield ---------- */
var st=document.createElement("style");
st.textContent=
"#rpBtn{position:absolute;right:1.8rem;bottom:1.8rem;z-index:60;width:6.2rem;height:6.2rem;border-radius:50%;padding:0;display:grid;place-items:center;color:#fff;"+
"background:rgba(20,28,44,.55);-webkit-backdrop-filter:blur(1.4rem) saturate(1.5);backdrop-filter:blur(1.4rem) saturate(1.5);border:1px solid rgba(255,255,255,.18);"+
"box-shadow:0 .4rem 1.6rem rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.22);transition:transform .15s,color .2s,box-shadow .25s,background .25s;-webkit-tap-highlight-color:transparent}"+
"#rpBtn:active{transform:scale(.93)}"+
"#rpBtn svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}"+
"#rpBtn .rp-ic{width:3rem;height:3rem;inset:auto;transition:opacity .15s,transform .2s}"+
"#rpBtn .rp-stop,#rpBtn .rp-pct{opacity:0;transform:scale(.6)}"+
"#rpBtn .rp-pct{position:absolute;font:700 2.1rem/1 Roboto,system-ui,sans-serif;letter-spacing:-.02em;color:var(--accent-c1);pointer-events:none;font-variant-numeric:tabular-nums}"+
"#rpBtn .rp-ring{opacity:0;transition:opacity .2s}"+
"#rpBtn .rp-ring circle{fill:none;stroke-width:3.2;stroke-linecap:round;transform:rotate(-90deg);transform-origin:50% 50%}"+
"#rpBtn .rp-ring .bg{stroke:rgba(255,255,255,.16)}"+
"#rpBtn .rp-ring .fg{stroke:var(--accent-c1);stroke-dasharray:163.36;stroke-dashoffset:163.36;filter:drop-shadow(0 0 .5rem rgba(var(--glow-rgb,58,164,255),.9))}"+
"#rpBtn.on{color:#fff;background:linear-gradient(135deg,var(--accent-c1),var(--accent-c2));border-color:rgba(255,255,255,.35);box-shadow:0 0 2.2rem rgba(var(--glow-rgb,58,164,255),.6),inset 0 1px 0 rgba(255,255,255,.3)}"+
"#rpBtn.on.run{background:rgba(20,28,44,.7)}#rpBtn.on.run .rp-pct{color:#fff}"+
"#rpBtn.part{color:var(--accent-c1)}"+
"#rpBtn.ok{color:var(--accent-c1);box-shadow:0 0 2.4rem rgba(var(--glow-rgb,58,164,255),.45),0 .4rem 1.6rem rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.22)}"+
"#rpBtn.run .rp-ring{opacity:1}#rpBtn.run .rp-ic{opacity:0;transform:scale(.6)}#rpBtn.run .rp-pct{opacity:1;transform:none}"+
"#rpBtn.play{color:#fff;background:linear-gradient(135deg,var(--accent-c1),var(--accent-c2));border-color:rgba(255,255,255,.35);box-shadow:0 0 2.4rem rgba(var(--glow-rgb,58,164,255),.6)}"+
"#rpBtn.play .rp-ic{opacity:0;transform:scale(.6)}#rpBtn.play .rp-stop{opacity:1;transform:none}"+
"#rpc{position:absolute;top:0;left:54rem;width:1px;height:100%;pointer-events:none;transform:translateX(calc(var(--t,0)*var(--pps,.98)*-1rem));z-index:1}"+
"#rpc i{position:absolute;left:0;bottom:0;height:.9rem;width:0;border-radius:.45rem;background:linear-gradient(90deg,var(--accent-c1),var(--accent-c2));box-shadow:0 0 1.6rem rgba(var(--glow-rgb,58,164,255),.75)}"+
"#rpShield{display:none;position:absolute;left:0;right:0;top:0;bottom:0;z-index:55;background:transparent;touch-action:none}"+
"#editor.rpbusy #rpShield{display:block}"+
":root[data-ui=\"light\"] #rpBtn{background:rgba(255,255,255,.7);color:#0b0b0d;border-color:rgba(0,0,0,.12)}"+
":root[data-ui=\"light\"] #rpBtn.part,:root[data-ui=\"light\"] #rpBtn.ok{color:var(--accent-c2)}"+
":root[data-ui=\"light\"] #rpBtn.play{color:#fff}";
document.head.appendChild(st);

var btn=document.createElement("button");btn.id="rpBtn";btn.type="button";btn.setAttribute("aria-label","RAM Preview");
btn.innerHTML=
'<svg class="rp-ring" viewBox="0 0 62 62"><circle class="bg" cx="31" cy="31" r="26"/><circle class="fg" cx="31" cy="31" r="26"/></svg>'+
/* chip + play triangle = RAM preview */
'<svg class="rp-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="6.2" width="17.6" height="11.6" rx="3"/><path d="M7 3.4v2.8M12 3.4v2.8M17 3.4v2.8M7 17.8v2.8M12 17.8v2.8M17 17.8v2.8"/><path d="M10.4 9.6l4.3 2.4-4.3 2.4z" fill="currentColor"/></svg>'+
'<svg class="rp-ic rp-stop" viewBox="0 0 24 24"><rect x="6.6" y="6.6" width="10.8" height="10.8" rx="2.6" fill="currentColor"/></svg>'+
'<span class="rp-pct">0</span>';
stage.appendChild(btn);
var ringFg=$(".fg",btn),pctEl=$(".rp-pct",btn);

var rc=document.createElement("div");rc.id="rpc";rc.innerHTML="<i></i>";ruler.appendChild(rc);
var bar=rc.firstChild;
var shield=document.createElement("div");shield.id="rpShield";ed.appendChild(shield);
["pointerdown","touchstart","click"].forEach(function(n){shield.addEventListener(n,function(e){e.preventDefault();e.stopPropagation()},{passive:false})});

function paintBar(){bar.style.width=C&&C.n>0?"calc(var(--pps,.98)*"+(C.n/C.fps)+"rem)":"0"}
function paintBtn(){
 var cls="";
 if(busy)cls="run";else if(playing)cls="play";else if(C&&C.n>=C.total&&C.n>0)cls="ok";else if(C&&C.n>0)cls="part";
 if(!ON)cls="";btn.className=(ON?"on ":"")+cls;ed.classList.toggle("rpbusy",busy);
 rc.style.display=ON?"":"none";btn.setAttribute("aria-pressed",ON?"true":"false");
 btn.setAttribute("aria-label",ON?"RAM Preview: on":"RAM Preview: off")}
function paintPct(){
 var p=C&&C.total?C.n/C.total:0;ringFg.style.strokeDashoffset=(163.36*(1-p)).toFixed(2);pctEl.textContent=Math.min(99,Math.floor(p*100))}
function head(t){S.t=t;A.placeT();rc.style.setProperty("--t",t);var b=$("#bubble");if(b)b.textContent=A.fmt(t)}

/* keep the cache bar scrolling with the timeline when the playhead moves normally */
var prevOnT=A.onT;A.onT=function(){if(prevOnT)prevOnT.apply(this,arguments);rc.style.setProperty("--t",S.t)};
rc.style.setProperty("--t",S.t||0);

function clear(){
 gen++;
 if(C){C.frames.forEach(closeBm);C=null}
 paintBar();paintBtn()}
RP.clear=function(){if(playing)A.stop();clear()};

/* ---------- render: every frame once, frame-exact ---------- */
/* identical frames (static text / images / holds) share ONE bitmap: a 30 s text-only comp costs a few MB instead of hundreds */
function frameHash(ctx,W,H){
 var d=ctx.getImageData(0,0,W,H).data,u=new Uint32Array(d.buffer,d.byteOffset,d.byteLength>>2),h=2166136261,i,n=u.length;
 for(i=0;i<n;i++){h^=u[i];h=Math.imul(h,16777619)}
 return h>>>0}
/* if it does not fit in memory: first fewer frames per second (60 -> 30 -> 24), then smaller frames; only as the very last resort a shorter range */
function stepsFor(f0){
 var a=[[f0,1],[Math.min(f0,30),1],[Math.min(f0,30),.7],[Math.min(f0,24),.5]],o=[];
 a.forEach(function(x){var l=o[o.length-1];if(!l||l[0]!==x[0]||l[1]!==x[1])o.push(x)});return o}
function mkCache(fp,dur,base,step,steps){
 var W=Math.max(2,Math.round(base[0]*steps[step][1])),H=Math.max(2,Math.round(base[1]*steps[step][1])),fps=steps[step][0];
 return {fp:fp,fps:fps,W:W,H:H,total:Math.max(2,Math.round(dur*fps)),n:0,frames:[],audio:undefined,dur:dur,lim:false,used:0,uniq:0,lastH:null,base:base,step:step,steps:steps}}
function budgetBytes(){return Infinity} /* cache is not limited */

async function render(){
 if(busy||playing||!ON)return;
 var M=E.M(),dur=MD.endT();
 if(!M||!M.L||!M.L.length||!(dur>.05)){A.toast("Nothing to preview");return}
 var p=S.cur||{},fp0=fpr();
 if(C&&C.fp!==fp0)clear();
 if(!C){
  var f0=Math.max(10,Math.min(60,parseInt(p.fps)||30)),cw=cvh.clientWidth,ch=cvh.clientHeight;
  if(!cw||!ch)return;
  var pqf=({Full:1,Half:.5,Third:.34,Quarter:.25})[p.pq]||1,
      sc=Math.min(window.devicePixelRatio||1,720/Math.min(cw,ch))*pqf;
  C=mkCache(fp0,dur,[Math.max(2,Math.round(cw*sc)),Math.max(2,Math.round(ch*sc))],0,stepsFor(f0))}
 if(C.n>=C.total){playCached(0,true);return}
 var my=++gen,t0Save=S.t,txOn=false,oc=document.createElement("canvas"),ctx,BUD=budgetBytes(),keepAudio;
 busy=true;RP.on=true;paintBtn();paintPct();paintBar();
 try{
  if(C.audio===undefined){
   A.toast("Preparing audio\u2026");
   try{C.audio=await MD.txAudio(C.dur,48000)||null}catch(x){C.audio=null}
   if(my!==gen)throw "cancel"}
  A.toast(C.n?"Continuing preview render\u2026":"Rendering preview\u2026 tap the button to cancel");
  MD.txStart();txOn=true;await MD.txPrep();if(my!==gen)throw "cancel";
  var cv=MD.cv,lastUi=0,lastY=performance.now(),i,proj=false,start=C.n;
  oc.width=C.W;oc.height=C.H;ctx=oc.getContext("2d",{willReadFrequently:true});
  cv.width=C.W;cv.height=C.H;cvx=cv.getContext("2d");
  for(i=C.n;i<C.total;i++){
   if(my!==gen)throw "cancel";
   var t=Math.min(C.dur,i/C.fps),w0=performance.now(),ready=MD.txTick(t,2,C.fps);
   while(!ready&&performance.now()-w0<1800){await sleep(2);if(my!==gen)throw "cancel";ready=MD.txTick(t,2,C.fps)}
   MD.draw(ctx,C.W,C.H,t,"export");
   var hh=frameHash(ctx,C.W,C.H),per=C.W*C.H*4,same=(i>0&&hh===C.lastH&&C.frames[i-1]);
   if(same){C.frames[i]=C.frames[i-1]}
   else{
    /* does not fit: degrade the plan (fps / size) and start over, or stop here when nothing smaller is left */
    var over=C.used+per>BUD,badProj=!proj&&(i-start)>=30&&(C.total*per*(C.uniq/Math.max(1,C.n)))>BUD;
    if(badProj)proj=true;
    if(over||badProj){
     if(C.step<C.steps.length-1){
      var au=C.audio,nx=C.step+1,fpp=C.fp,dd=C.dur,bs=C.base,sts=C.steps;
      C.frames.forEach(closeBm);C=mkCache(fpp,dd,bs,nx,sts);C.audio=au;
      oc.width=C.W;oc.height=C.H;ctx=oc.getContext("2d",{willReadFrequently:true});cv.width=C.W;cv.height=C.H;cvx=cv.getContext("2d");
      i=-1;start=0;proj=false;paintBar();paintPct();
      A.toast("Memory: caching at "+C.fps+"fps"+(C.steps[nx][1]<1?" \u00B7 smaller frames":""));continue}
     if(over){C.total=C.n;C.lim=true;break}}
    var bm=await mk(oc);
    if(my!==gen){closeBm(bm);throw "cancel"}
    C.frames[i]=bm;C.used+=per;C.uniq++}
   C.lastH=hh;C.n=i+1;
   cvx.drawImage(oc,0,0);
   var now=performance.now();
   if(now-lastUi>110){lastUi=now;head(t);paintBar();paintPct()}
   if(now-lastY>14){await yieldNow();lastY=performance.now()}}
 }catch(e){if(e!=="cancel")A.toast("Preview render stopped")}
 finally{
  if(txOn)MD.txEnd();
  var done=my===gen&&C&&C.n>=C.total;
  busy=false;RP.on=false;paintBar();paintPct();paintBtn();
  if(C&&fpr()!==C.fp)clear();
  if(done&&C){
   if(C.lim)A.toast("Memory is full \u2014 only the first "+(C.n/C.fps).toFixed(1)+" s of "+C.dur.toFixed(1)+" s fits. Lower Preview quality (Half) to cache more.");
   head(t0Save>=C.dur-.05?0:t0Save);playCached(S.t,true)}
  else{head(t0Save);MD.sync();A.redraw()}}}

/* ---------- play from the cache, locked to the audio clock ---------- */
function stopAudio(){if(src){try{src.onended=null;src.stop()}catch(x){}try{src.disconnect()}catch(x){}src=null}}
function playCached(startT,loop){
 if(!C||C.n<2||busy||playing)return false;
 var end=C.n/C.fps,fps=C.fps,ac=C.audio?MD.ac():null,off=startT>=end-.05?0:Math.max(0,startT),a0=0,p0=0,last=-1,lastSec=-1,pv=S.t;
 if(!MD.cv)return false;
 var cv=MD.cv;if(cv.width!==C.W||cv.height!==C.H){cv.width=C.W;cv.height=C.H}cvx=cv.getContext("2d");
 playing=true;loopMode=!!loop;RP.on=true;
 S.playing=true;document.body.classList.add("fastui");var pi=$("#playIco");if(pi)pi.innerHTML='<use href="#i-pause"/>';
 paintBtn();
 function lat(){var l=ac&&ac.outputLatency;return l>0&&l<.3?l:0}
 function begin(o){
  stopAudio();off=o;p0=performance.now();a0=0;
  if(ac&&C.audio&&ac.state==="running"){
   try{src=ac.createBufferSource();src.buffer=C.audio;src.connect(ac.destination);src.start(0,Math.min(o,Math.max(0,C.audio.duration-.01)));a0=ac.currentTime}catch(x){src=null}}}
 function clk(){return src?off+(ac.currentTime-a0)-lat():off+(performance.now()-p0)/1000}
 begin(off);
 /* first play after app start: the audio context may still be waking up - join in as soon as it runs */
 if(ac&&C.audio&&!src&&ac.resume){ac.resume().then(function(){if(playing&&!src&&ac.state==="running")begin(Math.max(0,off+(performance.now()-p0)/1000))}).catch(function(){})}
 (function frame(){
  if(!playing)return;
  var t=Math.max(0,clk());
  if(t>=end){
   if(loopMode){begin(0);t=0;last=-1}
   else{A.stop();return}}
  var i=Math.min(C.n-1,Math.floor(t*fps+1e-4));
  if(i!==last){last=i;var b=C.frames[i];if(b)try{cvx.drawImage(b,0,0)}catch(x){}}
  S.t=t;A.placeT();rc.style.setProperty("--t",t);
  var sec=Math.floor(t);if(sec!==lastSec){lastSec=sec;var bb=$("#bubble");if(bb)bb.textContent=A.fmt(t)}
  if(A.checkHit)A.checkHit(pv,t);pv=t;
  raf=requestAnimationFrame(frame)})();
 return true}

/* called by app.js stop(): ends cached playback / cancels a running render. true when something was running */
RP.halt=function(){
 var was=false;
 if(busy){gen++;was=true}
 if(playing){
  playing=false;loopMode=false;cancelAnimationFrame(raf);stopAudio();RP.on=busy;was=true;
  paintBtn();
  if(!busy){A.setT(S.t);A.redraw()}}
 return was};
RP.busy=function(){return busy};
RP.playing=function(){return playing};
/* called by app.js play(): use the cache when it still matches the project */
RP.tryPlay=function(){
 if(!ON||busy||playing)return false;
 if(C&&fpr()!==C.fp)clear();
 if(C&&C.n>=C.total&&C.n>1){var end=C.n/C.fps;if(S.t<0||S.t>=end)S.t=0;return playCached(S.t,false)?"cache":false}
 render();return busy?"render":false}; /* RAM mode: Play renders the frames first, then plays them smoothly */
RP.isOn=function(){return ON};

/* ---------- button + housekeeping ---------- */
btn.addEventListener("click",function(e){
 e.preventDefault();e.stopPropagation();
 ON=!ON;try{localStorage.setItem("apexcut.ramOn",ON?"1":"0")}catch(x){}
 if(!ON){if(busy)gen++;if(playing)A.stop();clear();A.toast("RAM Preview off \u2014 normal preview")}
 else A.toast("RAM Preview on \u2014 press Play to render, then play smoothly");
 paintBtn()});

/* an edit anywhere makes the cache stale: check shortly after touches and at a slow interval */
var chk=0;function later(){clearTimeout(chk);chk=setTimeout(check,260)}
function check(){
 if(!C||busy||playing)return;
 if(!ON||ed.classList.contains("off-r")){clear();return}
 if(fpr()!==C.fp)clear()}
["pointerup","change","input","keyup"].forEach(function(n){ed.addEventListener(n,later,true)});
setInterval(check,900);
document.addEventListener("visibilitychange",function(){if(document.hidden&&playing)A.stop()});
paintBtn();
})();
