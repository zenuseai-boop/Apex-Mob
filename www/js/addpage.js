/* Apex Cut mobile - ADD MEDIA page
   Video / Photo / Audio from the + menu open this full page instead of the bare file picker:
   library of everything already imported, filter (All / Video / Photo / Audio), multi-select with order numbers,
   "Import" for new files from the phone, and one big Add button that lays the picks end to end at the playhead.
   Under each tab the phone's Gallery albums are shown as folders (native MediaAlbums plugin); tap a folder to see and pick its files. */
(function(){
"use strict";
var A=window.AX,$=function(s,r){return (r||document).querySelector(s)},app=$("#app");
var KIND={vid:"Video",img:"Photo",aud:"Audio",mdl:"3D model"},TABS=[["vid","Video"],["img","Photo"],["aud","Audio"],["ast","Assets"]];
var pg=document.createElement("section");pg.className="ap";pg.id="addPage";pg.setAttribute("aria-hidden","true");
pg.innerHTML='<div class="ap-glow"></div>'+
 '<header class="ap-top"><button type="button" class="ap-back" aria-label="Back"><svg><use href="#i-back"/></svg></button>'+
 '<div class="ap-ttl"><b>Add Media</b><small id="apSub"></small></div>'+
 '<button type="button" class="ap-imp" id="apImp"><svg><use href="#i-plus"/></svg><span>Import</span></button></header>'+
 '<nav class="ap-tabs" id="apTabs"><i class="ap-pill"></i></nav>'+
 '<div class="ap-body" id="apBody"></div>'+
 '<footer class="ap-bar" id="apBar"><div class="ap-info"><b id="apCnt">Nothing selected</b><small id="apDur"></small></div>'+
 '<button type="button" class="ap-clr" id="apClr" aria-label="Clear selection"><svg><use href="#i-x"/></svg></button>'+
 '<button type="button" class="ap-go" id="apGo" disabled><span>Add</span><svg><use href="#i-check"/></svg></button></footer>';
app.appendChild(pg);

var TR={},lib=[],sel=[],flt="vid",cb=null,loaded=false,busy=false;
var KW={vid:["video","videos"],img:["photo","photos"],aud:["audio","audio"],mdl:["3D model","3D models"]},PAGE=90,LIBK="__lib";
function plug(){try{var C=window.Capacitor;if(!C||!C.isNativePlatform||!C.isNativePlatform())return null;return (C.Plugins&&C.Plugins.MediaAlbums)||(C.registerPlugin&&C.registerPlugin("MediaAlbums"))||null}catch(e){return null}}
var MA=plug(),nat=!!MA,AL={},TOT={},cur=null,items=[],itemsLoading=false,shown=0,PH={},FL=[],rq=0,layer=false,skipPop=false;
function fmt(t){t=Math.max(0,Math.round(t||0));var m=Math.floor(t/60),s=t%60;return m+":"+(s<10?"0":"")+s}
function dur(m){return m.k==="img"?5:(m.dur||0)}
function esc(s){return String(s||"").replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function kindsOf(f){return f==="all"||f==="ast"?["vid","img","aud"]:[f]}
/* ---------- Assets: your own named folders (light leaks, elements, PNGs...). Files live in the same persistent media store; this only remembers folder names + which file sits in which folder ---------- */
var ASK="apexcut.assets.v1",AS=(function(){try{var v=JSON.parse(localStorage.getItem(ASK));if(v&&v.f&&v.m)return v}catch(e){}return {f:[],m:{}}})();
function saveAS(){try{localStorage.setItem(ASK,JSON.stringify(AS))}catch(e){}}
function isAsset(m){return !!(m&&AS.m[m.id])}
function asItems(fid){return lib.filter(function(m){return AS.m[m.id]===fid})}
function asCount(){return lib.filter(isAsset).length}
function libCount(k){if(k==="ast")return asCount();return lib.filter(function(m){return m.k===k&&!isAsset(m)}).length}
function count(k){
 if(k==="ast"||!nat)return libCount(k);
 return TOT[k]!=null?TOT[k]:libCount(k)}
function subOf(nn,ks){var p=[];ks.forEach(function(k){var n=nn[k]||0;if(n)p.push(n+" "+KW[k][n>1?1:0])});return p.join(" \u00B7 ")}

function tabs(){
 var nv=$("#apTabs"),i=TABS.map(function(t){return t[0]}).indexOf(flt);
 if(!nv.querySelector("button")){nv.innerHTML='<i class="ap-pill"></i>'+TABS.map(function(t){return '<button type="button" data-f="'+t[0]+'"><span>'+t[1]+'</span><em></em></button>'}).join("")}
 [].forEach.call(nv.querySelectorAll("button"),function(b){b.classList.toggle("on",b.dataset.f===flt);b.querySelector("em").textContent=count(b.dataset.f)});
 nv.style.setProperty("--i",i)}

function wave(m){
 var p=m.peaks,n=22,o="",i;
 for(i=0;i<n;i++){var v=p&&p.length?p[Math.min(p.length-1,Math.floor(i/n*p.length))]/100:.25+.5*Math.abs(Math.sin(i*1.7));o+='<u style="height:'+Math.max(10,Math.round(v*100))+'%"></u>'}
 return '<div class="ap-wv">'+o+'</div>'}

function tile(m){
 var ix=sel.indexOf(m.id),on=ix>=0,th=m.k==="mdl"?(m.thumb?'<img alt="" draggable="false" src="'+m.thumb+'">':'<div class="ap-ph"></div>')+'<svg class="ap-nt"><use href="#i-3d"/></svg>':m.k==="aud"?wave(m)+'<svg class="ap-nt"><use href="#i-vol"/></svg>':(m.thumb?'<img alt="" draggable="false" src="'+m.thumb+'">':(m.ph?'<div class="ap-ph" data-tk="'+m.k+'" data-tid="'+esc(m.tid)+'"></div>':'<div class="ap-ph"></div>'));
 return '<button type="button" class="ap-t k-'+m.k+(on?" on":"")+'" data-id="'+esc(m.id)+'">'+th+
  '<span class="ap-k"><svg><use href="#i-'+(m.k==="aud"?"vol":m.k==="mdl"?"3d":m.k)+'"/></svg></span>'+
  (m.k==="mdl"?'<span class="ap-d">3D</span>':m.k!=="img"?'<span class="ap-d">'+(TR[m.id]?'\u2702 '+fmt(TR[m.id].b-TR[m.id].a):fmt(m.dur))+'</span>':'')+
  '<span class="ap-n">'+(on?ix+1:"")+'</span><span class="ap-nm">'+esc(m.name)+'</span></button>'}

/* ---------- phone album thumbnails: loaded lazily, 3 at a time, newest-visible first ---------- */
var TH={},thN=0,TQ=[],thRun=0,io=null;
function putThumb(el,data){
 if(!data||!el.isConnected)return;
 var p=el.parentNode,im=new Image();im.alt="";im.draggable=false;im.src=data;
 var fb=p.querySelector(".ap-fb");if(fb)p.removeChild(fb);
 p.replaceChild(im,el)}
function pump(){
 while(thRun<3&&TQ.length){
  var el=TQ.pop();if(!el.isConnected)continue;
  (function(el){
   var k=el.dataset.tk,id=el.dataset.tid,ck=k+":"+id;
   if(TH[ck]){putThumb(el,TH[ck]);return}
   thRun++;
   MA.thumb({k:k,id:String(id),size:320}).then(function(r){
    if(r&&r.data){TH[ck]=r.data;if(++thN>700){TH={};thN=0}}
    putThumb(el,r&&r.data)},function(){}).then(function(){thRun--;pump()})})(el)}}
function watch(root){
 if(!MA)return;
 var els=[].slice.call(root.querySelectorAll(".ap-ph[data-tk]:not([data-ob])"));
 if(!els.length)return;
 if(!io&&"IntersectionObserver" in window)io=new IntersectionObserver(function(es){
  es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);TQ.push(e.target)}});pump()},{root:$("#apBody"),rootMargin:"900px 0px"});
 els.forEach(function(el){el.setAttribute("data-ob","1");if(io)io.observe(el);else TQ.push(el)});
 if(!io)pump()}

