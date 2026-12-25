const $=id=>document.getElementById(id);
const cats=["Tümü","Ulusal","Spor","Sinema","Dizi","Haber",
"Belgesel","Çocuk","Müzik","Dini","Ekonomi","Yerel","Eğitim",
"Kültür Sanat","Magazin","Eğlence","Nostalji","Tarım",
"Alışveriş","Yemek","Yaşam"];

let channels=[],category="Tümü",page="home";
let selected=null,streamIndex=0,hls=null,timer=null,attempt=0;
let favorites=[];
try{favorites=JSON.parse(localStorage.getItem("ice.favorites")||"[]")}catch(e){}

const video=$("video");
video.crossOrigin = "anonymous";

function button(text,fn){
 const b=document.createElement("button");
 b.textContent=text;b.onclick=fn;return b;
}

function safeURL(s){
 try{const u=new URL(s);return u.protocol==="https:"?u.href:""}
 catch(e){return ""}
}

function render(){
 $("categories").replaceChildren();
  const available = new Set(channels.map(c=>c.Category));
 const visibleCats = ["Tümü", ...cats.filter(c=>
 c!=="Tümü" && available.has(c)),
 ...[...available].filter(c=>!cats.includes(c))];
 if(!visibleCats.includes(category))category="Tümü";
 visibleCats.forEach(c=>{
 const b=button(c,()=>{category=c;page="live";render()});
 if(c===category)b.className="active";
 $("categories").append(b);
 });

 $("hero").hidden=page!=="home";
 $("settings").hidden=page!=="settings";
 $("categories").hidden=page==="settings";
 $("catalog").replaceChildren();
 if(page==="settings")return;

 const q=$("search").value.toLocaleLowerCase("tr");
 const list=channels.filter(c=>
 (page!=="favorites"||favorites.includes(c.Id))&&
 (category==="Tümü"||c.Category===category)&&
 c.Name.toLocaleLowerCase("tr").includes(q));

 if(!list.length){
 const p=document.createElement("p");
 p.textContent="Kanal bulunamadı. Ayarlar bölümünden M3U veya JSON listesi ekleyin.";
 $("catalog").append(p);return;
 }

  const order=["Ulusal","Sinema","Dizi","Spor",
 "Belgesel","Çocuk","Müzik","Eğlence",
 "Nostalji","Magazin","Kültür Sanat",
 "Yaşam","Yemek","Eğitim","Haber",
 "Ekonomi","Yerel","Dini","Tarım",
 "Alışveriş","İnceleme"];
 const rank=c=>order.includes(c)?order.indexOf(c):999;
 const groups=[...new Set(list.map(c=>c.Category))]
 .sort((a,b)=>rank(a)-rank(b));

 groups.forEach(g=>{
 const row=document.createElement("section");
 row.className="channel-row";
 const title=document.createElement("div");
 title.className="row-title";
 const h=document.createElement("h2");h.textContent=g;
 title.append(h,button("Tümünü gör",()=>{category=g;page="live";render()}));
 const cards=document.createElement("div");cards.className="cards";

 list.filter(c=>c.Category===g).forEach(c=>{
 const b=document.createElement("button");b.className="channel";
 const img=document.createElement("img");
 img.loading="lazy";img.alt="";
 img.src=safeURL(c.Logo)||"icon.png";
 img.onerror=()=>{img.onerror=null;img.src="icon.png"};
 const name=document.createElement("strong");name.textContent=c.Name;
 const tag=document.createElement("small");
 tag.textContent=favorites.includes(c.Id)?"♥ Favori":"● CANLI TV";
 b.append(img,name,tag);b.onclick=()=>play(c,0);
 cards.append(b);
 });
 row.append(title,cards);$("catalog").append(row);
 });
}

function stop(){
 attempt++;clearTimeout(timer);
 video.onplaying=null;video.onerror=null;
 if(hls){hls.destroy();hls=null}
 video.pause();video.removeAttribute("src");video.load();
}

