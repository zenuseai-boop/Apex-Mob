/* Floating pill nav (Projects / Assets / Me), Me profile (Google account + own photo + 5 avatars), cloud storage row,
   and the splash "A" logo art reused in the Me banner. Self-contained: builds its own DOM. */
(function(){
"use strict";
var $=function(s,r){return (r||document).querySelector(s)};
var app=$("#app");if(!app)return;
var KEY="apexcut.profile.v1";
var uid=0;

/* ---------- 5 avatar designs (drawn in code) ---------- */
var BG=[["#7fb2e6","#1e3a5f"],["#c58cff","#ff6f9f"],["#37e0b4","#0c6a73"],["#27418a","#3b86ff"],["#ffd76f","#ff8a3d"]];
var NAMES=["Fade","Waves","Hoodie","Robo","Kitty"];
function face(i){switch(i){
case 0:return '<path d="M12 100C12 80 30 72 50 72S88 80 88 100Z" fill="#7b5a42"/><path d="M43 62h14v13c0 4-14 4-14 0z" fill="#6b3f29"/><ellipse cx="33.5" cy="48" rx="3.2" ry="5" fill="#6b3f29"/><ellipse cx="66.5" cy="48" rx="3.2" ry="5" fill="#6b3f29"/><ellipse cx="50" cy="46" rx="16.5" ry="20" fill="#7a4a32"/><path d="M32.5 44C30 26 42 20 51 20S70 27 67.5 44C65 37 60 33 50 33S35 37 32.5 44Z" fill="#14100e"/><circle cx="43" cy="47" r="1.8" fill="#1a1210"/><circle cx="57" cy="47" r="1.8" fill="#1a1210"/><path d="M45 57c3 2.2 7 2.2 10 0" stroke="#3b2013" stroke-width="1.8" stroke-linecap="round" fill="none"/>';
case 1:return '<path d="M27 50C24 24 40 16 50 16S76 24 73 50C72 66 77 78 70 88H30C23 78 28 66 27 50Z" fill="#6a2433"/><path d="M14 100C14 82 30 74 50 74S86 82 86 100Z" fill="#3e2c82"/><rect x="44" y="62" width="12" height="14" rx="5" fill="#d99a6c"/><ellipse cx="50" cy="47" rx="16" ry="19" fill="#e6ac80"/><path d="M33 45C34 30 46 27 50 27S68 31 67 45C62 38 55 35 47 36C41 37 36 40 33 45Z" fill="#6a2433"/><ellipse cx="43" cy="48" rx="1.8" ry="2.2" fill="#2a1418"/><ellipse cx="57" cy="48" rx="1.8" ry="2.2" fill="#2a1418"/><circle cx="38.5" cy="54" r="3" fill="#ff8a8a" opacity=".35"/><circle cx="61.5" cy="54" r="3" fill="#ff8a8a" opacity=".35"/><path d="M45.5 57.5c2.7 2 6.3 2 9 0" stroke="#b24a4f" stroke-width="1.8" stroke-linecap="round" fill="none"/>';
case 2:return '<path d="M12 100C12 80 28 72 50 72S88 80 88 100Z" fill="#168a63"/><ellipse cx="50" cy="46" rx="25" ry="27" fill="#168a63"/><ellipse cx="50" cy="48" rx="16" ry="18.5" fill="#f2cba6"/><path d="M34 42C37 31 63 31 66 42C60 37.500 40 37.500 34 42Z" fill="#0f5d44"/><circle cx="43.500" cy="49" r="1.8" fill="#2a1a12"/><circle cx="56.500" cy="49" r="1.8" fill="#2a1a12"/><path d="M45 57c3 2.400 7 2.400 10 0" stroke="#9a4a3a" stroke-width="1.800" stroke-linecap="round" fill="none"/><path d="M44 75v14M56 75v14" stroke="#e9fff6" stroke-width="2" stroke-linecap="round"/>';
case 3:return '<path d="M50 30V19" stroke="#9fb4d9" stroke-width="2.600" stroke-linecap="round"/><circle cx="50" cy="17" r="3.600" fill="#ff5f6d"/><path d="M22 100C22 82 34 74 50 74S78 82 78 100Z" fill="#9fb4d9"/><rect x="30" y="30" width="40" height="38" rx="11" fill="#dfe8f7"/><rect x="25" y="42" width="5" height="14" rx="2.500" fill="#9fb4d9"/><rect x="70" y="42" width="5" height="14" rx="2.500" fill="#9fb4d9"/><rect x="35.500" y="39" width="29" height="16" rx="8" fill="#0b1530"/><circle cx="44" cy="47" r="3.600" fill="#5df2ff"/><circle cx="56" cy="47" r="3.600" fill="#5df2ff"/><path d="M43 61h14" stroke="#9fb4d9" stroke-width="2.400" stroke-linecap="round"/>';
default:return '<path d="M20 100C20 84 33 78 50 78S80 84 80 100Z" fill="#4a3b6b"/><path d="M25 46L28 19L45 33ZM75 46L72 19L55 33Z" fill="#3b3b4f"/><path d="M30 40L32 26L41 34ZM70 40L68 26L59 34Z" fill="#ff9db4"/><ellipse cx="50" cy="56" rx="26" ry="22" fill="#3b3b4f"/><ellipse cx="40" cy="53" rx="4.800" ry="5.600" fill="#9cff6b"/><ellipse cx="60" cy="53" rx="4.800" ry="5.600" fill="#9cff6b"/><ellipse cx="40" cy="53" rx="1.600" ry="4.400" fill="#10151f"/><ellipse cx="60" cy="53" rx="1.600" ry="4.400" fill="#10151f"/><path d="M47 62h6l-3 3.600Z" fill="#ff9db4"/><path d="M50 65.600v3M44 70c3 2 5 0 6-1.400 1 1.400 3 3.400 6 1.400" stroke="#ffc9d6" stroke-width="1.400" stroke-linecap="round" fill="none"/><path d="M22 60l-9-2M22 65l-9 3M78 60l9-2M78 65l9 3" stroke="#d8d8e6" stroke-width="1.200" stroke-linecap="round"/>'}}
function avatar(i){var g="mav"+(++uid),b=BG[i]||BG[0];
 return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="'+g+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+b[0]+'"/><stop offset="1" stop-color="'+b[1]+'"/></linearGradient></defs><rect width="100" height="100" fill="url(#'+g+')"/>'+face(i)+'</svg>'}


/* ---------- profile data ---------- */
var P={n:"Username",e:"",a:0,m:"a",pc:"",gid:""};   /* m: "a" avatar | "c" own photo | "g" google photo */
try{var j=JSON.parse(localStorage.getItem(KEY));if(j){if(j.n)P.n=j.n;if(typeof j.a==="number"&&j.a>=0&&j.a<5)P.a=j.a;if(j.m)P.m=j.m;if(j.pc)P.pc=j.pc;if(j.gid)P.gid=j.gid}}catch(x){}
function save(){try{localStorage.setItem(KEY,JSON.stringify({n:P.n,a:P.a,m:P.m,pc:P.pc,gid:P.gid}))}catch(x){}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function toast(m){if(window.AX&&AX.toast)AX.toast(m)}
function acct(){return window.AXAuth?AXAuth.get():null}
/* first time a Google account is seen: use its name + photo (after that the user's own choice wins) */
function adopt(a){if(!a)return;var id=a.e+"|"+(a.id||"");if(P.gid===id)return;P.gid=id;
 if(a.n&&P.n==="Username")P.n=a.n.slice(0,24);if(a.p)P.m="g";save()}

/* ---------- cloud storage (nothing uploaded yet -> 0 MB) ---------- */
function cloudBytes(){try{return Math.max(0,+localStorage.getItem("apexcut.cloud.used")||0)}catch(x){return 0}}
function fmtSize(b){if(b<=0)return "0 MB";var mb=b/1048576;if(mb>=1024)return (mb/1024).toFixed(mb>=10240?0:1)+" GB";return (mb<10?mb.toFixed(1):Math.round(mb))+" MB"}

/* ---------- splash "A" logo art (copied before the splash is removed; ids renamed so it survives) ---------- */
function logoArt(){var h=document.querySelector("#axsplash .ax-hero");if(!h)return "";
 return h.outerHTML.replace(/(id="|url\(#|href="#)ax/g,"$1mx").replace('class="ax-hero"','class="me-art"').replace(/viewBox="[^"]*"/,'viewBox="240 310 540 450"').replace(/aria-label="[^"]*"/,'aria-hidden="true"')}
var ART=logoArt();

/* ---------- icons ---------- */
var A='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">';
var IC={
 proj:A+'<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4"/><circle cx="8.500" cy="14.500" r=".9" fill="currentColor"/><circle cx="12" cy="14.500" r=".9" fill="currentColor"/><circle cx="15.500" cy="14.500" r=".9" fill="currentColor"/></svg>',
 assets:A+'<rect x="3.500" y="3.500" width="17" height="17" rx="3.500"/><path d="M10.500 3.500v17M10.500 11h10"/></svg>',
 me:A+'<circle class="f" cx="12" cy="8" r="3.800"/><path class="f" d="M4.500 20.500c.7-4.200 3.700-6.300 7.500-6.300s6.800 2.100 7.500 6.300z"/></svg>',
 folder:A+'<path d="M3 7.500a2.500 2.500 0 012.500-2.500h4l2 2.300h7A2.500 2.500 0 0121 9.800v7.700a2.500 2.500 0 01-2.500 2.500h-13A2.500 2.500 0 013 17.500z"/><path d="M3 10.500h18"/></svg>',
 tpl:A+'<rect x="3.500" y="3.500" width="17" height="17" rx="3.500"/><circle cx="8" cy="9" r=".9" fill="currentColor"/><circle cx="8" cy="15" r=".9" fill="currentColor"/><path d="M11.500 9H17M11.500 15H17"/></svg>',
 cloud:A+'<path d="M7 18.500a4.500 4.500 0 01-.6-8.960A6 6 0 0117.900 9a4.800 4.800 0 01-.4 9.500z"/></svg>',
 gear:'<svg><use href="#i-gear"/></svg>',
 help:A+'<circle cx="12" cy="12" r="9"/><path d="M9.300 9.500a2.800 2.800 0 115 1.700c-.9 1-2.300 1.500-2.300 3"/><circle cx="12" cy="17.300" r=".6" fill="currentColor"/></svg>',
 info:A+'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500"/><circle cx="12" cy="7.800" r=".7" fill="currentColor"/></svg>',
 out:A+'<path d="M9.500 4.500H6.500A2.500 2.500 0 004 7v10a2.500 2.500 0 002.500 2.500h3M15 8l4 4-4 4M19 12H9.500"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 crown:'<svg viewBox="0 0 24 24"><defs><linearGradient id="mcr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset="1" stop-color="#f5a623"/></linearGradient></defs><path d="M2.500 8.500l4.800 4.200L12 4.500l4.700 8.200 4.800-4.200-1.800 10.500H4.300z" fill="url(#mcr)" stroke="url(#mcr)" stroke-width="1.200" stroke-linejoin="round"/></svg>',
 chev:'<svg class="me-ch" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 pen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h3.800L19 8.800a2.700 2.700 0 00-3.800-3.800L4 16.200z"/></svg>',
 g:'<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.560 12.250c0-.780-.070-1.530-.200-2.250H12v4.260h5.920a5.060 5.060 0 01-2.200 3.320v2.770h3.560c2.080-1.920 3.280-4.740 3.280-8.100z"/><path fill="#34A853" d="M12 23c2.970 0 5.460-.980 7.280-2.660l-3.560-2.770c-.980.660-2.230 1.060-3.720 1.060-2.860 0-5.290-1.930-6.160-4.530H2.180v2.840A11 11 0 0012 23z"/><path fill="#FBBC05" d="M5.840 14.100a6.600 6.600 0 010-4.200V7.070H2.180a11 11 0 000 9.860z"/><path fill="#EA4335" d="M12 5.380c1.620 0 3.060.560 4.210 1.640l3.150-3.150C17.450 2.090 14.970 1 12 1A11 11 0 002.180 7.070l3.660 2.840C6.710 7.310 9.140 5.380 12 5.380z"/></svg>',
 x:'<svg><use href="#i-x"/></svg>'
};
function row(id,ic,lb,extra,cls){return '<button type="button" class="me-row'+(cls?" "+cls:"")+'" data-a="'+id+'"><span class="me-ic">'+ic+'</span><span class="me-lb">'+lb+'</span>'+(extra||"")+IC.chev+'</button>'}

/* ---------- screens ---------- */
var me=document.createElement("section");me.className="screen tab-off";me.id="me";
me.innerHTML=
'<div class="me-top"><button class="gbtn" id="meGear" type="button" aria-label="Settings">'+IC.gear+'</button></div>'+
'<div class="me-scroll">'+
 '<div class="me-prof"><button type="button" class="me-avw" id="meAvBtn" aria-label="Change profile picture"><div class="me-av" id="meAv"></div><span class="me-avb">'+IC.pen+'</span></button>'+
  '<div class="me-who"><button type="button" class="me-name" id="meName"></button><div id="meMailW"></div></div></div>'+
 '<div class="me-card me-prem">'+row("prem",IC.crown,'Premium Plan<small>Get more features</small>')+'</div>'+
 '<div class="me-card">'+row("proj",IC.folder,"Projects")+row("tpl",IC.tpl,"Templates")+
  '<button type="button" class="me-row" data-a="cloud"><span class="me-ic">'+IC.cloud+'</span><span class="me-st"><span class="r"><span>Cloud Storage</span><em id="meCloud"></em></span><span class="me-bar"><i id="meCloudBar"></i></span></span>'+IC.chev+'</button></div>'+
 '<div class="me-card" id="meSet">'+row("set",'<svg><use href="#i-gear"/></svg>',"Settings")+row("help",IC.help,"Help &amp; Support")+row("about",IC.info,"About")+'<span id="meOutW"></span></div>'+
 '<div class="me-ban"><div class="me-art-w">'+ART+'</div><div><h3>Edit. Create. Share.</h3><p>Your story, your style.</p></div></div>'+
'</div>';

var as=document.createElement("section");as.className="screen tab-off";as.id="assets";
as.innerHTML='<div class="me-top"><h2 class="me-title">Assets</h2></div><div class="me-empty"><span class="me-ic">'+IC.assets+'</span><div>Your media, effects and templates will appear here.</div></div>';

/* floating glass pill (same recipe as the editor tool pill); the selected tab gets the blue star-switch look and a knob that slides */
var nav=document.createElement("nav");nav.id="bnav";
nav.innerHTML='<div class="bn-pill"><i class="bn-knob"></i>'+
 '<button type="button" data-t="p" class="on" aria-label="Projects">'+IC.proj+'</button>'+
 '<button type="button" data-t="a" aria-label="Assets">'+IC.assets+'</button>'+
 '<button type="button" data-t="m" aria-label="Me">'+IC.me+'</button></div>';

var scrim=document.createElement("div");scrim.className="scrim";scrim.id="avScrim";
scrim.innerHTML='<div class="glass panel setpanel me-avp"><div class="set-h"><b>Profile picture</b><button class="pp-k" id="avX" type="button" aria-label="Close">'+IC.x+'</button></div><div class="me-avg" id="avG"></div></div>';

var pick=document.createElement("input");pick.type="file";pick.accept="image/*";pick.style.cssText="position:fixed;left:-9999px;width:1px;height:1px;opacity:0";

app.appendChild(as);app.appendChild(me);app.appendChild(nav);app.appendChild(scrim);document.body.appendChild(pick);

/* ---------- tabs ---------- */
var home=$("#home"),editor=$("#editor"),TABS=["p","a","m"];
function setTab(t){
 home.classList.toggle("tab-off",t!=="p");as.classList.toggle("tab-off",t!=="a");me.classList.toggle("tab-off",t!=="m");
 Array.prototype.forEach.call(nav.querySelectorAll("button"),function(b){b.classList.toggle("on",b.dataset.t===t)});
 nav.querySelector(".bn-pill").style.setProperty("--i",Math.max(0,TABS.indexOf(t)));
 var sc=$(".me-scroll",me);if(t==="m"&&sc)sc.scrollTop=0;
}
nav.addEventListener("click",function(e){var b=e.target.closest("button");if(b)setTab(b.dataset.t)});
if(editor)new MutationObserver(navVis).observe(editor,{attributes:true,attributeFilter:["class"]});
/* ---------- dark mode toggle (OFF = light UI everywhere except the editor) ---------- */
var dk=$("#setDk");
function darkOn(){try{return localStorage.getItem("apexcut.dark")!=="0"}catch(e){return true}}
function themeMeta(){var m=document.querySelector('meta[name="theme-color"]');if(!m)return;var light=!darkOn()&&document.body.classList.contains("hasnav");m.content=light?"#f1f4fa":"#0a0d14"}
function applyDk(){var on=darkOn();document.documentElement.setAttribute("data-ui",on?"dark":"light");if(dk)dk.classList.toggle("on",on);themeMeta()}
/* launcher icon: Dark mode ON -> dark icon, OFF -> light icon. Applied when the app goes to background
   (switching the launcher alias while the app is open can make some phones close it). */
function iconPlug(){try{var C=window.Capacitor;if(!C||!C.isNativePlatform||!C.isNativePlatform())return null;
 return (C.Plugins&&C.Plugins.IconSwitcher)||(C.registerPlugin&&C.registerPlugin("IconSwitcher"))||null}catch(e){return null}}
function syncIcon(){var P2=iconPlug();if(!P2)return;var want=darkOn()?"dark":"light";
 try{P2.get().then(function(r){if(r&&r.id!==want)return P2.set({id:want})}).catch(function(){})}catch(e){}}
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="hidden")syncIcon()});
window.addEventListener("pagehide",syncIcon);
if(dk)dk.onclick=function(){try{localStorage.setItem("apexcut.dark",darkOn()?"0":"1")}catch(e){}applyDk()};
function navVis(){var show=editor.classList.contains("off-r");nav.style.display=show?"":"none";document.body.classList.toggle("hasnav",show);themeMeta()}
applyDk();navVis();setTab("p");

/* ---------- profile UI ---------- */
function photoSrc(){var a=acct();
 if(P.m==="c"&&P.pc)return P.pc;
 if(P.m==="g"&&a&&a.p)return a.p;
 return ""}
function avHtml(i){return avatar(i)}
function paint(){var a=acct(),src=photoSrc();
 $("#meAv").innerHTML=src?'<img alt="" src="'+esc(src)+'">':avatar(P.a);
 $("#meName").textContent=P.n;
 $("#meMailW").innerHTML=a?'<div class="me-mail ok">'+IC.g+'<span>'+esc(a.e)+'</span></div>':
  '<button type="button" class="me-gbtn" id="meSign">'+IC.g+'<span>Sign in with Google</span></button>';
 $("#meOutW").innerHTML=a?row("out",IC.out,"Sign out","","danger"):"";
 var u=cloudBytes();$("#meCloud").textContent=fmtSize(u);$("#meCloudBar").style.width=Math.min(100,u/(1024*1048576)*100)+"%";
 /* picker tiles: add-photo, own photo, google photo, 5 avatars */
 var h='<button type="button" class="me-avo add" data-k="add" aria-label="Add photo"><span>'+IC.plus+'</span></button>';
 if(P.pc)h+='<button type="button" class="me-avo'+(P.m==="c"?" on":"")+'" data-k="c" aria-label="My photo"><span><img alt="" src="'+esc(P.pc)+'"></span></button>';
 if(a&&a.p)h+='<button type="button" class="me-avo'+(P.m==="g"?" on":"")+'" data-k="g" aria-label="Google photo"><span><img alt="" src="'+esc(a.p)+'"></span></button>';
 for(var i=0;i<5;i++)h+='<button type="button" class="me-avo'+(P.m==="a"&&P.a===i?" on":"")+'" data-k="a'+i+'" aria-label="'+NAMES[i]+'"><span>'+avatar(i)+'</span></button>';
 $("#avG").innerHTML=h;
}
adopt(acct());paint();

var avOpen=false;
function openAv(){if(avOpen)return;avOpen=true;scrim.classList.add("on");try{if(window.AX&&AX.S&&AX.S.layers)AX.S.layers.push("avatar");history.pushState({l:"avatar"},"")}catch(x){}}
function closeAv(){if(!avOpen)return;avOpen=false;scrim.classList.remove("on")}
window.addEventListener("popstate",closeAv);
$("#meAvBtn").onclick=openAv;
$("#avX").onclick=function(){history.back()};

/* own photo: pick from gallery -> centre-crop square -> 320px JPEG kept in localStorage */
pick.addEventListener("change",function(){var f=pick.files&&pick.files[0];pick.value="";if(!f)return;
 var url=URL.createObjectURL(f),im=new Image();
 im.onload=function(){try{var s=Math.min(im.naturalWidth,im.naturalHeight),c=document.createElement("canvas");c.width=c.height=320;
  c.getContext("2d").drawImage(im,(im.naturalWidth-s)/2,(im.naturalHeight-s)/2,s,s,0,0,320,320);
  P.pc=c.toDataURL("image/jpeg",.86);P.m="c";save();paint()}catch(e){toast("Could not use that photo")}URL.revokeObjectURL(url)};
 im.onerror=function(){URL.revokeObjectURL(url);toast("Could not use that photo")};im.src=url});

scrim.addEventListener("click",function(e){if(e.target===scrim){history.back();return}
 var b=e.target.closest(".me-avo");if(!b)return;var k=b.dataset.k;
 if(k==="add"){pick.click();return}
 if(k==="c")P.m="c";else if(k==="g")P.m="g";else{P.m="a";P.a=+k.slice(1)}
 save();paint()});

function ask(title,val,key,max){if(!(window.AX&&AX.askText))return;AX.askText(title,val).then(function(v){if(v){P[key]=v.slice(0,max);save();paint()}})}
$("#meName").onclick=function(){ask("Username",P.n,"n",24)};
$("#meGear").onclick=function(){var b=$("#btnSettings");if(b)b.click()};

/* ---------- real Google sign in / out ---------- */
function afterIn(a){adopt(a);paint();toast("Signed in as "+a.e)}
function signIn(){
 if(!window.AXAuth)return;
 toast("Opening Google\u2026");
 AXAuth.signIn().then(afterIn,function(e){
  if(e&&e.code==="cancel")return;
  var m=e&&e.code==="config"?"Google sign-in is not set up yet \u2014 add GOOGLE_WEB_CLIENT_ID (see setup guide)":String((e&&e.message)||"Sign in failed");
  toast(m.length>160?m.slice(0,160)+"\u2026":m)})}
me.addEventListener("click",function(e){if(e.target.closest("#meSign"))signIn()});
window.addEventListener("axauth",function(e){if(e.detail)adopt(e.detail);paint()});

me.addEventListener("click",function(e){var r=e.target.closest("[data-a]");if(!r)return;
 switch(r.dataset.a){
  case "prem":toast("Premium Plan \u2014 coming soon");break;
  case "proj":setTab("p");break;
  case "tpl":toast("Templates \u2014 coming soon");break;
  case "cloud":if(window.AXCloud)AXCloud.open();else toast("Cloud Storage not available");break;
  case "set":var b=$("#btnSettings");if(b)b.click();break;
  case "help":toast("Help & Support \u2014 coming soon");break;
  case "about":toast("Apex Plus");break;
  case "out":if(window.AXAuth)AXAuth.signOut().then(function(){if(P.m==="g")P.m=P.pc?"c":"a";save();paint();toast("Signed out")});break}});
})();
