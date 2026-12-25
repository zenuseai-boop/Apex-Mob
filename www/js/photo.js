(function(){
var W=2160,H=2160,L=[],sel=null,tool="move",V={z:1,x:0,y:0},U=[],Re=[],raf=0,uid=0,col="#3aa4ff",bs=40,$p=function(q){return root.querySelector(q)};
var root=document.createElement("div");root.id="photo";
root.innerHTML='<div class="ph-top"><button class="ph-b" data-a="back"><svg class="ico"><use href="#i-back"/></svg></button><button class="ph-b" data-a="undo"><svg class="ico"><use href="#i-undo"/></svg></button><button class="ph-b" data-a="redo"><svg class="ico"><use href="#i-redo"/></svg></button><i class="sp"></i><button class="ph-b" data-a="fit"><svg class="ico"><use href="#i-fit"/></svg></button><button class="ph-b" data-a="hide" aria-label="Hide toolbar"><svg class="ico"><use href="#i-list"/></svg></button><button class="ph-b" data-a="set" aria-label="Settings"><svg class="ico"><use href="#i-gear"/></svg></button><button class="ph-b on" data-a="export">Export</button></div><div id="phStage"><canvas id="phCv"></canvas><div id="phLy"></div><div class="ph-row" id="phBrush"><input type="color" value="#3aa4ff"><input type="range" min="4" max="300" value="40"></div><div id="phFan"></div><div id="phCtl"><div class="ly-h"><b id="phCn">Move</b><button class="ph-b" data-a="cmin">–</button></div><div id="phProp"></div></div><div id="phSheet"></div></div><input type="file" accept="image/*" multiple hidden>';
document.body.appendChild(root);
var cv=$p("#phCv"),g=cv.getContext("2d"),file=$p("input[type=file]"),sh=$p("#phSheet"),fan=$p("#phFan");
function ic(n,r){return'<svg class="ico"'+(r?' style="transform:rotate('+r+'deg)"':"")+'><use href="#i-'+n+'"/></svg>'}
function mk(w,h){var c=document.createElement("canvas");c.width=w;c.height=h;return c}
function say(m){if(window.toast)toast(m)}
function snap(){return{W:W,H:H,id:sel&&sel.id,L:L.map(function(l){var o=Object.assign({},l);o.fx=Object.assign({},l.fx);return o})}}
function save(){dirty=true;U.push(snap());if(U.length>10)U.shift();Re=[]}
function load(s){W=s.W;H=s.H;L=s.L;sel=L.find(function(l){return l.id===s.id})||null;fit();layers()}
function add(c,n,extra){var l=Object.assign({id:++uid,n:n,c:c,x:W/2,y:H/2,s:1,r:0,f:1,o:1,bm:"source-over",v:true,fx:{b:100,c:100,s:100,h:0,bl:0}},extra);L.push(l);sel=l;layers();draw();return l}
function paint(c,l,k){if(!l.v)return;var f=l.fx;c.save();c.globalAlpha=l.o;c.globalCompositeOperation=l.bm;
 c.filter="brightness("+f.b+"%) contrast("+f.c+"%) saturate("+f.s+"%) hue-rotate("+f.h+"deg) blur("+f.bl*k+"px)";
 c.translate(l.x,l.y);c.rotate(l.r);c.scale(l.s*l.f,l.s);c.translate(-l.c.width/2,-l.c.height/2);if(l.vec)vdraw(c,l.vec);else c.drawImage(l.c,0,0);c.restore()}
function base(){var r=cv.getBoundingClientRect();return Math.min(r.width/W,r.height/H)*.92}
function view(){var r=cv.getBoundingClientRect(),k=base()*V.z;return{k:k,x:r.width/2+V.x-W*k/2,y:r.height/2+V.y-H*k/2,r:r}}
var buf=mk(1,1);
function draw(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;var v=view(),d=Math.min(devicePixelRatio||1,2),w=Math.round(v.r.width*d),h=Math.round(v.r.height*d);if(!w)return;
 if(cv.width!==w||cv.height!==h){cv.width=buf.width=w;cv.height=buf.height=h}
 var b=buf.getContext("2d"),k=v.k*d;b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,w,h);b.setTransform(k,0,0,k,v.x*d,v.y*d);
 b.save();b.beginPath();b.rect(0,0,W,H);b.clip();L.forEach(function(l){paint(b,l,k)});b.restore();
 g.clearRect(0,0,w,h);g.fillStyle="#1b1e27";g.fillRect(v.x*d,v.y*d,W*k,H*k);g.drawImage(buf,0,0);
 g.save();g.setTransform(k,0,0,k,v.x*d,v.y*d);g.lineWidth=d/k;if(O.grid){g.strokeStyle="#ffffff40";g.beginPath();for(var i=1;i<12;i++){g.moveTo(W*i/12,0);g.lineTo(W*i/12,H);g.moveTo(0,H*i/12);g.lineTo(W,H*i/12)}g.stroke()}
 g.strokeStyle="#ff9f0a";g.lineWidth=2*d/k;guide.forEach(function(q){g.beginPath();if(q[0]){g.moveTo(0,q[1]);g.lineTo(W,q[1])}else{g.moveTo(q[1],0);g.lineTo(q[1],H)}g.stroke()});g.restore();
 if(sel&&sel.v&&tool==="move"){g.save();g.setTransform(k,0,0,k,v.x*d,v.y*d);g.translate(sel.x,sel.y);g.rotate(sel.r);var a=sel.c.width*sel.s,z=sel.c.height*sel.s;g.strokeStyle="#3aa4ff";g.lineWidth=2*d/k;g.strokeRect(-a/2,-z/2,a,z);g.fillStyle="#fff";[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(q){g.beginPath();g.arc(q[0]*a/2,q[1]*z/2,7*d/k,0,7);g.fill();g.stroke()});g.restore()}
 if(tool==="pen"&&sel&&sel.vec)sel.vec.pts.forEach(function(q,i){var m=screen(sel,q);g.fillStyle=i?"#fff":"#3aa4ff";g.beginPath();g.arc(m.x*d,m.y*d,6*d,0,7);g.fill()});})}
