/* Apex Pro - CAMERA LAYER
   A Camera layer (kind "cam") sits in the timeline beside Null / Adjustment layers (bottom pill, nothing selected -> camera button).
   It is an After Effects style two-node camera:  Position (x, y, z)  looks at  Point of Interest (x, y, z),  Rotation Z = Roll,  Angle of View = lens.
   The active camera = the top-most visible Camera layer at the playhead. 3D layers are drawn through it (media.js, real3d.js) in the preview AND in the export;
   2D layers stay flat. In the 3D Workspace (ws3d.js) every camera is drawn as a frustum + body + target, and the "Active Camera" view shows what it sees.
   The glass Camera Options panel (pill button / hold the blue switch while a camera is selected) edits every value, keyframe aware.
     A.CAM.add()  A.CAM.fromView(eye, target, fov)  A.CAM.open()  A.CAM.close()  A.CAM.defaults()  A.CAM.setValue(layer, prop, index, value) */
(function(){
"use strict";
var A=window.AX;if(!A||!A.E||!A.MD)return;
var E=A.E,MD=A.MD,S=A.S,X=A.X,$=function(s,r){return (r||document).querySelector(s)};
var app=$("#app");if(!app)return;
var P=document.createElement("div");P.className="gmenu d3p camp";P.id="camp";app.appendChild(P);

/* [property, index, label, min, max, decimals, unit] */
var GROUPS=[
 {g:"Position",p:"pos",rows:[[0,"Pos X",-4000,4000,0,""],[1,"Pos Y",-4000,4000,0,""],[2,"Pos Z",-9000,3000,0,""]]},
 {g:"Point of Interest",p:"poi",rows:[[0,"POI X",-3000,3000,0,""],[1,"POI Y",-3000,3000,0,""],[2,"POI Z",-3000,3000,0,""]]},
 {g:"Lens",p:"fov",rows:[[0,"Angle of View",10,120,1,"\u00B0"]]},
 {g:"Roll",p:"rot",rows:[[0,"Roll",-180,180,0,"\u00B0"]]}];
var FOV0=39.6;

function cur(){var i=E.sel();if(i==null||(E.msel&&E.msel().length))return null;var l=E.find(i);return l&&l.k==="cam"?l:null}
function wh(){return (X&&X.canvasWH&&X.canvasWH())||[1920,1080]}
function defZ(){return -Math.round((wh()[0]/2)/Math.tan(FOV0*Math.PI/360))}   /* After Effects default: the camera sees the whole frame at 100 % */
function defaults(){return {pos:[0,0,defZ()],poi:[0,0,0],fov:[FOV0],rot:[0,0,0]}}
function fmt(v,d,u){return (d?(+v).toFixed(d):Math.round(v))+u}
function kfAt(l,p){var t=S.t-l.s;return ((l.kf&&l.kf[p])||[]).filter(function(k){return Math.abs(k.t-t)<.06})[0]}
function vals(l,p){return E.valueAt(l,p,S.t)}

/* same rule as the transform panel: edit the keyframe under the playhead, or add one when the property is animated */
function setValue(l,p,i,v){
 var a=vals(l,p).slice();a[i]=v;
 l.v=l.v||{};l.v[p]=a.slice();
 var k=kfAt(l,p);
 if(k)k.v=a.slice();
 else if(l.kf&&l.kf[p]&&l.kf[p].length){var t=S.t-l.s;if(t>=0&&t<=l.d){l.kf[p].push({t:+t.toFixed(2),v:a.slice()});l.kf[p].sort(function(x,y){return x.t-y.t})}}}
function toggleKf(l,p){
 var t=S.t-l.s;
 if(t<-.001||t>l.d+.001){A.toast("Move the playhead onto the layer");return}
 E.push();l.kf=l.kf||{};E.setSelProp(l.i,p);
 var a=l.kf[p]=l.kf[p]||[],k=kfAt(l,p);
 if(k)a.splice(a.indexOf(k),1);else{a.push({t:+t.toFixed(2),v:vals(l,p).slice()});a.sort(function(x,y){return x.t-y.t})}
 if(!a.length)delete l.kf[p];
 l.x=true;E.render();E.save();if(A.redraw)A.redraw();build(l);A.toast(k?"Keyframe removed":"Keyframe added")}

/* ---------------------------------------------------------------- panel */
function slider(g,r,l){
 var v=vals(l,g.p)[r[0]],f=Math.max(0,Math.min(1,(v-r[2])/(r[3]-r[2]))),first=g.rows[0]===r,kb=first?'<button type="button" class="pp-k camp-k'+(kfAt(l,g.p)?" on":"")+'" data-kp="'+g.p+'" aria-label="Keyframe"><svg><use href="#i-key"/></svg></button>':'<i class="camp-sp"></i>';
 return '<div class="camp-r">'+kb+'<label>'+r[1]+'</label><div class="sl uni" data-p="'+g.p+'" data-i="'+r[0]+'" style="--f:'+f+'"><div class="sl-fill"></div><div class="sl-th"></div></div><b data-v="'+g.p+r[0]+'">'+fmt(v,r[4],r[5])+'</b></div>'}
function build(l){
 var sb=$(".camp-b",P),sv=sb?sb.scrollTop:0,h='<div class="d3p-h"><svg><use href="#i-camera"/></svg><span>Camera</span><button type="button" class="pp-k d3p-x" aria-label="Close"><svg><use href="#i-x"/></svg></button></div><div class="camp-b">';
 h+='<div class="camp-act"><button type="button" data-act="view">3D Workspace</button><button type="button" data-act="reset">Reset</button></div>';
 GROUPS.forEach(function(g){h+='<div class="camp-g">'+g.g+'</div>'+g.rows.map(function(r){return slider(g,r,l)}).join("")});
 h+='</div>';P.innerHTML=h;sb=$(".camp-b",P);if(sb)sb.scrollTop=sv}
var pw=null;
function open(){
 var l=cur();if(!l){A.toast("Select a camera layer");return}
 build(l);P.classList.add("on");
 if(!pw&&A.panelWin)pw=A.panelWin(P,{key:"apexcut.campanel",drag:".d3p-h",root:app});
 if(pw)pw.place()}
function close(){P.classList.remove("on")}
function isOpen(){return P.classList.contains("on")}

P.addEventListener("click",function(e){
 if(e.target.closest(".d3p-x")){close();return}
 var l=cur();if(!l)return;
 var k=e.target.closest("[data-kp]");if(k){toggleKf(l,k.dataset.kp);return}
 var b=e.target.closest("[data-act]");if(!b)return;
 if(b.dataset.act==="reset"){
  var d=defaults();E.push();
  [["pos",3],["poi",3],["fov",1]].forEach(function(q){for(var i=0;i<q[1];i++)setValue(l,q[0],i,d[q[0]][i])});
  setValue(l,"rot",0,0);
  E.save();E.render();if(A.redraw)A.redraw();build(l);A.toast("Camera reset")}
 else if(b.dataset.act==="view"){if(A.WS3)A.WS3.open();else A.toast("3D Workspace is not available")}});
P.addEventListener("pointerdown",function(e){
 var s=e.target.closest(".sl");if(!s||!P.contains(s))return;var l=cur();if(!l)return;
 e.preventDefault();e.stopPropagation();
 var g=GROUPS.filter(function(x){return x.p===s.dataset.p})[0],r=g.rows.filter(function(x){return x[0]===+s.dataset.i})[0],th=$(".sl-th",s),val=$('[data-v="'+g.p+r[0]+'"]',P);
 E.push();
 function mv(ev){
  var b=s.getBoundingClientRect(),w=th.offsetWidth,f=Math.max(0,Math.min(1,(ev.clientX-b.left-w/2)/Math.max(1,b.width-w))),
   v=r[2]+f*(r[3]-r[2]);v=r[4]?Math.round(v*10)/10:Math.round(v);
  s.style.setProperty("--f",f);if(val)val.textContent=fmt(v,r[4],r[5]);
  setValue(l,g.p,r[0],v);if(A.redraw)A.redraw()}
 s.classList.add("drag");mv(e);
 function end(){window.removeEventListener("pointermove",mv,true);window.removeEventListener("pointerup",end,true);window.removeEventListener("pointercancel",end,true);s.classList.remove("drag");E.save();E.render();if(A.redraw)A.redraw()}
 window.addEventListener("pointermove",mv,true);window.addEventListener("pointerup",end,true);window.addEventListener("pointercancel",end,true)},true);
document.addEventListener("pointerdown",function(e){
 if(isOpen()&&!e.target.closest("#camp")&&!e.target.closest("#toolPill")&&!e.target.closest(".clip")&&!e.target.closest(".pw-rz")&&!e.target.closest("#btnAdd")&&!e.target.closest(".ws3-b"))close()},true);

/* keep the panel in step with the project */
var pr=A.onRender;A.onRender=function(){if(pr)pr.apply(this,arguments);if(isOpen()){var l=cur();if(!l)close();else if(!P.querySelector(".sl.drag"))build(l)}};
var pt=A.onT;A.onT=function(){if(pt)pt.apply(this,arguments);if(isOpen()&&!P.querySelector(".sl.drag")){var l=cur();if(l)build(l)}};

/* ---------------------------------------------------------------- creating cameras */
function addCam(v){
 var d=defaults(),o={k:"cam",d:10,v:{pos:(v&&v.pos)||d.pos,poi:(v&&v.poi)||d.poi,fov:(v&&v.fov)||d.fov,rot:[0,0,0]}};
 var l=E.addLayer(o,true);
 if(l&&E.select)E.select(l.i);
 if(A.redraw)A.redraw();
 A.toast("Camera added");return l}
function r1(a){return a.map(function(x){return Math.round(x*10)/10})}
A.CAM={
 add:function(){return addCam()},
 /* camera from a view (3D Workspace): eye / target in comp px, fov in degrees */
 fromView:function(eye,target,fov){return addCam({pos:r1(eye),poi:r1(target),fov:[Math.max(10,Math.min(120,Math.round((fov||FOV0)*10)/10))]})},
 open:open,close:close,isOpen:isOpen,defaults:defaults,setValue:setValue,kfAt:kfAt};
})();
