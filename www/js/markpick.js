/* Apex Cut mobile - hold the Mark switch: floating marker-colour dots (dark glass tint) with the rest of the editor blurred.
   Release on a dot (or tap one) = marker in that colour at the playhead (an existing marker there is re-coloured).
   A normal short tap still adds / removes a marker as before. */
(function(){
"use strict";
var A=window.AX,$=function(s,r){return (r||document).querySelector(s)};
var ed=$("#editor"),btn=$("#btnMark");
if(!ed||!btn||!A||!A.E)return;
var COL=["#ff3b1f","#ff9a3d","#3be0b0","#5ab8ff"];                       /* red, orange, green, blue */
var OFF=[[8.8,-7.6],[11.3,2.5],[4.1,8.9],[-5.7,9.5]];                    /* dot centres around the switch (rem) */
var ORG=[0,0];
function rem(){var p=window.__apexRemProbe;if(!p||!p.isConnected){p=window.__apexRemProbe=document.createElement("div");p.style.cssText="position:absolute;left:-9999px;top:0;width:100rem;height:0;visibility:hidden;pointer-events:none";(document.body||document.documentElement).appendChild(p)}var w=p.getBoundingClientRect().width/100;return w>0?w:4}

var h=document.createElement("div");h.className="mkp";h.setAttribute("aria-hidden","true");
h.innerHTML='<div class="mkp-bg"></div><span class="mkp-ic"><svg><use href="#i-mark"/></svg></span>'+
 COL.map(function(c,i){return '<button type="button" class="mkp-c" data-c="'+c+'" aria-label="Marker colour" style="--c:'+c+';--i:'+i+'"><i></i></button>'}).join("");
ed.appendChild(h);
var ic=$(".mkp-ic",h),dots=[].slice.call(h.querySelectorAll(".mkp-c"));

var holdT=0,held=false,opened=false,pid=null,sx=0,sy=0;
function place(){
 var r=btn.getBoundingClientRect(),e=ed.getBoundingClientRect(),R=rem(),cx=r.left+r.width/2-e.left,cy=r.top+r.height/2-e.top;
 ic.style.left=cx+"px";ic.style.top=cy+"px";
 dots.forEach(function(d,i){
  var x=cx+OFF[i][0]*R,y=cy+OFF[i][1]*R,m=4.2*R;
  x=Math.max(m,Math.min(e.width-m,x));y=Math.max(m,Math.min(e.height-m,y));
  d.style.left=x+"px";d.style.top=y+"px";
  d.style.setProperty("--tx",(cx-x)/R+"rem");d.style.setProperty("--ty",(cy-y)/R+"rem")})}
function open(){place();opened=true;h.classList.add("on");h.setAttribute("aria-hidden","false");try{if(window.HX&&HX.hold)HX.hold()}catch(x){}}
function close(){if(!opened)return;opened=false;h.classList.remove("on");h.setAttribute("aria-hidden","true");dots.forEach(function(d){d.classList.remove("hot")})}
function dotAt(x,y){var el=document.elementFromPoint(x,y);return el&&el.closest?el.closest(".mkp-c"):null}
function pick(d){
 try{if(window.HX&&HX.snap)HX.snap()}catch(x){}
 A.E.markAt(d.dataset.c);close()}

btn.addEventListener("pointerdown",function(e){
 held=false;clearTimeout(holdT);pid=e.pointerId;sx=e.clientX;sy=e.clientY;
 holdT=setTimeout(function(){held=true;open()},380);
 try{btn.setPointerCapture(e.pointerId)}catch(z){}});
btn.addEventListener("pointermove",function(e){
 if(!held){if(Math.abs(e.clientX-sx)>14||Math.abs(e.clientY-sy)>14)clearTimeout(holdT);return}
 var m=dotAt(e.clientX,e.clientY);dots.forEach(function(d){d.classList.toggle("hot",d===m)})});
function up(e){
 clearTimeout(holdT);
 if(held){var m=opened?dotAt(e.clientX,e.clientY):null;dots.forEach(function(d){d.classList.remove("hot")});if(m)pick(m);setTimeout(function(){held=false},450)}}
btn.addEventListener("pointerup",up);
btn.addEventListener("pointercancel",function(){clearTimeout(holdT)});
btn.addEventListener("contextmenu",function(e){e.preventDefault()});
/* a hold must not also fire the normal tap (add / remove marker) */
var tap0=btn.onclick;
btn.onclick=function(e){if(held){held=false;return}if(tap0)return tap0.call(this,e)};
/* tap a dot / tap outside */
h.addEventListener("click",function(e){var d=e.target.closest(".mkp-c");if(d){pick(d);return}if(opened)close()});
})();