/* ---------- folders ---------- */
function selIn(key){if(key.indexOf("A:")===0){var fid=key.slice(2);return sel.filter(function(id){return AS.m[id]===fid}).length}return sel.filter(function(id){return key===LIBK?id.indexOf("P:")!==0:(PH[id]&&PH[id].fk===key)}).length}
function buildFolders(){
 var ks=kindsOf(flt),fl=[],lc={},lm=lib.filter(function(m){return m.k===flt&&!isAsset(m)});
 if(lm.length){lm.forEach(function(m){lc[m.k]=(lc[m.k]||0)+1});
  var cv=null;for(var i=0;i<lm.length;i++)if(lm[i].thumb){cv=lm[i].thumb;break}
  fl.push({key:LIBK,name:"Imported",sub:subOf(lc,ks),lib:true,thumb:cv})}
 var st=AL[flt];
 if(st&&st.list){
  var nm={};st.list.forEach(function(a){nm[a.name]=(nm[a.name]||0)+1});
  st.list.forEach(function(a){
   var n=a.n||{},tot=0;ks.forEach(function(k){tot+=n[k]||0});if(!tot)return;
   var ck=null,cid=null,pr=flt==="all"?["img","vid"]:[flt];
   for(var j=0;j<pr.length;j++)if(a.c&&a.c[pr[j]]&&(n[pr[j]]||0)>0&&pr[j]!=="aud"){ck=pr[j];cid=a.c[pr[j]];break}
   fl.push({key:a.key,name:(nm[a.name]>1&&a.parent)?a.name+" ("+a.parent+")":a.name,sub:subOf(n,ks),ck:ck,cid:cid})})}
 FL=fl;return fl}
function kc(a){var n={};a.forEach(function(m){n[m.k]=(n[m.k]||0)+1});return n}
function folderCard(f){
 var s=selIn(f.key),cover=f.thumb?'<img alt="" draggable="false" src="'+f.thumb+'">':
  ('<div class="ap-ph"'+(f.ck?' data-tk="'+f.ck+'" data-tid="'+esc(f.cid)+'"':'')+'></div><svg class="ap-fb"><use href="#'+(f.asset?"i-assets":"i-folder")+'"/></svg>');
 return '<button type="button" class="ap-f'+(s?" has":"")+(f.asset?" ap-as":"")+'" data-fk="'+esc(f.key)+'">'+cover+
  '<span class="ap-fi"><svg><use href="#'+(f.asset?"i-assets":"i-folder")+'"/></svg></span><span class="ap-fs">'+s+'</span>'+
  '<span class="ap-ft"><b>'+esc(f.name)+'</b><small>'+esc(f.sub)+'</small></span></button>'}