function play(c,i,noCors=false){
 stop();
 // GPU/AI efektleri CORS ister; sunucu CORS vermiyorsa yayın bu öznitelik olmadan yeniden denenir
 if(noCors)video.removeAttribute("crossorigin");else video.crossOrigin="anonymous";
 selected=c;streamIndex=i;
 const token=attempt;
 $("player").hidden=false;
 $("channelName").textContent=c.Name;
 $("quality").replaceChildren(new Option("Otomatik","-1"));
 $("favorite").textContent=favorites.includes(c.Id)?"♥ Favori":"♡ Favori";

 const url=c.Streams[i]?.Url;
 if(!url){$("status").textContent="Uygun alternatif yayın bulunamadı.";return}

 $("status").textContent="Yayın açılıyor...";

 // Apple cihazlarda yerleşik HLS, diğer tarayıcılarda hls.js kullanılır (kalite seçimi için gerekli)
 const native=!!video.canPlayType("application/vnd.apple.mpegurl")&&
 (/Apple/.test(navigator.vendor)||!(window.Hls&&Hls.isSupported()));

 const next=()=>{
 if(token!==attempt)return;
 play(c,i+1);
 };
 const fail=()=>{
 if(token!==attempt)return;
 if(native&&!noCors)play(c,i,true);else next();
 };

 video.onplaying=()=>{
 clearTimeout(timer);$("status").textContent="● Yayın oynatılıyor";
 };
 video.onerror=fail;
 timer=setTimeout(next,12000);

 const start=()=>video.play().catch((err)=>{ if(token!==attempt)return; if(err.name!=="NotAllowedError"){fail();return;}
 clearTimeout(timer);
 $("status").textContent="Oynatmak için video üzerindeki oynat düğmesine basın.";
 });

 if(native){
 video.src=url;start();
 }else if(window.Hls&&Hls.isSupported()){
 hls=new Hls();
 hls.loadSource(url);hls.attachMedia(video);
 hls.on(Hls.Events.MANIFEST_PARSED,()=>{
 hls.levels.forEach((l,n)=>{
 $("quality").append(new Option((l.height||"?")+"p",n));
 });
 start();
 });
 hls.on(Hls.Events.ERROR,(_,d)=>{if(d.fatal)fail()});
 }else{
 stop();$("status").textContent="Tarayıcı HLS desteklemiyor.";
 }
}

function importData(data){
 const map=new Map();
 for(const c of data){
 const id=String(c.Id||c.Name||"");
 if(!id||!c.Name)continue;
 const streams=(c.Streams||[]).map(s=>safeURL(s.Url)).filter(Boolean);
 if(!streams.length)continue;
 if(!map.has(id))map.set(id,{
 Id:id,Name:String(c.Name),Category:String(c.Category||"İnceleme"),
 Logo:c.Logo||"",Streams:[]
 });
 const item=map.get(id);
 for(const u of streams){
 if(!item.Streams.some(s=>s.Url===u))item.Streams.push({Url:u});
 }
 }
 channels=[...map.values()].sort((a,b)=>
        Number(b.Category==="Ulusal")-
        Number(a.Category==="Ulusal"));
 page="home";category="Tümü";render();
}

function parseM3U(text){
 const data=[];let meta="";
 for(const raw of text.split(/\r?\n/)){
 const line=raw.trim();
 if(line.startsWith("#EXTINF")){meta=line;continue}
 if(!meta||!safeURL(line))continue;
 const name=meta.slice(meta.lastIndexOf(",")+1).trim();
 const attr=k=>(meta.match(new RegExp(k+'="([^"]*)"'))||[])[1]||"";
 data.push({
 Id:attr("tvg-id")||name,Name:name,
 Category:attr("group-title")||"İnceleme",
 Logo:attr("tvg-logo"),Streams:[{Url:line}]
 });
 meta="";
 }
 return data;
}

document.querySelectorAll("[data-page]").forEach(b=>{
 b.onclick=()=>{page=b.dataset.page;category="Tümü";render()};
});
$("search").oninput=render;
$("watch").onclick=()=>channels.length?play(channels[0],0):$("import").click();
$("import").onclick=()=>{page="settings";render();$("file").click()};
$("file").onchange=async e=>{
 try{
 const f=e.target.files[0];if(!f)return;
 const text=(await f.text()).replace(/^\uFEFF/,"");
 importData(f.name.endsWith(".json")?JSON.parse(text):parseM3U(text));
 }catch(e){$("message").textContent="Dosya okunamadı: "+e.message}
};
$("load").onclick=async()=>{
 try{
 const url=safeURL($("source").value);
 if(!url)throw Error("HTTPS adresi gerekli.");
 const r=await fetch(url);if(!r.ok)throw Error("HTTP "+r.status);
 importData(parseM3U(await r.text()));
 }catch(e){$("message").textContent="Liste alınamadı: "+e.message}
};
$("close").onclick=()=>{stop();$("player").hidden=true;render()};
$("alternative").onclick=()=>selected&&play(selected,(streamIndex+1)%Math.max(1,selected.Streams.length));
$("quality").onchange=e=>{if(hls)hls.currentLevel=Number(e.target.value)};
$("fullscreen").onclick=()=>{
 // iPhone'da requestFullscreen yok, webkitEnterFullscreen var
 if(video.requestFullscreen)video.requestFullscreen().catch(()=>{});
 else if(video.webkitEnterFullscreen){try{video.webkitEnterFullscreen()}catch(e){}}
};
$("favorite").onclick=()=>{
 if(!selected)return;
 const id=selected.Id;
 favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[...favorites,id];
 localStorage.setItem("ice.favorites",JSON.stringify(favorites));
 $("favorite").textContent=favorites.includes(id)?"♥ Favori":"♡ Favori";
};
function move(n){
 if(!selected||!channels.length)return;
 const i=channels.indexOf(selected);
 play(channels[(i+n+channels.length)%channels.length],0);
}
$("previous").onclick=()=>move(-1);
$("next").onclick=()=>move(1);
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&!$("player").hidden)$("close").click();
});
render();
setTimeout(()=>$("splash").hidden=true,1800);
fetch("data/channels.json",{cache:"no-store"})
 .then(r=>r.ok?r.json():[])
 .then(importData).catch(()=>{});