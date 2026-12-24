/* Apex Cut - real Google (Gmail) sign-in.
   Android APK  : native Google sign-in sheet via @capgo/capacitor-social-login (Credential Manager)
   Browser test : Google Identity Services popup (only works on https / localhost origins that you whitelist in Google Cloud)
   The signed-in account is kept in localStorage; me.js / the splash read it through window.AXAuth. */
(function(){
"use strict";

/* >>>>>>>>  PASTE YOUR *WEB APPLICATION* OAuth CLIENT ID HERE (not the Android one)  <<<<<<<< */
var WEB_CLIENT_ID="PASTE_YOUR_WEB_CLIENT_ID.apps.googleusercontent.com";

var KEY="apexcut.google.v1", SPLASH_KEY="apexcut.account";
var DRIVE="https://www.googleapis.com/auth/drive.appdata";
var inited=false, busy=null, tok="", tokAt=0;
function setTok(t){if(t){tok=t;tokAt=Date.now()}}

function configured(){return /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(WEB_CLIENT_ID)}
function get(){try{var a=JSON.parse(localStorage.getItem(KEY));return a&&a.e?a:null}catch(x){return null}}
function put(a){try{if(a)localStorage.setItem(KEY,JSON.stringify(a));else localStorage.removeItem(KEY)}catch(x){}
 try{window.dispatchEvent(new CustomEvent("axauth",{detail:a||null}))}catch(x){}}
function fail(code,msg){var e=new Error(msg);e.code=code;return e}

function native(){try{var C=window.Capacitor;if(!C||!C.isNativePlatform||!C.isNativePlatform())return null;
 return (C.Plugins&&C.Plugins.SocialLogin)||(C.registerPlugin&&C.registerPlugin("SocialLogin"))||null}catch(x){return null}}

function jwt(t){try{var p=t.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");while(p.length%4)p+="=";
 return JSON.parse(decodeURIComponent(escape(atob(p))))}catch(x){return {}}}

/* download the Google profile picture once and keep it as a small data URL (so it still shows offline) */
function cachePhoto(url){return new Promise(function(res){
 if(!url)return res("");
 var big=url.replace(/=s\d+(-c)?$/,"=s256-c");
 var im=new Image();im.crossOrigin="anonymous";
 im.onload=function(){try{var c=document.createElement("canvas");c.width=c.height=256;var x=c.getContext("2d");
  var s=Math.min(im.naturalWidth,im.naturalHeight)||256;x.drawImage(im,(im.naturalWidth-s)/2,(im.naturalHeight-s)/2,s,s,0,0,256,256);
  res(c.toDataURL("image/jpeg",.86))}catch(e){res(big)}};
 im.onerror=function(){res(big)};im.src=big;setTimeout(function(){res(big)},3000)})}

function finish(p,idToken){
 var c=idToken?jwt(idToken):{};
 var e=p.email||c.email||"",n=p.name||c.name||[p.givenName,p.familyName].filter(Boolean).join(" ")||(e.split("@")[0]||"");
 if(!e)throw fail("noemail","Google did not return an email address");
 return cachePhoto(p.imageUrl||p.picture||c.picture||"").then(function(ph){
  var a={e:e,n:n,p:ph,id:p.id||p.sub||c.sub||"",t:Date.now()};put(a);
  try{localStorage.setItem(SPLASH_KEY,String(Date.now()))}catch(x){}
  return a})}

/* ---------- native (APK) ---------- */
/* Sign-in itself only asks for email + profile (always works). The Drive scope (cloud backup) is asked
   separately, only when Cloud Storage is really used, so a Drive/consent problem can never block sign-in. */
function nativeIn(SL,withDrive){
 var scopes=withDrive?["email","profile",DRIVE]:["email","profile"];
 var go=function(){return SL.login({provider:"google",options:{scopes:scopes}})};
 var init=inited?Promise.resolve():SL.initialize({google:{webClientId:WEB_CLIENT_ID}}).then(function(){inited=true});
 return init.then(go).then(function(r){var q=(r&&r.result)||r||{};var at=q.accessToken;
  if(withDrive){var t=at&&(at.token||at);if(!t)throw fail("notoken","Google did not give Drive access");setTok(t)}
  var p=q.profile||{};
  if(withDrive&&!p.email&&!q.idToken){var cur=get();if(cur)return cur}
  return finish(p,q.idToken)})}

/* ---------- browser fallback (Google Identity Services) ---------- */
function loadGis(){return new Promise(function(res,rej){
 if(window.google&&google.accounts&&google.accounts.oauth2)return res();
 var s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;
 s.onload=function(){res()};s.onerror=function(){rej(fail("net","Cannot reach Google. Check your internet connection."))};document.head.appendChild(s)})}
function webIn(){return loadGis().then(function(){return new Promise(function(res,rej){
 var tc=google.accounts.oauth2.initTokenClient({client_id:WEB_CLIENT_ID,scope:"openid email profile "+DRIVE,
  callback:function(t){if(!t||!t.access_token)return rej(fail("cancel","Sign in cancelled"));setTok(t.access_token);
   fetch("https://www.googleapis.com/oauth2/v3/userinfo",{headers:{Authorization:"Bearer "+t.access_token}})
    .then(function(r){return r.json()}).then(function(u){res(finish({email:u.email,name:u.name,picture:u.picture,sub:u.sub}))}).catch(rej)},
  error_callback:function(){rej(fail("cancel","Sign in cancelled"))}});
 tc.requestAccessToken({prompt:"select_account"})})})}

function norm(e){
 var m=String((e&&(e.message||e.errorMessage||e.code))||e||"");
 if(e&&e.code&&typeof e.code==="string"&&/^(config|net|noemail|notoken|timeout|cancel)$/.test(e.code))return e;
 /* only a real user-cancel is silent; every other error is shown to the user */
 if(/cancel|12501|user (dismissed|closed|aborted)/i.test(m))return fail("cancel","Sign in cancelled");
 var r=fail("err",m||"Sign in failed");return r}
function guard(p){return new Promise(function(res,rej){
 var t=setTimeout(function(){rej(fail("timeout","Google sign-in timed out. Please try again."))},120000);
 p.then(function(v){clearTimeout(t);res(v)},function(e){clearTimeout(t);rej(e)})})}

function signIn(){
 if(busy)return busy;
 if(!configured())return Promise.reject(fail("config","Google sign-in is not set up yet"));
 var SL=native();
 busy=guard(SL?nativeIn(SL,false):webIn()).then(function(a){busy=null;return a},function(e){busy=null;throw norm(e)});
 return busy}

/* access token for Google Drive (cloud storage). Re-asks Google silently when older than ~50 min */
function token(){
 if(tok&&Date.now()-tokAt<50*60*1000)return Promise.resolve(tok);
 var SL=native();
 var p;
 if(SL){
  if(busy)return busy.then(token);
  busy=guard(nativeIn(SL,true)).then(function(a){busy=null;return a},function(e){busy=null;throw norm(e)});p=busy;
 }else p=signIn();
 return p.then(function(){if(!tok)throw fail("notoken","Google did not give Drive access. Sign out and sign in again.");return tok})}
function tokenFresh(){return !!tok&&Date.now()-tokAt<50*60*1000}

function signOut(){var SL=native(),p=Promise.resolve();
 if(SL&&inited){try{p=SL.logout({provider:"google"}).catch(function(){})}catch(x){}}
 return p.then(function(){tok="";tokAt=0;put(null)})}

window.AXAuth={get:get,signIn:signIn,signOut:signOut,configured:configured,token:token,tokenFresh:tokenFresh};
})();