function spin(b){b.innerHTML='<div class="ap-empty"><div class="ap-spin"></div></div>'}
function emptyAll(b){
 var w=(KIND[flt]||"media").toLowerCase()+" files";
 b.innerHTML='<div class="ap-empty"><div class="ap-ico"><svg><use href="#i-'+(flt==="aud"?"vol":flt==="img"?"img":"vid")+'"/></svg></div><b>No '+w+' yet</b><small>Import from this phone and it shows up here for every project.</small><button type="button" class="ap-go ap-big" data-imp="1"><svg><use href="#i-plus"/></svg><span>Import from phone</span></button></div>'}

function body(){
 var b=$("#apBody"),list=lib.filter(function(m){return m.k===flt&&!isAsset(m)});
 if(io)io.disconnect();TQ=[];
 if(!loaded){spin(b);return}
 if(flt==="ast"){
  if(cur&&cur.asset){var ai=asItems(cur.key.slice(2));items=ai;
   if(!ai.length){b.innerHTML='<div class="ap-empty"><div class="ap-ico"><svg><use href="#i-assets"/></svg></div><b>This folder is empty</b><small>Add light leaks, elements, PNGs, 3D models (.glb)... they stay here for every project.</small><button type="button" class="ap-go ap-big" data-imp="1"><svg><use href="#i-plus"/></svg><span>Add assets</span></button></div>';return}
   b.innerHTML='<div class="ap-grid" id="apGrid">'+ai.map(tile).join("")+'</div>';return}
  b.innerHTML='<div class="ap-fg">'+AS.f.map(function(f){return folderCard({key:"A:"+f.id,name:f.name,sub:subOf(kc(asItems(f.id)),["vid","img","aud","mdl"])||"Empty",thumb:(function(){var a=asItems(f.id);for(var i=0;i<a.length;i++)if(a[i].thumb)return a[i].thumb;return null})(),asset:true})}).join("")+
   '<button type="button" class="ap-f ap-nf" data-newf="1"><svg class="ap-nfp"><use href="#i-plus"/></svg><span class="ap-nft">New folder</span></button></div>';
  return}
 if(!nat){ /* browser: no phone albums - the library only, as before */
  if(!list.length){emptyAll(b);return}
  b.innerHTML='<div class="ap-grid">'+list.map(tile).join("")+'</div>';return}
 if(cur){
  if(itemsLoading){spin(b);return}
  if(!items.length){b.innerHTML='<div class="ap-empty"><div class="ap-ico"><svg><use href="#i-folder"/></svg></div><b>This folder is empty</b></div>';return}
  b.innerHTML='<div class="ap-grid" id="apGrid">'+items.slice(0,shown).map(tile).join("")+'</div>';watch(b);return}
 var st=AL[flt]||{st:"load"},fl=buildFolders(),h="";
 if(st.st==="deny"||st.st==="err")h+='<div class="ap-pm"><div class="ap-pi"><svg><use href="#i-folder"/></svg></div><div class="ap-pt"><b>'+(st.st==="deny"?"Show your phone albums":"Couldn\u2019t read your albums")+'</b><small>'+(st.st==="deny"?"Allow access to see your Gallery folders here.":"Tap to try again.")+'</small></div><button type="button" class="ap-imp ap-al" data-allow="1"><span>'+(st.st==="deny"?"Allow":"Retry")+'</span></button></div>';
 if(!fl.length){
  if(st.st==="load"){spin(b);return}
  if(st.st==="ok"){emptyAll(b);return}
  b.innerHTML=h+'<div class="ap-empty" style="min-height:60rem"><small>You can still import files with the Import button.</small></div>';return}
 b.innerHTML=h+'<div class="ap-fg">'+fl.map(folderCard).join("")+'</div>'+(st.st==="load"?'<div class="ap-more"><div class="ap-spin ap-sm"></div></div>':"");
 watch(b)}

function bar(){
 var n=sel.length,tot=0,t=null;sel.forEach(function(id){var m=find(id);if(m)tot+=TR[id]?(TR[id].b-TR[id].a):dur(m)});
 $("#apCnt").textContent=n?(n+" selected"):"Nothing selected";
 var at=(A.S&&A.S.t)||0;
 $("#apDur").textContent=n?(fmt(tot)+" total \u00B7 at "+fmt(at)):("Placed at the playhead \u00B7 "+fmt(at));
 $("#apGo").disabled=!n||busy;if(!busy)$("#apGo span").textContent=n>1?"Add "+n:"Add";
 pg.classList.toggle("has",n>0)}