function fit(){V={z:1,x:0,y:0};draw()}
var MK={},gid=0,O={side:false,snap:true,grid:false,hide:false},guide=[];try{Object.assign(O,JSON.parse(localStorage.apPhOpt||"{}"))}catch(e){}
var probe=document.createElement("div");probe.style.display="none";
function hue(k){probe.className="clip "+k;document.body.appendChild(probe);var c=getComputedStyle(probe).getPropertyValue("--hc").trim();probe.remove();return c||"#3b8cff"}
function btn(a,n,r){return'<button class="ph-i" data-a="'+a+'" aria-label="'+a+'">'+ic(n,r)+'</button>'}
function card(cls,title,sub,k,icon,tail){var d=document.createElement("div");d.className="ly "+cls;d.style.setProperty("--hc",hue(k));d.innerHTML='<div class="pc"><i class="ci"></i><span><b></b><small></small></span>'+tail+'</div>';d.querySelector("b").textContent=title;d.querySelector("small").textContent=sub;if(icon)d.querySelector(".ci").style.backgroundImage="url("+icon+")";return d}
function row(l){var t=mk(64,64),k=64/Math.max(l.c.width,l.c.height);t.getContext("2d").drawImage(l.c,(64-l.c.width*k)/2,(64-l.c.height*k)/2,l.c.width*k,l.c.height*k);
 var ty=l.txt!=null?["Text","txt"]:l.vec?["Vector","shp"]:l.n==="Shape"?["Shape","shp"]:l.paint?["Paint","img"]:["Photo","img"];
 var d=card((l===sel?"on":"")+(l.g?" in":""),ty[0],l.n,ty[1],t.toDataURL(),'<button class="ph-i" data-a="mk" aria-label="Select">'+(MK[l.id]?ic("check"):'<i class="bx"></i>')+'</button>'+btn("eye",l.v?"eye":"eyeoff"));d.dataset.id=l.id;
 if(l===sel)d.insertAdjacentHTML("beforeend",'<div class="la">'+btn("up","chev",180)+btn("down","chev")+btn("dup","dup")+btn("del","trash")+'</div>');return d}
function layers(){var p=$p("#phLy"),m=p.classList.contains("min"),done={};p.innerHTML='<div class="ly-h"><b>Layers</b><button class="ph-b" data-a="group">'+ic("folder")+'Group</button>'+btn("lmin","chev",m?0:180)+(m?"":btn("lmax","fitc"))+'</div>';
 L.slice().reverse().forEach(function(l){if(!l.g)return p.appendChild(row(l));if(done[l.g])return;done[l.g]=1;var mem=L.filter(function(a){return a.g===l.g}).reverse(),d=card("lg"+(sel&&sel.g===l.g?" on":""),"Group",mem.length+" layers","gpc","",btn("gmin","chev",l.gm?-90:0)+btn("geye",mem.some(function(a){return a.v})?"eye":"eyeoff")+btn("ungroup","x"));d.dataset.g=l.g;p.appendChild(d);if(!l.gm)mem.forEach(function(a){p.appendChild(row(a))})});props()}
$p("#phLy").addEventListener("click",function(e){var b=e.target.closest("button"),r=e.target.closest(".ly"),a=b&&b.dataset.a;
 if(a==="group"){var ids=L.filter(function(l){return MK[l.id]});if(ids.length<2){say("Tick 2 or more layers first")}else{save();var g=Date.now()+(++gid),top=L.indexOf(ids[ids.length-1]),at=L.slice(0,top+1).filter(function(l){return!MK[l.id]}).length;ids.forEach(function(l){l.g=g;l.gm=false});L=L.filter(function(l){return!MK[l.id]});L.splice.apply(L,[at,0].concat(ids));sel=ids[ids.length-1];MK={}}}
 else if(a==="mk"){var id=+r.dataset.id;MK[id]=!MK[id]}
 else if(r&&r.dataset.g){var mem=L.filter(function(l){return l.g===+r.dataset.g});if(a){if(a!=="gmin")save();var on=mem.some(function(l){return l.v});mem.forEach(function(l){if(a==="gmin")l.gm=!l.gm;if(a==="geye")l.v=!on;if(a==="ungroup")delete l.g})}else sel=mem[mem.length-1]}
 else return;e.stopPropagation();layers();draw()});
function mates(){return!sel?[]:sel.g?L.filter(function(l){return l.g===sel.g}):[sel]}
function own(){save();var id=sel.id;sel=L.find(function(l){return l.id===id})}
function opt(){try{localStorage.apPhOpt=JSON.stringify(O)}catch(e){}root.classList.toggle("side",O.side);root.classList.toggle("notool",O.hide);
 var c=$p("#phCtl");["#phBrush","#phPen","#phSheet"].forEach(function(q){(O.side?c:$p("#phStage")).appendChild($p(q))});draw()}
function setSheet(){open(chips("oside",[["0","Fan tools"],["1","Side toolbar"]],O.side?"1":"0")+chips("osnap",[["1","Snap on"],["0","Snap off"]],O.snap?"1":"0")+chips("ogrid",[["1","Grid on"],["0","Grid off"]],O.grid?"1":"0"))}
function props(){var q=$p("#phProp");if(!q)return;q.innerHTML=tool==="move"&&sel?[["s","Size",5,400,sel.s*100],["r","Rotate",-180,180,sel.r*180/Math.PI],["o","Opacity",0,100,sel.o*100]].map(function(a){return'<label>'+a[1]+'<input type="range" data-p="'+a[0]+'" min="'+a[2]+'" max="'+a[3]+'" value="'+Math.round(a[4])+'"></label>'}).join(""):""}
function place(dx,dy){var v=view(),th=10/v.k,h=st.from.find(function(a){return a.l===sel}),c=Math.abs(Math.cos(sel.r)),n=Math.abs(Math.sin(sel.r)),a=sel.c.width*sel.s,b=sel.c.height*sel.s;guide=[];
 if(O.snap&&h){[[0,W,(a*c+b*n)/2,h.x+dx],[1,H,(a*n+b*c)/2,h.y+dy]].forEach(function(z){var T=[0,z[1]/2,z[1]];if(O.grid)for(var i=1;i<12;i++)T.push(z[1]*i/12);var best=th,add=0,line;T.forEach(function(t){[-z[2],0,z[2]].forEach(function(o){var f=t-(z[3]+o);if(Math.abs(f)<best){best=Math.abs(f);add=f;line=t}})});if(line!=null){guide.push([z[0],line]);if(z[0])dy+=add;else dx+=add}})}
 st.from.forEach(function(f){f.l.x=f.x+dx;f.l.y=f.y+dy})}
