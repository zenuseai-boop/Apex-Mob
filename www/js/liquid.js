/* Liquid tab droplet, ported from Mochi Chat (_DraggableLiquidGlassSwitch): same springs, stretch and lens zoom, no rim */
(function(){"use strict";
var SEL=".bn-pill,.tfh-tabs,.mp-tabs,.ap-tabs,.gep-tabs,.fp-tabs:not(#fpTabs)",ON="button.on,button.cur,button.active,button[aria-selected=true]",map=new WeakMap(),live=new Set(),raf=0,last=0,q=0;
function step(s,k,c,dt){for(var i=0;i<4;i++){s.v+=(-k*(s.x-s.t)-c*s.v)*dt/4;s.x+=s.v*dt/4}return Math.abs(s.v)>.01||Math.abs(s.x-s.t)>.002}
function sp(x){return{x:x,t:x,v:0}}
function sync(h){
 var b=h.querySelector(ON),st=map.get(h);
 [].forEach.call(h.children,function(c){if(c.tagName==="BUTTON"&&c!==b&&c.classList.contains("lq-on"))c.classList.remove("lq-on")});
 if(!b||!b.offsetWidth){if(st){st.el.remove();map.delete(h);live.delete(h)}return}
 if(!st){st={el:document.createElement("i"),x:sp(b.offsetLeft),w:sp(b.offsetWidth),l:sp(0),b:b,h:""};st.el.className="lq";map.set(h,st)}
 if(!st.el.isConnected){h.classList.add("lq-host");h.appendChild(st.el)}
 if(st.b!==b){st.b=b;st.l.x=.85;st.l.v=2.8}
 b.classList.add("lq-on");
 if(st.h!==b.innerHTML){st.h=b.innerHTML;st.el.innerHTML="<span>"+st.h+"</span>";var f=getComputedStyle(b);st.el.firstChild.style.fontSize=f.fontSize;st.el.firstChild.style.flexDirection=f.flexDirection}
 if(st.el.firstChild.className!==b.className.replace("lq-on",""))st.el.firstChild.className=b.className.replace("lq-on","");
 st.x.t=b.offsetLeft;st.w.t=b.offsetWidth;st.top=b.offsetTop;st.ht=b.offsetHeight;
 live.add(h);draw(st);if(!raf){last=0;raf=requestAnimationFrame(tick)}
}
function draw(s){
 var l=Math.max(0,Math.min(1.4,s.l.x)),v=Math.min(14,Math.abs(s.x.v)/Math.max(1,s.w.x)),e=s.el.style;
 e.width=s.w.x+"px";e.height=s.ht+"px";
 e.transform="translate3d("+s.x.x+"px,"+s.top+"px,0) scale("+(1+l*.07+v*.012)+","+(1+l*.2+v*.008)+")";
 s.el.firstChild.style.transform="scale("+(1.05+l*.055)+")";
}
function tick(now){
 var dt=last?Math.min(.032,(now-last)/1000):.016;last=now;
 live.forEach(function(h){var s=map.get(h);if(!s||!h.isConnected){live.delete(h);return}
  var m=step(s.x,265,21.5,dt);m=step(s.w,265,21.5,dt)||m;m=step(s.l,310,20,dt)||m;draw(s);if(!m)live.delete(h)});
 raf=live.size?requestAnimationFrame(tick):0;
}
function all(){q=0;document.querySelectorAll(SEL).forEach(sync)}
function queue(){if(!q)q=requestAnimationFrame(all)}
new MutationObserver(function(list){for(var i=0;i<list.length;i++){var t=list[i].target;if(t.closest&&!t.closest(".lq")&&!t.classList.contains("lq-on")||list[i].type==="childList"){queue();return}
 if(t.classList&&t.classList.contains("lq-on")&&!t.matches(ON)){queue();return}}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["class","aria-selected"]});
document.addEventListener("click",queue,true);addEventListener("resize",queue);document.addEventListener("transitionend",queue,true);queue();
})();