function find(id){for(var i=0;i<lib.length;i++)if(lib[i].id===id)return lib[i];return PH[id]||null}
function sub(){
 var ttl=$(".ap-ttl b",pg),s=$("#apSub"),ib=$("#apImp span");
 if(ib)ib.textContent=(flt==="ast"&&!cur)?"New folder":"Import";
 if(flt==="ast"){
  if(cur){ttl.textContent=cur.name;s.textContent=subOf(kc(items),["vid","img","aud","mdl"])||"Empty";return}
  ttl.textContent="Add Media";s.textContent=AS.f.length?(AS.f.length+(AS.f.length>1?" folders":" folder")):"Your own assets";return}
 if(nat&&cur){ttl.textContent=cur.name;
  if(itemsLoading){s.textContent="Loading...";return}
  var nn={};items.forEach(function(m){nn[m.k]=(nn[m.k]||0)+1});s.textContent=subOf(nn,["vid","img","aud"]);return}
 ttl.textContent="Add Media";
 if(nat){s.textContent=FL.length?(FL.length+(FL.length>1?" folders":" folder")):"";return}
 s.textContent=lib.length?(lib.length+" in library"):"Your library is empty"}
function paint(){tabs();body();bar();sub()}

/* ---------- phone albums ---------- */
function loadAlbums(force){
 if(!nat||flt==="ast")return;
 var f=flt;if(!force&&AL[f]&&(AL[f].st==="ok"||AL[f].st==="load"))return;
 AL[f]={st:"load",list:(AL[f]&&AL[f].list)||null};
 MA.albums({kinds:kindsOf(f).join(",")}).then(function(r){
  AL[f]={st:"ok",list:r.albums||[]};
  var t=r.tot||{};Object.keys(t).forEach(function(k){TOT[k]=t[k]});
  if(f===flt&&!cur)paint();else tabs()},function(e){
  var m=String((e&&e.message)||e||"");
  AL[f]={st:/PERMISSION|denied/i.test(m)?"deny":"err",list:null};
  if(f===flt&&!cur)paint()})}
function reg(it){
 var k=it.k,id="P:"+k+":"+it.id,m=PH[id];
 if(!m)m=PH[id]={id:id,k:k,name:it.name,dur:it.dur||0,size:it.size||0,uri:it.uri,mime:it.mime||"",key:k+":"+it.id,fk:cur?cur.key:"",ph:1,tid:it.id};
 return m}
function openFolder(key){
 if(key.indexOf("A:")===0){var af=null;AS.f.forEach(function(x){if("A:"+x.id===key)af=x});if(!af)return;
  cur={key:key,name:af.name,asset:true};items=asItems(af.id);itemsLoading=false;$("#apBody").scrollTop=0;paint();return}
 var f=null;FL.forEach(function(x){if(x.key===key)f=x});if(!f)return;
 cur={key:key,name:f.name,lib:!!f.lib};var my=++rq;shown=PAGE;items=[];$("#apBody").scrollTop=0;
 if(f.lib){items=lib.filter(function(m){return m.k===flt&&!isAsset(m)});itemsLoading=false;paint();return}
 itemsLoading=true;paint();
 MA.items({key:key,kinds:kindsOf(flt).join(",")}).then(function(r){
  if(my!==rq||!cur)return;items=(r.items||[]).map(reg);itemsLoading=false;paint()},function(){
  if(my!==rq||!cur)return;items=[];itemsLoading=false;paint();A.toast("Could not open this folder")})}
function goRoot(){cur=null;items=[];itemsLoading=false;rq++;$("#apBody").scrollTop=0;paint()}

function load(then){
 loaded=false;paint();
 var done=function(a){lib=a||[];loaded=true;sel=sel.filter(function(id){return find(id)});paint();if(then)then()};
 if(A.MD&&A.MD.library)A.MD.library().then(done,function(){done([])});else done([])}

function pushL(){try{if(A.S&&A.S.layers){A.S.layers.push("ap");history.pushState({l:"ap"},"");layer=true}}catch(x){}}
function popL(){if(!layer)return;layer=false;skipPop=true;try{history.back()}catch(x){skipPop=false}}
function open(kind,fn){
 cb=fn;flt=(kind==="vid"||kind==="img"||kind==="aud"||kind==="ast")?kind:"vid";sel=[];cur=null;items=[];itemsLoading=false;AL={};busy=false;rq++;
 pg.classList.add("on");pg.setAttribute("aria-hidden","false");
 if(!layer)pushL();
 $("#apBody").scrollTop=0;load();loadAlbums(true)}
function close(){closePv();pg.classList.remove("on");pg.setAttribute("aria-hidden","true");cb=null;sel=[];TR={};cur=null;items=[];busy=false;rq++;popL()}
/* Android back: inside a folder = back to the folder list, otherwise close the page */
window.addEventListener("popstate",function(){
 if(skipPop){skipPop=false;return}
 if(!layer||!pg.classList.contains("on"))return;
 layer=false;
 if(pv){closePv();pushL();return}
 if(busy||cur){if(cur&&!busy)goRoot();pushL();return}
 close()});

function newFolder(){
 if(!A.askText)return;
 A.askText("New folder","").then(function(n){if(!n)return;n=n.slice(0,24);
  var id="f"+Date.now().toString(36);AS.f.push({id:id,name:n});saveAS();paint()})}
