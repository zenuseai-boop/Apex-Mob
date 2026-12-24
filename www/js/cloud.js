/* Apex Cut - free Cloud Storage = the user's OWN Google Drive "App data" folder (hidden, private to this app, free 15 GB quota).
   Backs up / restores all project data (projects, timelines, assets list, settings, profile). Video/audio source files stay on the phone. */
(function(){
"use strict";
var FILE="apexcut-backup.json", USED="apexcut.cloud.used", LAST="apexcut.cloud.last", AUTO="apexcut.cloud.auto", HASH="apexcut.cloud.hash";
var SKIP=/^(apexcut\.google\.v1|apexcut\.account|apexcut\.cloud\.)/;
function toast(m){if(window.AX&&AX.toast)AX.toast(m)}
function ls(k){try{return localStorage.getItem(k)}catch(x){return null}}
function lw(k,v){try{localStorage.setItem(k,v)}catch(x){}}
function fmt(b){if(!b)return "0 MB";var mb=b/1048576;if(mb<0.1)return Math.max(1,Math.round(b/1024))+" KB";return (mb<10?mb.toFixed(1):Math.round(mb))+" MB"}
function ago(t){if(!t)return "never";var m=Math.round((Date.now()-t)/60000);if(m<1)return "just now";if(m<60)return m+" min ago";var h=Math.round(m/60);if(h<24)return h+" h ago";return Math.round(h/24)+" d ago"}

/* ---------- local data <-> JSON ---------- */
function collect(){var o={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^apex/i.test(k)&&!SKIP.test(k))o[k]=localStorage.getItem(k)}}catch(x){}
 return {app:"apexcut",v:1,t:Date.now(),data:o}}
function hashStr(s){var h=5381;for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return String(h)}

/* ---------- Drive REST ---------- */
function api(tk,url,opt){opt=opt||{};opt.headers=Object.assign({Authorization:"Bearer "+tk},opt.headers||{});
 return fetch(url,opt).then(function(r){if(r.status===401)throw Object.assign(new Error("Google session expired - try again"),{code:"auth"});
  if(r.status===403)throw new Error("Google Drive access was not granted. Sign out, sign in again and allow Drive app data.");
  if(!r.ok)throw new Error("Drive error "+r.status);return r})}
function findFile(tk){return api(tk,"https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&pageSize=10&fields=files(id,name,size,modifiedTime)&q="+encodeURIComponent("name='"+FILE+"'"))
 .then(function(r){return r.json()}).then(function(j){return (j.files&&j.files[0])||null})}
function upload(tk,id,text){
 var b="axb"+Date.now(),meta=id?{name:FILE}:{name:FILE,parents:["appDataFolder"]};
 var body="--"+b+"\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n"+JSON.stringify(meta)+"\r\n--"+b+"\r\nContent-Type: application/json\r\n\r\n"+text+"\r\n--"+b+"--";
 var url="https://www.googleapis.com/upload/drive/v3/files"+(id?"/"+id:"")+"?uploadType=multipart&fields=id,size";
 return api(tk,url,{method:id?"PATCH":"POST",headers:{"Content-Type":"multipart/related; boundary="+b},body:body}).then(function(r){return r.json()})}

var working=false;
function needAcct(){var a=window.AXAuth&&AXAuth.get();if(!a){toast("Sign in with Google first");return false}return true}

function backup(silent){
 if(working||!needAcct())return Promise.resolve(false);working=true;paintBusy(true);
 var snap=collect(),text=JSON.stringify(snap);
 return AXAuth.token().then(function(tk){return findFile(tk).then(function(f){return upload(tk,f&&f.id,text)})})
  .then(function(){var n=new Blob([text]).size;lw(USED,String(n));lw(LAST,String(Date.now()));lw(HASH,hashStr(JSON.stringify(snap.data)));
   if(!silent)toast("Backed up to Google Drive \u2014 "+fmt(n));return true})
  .catch(function(e){if(e&&e.code==="cancel")return false;if(!silent)toast((e&&e.message)||"Backup failed");return false})
  .then(function(ok){working=false;paintBusy(false);refresh();return ok})}

