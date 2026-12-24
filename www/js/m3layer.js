/* Apex Cut mobile - 3D MODEL LAYERS
   A 3D file from Assets (.glb / .gltf / .obj / .stl) can be added to the timeline as a normal layer (kind "mdl").
   The model is drawn with the WebGL renderer of model3d.js into a square picture, which then goes through the normal layer pipeline
   (position / scale / opacity / effects / blending / parenting / keyframes / export).
   Rotation Y / X of the layer (3D layer switch on) turn the MODEL itself, Rotation Z rolls the picture, Position Z moves it in depth.
   l.m3sp = auto spin in degrees per second (the model-spin button in the tool pill switches it on / off). */
(function(){
"use strict";
var A=window.AX;if(!A||!A.E||!A.M3||!A.MD)return;
var E=A.E,MD=A.MD,M3=A.M3,D=Math.PI/180,SPIN_ON=45;
var MODELS={},LOADING={},RDR={},ORDER=[];
function mids(){var o={};(function w(a){(a||[]).forEach(function(l){if(l.k==="mdl"&&l.mid)o[l.mid]=1;if(l.ch)w(l.ch)})})((E.M()||{L:[]}).L);return Object.keys(o)}
function load(mid){
 if(MODELS[mid])return Promise.resolve(MODELS[mid]);
 if(LOADING[mid])return LOADING[mid];
 var m=MD.meta(mid);
 LOADING[mid]=MD.blobUrl(mid).then(function(u){
  if(!u)throw new Error("missing");
  return fetch(u).then(function(r){return r.arrayBuffer()}).then(function(buf){return M3.parse((m&&m.name)||"model.glb",buf)})
 }).then(function(mod){MODELS[mid]=mod;delete LOADING[mid];A.redraw();return mod})
 .catch(function(){delete LOADING[mid];MODELS[mid]=MODELS[mid]||null;return null});
 return LOADING[mid]}
/* parse every model the project uses (called when a project opens, when a model layer is added and before an export) */
var P=null;
function preload(){var ids=mids().filter(function(i){return !MODELS[i]});return Promise.all(ids.map(function(i){
 return MD.prepare(E.M()).then(function(){return load(i)})}))}
function rend(mid,px){
 var r=RDR[mid];
 if(r&&r.cv.width===px)return r;
 if(r){try{r.rd.dispose()}catch(e){}delete RDR[mid]}
 /* keep at most 4 GL contexts alive */
 ORDER=ORDER.filter(function(x){return x!==mid});
 while(ORDER.length>=4){var old=ORDER.shift();if(RDR[old]){try{RDR[old].rd.dispose()}catch(e){}delete RDR[old]}}
 var cv=document.createElement("canvas");cv.width=cv.height=px;
 try{r={cv:cv,rd:M3.renderer(cv,MODELS[mid])}}catch(e){return null}
 RDR[mid]=r;ORDER.push(mid);return r}

var M3L=A.M3L={};
M3L.preload=preload;
M3L.ready=function(){return preload()};
M3L.has=function(mid){return !!MODELS[mid]};
M3L.draw=function(c,l,tl,cx,S){
 var mid=l.mid,mod=MODELS[mid];
 if(!mod){
  if(mod===undefined)load(mid);
  var m=MD.meta(mid);
  if(m&&m.thumb){if(!m.thumbImg){m.thumbImg=new Image();m.thumbImg.onload=A.redraw;m.thumbImg.src=m.thumb}
   if(m.thumbImg.complete&&m.thumbImg.naturalWidth)c.drawImage(m.thumbImg,-S/2,-S/2,S,S)}
  return}
 var px=Math.max(64,Math.min(1536,Math.round(S)));
 var r=rend(mid,px);if(!r)return;
 var rot=E.is3d(l)?E.valueAt(l,"rot",tl):[0,0,0],sp=+l.m3sp||0;
 var yaw=-.62+(rot[2]||0)*D+sp*D*Math.max(0,tl-l.s),pitch=Math.max(-1.5,Math.min(1.5,.32+(rot[1]||0)*D));
 try{r.rd.draw(yaw,pitch,3.1);c.drawImage(r.cv,-S/2,-S/2,S,S)}catch(e){}};
M3L.toggleSpin=function(l){
 if(!l||l.k!=="mdl")return;E.push();l.m3sp=(+l.m3sp||0)?0:SPIN_ON;E.save();E.render();A.redraw();
 A.toast(l.m3sp?"Model spin on":"Model spin off")};
/* open project: parse its models; export: wait for them */
var pr=MD.prepare;MD.prepare=function(M){return pr.apply(this,arguments).then(function(r){setTimeout(preload,0);return r})};
if(MD.txPrep){var tp=MD.txPrep;MD.txPrep=function(){var a=arguments,s=this;return preload().then(function(){return tp.apply(s,a)})}}
if(MD.exStart){var es=MD.exStart;MD.exStart=function(){preload();return es.apply(this,arguments)}}
setTimeout(preload,300);
})();