function importNew(){
 if(!A.MD||busy)return;
 if(flt==="ast"&&!cur){newFolder();return}
 A.MD.pick(flt,function(ms){
  if(flt==="ast"&&cur&&cur.asset){var fid=cur.key.slice(2);ms.forEach(function(m){AS.m[m.id]=fid});saveAS()}
  else if(flt!=="ast"){/* normal import */}
  load(function(){ms.forEach(function(m){if(m.k!=="mdl"&&find(m.id)&&sel.indexOf(m.id)<0)sel.push(m.id)});paint();
   var first=ms[0]&&$('.ap-t[data-id="'+ms[0].id+'"]');if(first&&first.scrollIntoView)first.scrollIntoView({block:"nearest",behavior:"smooth"})})})}

/* phone file -> File object the importer can read (content:// through the web layer, or a cache copy as fallback) */
async function fileOf(it){
 var C=window.Capacitor,f=null,ty=it.mime||"";
 try{var r=await fetch(C.convertFileSrc(it.uri));
  if(r.ok){var b=await r.blob();if(b.size>0&&(!it.size||b.size>=it.size*.98))f=new File([b],it.name,{type:ty||b.type})}}catch(e){}
 if(!f){var cp=await MA.copy({uri:it.uri,name:it.name}),r2=await fetch(C.convertFileSrc(cp.path)),b2=await r2.blob();
  f=new File([b2],it.name,{type:ty||b2.type});try{MA.drop({path:cp.path})}catch(e){}}
 f._src=it.key;return f}
function libBySrc(key){for(var i=0;i<lib.length;i++)if(lib[i].src===key)return lib[i];return null}

async function commit(){
 if(busy||!sel.length||!cb)return;
 busy=true;if(A.MD&&A.MD.ac)A.MD.ac();
 var ids=sel.slice(),out=[],f=cb;$("#apGo").disabled=true;
 for(var i=0;i<ids.length;i++){
  var m=find(ids[i]);if(!m)continue;
  var tr=TR[ids[i]],wt=function(o){return tr&&o.k==="vid"?Object.assign({},o,{ts:tr.a,te:tr.b}):o};
  if(ids[i].indexOf("P:")!==0){out.push(wt(m));continue}
  var ex=libBySrc(m.key);if(ex){out.push(wt(ex));continue}
  $("#apGo span").textContent="Importing "+(i+1)+"/"+ids.length;
  try{var file=await fileOf(m),ms=await A.MD.import([file]);if(ms&&ms[0]){lib.unshift(ms[0]);out.push(wt(ms[0]))}}
  catch(e){A.toast("Could not import "+m.name)}}
 busy=false;
 if(!pg.classList.contains("on")||cb!==f)return;
 if(!out.length){bar();return}
 close();try{if(window.HX)HX.snap()}catch(x){}f(out)}

pg.addEventListener("click",function(e){
 if(sup){sup=false;e.preventDefault();return}
 var t=e.target.closest("button");if(!t)return;
 if(busy)return;
 if(t.classList.contains("ap-back")){if(cur){goRoot()}else close();return}
 if(t.id==="apImp"||t.dataset.imp){importNew();return}
 if(t.dataset.allow){loadAlbums(true);paint();return}
 if(t.dataset.newf){newFolder();return}
 if(t.classList.contains("ap-pvx")){closePv();return}
 if(t.classList.contains("ap-pvadd")){
  var pm=pvm,pt=pvt;if(pm){
   if(pm.k==="vid"&&pt&&(pt.a>.05||pt.b<pt.D-.05))TR[pm.id]={a:+pt.a.toFixed(2),b:+pt.b.toFixed(2)};else delete TR[pm.id];
   if(sel.indexOf(pm.id)<0)sel.push(pm.id);
   try{if(window.HX&&HX.snap)HX.snap()}catch(x){}
   closePv();syncTiles()}
  return}
 if(t.classList.contains("ap-pvrm")){var rid=t.dataset.id,rm=find(rid);delete AS.m[rid];saveAS();closePv();if(rm&&rm.k==="mdl"&&A.MD&&A.MD.removeModel){A.MD.removeModel(rid);lib=lib.filter(function(q){return q.id!==rid})}paint();return}
 if(t.dataset.fk!=null&&t.classList.contains("ap-f")){openFolder(t.dataset.fk);return}
 if(t.dataset.f){flt=t.dataset.f;cur=null;items=[];itemsLoading=false;rq++;paint();$("#apBody").scrollTop=0;loadAlbums();return}
 if(t.id==="apClr"){sel=[];TR={};paint();return}
 if(t.id==="apGo"){commit();return}
 if(t.classList.contains("ap-t")){
  var id=t.dataset.id,i=sel.indexOf(id);
  var mq=find(id);if(mq&&mq.k==="mdl"){try{if(window.HX&&HX.tick)HX.tick()}catch(x){}openPv(mq);return}if(i>=0){sel.splice(i,1);delete TR[id]}else sel.push(id);
  try{if(window.HX)HX.tick&&HX.tick()}catch(x){}
  /* repaint only what changed: numbers on the selected tiles + the bar */
  var gr=$("#apBody");gr.querySelectorAll(".ap-t").forEach(function(b){var k=sel.indexOf(b.dataset.id);b.classList.toggle("on",k>=0);var n=$(".ap-n",b);if(n)n.textContent=k>=0?k+1:""});
  bar()}});