function corner(p){if(!sel||!sel.v)return false;var w=sel.c.width,h=sel.c.height;return[[0,0],[w,0],[0,h],[w,h]].some(function(q){var m=screen(sel,{x:q[0],y:q[1]});return Math.hypot(m.x-p.x,m.y-p.y)<22})}
function files(){var list=[].slice.call(file.files);file.value="";list.reduce(function(q,f){return q.then(function(){return createImageBitmap(f,{imageOrientation:"from-image"}).then(function(im){
 var k=Math.min(1,4096/Math.max(im.width,im.height)),c=mk(Math.round(im.width*k),Math.round(im.height*k));c.getContext("2d").drawImage(im,0,0,c.width,c.height);im.close();
 save();if(!L.length){W=c.width;H=c.height;fit()}add(c,f.name.slice(0,18),{s:Math.min(1,W/c.width,H/c.height)})}).catch(function(){say("Could not open "+f.name)})})},Promise.resolve())}
file.onchange=files;
function textCanvas(t,color){var c=mk(10,10),x=c.getContext("2d"),F="800 200px system-ui,'Noto Sans Myanmar',sans-serif";x.font=F;c.width=Math.ceil(x.measureText(t).width)+120;c.height=360;x.font=F;x.fillStyle=color;x.textAlign="center";x.textBaseline="middle";x.fillText(t,c.width/2,180);return c}
function open(h){sh.innerHTML=h+'<div class="ph-row"><button class="ph-b on" data-a="close">Done</button></div>';sh.classList.add("on")}
function close(){sh.classList.remove("on");sh.onchange=sh.oninput=null}
function chips(k,a,cur){return'<div class="ph-row">'+a.map(function(x){return'<button class="ph-b'+(x[0]===cur?" on":"")+'" data-k="'+k+'" data-v="'+x[0]+'">'+x[1]+'</button>'}).join("")+'</div>'}
function textSheet(l){open('<label><input id="phTx" placeholder="စာရိုက်ပါ"><input type="color" id="phTc" value="'+(l?l.col:col)+'"></label><div class="ph-row"><button class="ph-b on" data-a="txok">'+(l?"Update":"Add text")+'</button></div>');$p("#phTx").value=l?l.txt:""}
function adjust(){if(!sel)return say("Select a layer first");var l=sel,did=false;
 var F=[["b","Brightness",0,200],["c","Contrast",0,200],["s","Saturation",0,200],["h","Hue",-180,180],["bl","Blur",0,40],["o","Opacity",0,100]];
 open(F.map(function(f){return'<label>'+f[1]+'<input type="range" data-f="'+f[0]+'" min="'+f[2]+'" max="'+f[3]+'" value="'+(f[0]==="o"?l.o*100:l.fx[f[0]])+'"></label>'}).join("")+'<label>Blend<select id="phBm">'+["source-over","multiply","screen","overlay","darken","lighten","soft-light","difference"].map(function(m){return'<option'+(m===l.bm?" selected":"")+'>'+m+'</option>'}).join("")+'</select></label><div class="ph-row"><button class="ph-b" data-a="flip">Flip</button></div>');
 sh.oninput=function(e){var f=e.target.dataset.f;if(!did){save();did=true;l=sel=L.find(function(a){return a.id===l.id})}if(f==="o")l.o=e.target.value/100;else if(f)l.fx[f]=+e.target.value;else if(e.target.id==="phBm")l.bm=e.target.value;draw()}}
var X={f:"png",s:"0",bg:"none",q:92,cc:"#0a84ff"};
function exSheet(){if(!L.length)return say("Add a photo first");var opaque=X.f==="jpeg"||X.f==="bmp";if(opaque&&X.bg==="none")X.bg="#ffffff";
 var k=+X.s?+X.s/Math.max(W,H):1,bg=[["#ffffff","White"],["#000000","Black"],["custom","Custom"]];if(!opaque)bg.unshift(["none","Transparent"]);
 open(chips("f",[["png","PNG"],["jpeg","JPG"],["webp","WebP"],["bmp","BMP"]],X.f)+chips("s",[["0","Original"],["1920","1080p"],["2560","2K"],["3840","4K"],["4096","4K DCI"]],X.s)+chips("bg",bg,X.bg)+'<label>Custom color<input type="color" id="phCc" value="'+X.cc+'"></label><label>Quality (JPG/WebP)<input type="range" id="phQ" min="40" max="100" value="'+X.q+'"></label><div class="ph-row">'+Math.round(W*k)+' × '+Math.round(H*k)+' px <button class="ph-b on" data-a="save">Save image</button></div>');
 sh.onchange=function(e){if(e.target.id==="phCc"){X.cc=e.target.value;X.bg="custom";exSheet()}if(e.target.id==="phQ")X.q=+e.target.value}}
function bmp(c){var w=c.width,h=c.height,d=c.getContext("2d").getImageData(0,0,w,h).data,row=(w*3+3)&~3,b=new Uint8Array(54+row*h),v=new DataView(b.buffer);
 b[0]=66;b[1]=77;v.setUint32(2,b.length,true);v.setUint32(10,54,true);v.setUint32(14,40,true);v.setInt32(18,w,true);v.setInt32(22,h,true);v.setUint16(26,1,true);v.setUint16(28,24,true);
 for(var y=0;y<h;y++)for(var x=0,p=54+(h-1-y)*row,i=y*w*4;x<w;x++,i+=4){b[p++]=d[i+2];b[p++]=d[i+1];b[p++]=d[i]}return new Blob([b],{type:"image/bmp"})}
function doExport(){var k=+X.s?+X.s/Math.max(W,H):1,c=mk(Math.round(W*k),Math.round(H*k)),x=c.getContext("2d"),t=mk(c.width,c.height),y=t.getContext("2d");
 y.scale(k,k);L.forEach(function(l){paint(y,l,k)});if(X.bg!=="none"){x.fillStyle=X.bg==="custom"?X.cc:X.bg;x.fillRect(0,0,c.width,c.height)}x.drawImage(t,0,0);say("Exporting…");
 function out(b){if(!b)return say("Export failed: try a smaller size");var ext=b.type.split("/")[1].replace("jpeg","jpg");deliver(b,"ApexPhoto_"+Date.now()+"."+ext)}
 if(X.f==="bmp")out(bmp(c));else c.toBlob(out,"image/"+X.f,X.q/100)}
