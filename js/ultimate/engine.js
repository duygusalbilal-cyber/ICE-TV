(() => {
"use strict";

const video = document.getElementById("video");
if (!video) return;

const key = "ice.v50.channel.memory";
let memory = {};

try {
    memory = JSON.parse(localStorage.getItem(key) || "{}");
} catch {}

const panel = document.createElement("section");

panel.style.cssText = `
background:#081827;
border:1px solid #23516b;
border-radius:14px;
padding:14px;
margin:10px 0;
color:#b9efff;
display:flex;
flex-direction:column;
gap:10px;
`;

const title = document.createElement("strong");
title.textContent = "ICE-TV V50 ULTIMATE ENGINE";
title.style.color = "#70eaff";

const controls = document.createElement("div");
controls.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";

const info = document.createElement("div");
info.style.cssText = "font-size:12px;line-height:1.7";

const notice = document.createElement("div");
notice.style.fontSize = "12px";

function button(text,fn){
    const b = document.createElement("button");
    b.textContent = text;
    b.style.cssText = `
    background:#102536;
    color:#70eaff;
    border:1px solid #28617b;
    padding:9px;
    border-radius:8px;
    cursor:pointer`;
    b.onclick = fn;
    controls.append(b);
    return b;
}

function channel(){
    return document.getElementById("channelName")
        ?.textContent.trim() || "";
}

function save(){
    const name = channel();
    if (!name) return;

    memory[name] = {
        volume:video.volume,
        muted:video.muted
    };

    try {
        localStorage.setItem(key,JSON.stringify(memory));
        notice.textContent = name + ": ses ayarlari kaydedildi";
    } catch {
        notice.textContent = "Hafiza kullanilamiyor";
    }
}

function restore(){
    const s = memory[channel()];
    if (!s) return;

    video.volume = Math.min(1,Math.max(0,s.volume));
    video.muted = Boolean(s.muted);
}

button("Kanal Hafizasi",save);

button("PiP",async()=>{
    try {
        if(document.pictureInPictureElement){
            await document.exitPictureInPicture();
        }else{
            await video.requestPictureInPicture();
        }
    }catch(e){
        notice.textContent = "PiP: " + e.message;
    }
});

button("Tam Ekran",()=>{
    document.getElementById("fullscreen")?.click();
});

button("Ses +/-",()=>{
    video.muted = !video.muted;
});

let gpu = "Kontrol ediliyor";

async function detect(){
    try{
        const adapter = await navigator.gpu?.requestAdapter({
            powerPreference:"high-performance"
        });

        gpu = adapter
            ? "WebGPU destekleniyor"
            : "WebGPU kullanılamıyor - normal video oynatımı";
    }catch{
        gpu = "WebGPU kullanılamıyor - normal video oynatımı";
    }
}

detect();

let lastTotal = 0;
let lastDrop = 0;
let lastTime = performance.now();

setInterval(()=>{
    const q = video.getVideoPlaybackQuality?.();
    const now = performance.now();
    const elapsed = (now-lastTime)/1000;

    let fps = 0;
    let ratio = 0;

    if(q){
        const total = Math.max(0,q.totalVideoFrames-lastTotal);
        const drop = Math.max(0,q.droppedVideoFrames-lastDrop);

        fps = Math.round((total-drop)/elapsed);
        fps = Math.max(0,fps);
        ratio = total ? 100*drop/total : 0;

        lastTotal = q.totalVideoFrames;
        lastDrop = q.droppedVideoFrames;
    }

    lastTime = now;

    info.textContent =
        gpu +
        " | Kaynak: " +
        video.videoWidth + "x" + video.videoHeight +
        " | Video FPS: " + fps +
        " | Kare kaybi: %" + ratio.toFixed(1);

},1000);

video.addEventListener("loadedmetadata",restore);

document.addEventListener("keydown",e=>{
    const player = document.getElementById("player");

    if(!player || player.hidden) return;
    if(e.ctrlKey || e.altKey || e.metaKey) return;

    if(["INPUT","SELECT","TEXTAREA","BUTTON"]
        .includes(e.target.tagName)) return;

    if(e.target.isContentEditable) return;

    if(e.key==="ArrowUp"){
        e.preventDefault();
        video.volume=Math.min(1,video.volume+0.05);
    }

    if(e.key==="ArrowDown"){
        e.preventDefault();
        video.volume=Math.max(0,video.volume-0.05);
    }

    if(e.key==="PageUp"){
        e.preventDefault();
        document.getElementById("next")?.click();
    }

    if(e.key==="PageDown"){
        e.preventDefault();
        document.getElementById("previous")?.click();
    }

    if(e.key.toLowerCase()==="m"){
        video.muted=!video.muted;
    }
});

panel.append(title,controls,info,notice);
panel.hidden = true;
panel.style.setProperty("display", "none", "important");
video.parentElement.append(panel);

})();