/* long folders: draw more tiles while scrolling */
$("#apBody").addEventListener("scroll",function(){
 var b=this;if(!cur||itemsLoading||shown>=items.length)return;
 if(b.scrollTop+b.clientHeight<b.scrollHeight-2600)return;
 var g=$("#apGrid");if(!g)return;
 g.insertAdjacentHTML("beforeend",items.slice(shown,shown+PAGE).map(tile).join(""));shown+=PAGE;watch(b)},{passive:true});

/* ---------- hold a tile = preview (video plays, photo full size, audio plays) ---------- */
var pv=null,pvm=null,pvt=null,sup=false,lpT=0,lpX=0,lpY=0,PU=null;
function srcOf(m){
 if(m.ph&&m.uri){try{return Promise.resolve(window.Capacitor.convertFileSrc(m.uri))}catch(e){return Promise.resolve(null)}}
 return A.MD&&A.MD.blobUrl?A.MD.blobUrl(m.id):Promise.resolve(null)}
function openPv(m){
 if(pv)closePv();
 pvm=m;
 var d=document.createElement("div");d.className="ap-pv";pv=d;
 var inAs=!!(cur&&cur.asset&&AS.m[m.id]);
 d.innerHTML='<div class="ap-pvb"><div class="ap-spin ap-sm"></div></div><div class="ap-pvn"><b>'+esc(m.name)+'</b><small>'+(m.k==="mdl"?"3D model"+(m.tris?" \u00B7 "+(m.tris>=1000?(m.tris/1000).toFixed(m.tris>=1e4?0:1)+"k":m.tris)+" tris":"")+" \u00B7 drag to rotate, pinch to zoom":m.k==="img"?"Photo":fmt(m.dur))+'</small></div>'+
  '<div class="ap-pva">'+(inAs?'<button type="button" class="ap-pvrm" data-id="'+esc(m.id)+'">Remove from Assets</button>':'')+'<button type="button" class="ap-pvadd"><svg><use href="#i-plus"/></svg><span>Add</span></button>'+'<button type="button" class="ap-pvx">Close</button></div>';
 pg.appendChild(d);
 d.addEventListener("click",function(e){if(e.target===d||e.target.classList.contains("ap-pvb"))closePv()});
 var mine=d;
 srcOf(m).then(function(u){
  if(pv!==mine)return;var b=mine.querySelector(".ap-pvb");
  if(!u){b.innerHTML='<small class="ap-pve">Can\u2019t preview this file</small>';return}
  if(m.k==="mdl"){m3View(mine,b,m,u);return}
  if(m.k==="img"){b.innerHTML='<img alt="" src="'+u+'">';return}
  if(m.k==="vid"){b.innerHTML='<video src="'+u+'" controls autoplay playsinline></video>';trimUI(mine,m,u);return}
  b.innerHTML='<div class="ap-pvw">'+wave(m)+'</div><audio src="'+u+'" controls autoplay></audio>'})}

/* ---------- 3D model preview: orbit viewer (drag = rotate, pinch = zoom, double tap = reset) ---------- */
var m3v=null;
async function m3View(root,b,m,u){
 try{var r=await fetch(u),buf=await r.arrayBuffer(),mod=await A.M3.parse(m.name,buf);
  if(pv!==root)return;
  b.innerHTML='';b.classList.add("m3");
  var v=A.M3.viewer(b,mod);m3v=v;
  var bar=document.createElement("div");bar.className="m3-bar";
  bar.innerHTML='<button type="button" class="m3-b on" data-m3="spin">Spin</button><button type="button" class="m3-b" data-m3="reset">Reset</button>';
  b.appendChild(bar);
  var sp=bar.querySelector('[data-m3="spin"]');
  v.onTouch=function(){v.spin(false);sp.classList.remove("on")};
  bar.addEventListener("click",function(e){var t=e.target.closest("button");if(!t)return;e.stopPropagation();
   try{if(window.HX&&HX.tick)HX.tick()}catch(x){}
   if(t.dataset.m3==="spin")sp.classList.toggle("on",v.spin());else v.reset()});
  bar.addEventListener("pointerdown",function(e){e.stopPropagation()})}
 catch(e){if(pv===root)b.innerHTML='<small class="ap-pve">Can\u2019t preview this 3D model</small>'}}