function deliver(b,nm){var C=window.Capacitor;
 if(C&&C.isNativePlatform&&C.isNativePlatform()){var FS=C.Plugins.Filesystem,GS=C.Plugins.GallerySaver||C.registerPlugin("GallerySaver"),pos=0,uri,CH=3145728;
  var next=function(){if(pos>=b.size)return GS.save({uri:uri,name:nm,mime:b.type,folder:"Apex Pro"});var first=!pos,part=b.slice(pos,pos+=CH);
   return new Promise(function(res){var r=new FileReader();r.onload=function(){res(r.result.split(",")[1])};r.readAsDataURL(part)}).then(function(d){var o={path:nm,data:d,directory:"CACHE"};return first?FS.writeFile(o).then(function(a){uri=a.uri}):FS.appendFile(o)}).then(next)};
  next().then(function(){say("Saved · "+nm);FS.deleteFile({path:nm,directory:"CACHE"}).catch(function(){})}).catch(function(){say("Could not save the image")});return}
 var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=nm;a.click();setTimeout(function(){URL.revokeObjectURL(a.href)},4000);say("Saved "+nm)}
var I={photo:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 17l5-5 4 4 3-3 6 6"/>',move:'<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',brush:'<path d="M4 20c4 0 6-1 6-4a3 3 0 0 0-6 0zM10 14L20 4"/>',erase:'<path d="M8 20l-5-5L14 4l7 7-9 9zM8 10l7 7M12 20h9"/>',text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',shape:'<circle cx="9" cy="9" r="6"/><rect x="10" y="10" width="11" height="11" rx="2"/>',adj:'<path d="M4 7h16M4 17h16M9 4v6M15 14v6"/>',size:'<path d="M7 2v15h15M2 7h15v15"/>'};
var SYM={move:'pos',brush:'brush',text:'text',cut:'cut',adj:'adjust',size:'frame',fx:'star',pen:'edit'};
I.cut='<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8 8l12 10M8 16L20 6"/>';I.fx='<path d="M12 3l2 6 6 2-6 2-2 8-2-8-6-2 6-2z"/>';I.pen='<path d="M12 3l6 9-3 7H9l-3-7zM12 3v9M9 22h6"/>';
var ang={cut:105,fx:137,pen:169,photo:95,text:55,move:130,brush:170,erase:208,shape:245,adj:290,size:330};
fan.innerHTML=Object.keys(I).map(function(n){var a=ang[n]*Math.PI/180;return'<button class="it'+(n===tool?" on":"")+'" data-t="'+n+'" aria-label="'+n+'" style="transform:translate('+(R=/^(cut|fx|pen)$/.test(n)?25:14)*Math.cos(a)+'rem,'+-R*Math.sin(a)+'rem)">'+(SYM[n]?ic(SYM[n]):'<svg viewBox="0 0 24 24">'+I[n]+'</svg>')+'</button>'}).join("")+'<button class="ball" data-a="fan" aria-label="Tools">✦</button>';
function pick(t){close();if(tool==="cut")tool="move";if(t==="photo")return file.click();if(t==="text")return textSheet(sel&&sel.txt!=null?sel:null);if(t==="adj")return adjust();if(t==="fx")return fxSheet();if(t==="cut")return cutSheet();
 if(t==="shape")return open(chips("shape",[["rect","Rectangle"],["oval","Circle"],["tri","Triangle"]]));
 if(t==="size")return open(chips("size",[["2160x2160","1:1"],["2160x3840","9:16"],["3840x2160","16:9"],["2160x2700","4:5"],["4096x4096","4096²"]],W+"x"+H));
 tool=t;fan.querySelectorAll(".it").forEach(function(b){b.classList.toggle("on",b.dataset.t===t)});$p("#phBrush").style.display=t==="brush"||t==="erase"?"flex":"none";$p("#phPen").style.display=t==="pen"?"flex":"none";$p("#phCn").textContent=t[0].toUpperCase()+t.slice(1);props();draw()}
root.addEventListener("click",function(e){var b=e.target.closest("button"),row=e.target.closest(".ly");
 if(row){var l=L.find(function(a){return a.id===+row.dataset.id}),a=b&&b.dataset.a,i=L.indexOf(l);sel=l;
  if(a){save();l=sel=snapSel(l);i=L.indexOf(l);if(a==="eye")l.v=!l.v;if(a==="del"){L.splice(i,1);sel=null}if(a==="dup")add(l.c,l.n+" copy",Object.assign({},l,{id:++uid,fx:Object.assign({},l.fx),x:l.x+40,y:l.y+40}));
   var j=a==="up"?i+1:a==="down"?i-1:-1;if((a==="up"||a==="down")&&L[j]){L[i]=L[j];L[j]=l}}layers();return draw()}
 if(!b)return;var d=b.dataset,p=$p("#phLy");
 if(d.t)return pick(d.t);
 if(d.k){if(d.k==="fx")return effect(d.v);if(d.k==="shape"){var c=mk(800,800),x=c.getContext("2d");x.fillStyle=col;x.beginPath();if(d.v==="rect")x.rect(0,0,800,800);else if(d.v==="oval")x.arc(400,400,400,0,7);else{x.moveTo(400,0);x.lineTo(800,800);x.lineTo(0,800)}x.fill();save();add(c,"Shape");return close()}
  if(d.k==="size"){save();var s=d.v.split("x");L.forEach(function(l){l.x+=(s[0]-W)/2;l.y+=(s[1]-H)/2});W=+s[0];H=+s[1];close();return fit()}
  if(d.k[0]==="o"){O[d.k.slice(1)]=d.v==="1";opt();return setSheet()}
  X[d.k]=d.v;return exSheet()}
 var a=d.a;if(a==="back")history.back();if(a==="undo"&&U.length){Re.push(snap());load(U.pop())}if(a==="redo"&&Re.length){U.push(snap());load(Re.pop())}
 if(a==="fit")fit();if(a==="set")setSheet();if(a==="hide"){O.hide=!O.hide;opt()}if(a==="cmin"){$p("#phCtl").classList.toggle("min");b.textContent=b.textContent==="–"?"+":"–"}if(a==="export")exSheet();if(a==="close")close();if(a==="save")doExport();if(a==="fan")fan.classList.toggle("shut");
 if(a==="lmin"){p.className=p.className==="min"?"":"min";layers()}if(a==="lmax"){p.className=p.className==="max"?"":"max";layers()}
 if(a==="flip"&&sel){save();sel=snapSel(sel);sel.f*=-1;draw()}
 if(a==="txok"){var t=$p("#phTx").value.trim();if(!t)return;var tc=$p("#phTc").value;save();if(sel&&b.textContent==="Update"){sel=snapSel(sel);Object.assign(sel,{c:textCanvas(t,tc),txt:t,col:tc,n:t.slice(0,18)});layers();draw()}else add(textCanvas(t,tc),t.slice(0,18),{txt:t,col:tc,s:Math.min(1,W/1600)});close()}});
function snapSel(l){return L.find(function(a){return a.id===l.id})}
$p("#phBrush").oninput=function(e){if(e.target.type==="color")col=e.target.value;else bs=+e.target.value};
var P=new Map,st=null;
function pos(e){var v=view();return{x:e.clientX-v.r.left,y:e.clientY-v.r.top}}
function doc(p){var v=view();return{x:(p.x-v.x)/v.k,y:(p.y-v.y)/v.k}}
function local(l,p){var x=p.x-l.x,y=p.y-l.y,c=Math.cos(l.r),s=Math.sin(l.r);return{x:(x*c+y*s)/(l.s*l.f)+l.c.width/2,y:(y*c-x*s)/l.s+l.c.height/2}}
function hit(p){for(var i=L.length-1;i>=0;i--){var l=L[i],q=local(l,p);if(l.v&&q.x>=0&&q.y>=0&&q.x<=l.c.width&&q.y<=l.c.height&&l.c.getContext("2d").getImageData(Math.min(q.x,l.c.width-1),Math.min(q.y,l.c.height-1),1,1).data[3]>8)return l}return null}
function two(){var a=Array.from(P.values());return{x:(a[0].x+a[1].x)/2,y:(a[0].y+a[1].y)/2,d:Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y)||1,a:Math.atan2(a[1].y-a[0].y,a[1].x-a[0].x)}}
function stroke(a,b){var l=sel,x=l.c.getContext("2d"),p=local(l,a),q=local(l,b);x.save();x.globalCompositeOperation=tool==="erase"?"destination-out":"source-over";x.strokeStyle=col;x.lineWidth=bs/l.s;x.lineCap="round";x.beginPath();x.moveTo(p.x,p.y);x.lineTo(q.x+.01,q.y);x.stroke();x.restore();draw()}
cv.onpointerdown=function(e){cv.setPointerCapture(e.pointerId);P.set(e.pointerId,pos(e));
 if(P.size===2){st={two:two()};if(tool==="move"&&sel){save();sel=snapSel(sel)}return}if(P.size>2)return;
 var p=doc(pos(e));st={last:p,moved:false};
 if(tool==="cut"){if(sel){var q=local(sel,p);cut(q)}st=null;return}
 if(tool==="pen"){penDown(pos(e),p);return}
 if(tool==="move"){if(corner(pos(e))){own();st={size:true,d:Math.hypot(p.x-sel.x,p.y-sel.y)||1,from:mates().map(function(l){return{l:l,x:l.x,y:l.y,s:l.s}}),cx:sel.x,cy:sel.y};return}var h=hit(p);if(h!==sel){sel=h;layers();draw()}st.p0=p}
 else{if(tool==="brush"&&(!sel||!sel.paint)){save();add(mk(W,H),"Paint",{paint:true})}else if(sel&&!sel.vec){save();sel=snapSel(sel);var c=mk(sel.c.width,sel.c.height);c.getContext("2d").drawImage(sel.c,0,0);sel.c=c}else return say(sel?"Vector layer: use the Pen tool, or add an effect to rasterize":"Select a layer");st.moved=true;stroke(p,p)}};
