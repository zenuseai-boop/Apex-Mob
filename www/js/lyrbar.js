/* Apex Plus - layer glass bar: any layer selected -> dark-tint glass panel with In trim / Split / Out trim / Delete.
   Playhead in the empty part of the layer's lane -> the three trim switches morph (smooth) into Extend start / Move layer here / Extend end. */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,$=function(s,r){return (r||document).querySelector(s)};
var ed=$("#editor");if(!ed)return;
var bar=document.createElement("div");bar.className="lyrbar";bar.id="lyrBar";bar.setAttribute("aria-hidden","true");
function ic(id){return '<svg><use href="#'+id+'"/></svg>'}
function im(n,c){return '<img class="'+(c||"")+'" alt="" draggable="false" src="img/'+n+'.png">'}
function slot(n,g,nl,gi){return '<button type="button" class="lb-b" data-n="'+n+'" data-g="'+g+'" aria-label="'+nl+'"><span class="lb-i lb-n">'+im(({trimin:"trim-in",split:"trim-split",trimout:"trim-out"})[n])+'</span><span class="lb-i lb-g'+(gi.length>1?" lb-gm":"")+'">'+gi.join("")+'</span></button>'}
bar.innerHTML=slot("trimin","extin","Trim in point",[im("gap-start")])+
 slot("split","snap","Split",[im("gap-before","gm-b"),im("gap-after","gm-a")])+
 slot("trimout","extout","Trim out point",[im("gap-end")])+
 '<button type="button" class="lb-b lb-d" data-n="del" data-g="del" aria-label="Delete"><span class="lb-i" style="opacity:1;transform:none">'+ic("i-trash")+'</span></button>';
ed.appendChild(bar);
var bs=[].slice.call(bar.querySelectorAll(".lb-b")),lastKey="";
function cur(){var i=E.sel();if(!E.M()||i==null||(E.msel&&E.msel().length))return null;return E.find(i)||null}
function upd(){
 var l=cur(),t=S.t,key;
 if(!l){key="off"}else{
  var s=l.s,e=l.s+l.d,gap=!(t>s+.05&&t<e-.05),bf=t<s-.05,af=t>e+.05,mv=Math.abs(t-s)>=.05;
  key="on|"+(gap?1:0)+(bf?1:0)+(af?1:0)+(mv?1:0)+"|"+l.i+"|"+l.k}
 if(key===lastKey)return;lastKey=key;
 var on=key!=="off";bar.classList.toggle("on",on);bar.setAttribute("aria-hidden",on?"false":"true");
 if(!on){return}
 var p=key.split("|")[1];bar.classList.toggle("gap",p.charAt(0)==="1");bar.classList.toggle("af",p.charAt(2)==="1");
 bs[0].classList.toggle("dis",p.charAt(0)==="1"&&p.charAt(1)!=="1");
 bs[1].classList.toggle("dis",p.charAt(0)==="1"&&p.charAt(3)!=="1");
 bs[2].classList.toggle("dis",p.charAt(0)==="1"&&p.charAt(2)!=="1")}
var prev=A.onRender;A.onRender=function(){if(prev)prev.apply(this,arguments);lastKey="";upd()};
var pt=A.onT;A.onT=function(){if(pt)pt.apply(this,arguments);upd()};
var ACT={trimin:"trimIn",split:"split",trimout:"trimOut",del:"del",extin:"extendIn",snap:"snapStart",extout:"extendOut"};
bar.addEventListener("click",function(e){
 var b=e.target.closest(".lb-b");if(!b)return;
 var a=bar.classList.contains("gap")?b.dataset.g:b.dataset.n;
 if(b.classList.contains("dis")&&bar.classList.contains("gap")){A.toast(b===bs[0]?"Put the playhead before the layer":b===bs[2]?"Put the playhead after the layer":"Playhead is already at the layer start");return}
 if(window.HX&&HX.snap)try{HX.snap()}catch(x){}
 var f=E[ACT[a]];if(f)f();upd()});

/* ---------- Speed button (bottom tool pill, stopwatch): tap -> Speed / Speed Ramp / Reverse ---------- */
var sm=document.createElement("div");sm.className="gmenu pmenu fxmenu spdmenu";sm.id="spdMenu";sm.setAttribute("aria-hidden","true");ed.appendChild(sm);
var smOpen=false,smT=0;
function smHide(now){clearTimeout(smT);if(!smOpen&&!sm.classList.contains("on"))return;smOpen=false;
 if(now===true){sm.classList.remove("on","out");sm.setAttribute("aria-hidden","true");return}
 sm.classList.remove("on");sm.classList.add("out");sm.setAttribute("aria-hidden","true");smT=setTimeout(function(){sm.classList.remove("out")},190)}
function spMenu(spB){
 var l=cur();if(!l||l.k!=="vid"||!A.SPD)return;var sp=l.sp||{},rv=!!sp.rv;
 sm.innerHTML='<button type="button" data-sa="speed">'+ic("i-speed")+'<span>Speed</span></button>'+
  '<button type="button" data-sa="ramp">'+ic("i-ramp")+'<span>Speed Ramp</span></button>'+
  '<button type="button" data-sa="rev"'+(rv?' class="cur"':"")+'>'+ic("i-rev")+'<span>Reverse'+(rv?" · On":"")+'</span></button>';
 clearTimeout(smT);sm.classList.remove("out");
 var eb=ed.getBoundingClientRect(),r=spB.getBoundingClientRect(),sc=eb.width/(ed.offsetWidth||eb.width)||1;
 sm.style.top="auto";sm.style.right="auto";sm.style.transformOrigin="bottom center";
 sm.style.bottom=((eb.bottom-r.top)/sc+parseFloat(getComputedStyle(document.documentElement).fontSize)*.8)+"px";
 var w=sm.offsetWidth||0;sm.style.left=Math.max(0,Math.min(eb.width/sc-w,(r.left+r.width/2-eb.left)/sc-w/2))+"px";
 smOpen=true;sm.classList.remove("on");void sm.offsetWidth;sm.classList.add("on");sm.setAttribute("aria-hidden","false");
 sm.style.left=Math.max(0,Math.min(eb.width/sc-sm.offsetWidth,(r.left+r.width/2-eb.left)/sc-sm.offsetWidth/2))+"px"}
sm.addEventListener("click",function(e){
 var b=e.target.closest("[data-sa]");if(!b)return;var a=b.dataset.sa,l=cur();smHide();if(!l||!A.SPD)return;
 if(a==="rev"){E.push();A.SPD.setRev(l,!(l.sp&&l.sp.rv));E.save();E.render();A.redraw();A.toast(l.sp.rv?"Reversed":"Reverse off");return}
 if(A.XP)A.XP.open(a)});
document.addEventListener("pointerdown",function(e){if(smOpen&&!e.target.closest("#spdMenu")&&!e.target.closest("#toolPill [data-a=\"spd\"]"))smHide()},true);
/* the stopwatch lives in the bottom tool pill (extras.js): tap it to toggle this menu above it */
A.SPDM={open:function(btn){if(smOpen){smHide();return}spMenu(btn)},hide:smHide};
upd();
})();