/* ---------- trim inside the preview: drag the two glass handles over the frame strip, then Add ---------- */
function tfmt(t){t=Math.max(0,t||0);var m=Math.floor(t/60),s=t-m*60;return m+":"+(s<10?"0":"")+s.toFixed(1)}
function trimUI(root,m,u){
 var b=root.querySelector(".ap-pvb"),v=b&&b.querySelector("video");if(!v)return;
 var box=document.createElement("div");box.className="ap-tr";
 box.innerHTML='<div class="ap-trt"><b class="ti">0:00.0</b><span class="ap-trl"></span><b class="to">0:00.0</b></div>'+
  '<div class="ap-trs"><div class="ap-trc"><div class="ap-trk"><div class="ap-trf"></div><i class="ap-trd l"></i><i class="ap-trd r"></i>'+
  '<div class="ap-trw"><b class="ap-trh l"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></b>'+
  '<b class="ap-trh r"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></b></div>'+
  '<i class="ap-trp"></i></div></div><output class="ap-trb"></output></div>';
 b.appendChild(box);
 var st=$(".ap-trs",box),tk=$(".ap-trk",box),fr=$(".ap-trf",box),win=$(".ap-trw",box),dl=$(".ap-trd.l",box),dr=$(".ap-trd.r",box),ph=$(".ap-trp",box),bub=$(".ap-trb",box),
  tI=$(".ti",box),tO=$(".to",box),tL=$(".ap-trl",box),D=+m.dur||0,a=0,bb=0,drag=null,hideT=0;
 function init(){
  var d=(isFinite(v.duration)&&v.duration>0)?v.duration:D;if(!d||d<.2)return false;D=d;
  var q=TR[m.id];a=q?Math.max(0,Math.min(D-.3,q.a)):0;bb=q?Math.min(D,Math.max(a+.3,q.b)):D;
  pvt={a:a,b:bb,D:D};paint();setPh(v.currentTime||0);thumbs();return true}
 function paint(){
  var pa=a/D*100,pb=bb/D*100;win.style.left=pa+"%";win.style.width=(pb-pa)+"%";dl.style.width="calc("+pa+"% + 6.4rem)";dr.style.width="calc("+(100-pb)+"% + 6.4rem)";
  tI.textContent=tfmt(a);tO.textContent=tfmt(bb);tL.textContent=(bb-a).toFixed(1)+"s";pvt={a:a,b:bb,D:D};box.classList.toggle("cut",a>.05||bb<D-.05)}
 function setPh(t){var x=Math.max(0,Math.min(1,t/D));
  ph.style.left=(x*100)+"%";ph.style.opacity=(pvt&&x>=a/D-.002&&x<=bb/D+.002)?"1":"0"}
 function showB(x,t){clearTimeout(hideT);bub.textContent=tfmt(t);bub.style.left="calc(6.4rem + (100% - 12.8rem) * "+(x/100)+")";bub.classList.add("show")}
 function hideB(){clearTimeout(hideT);hideT=setTimeout(function(){bub.classList.remove("show")},700)}
 /* frames */
 function thumbs(){
  var N=8,cells=[],i,eL=document.createElement("i"),eR=document.createElement("i");fr.innerHTML="";eL.className=eR.className="ext";fr.appendChild(eL);for(i=0;i<N;i++){var c=document.createElement("i");fr.appendChild(c);cells.push(c)}fr.appendChild(eR);
  var fv=document.createElement("video");fv.muted=true;fv.preload="auto";fv.playsInline=true;fv.src=u;
  var cv=document.createElement("canvas"),W=120,H=Math.round(W*(v.videoHeight&&v.videoWidth?v.videoHeight/v.videoWidth:9/16));cv.width=W;cv.height=Math.max(40,Math.min(240,H));
  var cx=cv.getContext("2d"),k=0;
  function done(){try{fv.removeAttribute("src");fv.load()}catch(e){}}
  function next(){
   if(pv!==root||k>=N){done();return}
   var tm=Math.min(D-.05,(k+.5)/N*D),to=setTimeout(function(){fv.onseeked=null;k++;next()},2500);
   fv.onseeked=function(){clearTimeout(to);fv.onseeked=null;
    try{cx.drawImage(fv,0,0,cv.width,cv.height);var im='url("'+cv.toDataURL("image/jpeg",.6)+'")';cells[k].style.backgroundImage=im;if(k===0)eL.style.backgroundImage=im;if(k===N-1)eR.style.backgroundImage=im}catch(e){}
    k++;next()};
   try{fv.currentTime=tm}catch(e){k++;next()}}
  fv.onloadeddata=function(){next()};fv.onerror=done}
 /* loop inside the cut */
 v.addEventListener("timeupdate",function(){
  if(!pvt)return;
  if(v.currentTime>=bb-.03&&!drag){v.currentTime=a;if(v.paused){}}
  setPh(v.currentTime)});
 v.addEventListener("play",function(){if(pvt&&(v.currentTime<a-.1||v.currentTime>=bb-.05))v.currentTime=a});
 if(v.readyState>=1)init();else v.addEventListener("loadedmetadata",init,{once:true});
 /* handles */
 function frac(e,o){var r=tk.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-(o||0)-r.left)/r.width))}
 [].forEach.call(box.querySelectorAll(".ap-trh"),function(hd){
  var left=hd.classList.contains("l"),off=0;
  hd.addEventListener("pointerdown",function(e){
   if(!pvt)return;e.preventDefault();e.stopPropagation();drag=left?"l":"r";var hr=hd.getBoundingClientRect();off=e.clientX-(left?hr.right:hr.left);box.classList.add("drag");try{hd.setPointerCapture(e.pointerId)}catch(z){}
   try{v.pause()}catch(z){}
   try{if(window.HX&&HX.tick)HX.tick()}catch(z){}});
  hd.addEventListener("pointermove",function(e){
   if(!drag)return;var t=frac(e,off)*D;
   if(left){a=Math.max(0,Math.min(bb-.3,t));try{v.currentTime=a}catch(z){}showB(a/D*100,a)}
   else{bb=Math.min(D,Math.max(a+.3,t));try{v.currentTime=Math.max(a,bb-.05)}catch(z){}showB(bb/D*100,bb)}
   paint();setPh(left?a:bb)});
  var end=function(){if(!drag)return;drag=null;box.classList.remove("drag");hideB();try{v.currentTime=a}catch(z){}};
  hd.addEventListener("pointerup",end);hd.addEventListener("pointercancel",end)});
 /* tap / drag on the strip = scrub the playhead inside the cut */
 st.addEventListener("pointerdown",function(e){
  if(e.target.closest(".ap-trh")||!pvt)return;var sc=true;try{st.setPointerCapture(e.pointerId)}catch(z){}
  function go(ev){var t=Math.max(a,Math.min(bb-.05,frac(ev)*D));try{v.currentTime=t}catch(z){}showB(t/D*100,t)}
  go(e);
  var mv=function(ev){if(sc)go(ev)},up=function(){sc=false;st.removeEventListener("pointermove",mv);st.removeEventListener("pointerup",up);st.removeEventListener("pointercancel",up);hideB()};
  st.addEventListener("pointermove",mv);st.addEventListener("pointerup",up);st.addEventListener("pointercancel",up)})}