cv.onpointermove=function(e){if(!P.has(e.pointerId)||!st)return;P.set(e.pointerId,pos(e));
 if(P.size>1){if(!st.two)return;var n=two(),o=st.two,z=n.d/o.d,k=view().k;st.two=n;
  if(tool==="move"&&sel){var da=n.a-o.a,cx=sel.x,cy=sel.y,co=Math.cos(da),si=Math.sin(da);mates().forEach(function(l){var x=(l.x-cx)*z,y=(l.y-cy)*z;l.s*=z;l.r+=da;l.x=cx+x*co-y*si+(n.x-o.x)/k;l.y=cy+x*si+y*co+(n.y-o.y)/k})}else{V.z=Math.max(.3,Math.min(8,V.z*z));V.x+=n.x-o.x;V.y+=n.y-o.y}return draw()}
 if(st.size){var q=doc(pos(e)),f=Math.max(.05,Math.hypot(q.x-st.cx,q.y-st.cy)/st.d);st.from.forEach(function(a){a.l.s=a.s*f;a.l.x=st.cx+(a.x-st.cx)*f;a.l.y=st.cy+(a.y-st.cy)*f});return draw()}
 if(!st.last)return;var p=doc(pos(e));
 if(tool==="pen")return penMove(p);
 if(tool!=="move"){if(sel&&st.moved)stroke(st.last,p)}else if(sel){if(!st.moved){own();st.moved=true;st.from=mates().map(function(l){return{l:l,x:l.x,y:l.y}})}place(p.x-st.p0.x,p.y-st.p0.y);draw()}st.last=p};
cv.onpointerup=cv.onpointercancel=function(e){P.delete(e.pointerId);if(!P.size){guide=[];draw();if(st&&(st.moved||st.size))props();if(st&&st.moved&&tool!=="move")layers();st=null}};
addEventListener("resize",draw);
addEventListener("popstate",function(){if(root.classList.contains("on")&&window.phLayers().indexOf("photo")<0){persist();close();root.classList.remove("on")}});

