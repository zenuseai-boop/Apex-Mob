/* Apex Cut mobile - LAYER COLORS (After Effects "Label Colors"): pick the timeline colour of every layer type in Settings.
   Stored in localStorage "apexcut.lyrcol" = {kind:"#rrggbb"}; only customised kinds are overridden, the rest keep the theme look. */
(function(){
"use strict";
var A=window.AX||(window.AX={}),KEY="apexcut.lyrcol";
/* kind, name, default fill (dark), default border (light), default highlight */
var KINDS=[["vid","Video","#251d4b","#ffc531","#3b8cff"],["aud","Audio","#0b76e8","#66b5ff","#3b8cff"],["img","Photo","#13705a","#6fe0b8","#1f9d7a"],
 ["txt","Text","#ff4a00","#ff9b7a","#ff4a00"],["shp","Shape","#7a22b8","#e29bff","#9b3ee0"],["vec","Vector","#1f6f8a","#7fdcff","#3b8cff"],
 ["sol","Solid","#b88a00","#ffe07a","#d4a000"],["nul","Null","#2f3c52","#9fb4d4","#3b8cff"],["adj","Adjustment","#8a3e5c","#ff9cc0","#3b8cff"],["cam","Camera","#0f5a5c","#7ff0dc","#17c9b0"],
 ["gpc","Group","#e8604a","#ff9f8a","#e8604a"],["mdl","3D Model","#0e6f86","#6fe3f5","#17b8c9"]];
var LC=A.LC={KINDS:KINDS},cur={},st=null;
try{cur=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch(e){cur={}}
function hex(c){return /^#[0-9a-f]{6}$/i.test(c)?c.toLowerCase():null}
function mix(a,b,t){var x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16),o=0,i,s;
 for(i=0;i<3;i++){s=16-8*i;var p=(x>>(s)&255),q=(y>>(s)&255);o=(o<<8)|Math.round(p+(q-p)*t)}
 return "#"+("000000"+o.toString(16)).slice(-6)}
LC.get=function(k){return cur[k]||null};
LC.shown=function(k){var d=KINDS.filter(function(q){return q[0]===k})[0];return cur[k]||(d?(k==="vid"?d[3]:d[4]===d[2]?d[2]:d[4]):"#3b8cff")};
function css(){
 var h="";
 KINDS.forEach(function(q){var c=hex(cur[q[0]]);if(!c)return;var k=q[0],sel=".clip."+k,fill=mix(c,"#000000",.42),line=mix(c,"#ffffff",.5);
  h+=sel+"{--hc:"+c+";background-color:"+fill+";border-color:"+line+"}";
  if(k==="vid"||k==="aud")h+=sel+"{box-shadow:0 0 1.2rem "+c+"55}";
  h+=sel+".sel{background:"+c+"!important;border-color:"+c+"}";
  h+=".lin .fxb.k-"+k+"{--hc:"+c+"}"});
 return h}
function apply(){
 if(!st){st=document.createElement("style");st.id="lyrColStyle";document.head.appendChild(st)}
 st.textContent=css()}
LC.set=function(k,c){c=hex(c);if(!c)return;cur[k]=c;try{localStorage.setItem(KEY,JSON.stringify(cur))}catch(e){}apply()};
LC.reset=function(k){if(k)delete cur[k];else cur={};try{localStorage.setItem(KEY,JSON.stringify(cur))}catch(e){}apply()};
LC.any=function(){return Object.keys(cur).length>0};
apply();
/* ---- Layer colors card lives in the HOME Settings panel (gear on the Apex Pro start screen) ---- */
function dflt(q){return q[0]==="vid"?q[3]:q[2]}
function mount(){
 var pn=document.getElementById("setPanel");if(!pn)return;
 var card=document.getElementById("lcCard");
 if(!card){card=document.createElement("div");card.id="lcCard";card.className="set-lc";pn.appendChild(card);
  card.addEventListener("input",function(e){var k=e.target.dataset&&e.target.dataset.lc;if(!k)return;LC.set(k,e.target.value);
   var dot=card.querySelector('[data-lci="'+k+'"]');if(dot)dot.style.background=e.target.value;e.target.parentNode.classList.add("cu");if(A.E&&A.E.render)A.E.render()});
  card.addEventListener("click",function(e){var b=e.target.closest("[data-lcr]");if(!b)return;LC.reset();mount();if(A.E&&A.E.render)A.E.render();A.toast&&A.toast("Layer colors reset")})}
 card.innerHTML='<span class="set-lt">Layer colors</span><div class="lc-g">'+KINDS.map(function(q){var c=cur[q[0]];
  return '<label class="lc-row'+(c?' cu':'')+'"><i style="background:'+(c||dflt(q))+'" data-lci="'+q[0]+'"></i><span>'+q[1]+'</span><input type="color" data-lc="'+q[0]+'" value="'+(c||dflt(q))+'"></label>'}).join("")+
  '</div><button type="button" class="lc-rs" data-lcr="1">Reset layer colors</button>'}
LC.mount=mount;mount();
var gb=document.getElementById("btnSettings");if(gb)gb.addEventListener("click",mount);
})();