function syncTiles(){
 var gr=$("#apBody");gr.querySelectorAll(".ap-t").forEach(function(b){
  var k=sel.indexOf(b.dataset.id);b.classList.toggle("on",k>=0);var n=$(".ap-n",b);if(n)n.textContent=k>=0?k+1:"";
  var d=$(".ap-d",b),m=find(b.dataset.id);if(d&&m&&m.k!=="img")d.textContent=TR[m.id]?"\u2702 "+fmt(TR[m.id].b-TR[m.id].a):fmt(m.dur)});
 bar()}
function closePv(){
 if(!pv)return;pvm=null;pvt=null;if(m3v){try{m3v.dispose()}catch(z){}m3v=null}
 var e=pv.querySelectorAll("video,audio");[].forEach.call(e,function(x){try{x.pause();x.removeAttribute("src");x.load()}catch(z){}});
 if(pv.parentNode)pv.parentNode.removeChild(pv);pv=null}
function lpCancel(){clearTimeout(lpT);lpT=0}
pg.addEventListener("pointerdown",function(e){
 var t=e.target.closest(".ap-t");if(!t||pv)return;
 lpX=e.clientX;lpY=e.clientY;lpCancel();
 lpT=setTimeout(function(){lpT=0;var m=find(t.dataset.id);if(!m)return;sup=true;setTimeout(function(){sup=false},900);try{if(navigator.vibrate)navigator.vibrate(12)}catch(x){}openPv(m)},420)});
pg.addEventListener("pointermove",function(e){if(lpT&&(Math.abs(e.clientX-lpX)>12||Math.abs(e.clientY-lpY)>12))lpCancel()});
["pointerup","pointercancel","pointerleave"].forEach(function(n){pg.addEventListener(n,lpCancel)});
pg.addEventListener("contextmenu",function(e){if(e.target.closest(".ap-t,.ap-f"))e.preventDefault()});

/* hold an Assets folder = rename / delete */
var fT=0,fK=null;
pg.addEventListener("pointerdown",function(e){
 var t=e.target.closest(".ap-f.ap-as");if(!t)return;
 lpX=e.clientX;lpY=e.clientY;clearTimeout(fT);
 fT=setTimeout(function(){fT=0;sup=true;setTimeout(function(){sup=false},900);try{if(navigator.vibrate)navigator.vibrate(12)}catch(x){}folderMenu(t.dataset.fk)},520)});
pg.addEventListener("pointermove",function(e){if(fT&&(Math.abs(e.clientX-lpX)>12||Math.abs(e.clientY-lpY)>12)){clearTimeout(fT);fT=0}});
["pointerup","pointercancel","pointerleave"].forEach(function(n){pg.addEventListener(n,function(){clearTimeout(fT);fT=0})});
function folderMenu(key){
 var f=null;AS.f.forEach(function(x){if("A:"+x.id===key)f=x});if(!f)return;
 var d=document.createElement("div");d.className="ap-pv ap-fm";
 d.innerHTML='<div class="ap-fmc"><b>'+esc(f.name)+'</b><button type="button" data-a="ren">Rename</button><button type="button" data-a="del" class="danger">Delete folder</button><button type="button" data-a="no">Cancel</button><small>Videos, photos and audio stay in your library. 3D models in this folder are deleted.</small></div>';
 pg.appendChild(d);
 d.addEventListener("click",function(e){
  var a=e.target.dataset&&e.target.dataset.a;
  if(!a&&e.target!==d)return;
  d.parentNode&&d.parentNode.removeChild(d);
  if(a==="ren"&&A.askText)A.askText("Rename folder",f.name).then(function(n){if(n){f.name=n.slice(0,24);saveAS();paint()}});
  else if(a==="del"){Object.keys(AS.m).forEach(function(k){if(AS.m[k]===f.id){var q=find(k);delete AS.m[k];if(q&&q.k==="mdl"&&A.MD&&A.MD.removeModel){A.MD.removeModel(k);lib=lib.filter(function(z){return z.id!==k})}}});AS.f=AS.f.filter(function(x){return x!==f});saveAS();paint()}})}

A.AP={open:open,close:close};
})();