/* effects */
var FX=[["gray","B&W","grayscale(1)"],["sepia","Sepia","sepia(1)"],["vivid","Vivid","saturate(1.7) contrast(1.15)"],["warm","Warm","sepia(.35) saturate(1.4)"],["cool","Cool","hue-rotate(18deg) saturate(1.1) brightness(1.04)"],["fade","Fade","contrast(.8) brightness(1.12) saturate(.8)"],["inv","Invert","invert(1)"],["blur","Blur","blur(8px)"],["pix","Pixelate"],["vig","Vignette"],["noise","Grain"],["shadow","Shadow"],["glow","Glow"],["line","Outline"]],amt=100;
function need(){if(!sel)say("Select a layer first");return sel}
function fxSheet(){if(need())open('<div class="fxg">'+FX.map(function(f){return'<button class="fxc" data-k="fx" data-v="'+f[0]+'"><canvas width="160" height="120"></canvas><span>'+f[1]+'</span></button>'}).join("")+'</div><label>Strength<input type="range" id="phAmt" min="10" max="100" value="'+amt+'"></label><div class="ph-row"><button class="ph-b" data-a="reset">Reset layer</button></div>');sh.oninput=function(e){amt=+e.target.value;previews()};previews()}
function copy(c){var n=mk(c.width,c.height);n.getContext("2d").drawImage(c,0,0);return n}
function render(src,id){var w=src.width,h=src.height,n=mk(w,h),x=n.getContext("2d"),t=amt/100,f=FX.find(function(a){return a[0]===id});
 if(f[2]){x.drawImage(src,0,0);x.globalAlpha=t;x.globalCompositeOperation="source-atop";x.filter=f[2];x.drawImage(src,0,0)}
 else if(id==="pix"){var k=Math.max(4,Math.round(Math.max(w,h)/60*t)),m=mk(Math.ceil(w/k),Math.ceil(h/k));m.getContext("2d").drawImage(src,0,0,m.width,m.height);x.imageSmoothingEnabled=false;x.drawImage(m,0,0,w,h)}
 else if(id==="shadow"||id==="glow"){var u=Math.max(w,h)/40*t;x.shadowColor=id==="glow"?col:"rgba(0,0,0,.7)";x.shadowBlur=u;if(id==="shadow")x.shadowOffsetX=x.shadowOffsetY=u/2;x.drawImage(src,0,0)}
 else if(id==="line"){var r=Math.max(2,Math.max(w,h)/120*t);for(var a=0;a<16;a++)x.drawImage(src,Math.cos(a*Math.PI/8)*r,Math.sin(a*Math.PI/8)*r);x.globalCompositeOperation="source-in";x.fillStyle="#fff";x.fillRect(0,0,w,h);x.globalCompositeOperation="source-over";x.drawImage(src,0,0)}
 else{x.drawImage(src,0,0);x.globalCompositeOperation="source-atop";
  if(id==="vig"){var gr=x.createRadialGradient(w/2,h/2,Math.min(w,h)*.25,w/2,h/2,Math.hypot(w,h)/2);gr.addColorStop(0,"rgba(0,0,0,0)");gr.addColorStop(1,"rgba(0,0,0,"+t+")");x.fillStyle=gr}
  else{var m2=mk(256,256),y=m2.getContext("2d"),im=y.createImageData(256,256);for(var i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.random()*255;im.data[i+3]=90*t}y.putImageData(im,0,0);x.fillStyle=x.createPattern(m2,"repeat")}
  x.fillRect(0,0,w,h)}
 return n}
function effect(id){if(!need())return;save();var l=sel=snapSel(sel),src=l.c,n=render(src,id);l.orig=l.orig||src;l.c=n;delete l.vec;delete l.txt;layers();draw();previews()}
function previews(){if(!sel)return;var k=Math.min(1,220/Math.max(sel.c.width,sel.c.height)),s=mk(Math.max(1,Math.round(sel.c.width*k)),Math.max(1,Math.round(sel.c.height*k)));s.getContext("2d").drawImage(sel.c,0,0,s.width,s.height);
 sh.querySelectorAll(".fxc").forEach(function(b){var o=b.firstChild,x=o.getContext("2d"),r=render(s,b.dataset.v),m=Math.min(o.width/r.width,o.height/r.height);x.clearRect(0,0,o.width,o.height);x.drawImage(r,(o.width-r.width*m)/2,(o.height-r.height*m)/2,r.width*m,r.height*m)})}
/* background remove: colour flood fill, offline */
var tol=40;
function cutSheet(){if(!need())return;open('<div class="ph-row">နောက်ခံကို ထိပြီးဖျက်ပါ၊ သို့ Auto ကိုနှိပ်ပါ</div><label>Tolerance<input type="range" id="phTol" min="5" max="120" value="'+tol+'"></label><div class="ph-row"><button class="ph-b on" data-a="auto">Auto remove</button><button class="ph-b" data-a="reset">Reset layer</button></div>');sh.oninput=function(e){tol=+e.target.value};tool="cut";$p("#phBrush").style.display=$p("#phPen").style.display="none"}
function cut(at){var l=sel;if(!l)return;var w=l.c.width,h=l.c.height;if(at&&(at.x<0||at.y<0||at.x>=w||at.y>=h))return;
 save();l=sel=snapSel(l);var base_=at?l.c:l.orig||l.c,n=copy(base_),x=n.getContext("2d"),im=x.getImageData(0,0,w,h),d=im.data,N=w*h,seen=new Uint8Array(N),q=new Int32Array(N),len=0,T=tol*tol*3;
 var seeds=at?[(at.y|0)*w+(at.x|0)]:[0,w-1,N-w,N-1],cs=seeds.map(function(i){return[d[i*4],d[i*4+1],d[i*4+2]]});
 function push(i){if(seen[i])return;var p=i*4;if(d[p+3]&&!cs.some(function(c){var a=d[p]-c[0],b=d[p+1]-c[1],e=d[p+2]-c[2];return a*a+b*b+e*e<=T}))return;seen[i]=1;q[len++]=i}
 if(at)push(seeds[0]);else{for(var i=0;i<w;i++){push(i);push(N-w+i)}for(var j=0;j<h;j++){push(j*w);push(j*w+w-1)}}
 for(var k=0;k<len;k++){var v=q[k],c=v%w;if(c)push(v-1);if(c<w-1)push(v+1);if(v>=w)push(v-w);if(v<N-w)push(v+w)}
 for(var m=0;m<N;m++){if(seen[m])d[m*4+3]=0;else if(seen[m-1]||seen[m+1]||seen[m-w]||seen[m+w])d[m*4+3]*=.55}
 x.putImageData(im,0,0);l.orig=l.orig||l.c;l.c=n;delete l.vec;delete l.txt;layers();draw()}
/* vector pen */
var V2={fill:"#0a84ff",line:"#ffffff",w:12,f:true};
function vdraw(x,v){var a=v.pts;if(!a.length)return;x.beginPath();x.moveTo(a[0].x,a[0].y);var n=a.length+(v.closed?1:0);for(var i=1;i<n;i++){var p=a[i-1],r=a[i%a.length];x.bezierCurveTo(p.x+p.hx,p.y+p.hy,r.x-r.hx,r.y-r.hy,r.x,r.y)}
 if(v.closed)x.closePath();if(v.f){x.fillStyle=v.fill;x.fill()}if(v.w){x.strokeStyle=v.line;x.lineWidth=v.w;x.lineJoin=x.lineCap="round";x.stroke()}}