function restore(){
 if(working||!needAcct())return;working=true;paintBusy(true);
 AXAuth.token().then(function(tk){return findFile(tk).then(function(f){
   if(!f){toast("No backup found in your Google Drive yet");return null}
   return api(tk,"https://www.googleapis.com/drive/v3/files/"+f.id+"?alt=media").then(function(r){return r.text()})})})
 .then(function(t){if(!t)return;var j;try{j=JSON.parse(t)}catch(x){throw new Error("Backup file is damaged")}
   if(!j||j.app!=="apexcut"||!j.data)throw new Error("Backup file is not from Apex Pro");
   return confirmBox("Restore backup?","Projects on this phone will be replaced by the backup from "+ago(j.t)+".","Restore").then(function(yes){
    if(!yes)return;var d=j.data;
    try{var rm=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(/^apex/i.test(k)&&!SKIP.test(k))rm.push(k)}rm.forEach(function(k){localStorage.removeItem(k)})}catch(x){}
    Object.keys(d).forEach(function(k){if(!SKIP.test(k)&&/^apex/i.test(k))lw(k,d[k])});
    lw(HASH,hashStr(JSON.stringify(d)));lw(LAST,String(Date.now()));toast("Restored \u2014 reloading");setTimeout(function(){location.reload()},700)})})
 .catch(function(e){if(e&&e.code==="cancel")return;toast((e&&e.message)||"Restore failed")})
 .then(function(){working=false;paintBusy(false)})}

/* ---------- small glass sheet UI ---------- */
var sh=null;
function build(){if(sh)return sh;sh=document.createElement("div");sh.className="cl-scrim";sh.innerHTML=
 '<div class="glass cl-box" role="dialog" aria-label="Cloud Storage">'+
 '<div class="cl-h"><b>Cloud Storage</b><button type="button" class="pp-k" id="clX" aria-label="Close"><svg><use href="#i-x"/></svg></button></div>'+
 '<div class="cl-used"><span id="clUsed"></span><em>Google Drive \u00b7 free</em></div>'+
 '<div class="cl-bar"><i id="clBar"></i></div>'+
 '<div class="cl-last" id="clLast"></div>'+
 '<button type="button" class="cl-btn pri" id="clBk">Back up now</button>'+
 '<button type="button" class="cl-btn" id="clRs">Restore from cloud</button>'+
 '<label class="cl-auto"><span>Auto backup when leaving the app</span><input type="checkbox" id="clAuto"><i></i></label>'+
 '<p class="cl-note">Saves project data (timelines, settings, assets list) in your own private Google Drive app folder. Video files stay on this phone.</p></div>';
 document.body.appendChild(sh);
 sh.addEventListener("click",function(e){if(e.target===sh||e.target.closest("#clX"))close();
  else if(e.target.closest("#clBk"))backup(false);else if(e.target.closest("#clRs"))restore()});
 sh.querySelector("#clAuto").addEventListener("change",function(e){lw(AUTO,e.target.checked?"1":"0")});
 return sh}
function refresh(){if(!sh)return;var u=+ls(USED)||0;sh.querySelector("#clUsed").textContent=fmt(u);
 sh.querySelector("#clBar").style.width=Math.min(100,Math.max(u?1.5:0,u/(15*1073741824)*100))+"%";
 sh.querySelector("#clLast").textContent="Last backup: "+ago(+ls(LAST)||0);sh.querySelector("#clAuto").checked=ls(AUTO)!=="0";
 try{window.dispatchEvent(new CustomEvent("axauth",{detail:window.AXAuth?AXAuth.get():null}))}catch(x){}}
function paintBusy(b){if(!sh)return;sh.classList.toggle("busy",!!b);var a=sh.querySelector("#clBk");if(a)a.textContent=b?"Working\u2026":"Back up now"}
function open(){if(!needAcct())return;build();refresh();requestAnimationFrame(function(){sh.classList.add("on")})}
function close(){if(sh)sh.classList.remove("on")}

function confirmBox(title,msg,okTxt){return new Promise(function(res){
 var c=document.createElement("div");c.className="cl-scrim on cl-c";c.innerHTML='<div class="glass cl-box"><div class="cl-h"><b></b></div><p class="cl-note" style="font-size:3.8rem;margin:0 0 3rem"></p><button type="button" class="cl-btn pri" data-y="1"></button><button type="button" class="cl-btn" data-y="0">Cancel</button></div>';
 c.querySelector("b").textContent=title;c.querySelector("p").textContent=msg;c.querySelector("[data-y='1']").textContent=okTxt;
 c.addEventListener("click",function(e){var b=e.target.closest("[data-y]");if(!b&&e.target!==c)return;c.remove();res(!!b&&b.dataset.y==="1")});document.body.appendChild(c)})}

/* ---------- auto backup: when the app goes to background, only if signed in, enabled, data changed and the Google token is still fresh ---------- */
document.addEventListener("visibilitychange",function(){
 if(document.visibilityState!=="hidden"||ls(AUTO)==="0"||working)return;
 if(!(window.AXAuth&&AXAuth.get()&&AXAuth.tokenFresh()))return;
 var snap=collect();if(hashStr(JSON.stringify(snap.data))===ls(HASH))return;backup(true)});

window.AXCloud={open:open,close:close,backup:backup,restore:restore};
})();
