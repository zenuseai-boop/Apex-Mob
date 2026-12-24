/* Apex Cut mobile - SPEED RAMP KEYFRAMES ON THE LAYER + EASING FROM THE GRAPH PANEL (After Effects "Time Remap" style)
   - every speed-ramp keyframe of a video layer is drawn on the layer in the timeline as a diamond (the eased ones get the bezier icon)
   - tap a diamond: the layer is selected, the playhead jumps onto it and the ramp becomes the target of the Graph editor
   - open the Graph editor (curve button), shape the curve, press Apply: the curve is stored on the ramp keyframe(s) around the playhead
     (playhead between two keyframes = that segment, playhead on a keyframe = the segments on both sides, anywhere else = the whole ramp)
   Easing is kept per keyframe as kf.eb = {mode,h1,h2} (same format as property keyframes) and is baked into the ramp curve by speed.js. */
(function(){
"use strict";
var A=window.AX;if(!A||!A.E||!A.SPD||!A.S)return;
var E=A.E,S=A.S,SPD=A.SPD,RK=A.RK={sel:{}};
function ramp(l){return !!(l&&l.k==="vid"&&l.sp&&l.sp.kf&&l.sp.kf.length>1)}
function hasKF(l){return !!(l&&l.kf&&Object.keys(l.kf).some(function(p){return l.kf[p]&&l.kf[p].length}))}
function target(l){return ramp(l)&&(RK.sel[l.i]||!hasKF(l))}
/* diamonds on the clip */
RK.mark=function(e,l){
 if(!ramp(l))return;var kf=l.sp.kf;
 kf.forEach(function(k,i){
  if(i===0||i===kf.length-1)return;
  var b=document.createElement("b");b.className="kfi spk"+(k.eb?" ez":"")+(RK.sel[l.i]&&Math.abs((S.t-l.s)/l.d-k.x)*l.d<.05?" rs":"");
  b.dataset.spk=i;b.dataset.i=l.i;b.style.left="calc(var(--pps)*"+(k.x*l.d).toFixed(4)+"rem)";e.appendChild(b)})};
/* tap a ramp diamond */
document.addEventListener("pointerdown",function(ev){
 var t=ev.target&&ev.target.closest&&ev.target.closest(".kfi.spk");
 if(!t){var kd=ev.target&&ev.target.closest&&ev.target.closest(".kfd");if(kd){var l0=E.find(+kd.dataset.i);if(l0)RK.sel[l0.i]=false}return}
 ev.stopImmediatePropagation();ev.preventDefault();
 var l=E.find(+t.dataset.i),k=l&&ramp(l)&&l.sp.kf[+t.dataset.spk];if(!l||!k)return;
 if(A.S.playing&&A.stop)A.stop();
 RK.sel[l.i]=true;
 if(E.sel()!==l.i)E.select(l.i);
 A.setT(+(l.s+k.x*l.d).toFixed(3));E.render();
 A.toast("Speed keyframe \u00B7 open the Graph editor to ease it")},true);
/* Graph editor Apply / remove */
function applyRamp(l,c){
 var kf=SPD.kf(l),x=l.d>0?(S.t-l.s)/l.d:0,tol=.06/Math.max(.05,l.d),n=0,seg=0,i;
 E.push();
 for(i=0;i<kf.length-1;i++){
  var inside=x>kf[i].x+tol&&x<kf[i+1].x-tol,onEnd=Math.abs(x-kf[i].x)<=tol||Math.abs(x-kf[i+1].x)<=tol;
  if(inside||onEnd){kf[i].eb={mode:c.mode,h1:c.h1,h2:c.h2};n++;seg++}}
 if(!seg)for(i=0;i<kf.length-1;i++){kf[i].eb={mode:c.mode,h1:c.h1,h2:c.h2};n++}
 SPD.setKf(l,kf);E.save();E.render();A.redraw();try{if(A.onRender)A.onRender()}catch(e){}
 return n}
function clearRamp(l){
 var kf=SPD.kf(l),n=0;
 kf.forEach(function(k){if(k.eb)n++});
 if(!n)return 0;
 E.push();kf.forEach(function(k){delete k.eb});
 SPD.setKf(l,kf);E.save();E.render();A.redraw();return n}
var ae=E.applyEase,ce=E.clearEase;
E.applyEase=function(c){var l=E.find(E.sel());if(target(l))return applyRamp(l,c);return ae.apply(E,arguments)};
E.clearEase=function(){var l=E.find(E.sel());if(target(l)){var n=clearRamp(l);if(n)return n}return ce.apply(E,arguments)};
})();