function setVec(l,v){l.vec=v;var c=mk(l.c.width,l.c.height);vdraw(c.getContext("2d"),v);l.c=c;draw()}
function screen(l,q){var x=(q.x-l.c.width/2)*l.s*l.f,y=(q.y-l.c.height/2)*l.s,c=Math.cos(l.r),s=Math.sin(l.r),v=view();return{x:v.x+(l.x+x*c-y*s)*v.k,y:v.y+(l.y+x*s+y*c)*v.k}}
function penDown(sp,p){save();if(sel&&sel.vec)sel=snapSel(sel);else{add(mk(W,H),"Vector",{vec:Object.assign({pts:[],closed:false},V2)})}
 var v=Object.assign({},sel.vec,{pts:sel.vec.pts.map(function(a){return Object.assign({},a)})}),i=v.pts.findIndex(function(a){var m=screen(sel,a);return Math.hypot(m.x-sp.x,m.y-sp.y)<22});
 if(i===0&&v.pts.length>2&&!v.closed){v.closed=true;st.i=i}else if(i>=0)st.i=i;else if(!v.closed){var q=local(sel,p);v.pts.push({x:q.x,y:q.y,hx:0,hy:0});st.i=v.pts.length-1;st.fresh=true}else return;setVec(sel,v)}
function penMove(p){if(st.i==null)return;var q=local(sel,p),a=sel.vec.pts[st.i];if(st.fresh){a.hx=q.x-a.x;a.hy=q.y-a.y}else{a.x=q.x;a.y=q.y}setVec(sel,sel.vec)}
var bar=document.createElement("div");bar.id="phPen";bar.className="ph-row";bar.innerHTML='<input type="color" data-v="fill" value="#0a84ff"><button class="ph-b on" data-a="vfill">Fill</button><input type="color" data-v="line" value="#ffffff"><input type="range" data-v="w" min="0" max="80" value="12"><button class="ph-b" data-a="vclose">Close</button><button class="ph-b" data-a="vnew">New</button>';$p("#phStage").insertBefore(bar,fan);
function restyle(){if(sel&&sel.vec)setVec(sel,Object.assign({},sel.vec,V2))}
bar.oninput=function(e){var k=e.target.dataset.v;V2[k]=k==="w"?+e.target.value:e.target.value;restyle()};
root.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;var a=b.dataset.a;
 if(b.dataset.k==="fx")return;
 if(a==="auto")cut();if(a==="reset"&&sel&&sel.orig){save();sel=snapSel(sel);sel.c=sel.orig;delete sel.orig;layers();draw()}
 if(a==="vfill"){V2.f=!V2.f;b.classList.toggle("on",V2.f);restyle()}
 if(a==="vclose"&&sel&&sel.vec){save();sel=snapSel(sel);setVec(sel,Object.assign({},sel.vec,{closed:!sel.vec.closed}))}
 if(a==="vnew"){sel=null;layers();draw()}
 if(a==="close"&&tool==="cut")pick("move")});
$p("#phProp").oninput=function(e){var k=e.target.dataset.p,v=+e.target.value;if(!sel||!k)return;sel[k]=k==="r"?v*Math.PI/180:v/100;draw()};
$p("#phProp").addEventListener("pointerdown",function(){if(sel)own()});
opt();
function fill(){root.querySelectorAll("input[type=range]").forEach(function(r){r.style.setProperty("--f",(r.value-r.min)/(r.max-r.min)*100+"%")})}
root.addEventListener("input",fill);new MutationObserver(fill).observe(root,{childList:true,subtree:true});
var pj=null,dirty=false;
function db(fn){var q=indexedDB.open("apexPhoto",1);q.onupgradeneeded=function(){q.result.createObjectStore("p")};q.onerror=function(){say("Could not open photo storage")};q.onsuccess=function(){var t=q.result.transaction("p","readwrite");fn(t.objectStore("p"));t.onabort=function(){say("Could not save the photo project")}}}
function persist(){if(!dirty||!pj||!L.length)return;var id=pj,k=Math.min(1,480/Math.max(W,H)),c=mk(Math.round(W*k),Math.round(H*k)),x=c.getContext("2d");x.fillStyle="#1b1e27";x.fillRect(0,0,c.width,c.height);x.scale(k,k);L.forEach(function(l){paint(x,l,k)});
 var data={W:W,H:H,L:L.map(function(l){var o=Object.assign({},l);o.c=l.c.toDataURL();if(l.orig)o.orig=l.orig.toDataURL();return o})},meta={snap:c.toDataURL("image/jpeg",.7),w:W,h:H};
 db(function(s){s.put(data,id).onsuccess=function(){window.ApexPhotoProj(id,meta)}})}
function img(u){return new Promise(function(ok,no){var i=new Image;i.onload=function(){var c=mk(i.width,i.height);c.getContext("2d").drawImage(i,0,0);ok(c)};i.onerror=no;i.src=u})}
document.addEventListener("visibilitychange",function(){if(document.hidden&&root.classList.contains("on"))persist()});
window.ApexPhoto=function(p){close();pj=p?p.id:"ph"+Date.now();dirty=false;W=H=2160;L=[];sel=null;U=[];Re=[];MK={};root.classList.add("on");pushLayer("photo");fit();layers();
 if(p)db(function(s){s.get(p.pid||p.id).onsuccess=function(e){var d=e.target.result;if(!d)return say("Project data not found");Promise.all(d.L.map(function(l){return Promise.all([img(l.c),l.orig?img(l.orig):null]).then(function(a){l.c=a[0];if(a[1])l.orig=a[1];return l})})).then(function(ls){if(pj!==p.id)return;W=d.W;H=d.H;L=ls;uid=Math.max.apply(0,[uid].concat(ls.map(function(l){return l.id})));sel=L[L.length-1]||null;fit();layers()}).catch(function(){say("Could not open the project")})}})};

