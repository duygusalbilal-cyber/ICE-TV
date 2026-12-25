(function(){

const v = document.getElementById("video");
const q = document.getElementById("quality");

if(!v || !q) return;

const panel = document.createElement("div");

panel.style.cssText = `
display:flex;
flex-wrap:wrap;
align-items:center;
gap:12px;
padding:14px;
margin:12px 0;
background:#0b1722;
border:1px solid #25475b;
border-radius:12px;
color:#67e8f9;
`;

panel.innerHTML = `
<strong>ICE 4K ENGINE</strong>
<span id="iceResolution">Yayin bekleniyor</span>
<button id="iceMax">MAX Kalite</button>
<select id="iceMode">
<option value="original">Orijinal</option>
<option value="cinema">Sinema</option>
<option value="vivid">Canli Renkler</option>
<option value="bright">Parlak Goruntu</option>
<option value="enhanced">Goruntu Iyilestirme</option>
</select>
<label>Keskinlik
<input id="iceSharp" type="range"
min="0" max="100" value="0">
</label>
`;

v.insertAdjacentElement("afterend",panel);

const sharpSVG = document.createElementNS(
"http://www.w3.org/2000/svg","svg");

sharpSVG.setAttribute("width","0");
sharpSVG.setAttribute("height","0");
sharpSVG.style.position="absolute";

sharpSVG.innerHTML = `
<defs>
<filter id="iceSharpen">
<feConvolveMatrix id="iceKernel"
order="3" kernelMatrix="0 0 0 0 1 0 0 0 0"
preserveAlpha="true"/>
</filter>
</defs>`;

document.body.appendChild(sharpSVG);

const resolution = document.getElementById("iceResolution");
const mode = document.getElementById("iceMode");
const sharp = document.getElementById("iceSharp");

function updateResolution(){

const w = v.videoWidth;
const h = v.videoHeight;

if(!w || !h){
resolution.textContent="Yayin bekleniyor";
return;
}

let label = "SD";

if(w>=3840 && h>=2160) label="4K UHD";
else if(h>=1440) label="QHD";
else if(h>=1080) label="FULL HD";
else if(h>=720) label="HD";

resolution.textContent =
label+" | "+w+" x "+h;

}

v.addEventListener("loadedmetadata",updateResolution);
v.addEventListener("resize",updateResolution);
v.addEventListener("emptied",updateResolution);

setInterval(updateResolution,1500);

document.getElementById("iceMax").onclick=()=>{

if(typeof hls!=="undefined" &&
hls && hls.levels.length){

let best=0;

hls.levels.forEach((l,i)=>{
const a=hls.levels[best];

if((l.height||0)>(a.height||0) ||
((l.height||0)===(a.height||0) &&
(l.bitrate||0)>(a.bitrate||0))){
best=i;
}
});

hls.currentLevel=best;
q.value=String(best);

}else{
resolution.textContent=
"Kaynak kalite secimi sunmuyor";
}

};

function enhance(){

const s=Number(sharp.value)/200;

document.getElementById("iceKernel")
.setAttribute("kernelMatrix",
`0 ${-s} 0 ${-s} ${1+4*s} ${-s} 0 ${-s} 0`);

const filters={
original:"none",
cinema:"contrast(1.08) saturate(1.08)",
vivid:"contrast(1.08) saturate(1.25)",
bright:"brightness(1.15) contrast(1.04)",
enhanced:"contrast(1.12) saturate(1.10)"
};

let f=filters[mode.value]||"none";

if(s>0){
f=(f==="none"?"":f+" ")+"url(#iceSharpen)";
}

v.style.filter=f;
}

mode.onchange=enhance;
sharp.oninput=enhance;

})();