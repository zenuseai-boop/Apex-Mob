/* Apex Cut mobile - Border & Shadow / Blending / Effects glass panel (acts on the selected layer, or on every layer of a multi-selection)
   Effects page: collapsible effect cards (arrow hides the sliders) + "Add Effect" button -> Effect Browser page with the effects sorted into groups */
(function(){
"use strict";
var A=window.AX,E=A.E,S=A.S,FX=A.FX,$=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
var ed=$("#editor"),tools=$("#tools"),pill=$("#toolPill");
var xp=document.createElement("div");xp.className="glass mp sp xp";xp.id="xp";xp.setAttribute("aria-hidden","true");
xp.innerHTML='<div class="mp-h"><div class="mp-tabs xp-tabs" id="xpTabs"></div><b class="xp-title" id="xpTitle"></b>'+
 '<button class="pp-k" id="xpM" type="button" aria-label="More" style="display:none"><svg><use href="#i-vdots"/></svg></button>'+
 '<button class="pp-k" id="xpR" type="button" aria-label="Reset"><svg viewBox="0 0 24 24"><path d="M4.500 12a7.500 7.500 0 107.500-7.500H8M10.500 1.800L7.700 4.500l2.800 2.700" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
 '<button class="pp-k" id="xpX" type="button" aria-label="Close"><svg><use href="#i-x"/></svg></button></div><div class="xp-body" id="xpB"></div>';
ed.appendChild(xp);
var mode="border",tab="b",on=false,drag=false,pushed=false,lastKey=null,brCat=null,collapsed={};
var BORDER_K={vid:1,img:1,sol:1,shp:1,txt:1},SHADOW_NO={aud:1,nul:1,adj:1},BLEND_NO={aud:1,nul:1,adj:1},FX_NO={aud:1,nul:1};
var SWC=["#ffffff","#000000","#ff453a","#ff9f0a","#ffd60a","#30d158","#64d2ff","#0a84ff","#bf5af2","#ff375f","#8e8e93","#ac8e68"];
var TITLES={border:"Border & Shadow",blend:"Blending",fx:"Effects",speed:"Speed",ramp:"Speed Ramp"};

function targets(){var s=E.sel();if(s!=null){var l=E.find(s);return l?[l]:[]}return E.msel().map(E.find).filter(Boolean)}
function can(kind,l){if(kind==="speed"||kind==="ramp")return l.k==="vid";return kind==="border"?!!BORDER_K[l.k]:kind==="shadow"?!SHADOW_NO[l.k]:kind==="blend"?!BLEND_NO[l.k]:!FX_NO[l.k]}
function each(kind,fn){var n=0;targets().forEach(function(l){if(can(kind,l)){fn(l);n++}});return n}
function gesture(){if(!pushed){E.push();pushed=true}}
function changed(){A.redraw()}
function done(){pushed=false;E.save();if(mode==="speed"||mode==="ramp"){E.render();render()}A.redraw()}

/* ---------- sliders (same glass slider as the transform panel) ---------- */
function v2f(d,v){var m=d.mid,f;if(m!=null)f=v<=m?.5*(v-d.min)/(m-d.min):.5+.5*(v-m)/(d.max-m);else f=(v-d.min)/(d.max-d.min);return Math.max(0,Math.min(1,f))}
function f2v(d,f){f=Math.max(0,Math.min(1,f));var m=d.mid;return m!=null?(f<.5?d.min+(m-d.min)*f*2:m+(d.max-m)*(f-.5)*2):d.min+(d.max-d.min)*f}
function rem(){return parseFloat(getComputedStyle(document.documentElement).fontSize)}
/* ruler geometry: u = px of finger travel per step (long ranges get a finer pitch), tick pitch follows it */
function geom(d){var st=d.step||1,n=Math.max(1,Math.round((d.max-d.min)/st)),R=rem(),u=R*Math.max(.35,Math.min(5,120/n)),k=n>=40?5:1;return {st:st,n:n,u:u,mn:u*k,mj:u*k*5}}
function s2v(d,s){var g=geom(d),v=d.min+Math.round(s)*g.st;return +Math.max(d.min,Math.min(d.max,v)).toFixed(3)}
function v2s(d,v){var g=geom(d);return Math.max(0,Math.min(g.n,(v-d.min)/g.st))}
function paintSl(sl,d,v){var g=geom(d);sl.style.setProperty("--off",(-v2s(d,v)*g.u).toFixed(2)+"px");sl.style.setProperty("--mn",g.mn.toFixed(2)+"px");sl.style.setProperty("--mj",g.mj.toFixed(2)+"px");sl.style.setProperty("--len",(g.n*g.u+.6*rem()).toFixed(2)+"px");
 var md=sl.querySelector(".xr-md");if(md&&d.mid!=null)md.style.left=(v2s(d,d.mid)*g.u).toFixed(2)+"px"}
function fmt(d,v){if(d.names)return d.names[Math.max(0,Math.min(d.names.length-1,Math.round(v)))];if(d.dec)return v.toFixed(d.dec)+(d.u||"");return (Math.round(v*10)/10)+(d.u||"")}
var lastId=null,spRaf=0;
function sliderHTML(id,d,v,extra){
 return '<div class="xp-r xr'+(id===lastId?" on":"")+(extra||"")+'"><span class="xl">'+d.t+'</span><div class="xr-ruler xs" data-id="'+id+'" data-min="'+d.min+'" data-max="'+d.max+'"'+(d.mid!=null?' data-mid="'+d.mid+'"':"")+' data-step="'+(d.step||1)+'"'+(d.dec?' data-dec="'+d.dec+'"':"")+' data-u="'+(d.u||"")+'" data-t="'+d.t+'"'+(d.names?' data-names="'+d.names.join("|")+'"':"")+'><i class="xr-tk">'+(d.mid!=null?'<i class="xr-md"></i>':"")+'</i><i class="xr-ph"></i></div><output class="xv" data-id="'+id+'">'+fmt(d,v)+'</output></div>'}
function defOf(sl){return {min:+sl.dataset.min,max:+sl.dataset.max,mid:sl.dataset.mid!=null?+sl.dataset.mid:null,step:+sl.dataset.step||1,dec:+sl.dataset.dec||0,u:sl.dataset.u,t:sl.dataset.t,names:sl.dataset.names?sl.dataset.names.split("|"):null}}
function showV(sl,v){var d=defOf(sl);paintSl(sl,d,v);var o=sl.nextElementSibling;if(o)o.textContent=fmt(d,v)}
function initSliders(){$$("#xpB .xr-ruler").forEach(function(sl){var d=defOf(sl),v=getVal(sl.dataset.id);paintSl(sl,d,v)})}

/* ---------- value get / set by id ---------- */
/* ids: bd.w bd.o bd.r | sd.o sd.b sd.x sd.y | fx.<index>.<param> */
function first(){return targets()[0]}
function getVal(id){var l=first(),p=id.split(".");if(!l)return 0;
 if(p[0]==="bd")return (l.bd&&l.bd[p[1]]!=null)?l.bd[p[1]]:(p[1]==="w"?FX.BD.w:p[1]==="o"?100:0);
 if(p[0]==="sp")return (l.sp&&l.sp.v)||1;
 if(p[0]==="sd")return (l.sd&&l.sd[p[1]]!=null)?l.sd[p[1]]:FX.SD[p[1]];
 if(p[0]==="fx"){var e=l.fx&&l.fx[+p[1]];return e&&e.v[p[2]]!=null?e.v[p[2]]:0}return 0}
function setVal(id,v){var p=id.split(".");gesture();
 if(p[0]==="bd")each("border",function(l){l.bd=l.bd||Object.assign({},FX.BD);l.bd[p[1]]=v;l.bd.on=true});
 else if(p[0]==="sp"){var ls=first();if(ls&&A.SPD){A.SPD.setSpeed(ls,v);if(!spRaf)spRaf=requestAnimationFrame(function(){spRaf=0;E.render()})}}
 else if(p[0]==="sd")each("shadow",function(l){l.sd=l.sd||Object.assign({},FX.SD);l.sd[p[1]]=v;l.sd.on=true});
 else if(p[0]==="fx"){var l0=first(),t=l0.fx[+p[1]].t,i=+p[1];each("fx",function(l){var e=l.fx&&l.fx[i];if(e&&e.t===t)e.v[p[2]]=v})}
 changed()}
function fxDef(id){var p=id.split("."),l=first(),e=l&&l.fx&&l.fx[+p[1]];if(!e)return null;var d=FX.byId[e.t];return d&&d.p.filter(function(q){return q.k===p[2]})[0]}

/* ---------- panel body ---------- */
function swatches(cur,attr){return '<div class="xp-sw">'+SWC.map(function(c){return '<button type="button" class="xs-c'+(c.toLowerCase()===String(cur).toLowerCase()?" on":"")+'" data-'+attr+'="'+c+'" style="background:'+c+'" aria-label="'+c+'"></button>'}).join("")+
 '<label class="xs-c cust'+(SWC.indexOf(String(cur).toLowerCase())<0?" on":"")+'" aria-label="Custom color"><input type="color" data-cc="'+attr+'" value="'+(/^#[0-9a-f]{6}$/i.test(cur)?cur:"#ffffff")+'"><svg><use href="#i-plus"/></svg></label></div>'}
function toggleRow(label,isOn,attr){return '<div class="xp-r xp-tg"><span class="xl wide">'+label+'</span><button type="button" class="ps-sw2'+(isOn?" on":"")+'" data-tg="'+attr+'" aria-label="'+label+'"></button></div>'}
function note(t){return '<div class="xp-note">'+t+'</div>'}

/* colour parameter of an effect (e.g. CC Light Sweep > Light Color) */
function colRow(i,p){var l=first(),e=l&&l.fx&&l.fx[i],cur=(e&&e.v[p.k])||p.v||"#ffffff";
 return '<div class="xp-r xp-col" data-fxi="'+i+'" data-fxk="'+p.k+'"><span class="xl">'+p.t+'</span>'+swatches(cur,"fc")+'</div>'}
function setFxV(i,k,v){var l0=first();if(!l0||!l0.fx||!l0.fx[i])return;var ty=l0.fx[i].t;each("fx",function(l){var e=l.fx&&l.fx[i];if(e&&e.t===ty)e.v[k]=v})}
function renderBorder(){
 var L=targets(),l=L[0],h="";
 if(tab==="b"){
  var ok=L.some(function(x){return can("border",x)});
  if(!ok)return note("Border isn't available for this layer type.<br>Use it on Video, Photo, Text, Shape or Solid layers.");
  var b=l.bd&&l.bd.on?l.bd:null,b2=b||FX.BD,isTxt=L.every(function(x){return x.k==="txt"}),isMed=L.some(function(x){return x.k==="vid"||x.k==="img"});
  h+=toggleRow("Border",!!b,"bd");
  h+='<div class="xp-dim'+(b?"":" off")+'">'+'<div class="xp-r xp-col"><span class="xl">Color</span>'+swatches(b2.c,"bc")+'</div>'+
   sliderHTML("bd.w",{t:"Width",min:0,max:80,u:""},getVal("bd.w"))+sliderHTML("bd.o",{t:"Opacity",min:0,max:100,u:"%"},getVal("bd.o"));
  if(!isTxt)h+='<div class="xp-r"><span class="xl">Position</span><div class="xp-ch">'+[["o","Outside"],["c","Center"],["i","Inside"]].map(function(q){return '<button type="button" class="xc'+(b2.p===q[0]?" on":"")+'" data-bp="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div></div>';
  if(isMed)h+=sliderHTML("bd.r",{t:"Corner",min:0,max:300,u:""},getVal("bd.r"));
  h+='</div>';return h}
 var ok2=L.some(function(x){return can("shadow",x)});
 if(!ok2)return note("Shadow isn't available for this layer type.");
 var s=l.sd&&l.sd.on?l.sd:null,s2=s||FX.SD;
 h+=toggleRow("Shadow",!!s,"sd");
 h+='<div class="xp-dim'+(s?"":" off")+'">'+'<div class="xp-r xp-col"><span class="xl">Color</span>'+swatches(s2.c,"sc")+'</div>'+
  sliderHTML("sd.o",{t:"Opacity",min:0,max:100,u:"%"},getVal("sd.o"))+sliderHTML("sd.b",{t:"Blur",min:0,max:120,u:""},getVal("sd.b"))+
  sliderHTML("sd.x",{t:"Offset X",min:-150,max:150,mid:0,u:""},getVal("sd.x"))+sliderHTML("sd.y",{t:"Offset Y",min:-150,max:150,mid:0,u:""},getVal("sd.y"))+'</div>';
 return h}

/* ---------- Speed / Speed Ramp pages (video layers) ---------- */
function fmRow(l){var cur=(l.sp&&l.sp.fm)||"off";
 return '<div class="xp-r"><span class="xl wide">Frame interpolation</span></div><div class="xp-r"><div class="xp-ch">'+[["off","Off"],["blend","Frame Blending"],["flow","Optical Flow"]].map(function(q){return '<button type="button" class="xc'+(cur===q[0]?" on":"")+'" data-spfm="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div></div>'+
  note("Frame Blending and Optical Flow smooth slow motion (below 1x) by creating the in-between frames.")}
function durRow(l){var r=A.SPD.range(l);return '<div class="xp-note spd-dur">Length '+l.d.toFixed(2)+'s &nbsp;·&nbsp; source '+r.toFixed(2)+'s &nbsp;·&nbsp; average '+(r/Math.max(.001,l.d)).toFixed(2)+'x</div>'}
function renderSpeed(){
 var l=first();if(!l||l.k!=="vid")return note("Speed is available for Video layers.");
 var v=getVal("sp.v"),h="";
 h+=sliderHTML("sp.v",{t:"Speed",min:.1,max:10,mid:1,step:.1,dec:1,u:"x"},v);
 h+='<div class="xp-r"><div class="xp-ch">'+[.25,.5,1,2,4].map(function(q){return '<button type="button" class="xc'+(Math.abs(v-q)<.01?" on":"")+'" data-spv="'+q+'">'+q+'x</button>'}).join("")+'</div></div>';
 h+=durRow(l)+fmRow(l);return h}
/* ---- Speed Ramp page: After Effects time-remap style. Keyframes (dots) on a speed-over-time graph ---- */
var RYMIN=.1,RYMAX=10,CW=300,CH=110,selK=-1,selL=null,lastTap={t:0,x:0,y:0};
function ry(v){return CH-(Math.log(Math.max(RYMIN,Math.min(RYMAX,v)))-Math.log(RYMIN))/(Math.log(RYMAX)-Math.log(RYMIN))*CH}
function rv2(y){return Math.exp(Math.log(RYMIN)+(1-Math.max(0,Math.min(1,y/CH)))*(Math.log(RYMAX)-Math.log(RYMIN)))}
function curvePath(l){var sm=A.SPD.curveSamples(l);return sm.map(function(v,i){return (i?"L":"M")+(i/(sm.length-1)*CW).toFixed(1)+" "+ry(v).toFixed(1)}).join(" ")}
function phX(l){return l.d>0?(S.t-l.s)/l.d:-1}
function kfAtPh(l,kf){var x=phX(l);if(x<-.002||x>1.002)return -1;for(var i=0;i<kf.length;i++)if(Math.abs(kf[i].x-x)*l.d<.05)return i;return -1}
function fT(t){return t.toFixed(2)+"s"}
function fV(v){return (v<1?v.toFixed(2):v.toFixed(1))+"x"}
function renderRamp(){
 var l=first();if(!l||l.k!=="vid")return note("Speed Ramp is available for Video layers.");
 if(selL!==l.i){selL=l.i;selK=-1}
 var kf=A.SPD.kf(l),h="",cur=l.sp&&l.sp.rs?null:"none",px=phX(l),pi=kfAtPh(l,kf);if(selK>=kf.length)selK=-1;
 h+='<div class="xp-add spd-pre2">'+A.SPD.PRESETS.map(function(q){return '<button type="button" class="xc add'+(cur===q[0]?" on":"")+'" data-sprm="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div>';
 h+='<div class="spd-cv" id="spCv"><svg viewBox="-20 -20 '+(CW+40)+' '+(CH+40)+'"><line class="g1" x1="0" x2="'+CW+'" y1="'+ry(1).toFixed(1)+'" y2="'+ry(1).toFixed(1)+'"/>'+
  '<path class="pa" id="spPath" d="'+curvePath(l)+'"/>'+
  '<line class="phl" id="spPh" x1="'+(px*CW).toFixed(1)+'" x2="'+(px*CW).toFixed(1)+'" y1="-12" y2="'+(CH+12)+'" style="display:'+(px>=0&&px<=1?"":"none")+'"/>'+
  kf.map(function(q,i){return '<circle class="kh" data-ki="'+i+'" cx="'+(q.x*CW).toFixed(1)+'" cy="'+ry(q.v).toFixed(1)+'" r="30"/>'}).join("")+
  kf.map(function(q,i){return '<circle class="kp'+(i===selK?" sel":"")+'" data-kv="'+i+'" cx="'+(q.x*CW).toFixed(1)+'" cy="'+ry(q.v).toFixed(1)+'" r="'+(i===selK?19:16)+'"/>'}).join("")+
  '</svg><span class="spd-ax t">10x</span><span class="spd-ax m">1x</span><span class="spd-ax b">0.1x</span></div>';
 h+='<div class="spd-tr"><span id="spT0">0.00s</span><span id="spT1">'+fT(l.d)+'</span></div>';
 var q0=selK>=0?kf[selK]:null;
 h+='<div class="xp-r spd-tb"><button type="button" class="pp-k" data-spk="prev" aria-label="Previous keyframe"><svg><use href="#i-prev"/></svg></button>'+
  '<button type="button" class="pp-k spd-kb'+(pi>=0?" on":"")+(px<0||px>1?" dis":"")+'" data-spk="key" aria-label="Add / remove keyframe at playhead"><svg><use href="#i-key"/></svg></button>'+
  '<button type="button" class="pp-k" data-spk="next" aria-label="Next keyframe"><svg><use href="#i-next"/></svg></button>'+
  '<div class="xp-ch spd-ez"><button type="button" class="xc'+(q0&&q0.e!==0?" on":"")+(q0?"":" dis")+'" data-spe="1">Smooth</button><button type="button" class="xc'+(q0&&q0.e===0?" on":"")+(q0?"":" dis")+'" data-spe="0">Linear</button></div>'+
  '<button type="button" class="pp-k spd-del'+(q0&&selK>0&&selK<kf.length-1?"":" dis")+'" data-spk="del" aria-label="Delete keyframe"><svg><use href="#i-trash"/></svg></button></div>';
 h+='<div class="xp-r spd-vals"><button type="button" class="spd-v'+(q0?"":" dis")+'" data-spq="v"><em>Speed</em><b id="spVv">'+(q0?fV(q0.v):"-")+'</b></button>'+
  '<button type="button" class="spd-v'+(q0&&selK>0&&selK<kf.length-1?"":" dis")+'" data-spq="t"><em>Time</em><b id="spVt">'+(q0?fT(q0.x*l.d):"-")+'</b></button></div>';
 h+=sliderHTML("sp.v",{t:"Base speed",min:.1,max:10,mid:1,step:.1,dec:1,u:"x"},getVal("sp.v"));
 h+=note("Tap a dot to select it, drag it to change time and speed. Add a keyframe with the diamond button at the playhead, or double-tap the graph. Smooth = eased, Linear = straight.");
 h+=durRow(l)+fmRow(l);return h}
/* repaint the graph in place (while dragging) */
function redrawCurve(l){
 var kf=A.SPD.kf(l),pa=$("#spPath"),d;if(pa)pa.setAttribute("d",curvePath(l));
 $$("#spCv .kp").forEach(function(c,i){if(!kf[i])return;c.setAttribute("cx",(kf[i].x*CW).toFixed(1));c.setAttribute("cy",ry(kf[i].v).toFixed(1))});
 $$("#spCv .kh").forEach(function(c,i){if(!kf[i])return;c.setAttribute("cx",(kf[i].x*CW).toFixed(1));c.setAttribute("cy",ry(kf[i].v).toFixed(1))});
 var t1=$("#spT1");if(t1)t1.textContent=fT(l.d);
 var vv=$("#spVv"),vt=$("#spVt");if(selK>=0&&kf[selK]){if(vv)vv.textContent=fV(kf[selK].v);if(vt)vt.textContent=fT(kf[selK].x*l.d)}
 d=$("#xpB .spd-dur");if(d){var r=A.SPD.range(l);d.innerHTML="Length "+l.d.toFixed(2)+"s &nbsp;·&nbsp; source "+r.toFixed(2)+"s &nbsp;·&nbsp; average "+(r/Math.max(.001,l.d)).toFixed(2)+"x"}
 rampTick()}
/* playhead line + keyframe button follow the playhead */
function rampTick(){
 if(!on||mode!=="ramp")return;var l=first();if(!l||l.k!=="vid")return;
 var px=phX(l),ph=$("#spPh"),kb=$("#xpB .spd-kb");
 if(ph){var vis=px>=0&&px<=1;ph.style.display=vis?"":"none";if(vis){ph.setAttribute("x1",(px*CW).toFixed(1));ph.setAttribute("x2",(px*CW).toFixed(1))}}
 if(kb){kb.classList.toggle("dis",px<0||px>1);kb.classList.toggle("on",kfAtPh(l,A.SPD.kf(l))>=0)}}
var pOT=A.onT;A.onT=function(){if(pOT)pOT.apply(this,arguments);rampTick()};
function rampCommit(l){E.save();E.render();render();A.redraw();hold=performance.now()+200}
function setKfs(l,kf){A.SPD.setKf(l,kf);if(!spRaf)spRaf=requestAnimationFrame(function(){spRaf=0;E.render()})}
/* drag a keyframe: x = time (end points stay put), y = speed */
$("#xpB").addEventListener("pointerdown",function(e){
 var c=e.target.closest("#spCv .kh"),sv=e.target.closest("#spCv svg");if(!sv)return;e.preventDefault();var l=first();if(!l)return;
 var K=A.SPD.KMIN,svg=sv;
 function pt(ev){var r=svg.getBoundingClientRect();return {x:((ev.clientX-r.left)/r.width*(CW+40)-20)/CW,y:(ev.clientY-r.top)/r.height*(CH+40)-20,w:r.width}}
 if(!c){ /* empty graph: double-tap adds a keyframe there */
  var p0=pt(e),now=performance.now();
  if(now-lastTap.t<380&&Math.abs(e.clientX-lastTap.x)<26&&Math.abs(e.clientY-lastTap.y)<26){lastTap.t=0;
   if(p0.x>=0&&p0.x<=1){E.push();selK=A.SPD.addKf(l,p0.x);rampCommit(l)}return}
  lastTap={t:now,x:e.clientX,y:e.clientY};
  if(selK!==-1){selK=-1;render()}return}
 var ci=+c.dataset.ki,kf=A.SPD.kf(l),moved=false,sx=e.clientX,sy=e.clientY;selK=ci;
 $$("#spCv .kp").forEach(function(d,i){d.classList.toggle("sel",i===ci);d.setAttribute("r",i===ci?19:16)});
 var q0=kf[ci];$$("#xpB .spd-v,#xpB .spd-ez .xc,#xpB .spd-del").forEach(function(b){b.classList.remove("dis")});
 $$("#xpB .spd-ez .xc").forEach(function(b){b.classList.toggle("on",(b.dataset.spe==="0")===(q0.e===0))});
 if(ci===0||ci===kf.length-1){var bt=$("#xpB .spd-v[data-spq=\"t\"]");if(bt)bt.classList.add("dis");var bd=$("#xpB .spd-del");if(bd)bd.classList.add("dis")}
 redrawCurve(l);
 try{c.setPointerCapture(e.pointerId)}catch(x){}
 function mv(ev){
  if(!moved){if(Math.abs(ev.clientX-sx)<6&&Math.abs(ev.clientY-sy)<6)return;moved=true;E.push();drag=true}
  var p=pt(ev),v=rv2(p.y);if(Math.abs(Math.log(v))<.09)v=1;kf[ci].v=+v.toFixed(3);
  if(ci>0&&ci<kf.length-1){var x=p.x,ph=phX(l);
   if(ph>0&&ph<1&&Math.abs(x-ph)<.014)x=ph; /* snaps to the playhead */
   kf[ci].x=Math.max(kf[ci-1].x+K,Math.min(kf[ci+1].x-K,x))}
  setKfs(l,kf);redrawCurve(l)}
 function up(){c.removeEventListener("pointermove",mv);c.removeEventListener("pointerup",up);c.removeEventListener("pointercancel",up);
  if(moved){drag=false;E.save();E.render();render();A.redraw()}}
 c.addEventListener("pointermove",mv);c.addEventListener("pointerup",up);c.addEventListener("pointercancel",up)});
/* keyframe toolbar: previous / add-remove at playhead / next / delete / smooth-linear / typed values */
function rampClick(b){
 var l=first();if(!l)return false;var kf=A.SPD.kf(l),a,i;
 if((a=b.dataset.spk)){
  if(a==="prev"||a==="next"){var ts=kf.map(function(q){return l.s+q.x*l.d}),cur=S.t,j=-1;
   if(a==="prev"){for(i=0;i<ts.length;i++)if(ts[i]<cur-.02)j=i}else{for(i=ts.length-1;i>=0;i--)if(ts[i]>cur+.02)j=i}
   if(j<0){A.toast(a==="prev"?"No keyframe before":"No keyframe after");return true}
   selK=j;A.setT(ts[j]);render();return true}
  if(a==="key"){var px=phX(l);if(px<0||px>1){A.toast("Put the playhead on the clip");return true}
   var pi=kfAtPh(l,kf);E.push();
   if(pi>=0&&pi>0&&pi<kf.length-1){kf.splice(pi,1);A.SPD.setKf(l,kf);selK=-1}
   else if(pi>=0){selK=pi}
   else selK=A.SPD.addKf(l,px);
   rampCommit(l);return true}
  if(a==="del"){if(selK<=0||selK>=kf.length-1){A.toast("Select a keyframe in the middle to delete it");return true}
   E.push();kf.splice(selK,1);A.SPD.setKf(l,kf);selK=-1;rampCommit(l);return true}}
 if(b.dataset.spe!=null){if(selK<0||!kf[selK]){A.toast("Select a keyframe first");return true}
  E.push();kf[selK].e=+b.dataset.spe;delete kf[selK].eb;A.SPD.setKf(l,kf);rampCommit(l);return true}
 if((a=b.dataset.spq)){if(selK<0||!kf[selK])return true;var q=kf[selK],ck=selK,end=ck===0||ck===kf.length-1;
  if(a==="t"&&end)return true;
  A.askText(a==="v"?"Speed (0.1 - 10)":"Time (seconds)",a==="v"?String(+q.v.toFixed(2)):String(+(q.x*l.d).toFixed(2))).then(function(x){var v=parseFloat(x);if(x==null||isNaN(v))return;
   var l2=first();if(!l2)return;var k2=A.SPD.kf(l2);if(!k2[ck])return;E.push();
   if(a==="v")k2[ck].v=Math.max(.1,Math.min(10,v));else k2[ck].x=Math.max(k2[ck-1].x+A.SPD.KMIN,Math.min(k2[ck+1].x-A.SPD.KMIN,v/Math.max(.001,l2.d)));
   A.SPD.setKf(l2,k2);rampCommit(l2)});return true}
 return false}
function renderBlend(){
 var L=targets(),l=L[0];if(!L.some(function(x){return can("blend",x)}))return note("Blending isn't available for this layer type.");
 var cur=l.bm||"normal";
 return '<div class="xp-grid">'+FX.BLEND.map(function(q){return '<button type="button" class="xc'+(cur===q[0]?" on":"")+'" data-bm="'+q[0]+'">'+q[1]+'</button>'}).join("")+'</div>'+note("The layer is mixed with everything underneath it.")}
function fkey(i){var l=first();return (l?l.i:"x")+"|"+i}
function renderFx(){
 var L=targets(),l=L[0];if(!L.some(function(x){return can("fx",x)}))return note("Effects aren't available for this layer type.");
 var list=l.fx||[],h="";
 if(!list.length)h+=note(l.k==="adj"?"Add an effect - it changes every layer below this Adjustment layer.":"No effects yet.<br>Tap Add Effect below.");
 list.forEach(function(e,i){var d=FX.byId[e.t];if(!d)return;var cl=!!collapsed[fkey(i)];
  h+='<div class="fxc'+(e.on===false?" dis":"")+(cl?" cl":"")+'"><div class="fxh"><button type="button" class="fxar" data-fxcl="'+i+'" aria-label="Show / hide sliders"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg></button><b data-fxcl="'+i+'">'+d.name+'</b><button type="button" class="pp-k fxm" data-fxm="'+i+'" aria-label="Effect menu / show-hide"><svg class="fm-e"><use href="#i-eye"/></svg><svg class="fm-o"><use href="#i-eyeoff"/></svg><svg class="fm-d"><use href="#i-vdots"/></svg></button><button type="button" class="pp-k" data-fxdel="'+i+'" aria-label="Remove"><svg><use href="#i-trash"/></svg></button></div>'+
   '<div class="fxs"><div class="fxs-in">'+(d.ui?d.ui(i,e):"")+d.p.map(function(p){return p.col?colRow(i,p):sliderHTML("fx."+i+"."+p.k,p,getVal("fx."+i+"."+p.k))}).join("")+'</div></div></div>'});
 h+='<div class="xp-addbar"><button type="button" class="xp-addfx" data-fxopen="1"><svg><use href="#i-star"/></svg>Add Effect</button></div>';
 return h}

/* ---------- Effect Browser (separate page) : effects sorted into groups ---------- */
var CATS=[
 ["3d","3D",/(?!)/,"#0a84ff","#5e5ce6"],
 ["col","Color & Light",/black|white|sepia|invert|hue|bright|contrast|satur|exposure|tint|colou?r|vibr|gamma|temperature|warm|cool|level|curve|glow|light|duotone|gr[ae]y|vintage|film|lut/i,"#ff9f0a","#ff375f"],
 ["edg","Drawing & Edge",/edge|outline|sketch|emboss|bevel|sharpen|poster|cartoon|toon|halftone|threshold|stroke|contour/i,"#30d158","#0a84ff"],
 ["blr","Blur",/blur|soft|focus/i,"#64d2ff","#5e5ce6"],
 ["wrp","Distortion/Warp",/warp|wave|ripple|twirl|swirl|bulge|pinch|squeeze|distort|fisheye|lens|stretch|spherize|liquid|shake/i,"#0a84ff","#bf5af2"],
 ["prc","Procedural",/noise|grain|pixel|mosaic|glitch|split|scan|vhs|static|rgb|chromatic|aberration|dither/i,"#bf5af2","#ff375f"],
 ["mov","Move/Transform",/mirror|flip|rotate|move|scale|zoom|shift|offset|tile|transform|slide/i,"#5e5ce6","#64d2ff"],
 ["rep","Repeat",/repeat|echo|clone|kaleido|trail|ghost/i,"#ff375f","#ff9f0a"],
 ["key","Matte/Mask/Key",/key|matte|mask|chroma|cutout|replace/i,"#ff6482","#bf5af2"],
 ["opa","Opacity/Visibility",/opacity|vignette|visib|flicker|blink|strobe|transparen|fade/i,"#8e8e93","#48484a"],
 ["oth","Other",null,"#56657a","#2c3646"]];
function groups(){var out=CATS.map(function(c){return {id:c[0],name:c[1],c1:c[3],c2:c[4],list:[]}});
 FX.DEF.forEach(function(d){if(d.hide)return;var k=out.length-1;if(d.cat){for(var z=0;z<CATS.length;z++)if(CATS[z][0]===d.cat)k=z}else for(var q=0;q<CATS.length-1;q++){if(CATS[q][2].test(d.name+" "+d.id)){k=q;break}}out[k].list.push(d)});
 return out.filter(function(g){return g.list.length})}
var pg=document.createElement("div");pg.className="fxpg";pg.id="fxPg";pg.setAttribute("aria-hidden","true");ed.appendChild(pg);
var brQ="",brS=false;
var BK='<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
var SRCH='<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15.2 15.2L20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
var XI='<svg><use href="#i-x"/></svg>';
var PV={str:1,frs:1,cbg:1,leak:1,hue:1,ibl:1,dbl:1,pix:1,inv:1,glow:1,bw:1,blur:1,bri:1,con:1,sat:1,sep:1,rgb:1,vig:1,trk3d:1,cube3d:1,cyl3d:1,ring3d:1,sph3d:1,poly3d:1,pyr3d:1,prism3d:1,star3d:1,heart3d:1,grid3d:1,cone3d:1,exp3d:1}; /* effects that have preview art in img/fx/<id>.jpg */
function tile(d,g,cls){var art=PV[d.id]?' style="background-image:url(img/fx/'+d.id+'.jpg)"':'',ph=PV[d.id]?'':' ph';
 return '<button type="button" class="fp-t'+(cls||"")+'" data-add="'+d.id+'" style="--c1:'+g.c1+';--c2:'+g.c2+'"><span class="fp-pv'+ph+'"'+art+'></span><em>'+d.name+'</em></button>'}
function brHead(){
 if(brS)return '<button type="button" class="pp-k" data-brsx="1" aria-label="Back">'+BK+'</button><input class="fp-in" id="fpIn" type="search" placeholder="Search effects" autocomplete="off" value="'+brQ.replace(/"/g,"&quot;")+'"><button type="button" class="pp-k" data-brx="1" aria-label="Close">'+XI+'</button>';
 return '<button type="button" class="pp-k" data-brx="1" aria-label="Close">'+XI+'</button><b class="fp-ttl">Effect Browser</b><button type="button" class="pp-k" data-brs="1" aria-label="Search">'+SRCH+'</button>'}
function brBody(){
 var G=groups(),gm={};G.forEach(function(g){g.list.forEach(function(d){gm[d.id]=g})});
 if(brS&&brQ.trim()){var q=brQ.trim().toLowerCase(),res=FX.DEF.filter(function(d){return !d.hide&&(d.name+" "+d.id).toLowerCase().indexOf(q)>=0});
  return res.length?'<div class="fp-grid">'+res.map(function(d){return tile(d,gm[d.id])}).join("")+'</div>':'<div class="xp-note">No effects found</div>'}
 if(brS)return '<div class="xp-note">Type to search effects</div>';
 var g=brCat!=null?G.filter(function(x){return x.id===brCat})[0]:null;if(brCat!=null&&!g)brCat=null;
 var list=g?g.list:FX.DEF.filter(function(d){return !d.hide});
 return '<div class="fp-grid">'+list.map(function(d){return tile(d,gm[d.id])}).join("")+'</div>'}
/* category tabs: rounded glass tiles - icon on top, name, "N effects" (same glass + blue-switch look as the rest of the app) */
var CI=(function(){function S(b){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+b+'</svg>'}
 return {
 all:S('<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>'),
 "3d":'<svg viewBox="0 0 24 24"><use href="#i-3d"/></svg>',
 col:S('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>'),
 edg:S('<path d="M4 20l1-4.2L16.6 4.2a2 2 0 012.8 0l.4.4a2 2 0 010 2.8L8.2 19z"/><path d="M14.4 6.4l3.2 3.2"/>'),
 blr:S('<path d="M12 3.2c3.4 4.3 6 7.6 6 10.8a6 6 0 01-12 0c0-3.2 2.6-6.5 6-10.8z"/><path d="M9.2 14.4a2.9 2.9 0 002.2 2.4"/>'),
 wrp:S('<path d="M3 9c2.2-3 4.4-3 6 0s3.8 3 6 0 3.4-2.4 6 0"/><path d="M3 16c2.2-3 4.4-3 6 0s3.8 3 6 0 3.4-2.4 6 0"/>'),
 prc:S('<circle cx="12" cy="6.4" r="3"/><circle cx="6.4" cy="12" r="3"/><circle cx="17.6" cy="12" r="3"/><circle cx="12" cy="17.6" r="3"/>'),
 mov:S('<path d="M12 3v18M3 12h18M12 3l-2.6 2.6M12 3l2.6 2.6M12 21l-2.6-2.6M12 21l2.6-2.6M3 12l2.6-2.6M3 12l2.6 2.6M21 12l-2.6-2.6M21 12l-2.6 2.6"/>'),
 rep:S('<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="3"/><path d="M15.5 8.5V6.5a3 3 0 00-3-3h-6a3 3 0 00-3 3v6a3 3 0 003 3h2"/>'),
 key:S('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="12" cy="12" r="4.4"/>'),
 opa:S('<path d="M2.6 12S6.2 5.4 12 5.4 21.4 12 21.4 12 17.8 18.6 12 18.6 2.6 12 2.6 12z"/><circle cx="12" cy="12" r="3"/>'),
 oth:S('<circle cx="5.5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="18.5" cy="12" r="1.5" fill="currentColor"/>')}})();
function tabHTML(id,name,n,on){
 return '<button type="button" data-cat="'+id+'" class="fp-tab'+(on?" on":"")+'"><i class="fp-ti">'+(CI[id||"all"]||CI.oth)+'</i><b>'+name+'</b><em>'+n+' effect'+(n===1?"":"s")+'</em></button>'}
function brTabs(){
 if(brS)return "";var G=groups(),tot=0;G.forEach(function(g){tot+=g.list.length});
 return '<div class="fp-tabs" id="fpTabs">'+tabHTML("","All",tot,brCat==null)+G.map(function(g){return tabHTML(g.id,g.name,g.list.length,brCat===g.id)}).join("")+'</div>'}
function renderBr(){var ot=$("#fpTabs",pg),sl=ot?ot.scrollLeft:0;
 pg.innerHTML='<div class="fp-h">'+brHead()+'</div>'+brTabs()+'<div class="fp-body" id="fpB">'+brBody()+'</div>';
 var nt=$("#fpTabs",pg);if(nt){nt.scrollLeft=sl;var on=$(".fp-tab.on",nt);if(on&&(on.offsetLeft<nt.scrollLeft||on.offsetLeft+on.offsetWidth>nt.scrollLeft+nt.clientWidth))nt.scrollLeft=Math.max(0,on.offsetLeft-nt.clientWidth/2+on.offsetWidth/2)}}
function openBr(){brCat=null;brS=false;brQ="";renderBr();pg.classList.add("on");pg.setAttribute("aria-hidden","false")}
function closeBr(){pg.classList.remove("on");pg.setAttribute("aria-hidden","true")}
function render(){
 var tabs=$("#xpTabs"),title=$("#xpTitle");
 if(mode==="border"){tabs.style.display="";title.style.display="none";tabs.innerHTML='<button type="button" data-t="b" class="'+(tab==="b"?"on":"")+'">Border</button><button type="button" data-t="s" class="'+(tab==="s"?"on":"")+'">Shadow</button>'}
 else{tabs.style.display="none";title.style.display="block";title.textContent=TITLES[mode]}
 $("#xpM").style.display=mode==="fx"?"":"none";xp.classList.toggle("rmp",mode==="ramp");
 var keep=$("#xpB").scrollTop,hs=(lastKey===tab+"|"+mode)?$$("#xpB .xp-add,#xpB .xp-ch").map(function(r){return r.scrollLeft}):[];lastKey=tab+"|"+mode;
 $("#xpB").innerHTML=mode==="border"?renderBorder():mode==="blend"?renderBlend():mode==="speed"?renderSpeed():mode==="ramp"?renderRamp():renderFx();
 $("#xpB").scrollTop=keep;
 $$("#xpB .xp-add,#xpB .xp-ch").forEach(function(r,i){if(hs[i])r.scrollLeft=hs[i]});initSliders()}

/* ---------- open / close ---------- */
function okFor(kind,l){return kind==="border"?(can("border",l)||can("shadow",l)):can(kind,l)}
function autoPick(kind){ /* nothing selected: take the top-most layer under the playhead */
 var M=E.M();if(!M)return null;var t=S.t;
 var c=M.L.filter(function(l){return !l.h&&t>=l.s-1e-6&&t<=l.s+l.d+1e-6&&okFor(kind,l)}).sort(function(a,b){return a.r-b.r});
 return c[0]||null}
function open(kind){
 mode=kind;if(kind==="border")tab="b";
 var L=targets();
 if(!L.length){var p=autoPick(kind);if(!p){A.toast("Select a layer first");return}E.select(p.i);L=targets()}
 if(!L.some(function(l){return okFor(kind,l)})){A.toast(TITLES[kind]+" isn't available for this layer");return}
 if(A.closePanels)A.closePanels();if(A.TE)A.TE.close(false);
 pushed=false;closeBr();if(kind==="border"&&A.FXH){A.FXH.open();return}   /* Border & Shadow lives in the notched sheet (fxhud.js) */
 render();xp.classList.add("on");xp.setAttribute("aria-hidden","false");tools.classList.add("mv");on=true}
function close(restore){
 closeBr();hideMenu(true);if(A.FXH&&A.FXH.isOn())A.FXH.close(restore);if(!on)return;on=false;xp.classList.remove("on");xp.setAttribute("aria-hidden","true");tools.classList.remove("mv");
 if(restore!==false){tools.classList.add("open");pill.setAttribute("aria-hidden","false")}}
var hold=0;
function sync(){if(A.FXH&&A.FXH.isOn()){A.FXH.sync();return}if(!on)return;if(!targets().length){close(false);return}if(!drag&&performance.now()>hold)render()}
A.XP={open:open,close:close,sync:sync,isOn:function(){return on||!!(A.FXH&&A.FXH.isOn())},
 api:{targets:targets,can:can,each:each,gesture:gesture,done:done,changed:changed,getVal:getVal,setVal:setVal,FX:FX,SWC:SWC}};
$("#xpX").onclick=function(){close(true)};

/* reset what the current page shows */
$("#xpR").onclick=function(){
 var L=targets();if(!L.length)return;E.push();
 L.forEach(function(l){if(mode==="border"){if(tab==="b")delete l.bd;else delete l.sd}else if(mode==="blend")delete l.bm;else if(mode==="speed"){if(A.SPD)A.SPD.reset(l,"speed")}else if(mode==="ramp"){if(A.SPD)A.SPD.reset(l,"ramp")}else l.fx=[]});
 E.save();E.render();render();A.redraw()};

/* ---------- interaction ---------- */
$("#xpTabs").addEventListener("click",function(e){var b=e.target.closest("button");if(!b||b.dataset.t===tab)return;tab=b.dataset.t;render()});
$("#xpB").addEventListener("pointerdown",function(e){
 var sl=e.target.closest(".xr-ruler");if(!sl||sl.closest(".xp-dim.off"))return;e.preventDefault();
 var d=defOf(sl),id=sl.dataset.id,g=geom(d),REM=rem(),row=sl.closest(".xp-r");
 $$("#xpB .xp-r.on").forEach(function(r){r.classList.remove("on")});if(row)row.classList.add("on");lastId=id;
 var s=v2s(d,getVal(id)),lastV=null,lastX=e.clientX,lastT=performance.now(),vel=0,wasSnap=false,raf=0,hx=HX.slider(g.n*g.u),snapPos=d.mid!=null?v2s(d,d.mid):null;
 drag=true;pushed=false;sl.setPointerCapture(e.pointerId);sl.classList.add("drag");document.body.classList.add("sliding");
 function go(){raf=0;var snap=false,v;
  if(snapPos!=null&&Math.abs(s-snapPos)*g.u<2*REM){v=d.mid;snap=true}else v=s2v(d,s);
  if(v!==lastV){lastV=v;hx.move((v-d.min)/(d.max-d.min),snap,wasSnap);setVal(id,v);showV(sl,v)}
  wasSnap=snap}
 function mv(ev){ /* the ruler follows the finger; a quick swipe travels further than a slow one */
  var now=performance.now(),dx=ev.clientX-lastX,dt=Math.max(1,now-lastT);vel=vel*.7+(Math.abs(dx)/dt)*.3;lastX=ev.clientX;lastT=now;
  var boost=1+Math.min(3,vel*2.2);s=Math.max(0,Math.min(g.n,s-dx*boost/g.u));
  if(!raf)raf=requestAnimationFrame(go)}
 function up(){if(raf){cancelAnimationFrame(raf);raf=0;go()}document.body.classList.remove("sliding");sl.removeEventListener("pointermove",mv);sl.removeEventListener("pointerup",up);sl.removeEventListener("pointercancel",up);sl.classList.remove("drag");drag=false;done()}
 sl.addEventListener("pointermove",mv);sl.addEventListener("pointerup",up);sl.addEventListener("pointercancel",up)});
$("#xpB").addEventListener("click",function(e){
 var t=e.target,b;
 if((b=t.closest(".xv"))){if(b.closest(".xp-dim.off"))return;var id=b.dataset.id,sl=$('.xr-ruler[data-id="'+id+'"]',xp),d=defOf(sl);
  A.askText(d.t,String(getVal(id))).then(function(x){var v=parseFloat(x);if(x==null||isNaN(v))return;v=Math.max(d.min,Math.min(d.max,v));pushed=false;setVal(id,v);done();render()});return}
 if((b=t.closest("[data-tg]"))){var k=b.dataset.tg;E.push();
  if(k==="bd")each("border",function(l){if(l.bd&&l.bd.on)l.bd.on=false;else l.bd=Object.assign({},FX.BD,l.bd||{},{on:true})});
  else each("shadow",function(l){if(l.sd&&l.sd.on)l.sd.on=false;else l.sd=Object.assign({},FX.SD,l.sd||{},{on:true})});
  E.save();render();A.redraw();return}
 if((b=t.closest("[data-fc]"))){var fw=b.closest("[data-fxi]");if(fw){E.push();setFxV(+fw.dataset.fxi,fw.dataset.fxk,b.dataset.fc);E.save();render();A.redraw()}return}
 if((b=t.closest("[data-bc]"))){E.push();each("border",function(l){l.bd=Object.assign({},FX.BD,l.bd||{});l.bd.c=b.dataset.bc;l.bd.on=true});E.save();render();A.redraw();return}
 if((b=t.closest("[data-sc]"))){E.push();each("shadow",function(l){l.sd=Object.assign({},FX.SD,l.sd||{});l.sd.c=b.dataset.sc;l.sd.on=true});E.save();render();A.redraw();return}
 if((b=t.closest("[data-bp]"))){E.push();each("border",function(l){l.bd=Object.assign({},FX.BD,l.bd||{});l.bd.p=b.dataset.bp;l.bd.on=true});E.save();render();A.redraw();return}
 if((b=t.closest("[data-bm]"))){E.push();var v=b.dataset.bm;each("blend",function(l){if(v==="normal")delete l.bm;else l.bm=v});E.save();render();A.redraw();return}
 if((b=t.closest("[data-spk],[data-spe],[data-spq]"))){if(rampClick(b))return}
 if((b=t.closest("[data-spv]"))){var sl0=first();if(sl0&&A.SPD){E.push();A.SPD.setSpeed(sl0,+b.dataset.spv);E.save();E.render();render();A.redraw()}return}
 if((b=t.closest("[data-spfm]"))){var sl1=first();if(sl1&&A.SPD){E.push();A.SPD.setFm(sl1,b.dataset.spfm);E.save();render();A.redraw()}return}
 if((b=t.closest("[data-sprm]"))){var sl2=first();if(sl2&&A.SPD){E.push();A.SPD.preset(sl2,b.dataset.sprm);E.save();E.render();render();A.redraw()}return}
 if((b=t.closest("[data-fxopen]"))){openBr();return}
 if((b=t.closest("[data-fxcl]"))){var ck=fkey(+b.dataset.fxcl);if(collapsed[ck])delete collapsed[ck];else collapsed[ck]=1;var card=b.closest(".fxc");if(card)card.classList.toggle("cl",!!collapsed[ck]);return}
 if((b=t.closest("[data-fxm]"))){var mi=+b.dataset.fxm,l0=first(),e0=l0&&l0.fx&&l0.fx[mi];if(!e0)return;
  var cd=b.closest(".fxc");
  if(cd&&cd.classList.contains("cl")){ /* collapsed card: the button is an eye on / off switch for the effect; open the card and it turns back into the 3 dots */
   var ty=e0.t,nowOn=e0.on===false;E.push();each("fx",function(l){var q=l.fx&&l.fx[mi];if(q&&q.t===ty)q.on=nowOn});E.save();
   cd.classList.toggle("dis",!nowOn);hold=performance.now()+420;A.redraw();return}
  openMenu("one",mi,b);return}
if((b=t.closest("[data-fxdel]"))){var j=+b.dataset.fxdel,ty2=first().fx[j].t;E.push();var l1=first(),nc={};Object.keys(collapsed).forEach(function(k){var p=k.split("|");if(l1&&p[0]==String(l1.i)){var n=+p[1];if(n<j)nc[k]=1;else if(n>j)nc[p[0]+"|"+(n-1)]=1}else nc[k]=1});collapsed=nc;each("fx",function(l){if(l.fx&&l.fx[j]&&l.fx[j].t===ty2)l.fx.splice(j,1)});E.save();render();A.redraw();return}
});
/* ---------- effect menus (3 dots): floating dark-tint glass panel ---------- */
var FXCLIP=[];try{FXCLIP=JSON.parse(localStorage.getItem("apexcut.fxclip"))||[]}catch(x){FXCLIP=[]}
var fm=document.createElement("div");fm.className="gmenu pmenu fxmenu";fm.id="fxMenu";fm.setAttribute("aria-hidden","true");ed.appendChild(fm);
var fmT=0,fmOpen=false;
function ico(n){return '<svg><use href="#'+n+'"/></svg>'}
function clone(o){return JSON.parse(JSON.stringify(o))}
function saveClip(){try{localStorage.setItem("apexcut.fxclip",JSON.stringify(FXCLIP))}catch(x){}}
function shiftCollapsed(at,d){var l1=first(),nc={};Object.keys(collapsed).forEach(function(k){var p=k.split("|");if(l1&&p[0]==String(l1.i)&&+p[1]>=at)nc[p[0]+"|"+(+p[1]+d)]=1;else nc[k]=1});collapsed=nc}
function hideMenu(now){clearTimeout(fmT);if(!fmOpen&&!fm.classList.contains("on"))return;fmOpen=false;
 if(now===true){fm.classList.remove("on","out");fm.setAttribute("aria-hidden","true");return}
 fm.classList.remove("on");fm.classList.add("out");fm.setAttribute("aria-hidden","true");fmT=setTimeout(function(){fm.classList.remove("out")},190)}
function openMenu(kind,idx,btn){
 var l=first();if(!l)return;var hasClip=FXCLIP.length>0,list=l.fx||[],h="";
 if(kind==="one"){
  h+='<button type="button" data-fma="copy1" data-i="'+idx+'">'+ico("i-copy")+'<span>Copy Effect</span></button>'+
   '<button type="button" data-fma="paste"'+(hasClip?"":' class="dis"')+'>'+ico("i-paste")+'<span>Paste Effect</span></button>'+
   '<button type="button" data-fma="dup" data-i="'+idx+'">'+ico("i-dup")+'<span>Duplicate Effect</span></button>'}
 else h+='<button type="button" data-fma="copyall"'+(list.length?"":' class="dis"')+'>'+ico("i-copy")+'<span>Copy All Effects</span></button>'+
   '<button type="button" data-fma="paste"'+(hasClip?"":' class="dis"')+'>'+ico("i-paste")+'<span>Paste All Effects</span></button>';
 fm.innerHTML=h;clearTimeout(fmT);fm.classList.remove("out");
 var eb=ed.getBoundingClientRect(),r=btn.getBoundingClientRect(),sc=eb.width/(ed.offsetWidth||eb.width)||1;
 fm.style.left="auto";fm.style.bottom="auto";fm.style.right=Math.max(0,(eb.right-r.right)/sc)+"px";fm.style.top=((r.bottom-eb.top)/sc+rem()*.5)+"px";
 fmOpen=true;fm.classList.remove("on");void fm.offsetWidth;fm.classList.add("on");fm.setAttribute("aria-hidden","false");
 var fb=fm.getBoundingClientRect();if(fb.bottom>eb.bottom){fm.style.top=Math.max(0,((r.top-eb.top)/sc)-fm.offsetHeight-rem()*.5)+"px"}}
fm.addEventListener("click",function(e){var b=e.target.closest("[data-fma]");if(!b||b.classList.contains("dis"))return;var a=b.dataset.fma,i=+b.dataset.i,l=first();hideMenu();if(!l)return;
 var list=l.fx||[];
 if(a==="copy1"){if(list[i]){FXCLIP=[clone(list[i])];saveClip();A.toast("Effect copied")}}
 else if(a==="copyall"){if(list.length){FXCLIP=clone(list);saveClip();A.toast("All effects copied")}}
 else if(a==="paste"){if(!FXCLIP.length)return;E.push();each("fx",function(q){q.fx=q.fx||[];FXCLIP.forEach(function(c){q.fx.push(clone(c))})});E.save();render();A.redraw();
  var bx=$("#xpB");setTimeout(function(){bx.scrollTop=bx.scrollHeight},30);A.toast(FXCLIP.length>1?"Effects pasted":"Effect pasted")}
 else if(a==="dup"){var ty=list[i]&&list[i].t;if(!ty)return;E.push();shiftCollapsed(i+1,1);each("fx",function(q){if(q.fx&&q.fx[i]&&q.fx[i].t===ty)q.fx.splice(i+1,0,clone(q.fx[i]))});E.save();render();A.redraw();A.toast("Effect duplicated")}
});
document.addEventListener("pointerdown",function(e){if(fmOpen&&!e.target.closest("#fxMenu")&&!e.target.closest(".fxm")&&!e.target.closest("#xpM"))hideMenu()},true);
$("#xpB").addEventListener("scroll",function(){if(fmOpen)hideMenu()},{passive:true});
$("#xpM").onclick=function(){if(fmOpen){hideMenu();return}openMenu("all",0,this)};
/* Effect Browser page clicks */
pg.addEventListener("click",function(e){var t=e.target,b;
 if((b=t.closest("[data-brx]"))){closeBr();return}
 if((b=t.closest("[data-brback]"))){brCat=null;renderBr();return}
 if((b=t.closest("[data-brs]"))){brS=true;brQ="";renderBr();var i=$("#fpIn",pg);if(i)i.focus();return}
 if((b=t.closest("[data-brsx]"))){brS=false;brQ="";renderBr();return}
 if((b=t.closest("[data-cat]"))){brCat=b.dataset.cat||null;renderBr();return}
 if((b=t.closest("[data-add]"))){E.push();var id2=b.dataset.add;each("fx",function(l){l.fx=l.fx||[];l.fx.push(FX.mk(id2))});E.save();closeBr();render();A.redraw();
  var bx=$("#xpB");setTimeout(function(){bx.scrollTop=bx.scrollHeight},30);return}});
pg.addEventListener("input",function(e){if(e.target.id==="fpIn"){brQ=e.target.value;var bd=$("#fpB",pg);if(bd)bd.innerHTML=brBody()}});
/* custom colour pickers */
$("#xpB").addEventListener("input",function(e){var t=e.target;if(!t.dataset||!t.dataset.cc)return;var v=t.value;
 if(t.dataset.cc==="fc"){var fw=t.closest("[data-fxi]");if(fw){gesture();setFxV(+fw.dataset.fxi,fw.dataset.fxk,v);changed()}return}
 if(t.dataset.cc==="bc")setProp("bd","c",v);else setProp("sd","c",v)});
$("#xpB").addEventListener("change",function(e){if(e.target.dataset&&e.target.dataset.cc){pushed=false;E.save();render()}});
function setProp(o,k,v){gesture();each(o==="bd"?"border":"shadow",function(l){l[o]=Object.assign({},o==="bd"?FX.BD:FX.SD,l[o]||{});l[o][k]=v;l[o].on=true});changed()}
(function(){var st=document.createElement("style");st.id="xpFxCss";st.textContent=[
".fxc .fxh{min-height:8.4rem}",
".fxc .fxh b{cursor:pointer}",
".fxc .fxar{flex:none;width:6rem;height:8.4rem;display:grid;place-items:center;color:#c9d1dc;margin-left:-1rem}",
".fxc .fxar svg{width:3.4rem;height:3.4rem;transition:transform .2s}",
".fxc:not(.cl) .fxar svg{transform:rotate(90deg)}",
".fxc{transition:padding-bottom .34s cubic-bezier(.3,.9,.3,1)}",
".fxc .fxm{position:relative;overflow:hidden}",
".fxc .fxm svg{position:absolute;left:50%;top:50%;margin:-2.1rem 0 0 -2.1rem;transition:opacity .22s ease,transform .34s cubic-bezier(.3,.9,.3,1)}",
".fxc .fxm .fm-e,.fxc .fxm .fm-o{opacity:0;transform:rotate(90deg) scale(.35)}",
".fxc .fxm .fm-d{opacity:1;transform:none}",
".fxc.cl .fxm .fm-d{opacity:0;transform:rotate(-90deg) scale(.35)}",
".fxc.cl .fxm .fm-e{opacity:1;transform:none}",
".fxc.cl.dis .fxm .fm-e{opacity:0;transform:rotate(-90deg) scale(.35)}",
".fxc.cl.dis .fxm .fm-o{opacity:1;transform:none}",
".fxc.cl.dis .fxh b{opacity:.5}",
".gmenu.fxmenu{z-index:90;min-width:58rem;max-width:none;max-height:none;overflow:visible;padding:1rem;transform-origin:top right}",
".gmenu.fxmenu.on{animation:fmPop .22s cubic-bezier(.2,.9,.3,1)}",
".gmenu.fxmenu.out{display:block;pointer-events:none;animation:fmOut .18s ease forwards}",
"@keyframes fmPop{from{opacity:0;transform:scale(.8) translateY(-1.4rem)}to{opacity:1;transform:none}}",
"@keyframes fmOut{from{opacity:1;transform:none}to{opacity:0;transform:scale(.84) translateY(-1rem)}}",
".fxmenu button{white-space:nowrap}",
".fxmenu .fm-sep{height:1px;margin:.8rem 2.2rem;background:rgba(255,255,255,.16)}",
".fxc .fxs{display:grid;grid-template-rows:1fr;opacity:1;transition:grid-template-rows .34s cubic-bezier(.3,.9,.3,1),opacity .26s ease}",
".fxc .fxs-in{min-height:0;overflow:hidden;padding:0 .4rem}",
".fxc.cl .fxs{grid-template-rows:0fr;opacity:0}",
".fxc.cl{padding-bottom:1.6rem}",
".fxc.cl .fxh{margin-bottom:0}",
".fxc .fxh{margin-bottom:.4rem;transition:margin-bottom .34s ease}",
".xp-addbar{position:sticky;bottom:-1rem;padding:1.6rem 0 1.2rem;margin-top:.4rem;background:none}",
".xp-addfx{width:100%;height:10rem;border-radius:3.6rem;display:flex;align-items:center;justify-content:center;gap:1.6rem;font-size:4.2rem;font-weight:800;color:#fff;background-image:var(--grad);border:var(--ib-edge);box-shadow:var(--glow-soft),inset 0 1px 0 rgba(255,255,255,.3);transition:transform .12s}",
".xp-addfx svg{width:4.6rem;height:4.6rem}",
".xp-addfx:active{transform:scale(.97)}",
".fxpg{position:absolute;inset:0;z-index:75;display:none;flex-direction:column;color:#fff;padding:0 0 2rem;background-color:rgba(12,16,26,.70);-webkit-backdrop-filter:blur(30px) saturate(150%);backdrop-filter:blur(30px) saturate(150%)}",
".fxpg.on{display:flex;animation:fpIn .2s ease}",
"@keyframes fpIn{from{opacity:0;transform:translateY(2.4rem)}to{opacity:1;transform:none}}",
".fp-h{flex:none;display:flex;align-items:center;gap:2rem;padding:3.4rem 3rem 2.2rem}",
".fp-ttl{flex:1;text-align:center;font-size:4.6rem;font-weight:700}",
".fp-in{flex:1;min-width:0;height:9.2rem;border-radius:3.4rem;background:var(--inset-bg);border:var(--glass-edge);box-shadow:var(--inset-sh);color:#fff;font:inherit;font-size:4rem;padding:0 3rem;outline:0;-webkit-user-select:text;user-select:text}",
".fp-body{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;touch-action:pan-y;padding:0 0 4rem}",
".fp-body::-webkit-scrollbar{display:none}",
".fp-tabs{flex:none;display:flex;gap:1.8rem;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;touch-action:pan-x;padding:.6rem 3rem 2rem}",
".fp-tabs::-webkit-scrollbar{display:none}",
".fp-tab{flex:none;height:9rem;padding:0 4.4rem;border-radius:5rem;font-size:3.6rem;font-weight:700;color:#cfd8e6;white-space:nowrap;background-color:rgba(14,19,32,.55);background-image:var(--glass-bg);border:var(--glass-edge);-webkit-backdrop-filter:blur(18px) saturate(150%);backdrop-filter:blur(18px) saturate(150%);transition:transform .12s,background-color .15s}",
".fp-tab:active{transform:scale(.96)}",
".fp-tab.on{color:#fff;font-weight:800;background-color:rgba(21,102,240,.62);box-shadow:inset 0 0 2rem rgba(150,215,255,.35)}",
".fp-cats{display:grid;grid-template-columns:1fr 1fr;gap:2rem;padding:1rem 3rem 1.4rem}",
".fp-cat,.fp-pv{position:relative;overflow:hidden;border:var(--glass-edge);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -1px 0 rgba(255,255,255,.08),0 .8rem 2.2rem rgba(0,0,0,.28);background-image:var(--glass-bg);}",
".fp-cat::before,.fp-pv::before{content:\"\";position:absolute;inset:0;background-image:linear-gradient(135deg,var(--c1),var(--c2));opacity:.34;pointer-events:none}",
".fp-cat{height:17rem;border-radius:3.6rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6rem;color:#fff;transition:background-color .12s}",
".fp-cat:active{background-color:rgba(255,255,255,.16)}",
".fp-cat span,.fp-cat em{position:relative}",
".fp-cat span{font-size:4rem;font-weight:800;text-shadow:0 .2rem 1rem rgba(0,0,0,.45)}",
".fp-cat em{font-style:normal;font-size:3rem;font-weight:600;opacity:.8}",
".fp-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:2.4rem 2rem;padding:2rem 3rem}",
".fp-t{display:flex;flex-direction:column;align-items:center;gap:1.4rem;min-width:0;transition:transform .12s}",
".fp-t:active{transform:scale(.94)}",
".fp-pv{width:100%;aspect-ratio:1;border-radius:3rem;display:grid;place-items:center}",
".fp-pv b{position:relative;font-size:6.4rem;font-weight:800;color:#fff;text-shadow:0 .3rem 1rem rgba(0,0,0,.4)}",
".fp-t em{font-style:normal;font-size:3rem;font-weight:600;color:#e6ecf6;max-width:100%;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
/* v23 - effect cards: rounded art on top + dark label bar (no backdrop blur inside the page, so nothing flickers on touch) */
".fp-grid{grid-template-columns:repeat(3,1fr);gap:3rem 2.4rem}",
".fp-t.fp-t{position:relative;gap:0;align-items:stretch;border-radius:3.4rem;overflow:hidden;background:linear-gradient(180deg,#2c2c30 0%,#17171a 100%);border:1px solid rgba(255,255,255,.14);box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 1rem 2.6rem rgba(0,0,0,.5)}",
".fp-t .fp-pv{position:relative;display:block;width:100%;aspect-ratio:1/.9;border-radius:3.4rem 3.4rem 2.8rem 2.8rem;background-color:#111;background-size:cover;background-position:center;border:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px rgba(255,255,255,.1),0 .6rem 1.6rem rgba(0,0,0,.45);-webkit-backdrop-filter:none;backdrop-filter:none;overflow:hidden}",
".fp-t .fp-pv::before{opacity:0}",
".fp-t .fp-pv.ph::before{opacity:1;background-image:radial-gradient(120% 90% at 20% 15%,rgba(255,255,255,.55),transparent 55%),radial-gradient(90% 80% at 85% 95%,var(--c2),transparent 70%),linear-gradient(135deg,var(--c1),var(--c2))}",
".fp-t .fp-pv::after{content:\"\";position:absolute;inset:0;background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 28%);pointer-events:none}",
".fp-t>em{display:block;line-height:9.4rem;height:9.4rem;padding:0 1.4rem;font-style:normal;font-size:2.8rem;font-weight:800;letter-spacing:.03em;text-transform:uppercase;color:#fff;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
"/* category tabs: icon tile (theme glass + blue-switch selected state) */",
"#fpTabs.fp-tabs{gap:1.6rem;padding:.6rem 3rem 2.4rem;align-items:stretch;background:none;border:0;box-shadow:none;border-radius:0;margin-bottom:0}",
".fp-tabs .fp-tab{flex:none;min-width:21.4rem;height:auto;padding:2.4rem 2.6rem 2.2rem;border-radius:4rem;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.8rem;font-size:3rem;font-weight:700;color:#e9eef5;white-space:nowrap;",
" background-color:rgba(14,19,32,.40);background-image:var(--glass-bg);border:var(--glass-edge);-webkit-backdrop-filter:var(--glass-blur);backdrop-filter:var(--glass-blur);",
" box-shadow:inset 0 1px 0 rgba(255,255,255,.52),inset 0 0 0 1px rgba(255,255,255,.04),inset 0 -10px 18px rgba(0,0,0,.22),0 8px 22px rgba(0,0,0,.40);transition:transform .12s,background-color .15s}",
".fp-tabs .fp-tab:active{transform:scale(.95)}",
".fp-tab .fp-ti{display:grid;place-items:center;width:7rem;height:7rem;margin-bottom:.4rem}",
".fp-tab .fp-ti svg{width:6.4rem;height:6.4rem}",
".fp-tab b{font-size:3rem;font-weight:800;line-height:1.1;color:inherit}",
".fp-tab em{font-style:normal;font-size:2.5rem;font-weight:600;line-height:1.1;color:var(--text-dim)}",
".fp-tabs .fp-tab.on{color:#fff;background-color:transparent;background-image:var(--grad);border:1px solid rgba(255,255,255,.45);box-shadow:var(--glow-soft),inset 0 1px 0 rgba(255,255,255,.3),inset 0 -8px 14px rgba(var(--deep-rgb),.28)}",
".fp-tab.on em{color:rgba(255,255,255,.82)}"
].join("\n");document.head.appendChild(st)})();
})();