/* ===== v49: mockup layout (top pills, right tool pill, layer dock, bottom tabs) ===== */
(function(){
function S_(d){return'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+d+'</svg>'}
var P_={move:I.move,lasso:'<path d="M12 4c5 0 9 2.500 9 6s-4 6-9 6-9-2.500-9-6 4-6 9-6zM7 15c-2 1-2 3 0 3s2 2 0 3"/>',crop:'<path d="M6 2v16h16M2 6h16v16"/>',heal:'<rect x="2" y="9" width="20" height="7" rx="3.500" transform="rotate(-40 12 12)"/><path d="M11 12h.01M13 11h.01"/>',brush:I.brush,clone:'<path d="M9 11V6a3 3 0 0 1 6 0v5M5 17v-3h14v3zM5 21h14"/>',erase:'<path d="M4 15l10-10 6 6-8 8H8zM9 10l6 6M8 20h12"/>',shape:'<rect x="4" y="4" width="16" height="16" rx="3"/>',text:'<path d="M5 6V4h14v2M12 4v16M9 20h6"/>',pen:I.pen,drop:'<path d="M14 4l6 6-3 1-7 8-4 1 1-4 8-7z"/>',
 layers:'<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',tools:'<path d="M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9M4 4l6 6"/>',adj:'<path d="M4 6h16M4 12h16M4 18h16M9 4v4M15 10v4M8 16v4"/>',mask:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="12" r="4"/>',filt:'<circle cx="12" cy="8" r="5"/><circle cx="8" cy="15" r="5"/><circle cx="16" cy="15" r="5"/>',fx:'<path d="M12 3l2 6 6 2-6 2-2 8-2-8-6-2 6-2z"/>'};
var drop=false,top_=$p(".ph-top"),stage=$p("#phStage"),ly=$p("#phLy");
function el(id,h){var d=document.createElement("div");d.id=id;d.innerHTML=h;return d}
function b(a,h,c){return'<button type="button" class="'+(c||"phpp")+'" data-u="'+a+'">'+h+'</button>'}
top_.innerHTML='<b id="phName">Untitled</b><div class="ptr"><button class="phpp ic" data-a="back" aria-label="Back">'+ic("back")+'</button>'+b("zoom","100%")+'<button class="phpp" data-a="undo">'+ic("undo")+'Undo</button><button class="phpp" data-a="redo">'+ic("redo")+'Redo</button>'+b("hist","History")+'<button class="phpp blue" data-a="export">Export</button></div>';
var bar=el("phBar",["move","lasso","crop","heal","brush","clone","erase","shape","text","pen","drop"].map(function(n){return b("t-"+n,S_(P_[n]),"tl"+(/lasso|crop|heal|clone/.test(n)?" soon":"")+(n==="move"?" on":""))}).join("")+'<label class="tl sw2c"><input type="color" value="'+col+'"></label>');
var badge=el("phBadge",""),dock=el("phDock",'<button type="button" class="hd" data-u="min" aria-label="Collapse"></button><div class="dh"><b>Layers <em id="phN"></em></b>'+b("add",S_('<path d="M12 5v14M5 12h14"/>'),"mi")+b("del",ic("trash"),"mi")+'</div><div class="pchips">'+b("img","+ Add Photo")+b("blend","Blend")+b("opa","Opacity")+b("mask","Mask")+b("lock","Lock")+'</div>');
var tabs=el("phTabs",[["layers","Layers"],["tools","Tools"],["adj","Adjust"],["mask","Masks"],["filt","Filters"],["trf","Transform"],["fx","FX"]].map(function(t){return b("n-"+t[0],S_(P_[t[0]==="trf"?"crop":t[0]])+'<span>'+t[1]+'</span>',"tb"+(t[0]==="layers"?" on":""))}).join(""));
stage.appendChild(bar);stage.appendChild(badge);dock.appendChild(ly);root.appendChild(dock);root.appendChild(tabs);
O.side=false;O.hide=false;root.classList.remove("side","notool");
function info(){var n={"source-over":"Normal"};badge.style.display=tool==="brush"||tool==="erase"?"block":"none";badge.textContent=(tool==="erase"?"Eraser: ":"Brush: ")+bs+"px";
 $p('[data-u=zoom]').textContent=Math.round(V.z*100)+"%";$p("#phN").textContent="("+L.length+")";
 var c=dock.querySelector(".pchips");c.querySelector('[data-u=blend]').textContent="Blend: "+(sel?n[sel.bm]||sel.bm:"Normal");c.querySelector('[data-u=opa]').textContent="Opacity: "+Math.round(sel?sel.o*100:100)+"%";c.querySelector('[data-u=lock]').textContent=sel&&sel.lk?"Unlock":"Lock"}
var ly0=layers;layers=function(){ly0();info()};var dr0=draw;draw=function(){dr0();info()};
function act(t){bar.querySelectorAll(".tl").forEach(function(x){x.classList.toggle("on",x.dataset.u==="t-"+t)})}
function need_(){if(!sel)say("Select a layer first");return sel}
root.addEventListener("click",function(e){var x=e.target.closest("[data-u]");if(!x)return;var u=x.dataset.u;
 if(u.slice(0,2)==="t-"){var t=u.slice(2);if(x.classList.contains("soon"))return say("Coming in part 2");drop=t==="drop";act(t);if(!drop){pick(t);if(t==="shape"||t==="text")act(tool)}else close();return info()}
 if(u.slice(0,2)==="n-"){var k=u.slice(2);tabs.querySelectorAll(".tb").forEach(function(q){q.classList.toggle("on",q===x)});close();root.classList.toggle("trf",k==="trf");
  if(k==="layers")dock.classList.remove("min");if(k==="tools")bar.classList.toggle("off");if(k==="adj")adjust();if(k==="mask")cutSheet();if(k==="filt"||k==="fx")fxSheet();if(k==="trf"){need_();props()}return draw()}
 if(u==="min"){dock.classList.toggle("min");return draw()}
 if(u==="zoom")return fit();
 if(u==="img")return file.click();
 if(u==="add"){save();add(mk(W,H),"Layer "+(L.length+1),{paint:true});return}
 if(u==="hist"){if(!U.length)return say("No history yet");return open('<div class="ph-row">'+U.map(function(s,i){return b("h-"+i,"Step "+(i+1),"ph-b")}).reverse().join("")+'</div>')}
 if(u.slice(0,2)==="h-"){var i=+u.slice(2);while(U.length>i){Re.push(snap());load(U.pop())}return close()}
 if(!need_())return;
 if(u==="del"){save();var s=snapSel(sel);L.splice(L.indexOf(s),1);sel=null;layers();draw()}
 if(u==="blend"||u==="opa")adjust();
 if(u==="mask")cutSheet();
 if(u==="lock"){own();sel.lk=!sel.lk;layers()}});
bar.querySelector("input").oninput=function(e){col=e.target.value};
$p("#phBrush").addEventListener("input",info);
cv.addEventListener("pointerdown",function(e){var q=pos(e);
 if(drop){e.stopImmediatePropagation();var d=cv.width/view().r.width,c=g.getImageData(q.x*d,q.y*d,1,1).data;col="#"+[0,1,2].map(function(i){return(c[i]+256).toString(16).slice(1)}).join("");bar.querySelector("input").value=col;$p("#phBrush input[type=color]").value=col;say("Color "+col);return}
 if(sel&&sel.lk&&/move|brush|erase|pen/.test(tool)){e.stopImmediatePropagation();say("Layer is locked")}},true);
var ap=window.ApexPhoto;window.ApexPhoto=function(p){ap(p);$p("#phName").textContent=(p&&p.name)||"Untitled";dock.classList.remove("min");info()};
info();
})();
})();
