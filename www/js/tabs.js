/* movable tool tab, edge fades, play progress ring */
(function(){"use strict";
var A=window.AX,S=A.S,q=function(s){return document.querySelector(s)},tools=q("#tools"),pill=q("#toolPill"),fab=q("#btnAdd"),play=q("#btnPlay"),snap=q("#btnSnap");
snap.parentNode.insertBefore(q("#btnMark"),snap);
/* 48 ticks as real SVG lines: crisp and evenly spaced */
var N=48,NS="http://www.w3.org/2000/svg",svg=document.createElementNS(NS,"svg"),ticks=[],last=-1;
svg.setAttribute("viewBox","-50 -50 100 100");svg.setAttribute("class","ring");
for(var i=0;i<N;i++){var l=document.createElementNS(NS,"line");l.setAttribute("y1",-48);l.setAttribute("y2",-39);l.setAttribute("transform","rotate("+i*360/N+")");svg.appendChild(l);ticks.push(l)}
play.appendChild(svg);
function ring(){var e=A.MD&&A.MD.endT?A.MD.endT():0,n=e>0?Math.round(Math.min(1,S.t/e)*N):0;if(n===last)return;last=n;ticks.forEach(function(t,i){t.classList.toggle("on",i<n)})}
/* edge fades around the scrolling tools */
var wrap=document.createElement("div");wrap.id="tabWrap";pill.parentNode.insertBefore(wrap,pill);wrap.appendChild(pill);
function fade(){var x=pill.scrollLeft;wrap.classList.toggle("fl",x>2);wrap.classList.toggle("fr",x<pill.scrollWidth-pill.clientWidth-2)}
pill.addEventListener("scroll",fade,{passive:true});window.addEventListener("resize",fade);
new MutationObserver(function(){requestAnimationFrame(fade)}).observe(pill,{childList:true});
var ot=A.onT;A.onT=function(){if(ot)ot.apply(this,arguments);ring()};
var or=A.onRender;A.onRender=function(){if(or)or.apply(this,arguments);ring();fab.setAttribute("aria-label",fab.classList.contains("sel")?"Transform":"Add");fade()};
/* drag the blue button up / down to move the whole tab */
var K="apex.tab.y",y=0,d=null,moved=false;
try{y=+localStorage.getItem(K)||0}catch(e){}
function put(v){y=Math.max(-window.innerHeight*.75,Math.min(0,v));tools.style.setProperty("--ty",y+"px")}
put(y);
fab.addEventListener("pointerdown",function(e){d={y:e.clientY,o:y};moved=false;fab.setPointerCapture(e.pointerId)});
fab.addEventListener("pointermove",function(e){if(!d)return;if(Math.abs(e.clientY-d.y)>10)moved=true;if(moved)put(d.o+e.clientY-d.y)});
function end(){d=null;try{localStorage.setItem(K,y)}catch(e){}}
fab.addEventListener("pointerup",end);fab.addEventListener("pointercancel",end);
A.tabDragged=function(){return moved};
})();
