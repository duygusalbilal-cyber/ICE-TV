(() => {
"use strict";

const video = document.getElementById("video");
if (!video) return;

const frequencies = [
    31,62,125,250,500,
    1000,2000,4000,8000,16000
];

const profiles = {
    "Dogal":[0,0,0,0,0,0,0,0,0,0],
    "Sinema":[5,4,2,0,-1,0,2,3,2,1],
    "Spor":[1,1,0,-1,1,3,4,3,1,0],
    "Muzik":[4,3,2,0,-1,0,2,3,4,3],
    "Diyalog":[-3,-2,-1,0,2,4,5,3,0,-1],
    "Bas":[6,5,4,2,0,0,0,0,0,0]
};

let ctx,source,preamp,compressor,output;
let filters = [];
let enabled = false;

const panel = document.createElement("section");

panel.style.cssText = `
background:#081827;
border:1px solid #23516b;
border-radius:14px;
padding:14px;
margin:10px 0;
color:#b9efff;
`;

const title = document.createElement("h3");
title.textContent = "V50 ULTRA SOUND ENGINE";
title.style.color = "#70eaff";

const status = document.createElement("div");
status.textContent = "Ses motoru kapali";

const toggle = document.createElement("button");
toggle.textContent = "ULTRA SOUND AC";

const preset = document.createElement("select");

Object.keys(profiles).forEach(name=>{
    preset.add(new Option(name,name));
});

const grid = document.createElement("div");

grid.style.cssText = `
display:flex;
gap:8px;
flex-wrap:wrap;
justify-content:center;
margin:15px 0;
`;

const sliders = [];

function update(){
    if(!ctx) return;

    const values = sliders.map(s=>Number(s.value));

    const headroom = Math.max(
        0,...values
    );

    preamp.gain.setTargetAtTime(
        enabled ? Math.pow(10,-headroom/20) : 1,
        ctx.currentTime,0.05
    );

    filters.forEach((f,i)=>{
        f.gain.setTargetAtTime(
            enabled ? values[i] : 0,
            ctx.currentTime,0.05
        );
    });

    compressor.threshold.setTargetAtTime(
        enabled ? -18 : 0,
        ctx.currentTime,0.05
    );

    compressor.ratio.setTargetAtTime(
        enabled ? 3 : 1,
        ctx.currentTime,0.05
    );
}

frequencies.forEach((hz,i)=>{
    const col = document.createElement("div");

    col.style.cssText = `
    display:flex;
    flex-direction:column;
    align-items:center;
    width:38px;
    gap:5px;
    `;

    const value = document.createElement("span");
    value.textContent = "0";

    const s = document.createElement("input");

    s.type = "range";
    s.min = "-12";
    s.max = "12";
    s.step = "1";
    s.value = "0";

    s.style.cssText = `
    writing-mode:vertical-lr;
    direction:rtl;
    height:110px;
    width:24px;
    accent-color:#29b6e8;
    `;

    const label = document.createElement("small");

    label.textContent =
        hz>=1000 ? hz/1000+"K" : hz;

    s.oninput = ()=>{
        value.textContent = s.value;
        update();
    };

    sliders.push(s);
    col.append(value,s,label);
    grid.append(col);
});

preset.onchange = ()=>{
    profiles[preset.value].forEach((v,i)=>{
        sliders[i].value = v;
        sliders[i].dispatchEvent(new Event("input"));
    });
};

toggle.onclick = async ()=>{
    try {
        if(!ctx){
            if(!video.currentSrc || video.readyState<2){
                status.textContent = "Once kanal acin";
                return;
            }

            if(!video.crossOrigin &&
               !video.currentSrc.startsWith("blob:") &&
               new URL(video.currentSrc,location.href).origin
                   !==location.origin){
                status.textContent =
                    "Harici yayin: CORS uyumlulugu gerekli";
                return;
            }

            ctx = new AudioContext();

            preamp = ctx.createGain();
            compressor = ctx.createDynamicsCompressor();
            output = ctx.createGain();

            compressor.attack.value = 0.01;
            compressor.release.value = 0.25;
            compressor.knee.value = 12;

            filters = frequencies.map(hz=>{
                const f = ctx.createBiquadFilter();
                f.type = "peaking";
                f.frequency.value = Math.min(
                    hz,ctx.sampleRate*0.45
                );
                f.Q.value = 1.4;
                f.gain.value = 0;
                return f;
            });

            source = ctx.createMediaElementSource(video);

            let previous = preamp;

            filters.forEach(f=>{
                previous.connect(f);
                previous = f;
            });

            previous.connect(compressor);
            compressor.connect(output);
            output.connect(ctx.destination);
            source.connect(preamp);
        }

        await ctx.resume();

        enabled = !enabled;
        update();

        toggle.textContent = enabled
            ? "ULTRA SOUND KAPAT"
            : "ULTRA SOUND AC";

        status.textContent = enabled
            ? "10 BAND EQ + DYNAMIC AUDIO AKTIF"
            : "NOTR SES MODU";

    }catch(e){
        status.textContent = "Ses motoru: "+e.message;
    }
};

panel.append(title,toggle,preset,grid,status);
panel.hidden = true;
panel.style.setProperty("display", "none", "important");
video.parentElement.append(panel);

})();