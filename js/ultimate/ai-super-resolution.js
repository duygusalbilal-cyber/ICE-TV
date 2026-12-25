(() => {
"use strict";

const video=document.getElementById("video");
if(!video)return;

const panel=document.createElement("section");

panel.style.cssText=`
background:#081827;
border:1px solid #23516b;
border-radius:14px;
padding:15px;
margin:10px 0;
color:#70eaff;
`;

const title=document.createElement("h3");
title.textContent="V50 AI SUPER RESOLUTION";

const button=document.createElement("button");
button.textContent="AI SUPER RESOLUTION TEST";

button.style.cssText=`
background:#102536;
color:#70eaff;
border:1px solid #28617b;
border-radius:8px;
padding:12px;
cursor:pointer;
`;

const status=document.createElement("p");
status.textContent="ESPCN 3X | ONNX | WebGPU";

const grid=document.createElement("div");

grid.style.cssText=`
display:grid;
grid-template-columns:repeat(2,minmax(0,1fr));
gap:12px;
`;

const original=document.createElement("canvas");
const enhanced=document.createElement("canvas");

original.width=224;
original.height=224;

enhanced.width=672;
enhanced.height=672;

function card(label,canvas){
    const box=document.createElement("div");
    const text=document.createElement("p");

    text.textContent=label;

    canvas.style.cssText=`
    width:100%;
    height:auto;
    background:#000;
    border-radius:8px;
    `;

    box.append(text,canvas);

    return box;
}

grid.append(
    card("ORIGINAL 224 x 224",original),
    card("AI ESPCN 672 x 672",enhanced)
);

panel.append(title,button,status,grid);
// Panel yalnızca kullanıcı AI düğmesine basınca yüklenir; bu yüzden görünür kalır
video.parentElement.append(panel);

const ctx=original.getContext("2d",{
    willReadFrequently:true
});

const out=enhanced.getContext("2d",{
    willReadFrequently:true
});

let session=null;
let ort=null;
let running=false;

async function initialize(){

    if(session)return;

    status.textContent="ONNX Runtime yukleniyor...";

    ort=await import(
        new URL("vendor/onnxruntime/1.22.0/ort.webgpu.min.mjs", document.baseURI).href
    );

    ort.env.wasm.wasmPaths=
        new URL("vendor/onnxruntime/1.22.0/", document.baseURI).href;

    status.textContent="ESPCN modeli GPU icin hazirlaniyor...";

    session=await ort.InferenceSession.create(
        "models/super-resolution/super-resolution-10.onnx",
        {
            executionProviders:["webgpu"],
            graphOptimizationLevel:"all"
        }
    );
}

function clamp(x){
    return Math.max(0,Math.min(255,x));
}

async function test(){

    if(running)return;

    running=true;
    button.disabled=true;

    let tensor;
    let result;

    try{

        if(video.readyState<2){
            throw new Error("Once bir kanal ac.");
        }

        if(!navigator.gpu){
            throw new Error("WebGPU desteklenmiyor.");
        }

        await initialize();

        const size=Math.min(
            video.videoWidth,
            video.videoHeight
        );

        ctx.drawImage(
            video,
            (video.videoWidth-size)/2,
            (video.videoHeight-size)/2,
            size,size,
            0,0,224,224
        );

        const pixels=ctx.getImageData(
            0,0,224,224
        ).data;

        const input=new Float32Array(224*224);

        for(let i=0,j=0;i<pixels.length;i+=4,j++){

            const r=pixels[i];
            const g=pixels[i+1];
            const b=pixels[i+2];

            input[j]=(
                0.299*r+
                0.587*g+
                0.114*b
            )/255;
        }

        tensor=new ort.Tensor(
            "float32",
            input,
            [1,1,224,224]
        );

        const feeds={};

        feeds[session.inputNames[0]]=tensor;

        status.textContent="AI inference calisiyor...";

        const start=performance.now();

        result=await session.run(feeds);

        const output=result[
            session.outputNames[0]
        ];

        const data=await output.getData();

        const elapsed=performance.now()-start;

        if(data.length!==672*672){
            throw new Error(
                "Beklenmeyen AI cikis boyutu: "+
                output.dims.join("x")
            );
        }

        out.imageSmoothingEnabled=true;
        out.imageSmoothingQuality="high";

        out.drawImage(
            original,0,0,672,672
        );

        const image=out.getImageData(
            0,0,672,672
        );

        for(let i=0,j=0;i<image.data.length;i+=4,j++){

            if(!Number.isFinite(data[j])){
                throw new Error("Gecersiz AI sonucu");
            }

            const r=image.data[i];
            const g=image.data[i+1];
            const b=image.data[i+2];

            const oldY=
                0.299*r+
                0.587*g+
                0.114*b;

            const newY=clamp(data[j]*255);

            const delta=newY-oldY;

            image.data[i]=clamp(r+delta);
            image.data[i+1]=clamp(g+delta);
            image.data[i+2]=clamp(b+delta);
            image.data[i+3]=255;
        }

        out.putImageData(image,0,0);

        status.style.color="#62ef9c";

        status.textContent=
            "AI INFERENCE: PASS | "+
            "ESPCN 3X | "+
            "224x224 -> 672x672 | "+
            elapsed.toFixed(2)+" ms | "+
            "WebGPU requested";

    }catch(e){

        status.style.color="#ffc66d";

        status.textContent=
            "AI FALLBACK | "+e.message+
            " | V50 goruntu motoru korunuyor";

        console.error("ICE AI:",e);

    }finally{

        if(tensor)tensor.dispose();

        if(result){
            Object.values(result).forEach(
                t=>t.dispose()
            );
        }

        running=false;
        button.disabled=false;
    }
}

button.onclick=test;

const turbo=document.createElement("button");

turbo.textContent="AI TURBO BENCHMARK";
turbo.style.cssText=button.style.cssText;
turbo.style.marginLeft="10px";

button.after(turbo);

turbo.onclick=async()=>{

    if(running)return;

    turbo.disabled=true;

    const times=[];

    try{

        for(let i=0;i<12;i++){

            const start=performance.now();

            await test();

            const elapsed=performance.now()-start;

            if(!status.textContent.startsWith("AI INFERENCE: PASS")){
                throw new Error(status.textContent);
            }

            if(i>=2)times.push(elapsed);

            button.disabled=true;

            turbo.textContent=
                "AI TURBO "+(i+1)+"/12";

            await new Promise(
                resolve=>setTimeout(resolve,50)
            );
        }

        const avg=times.reduce(
            (a,b)=>a+b,0
        )/times.length;

        const min=Math.min(...times);
        const max=Math.max(...times);
        const fps=1000/avg;

        status.style.color="#62ef9c";

        status.textContent=
            "AI TURBO: PASS | "+
            "AVG: "+avg.toFixed(2)+" ms | "+
            "MIN: "+min.toFixed(2)+" ms | "+
            "MAX: "+max.toFixed(2)+" ms | "+
            "AI CAPACITY: "+fps.toFixed(2)+" FPS";

    }catch(e){

        status.style.color="#ffc66d";
        status.textContent="AI TURBO: "+e.message;

    }finally{

        turbo.disabled=false;
        button.disabled=false;
        turbo.textContent="AI TURBO BENCHMARK";
    }
};


const live=document.createElement("button");
live.textContent="AI TURBO LIVE: OFF";
live.style.cssText=button.style.cssText;
live.style.marginLeft="10px";
turbo.after(live);

let liveActive=false;
let liveBusy=false;

live.onclick=async()=>{

    if(liveActive){
        liveActive=false;
        live.textContent="AI LIVE: STOPPING";
        return;
    }

    if(liveBusy || running || turbo.disabled)return;

    if(video.readyState<2 || video.paused){
        status.textContent="Once bir kanal ac.";
        return;
    }

    liveActive=true;
    liveBusy=true;
    turbo.disabled=true;
    button.disabled=true;

    live.textContent="AI TURBO LIVE: ON";
    live.style.color="#62ef9c";

    let frames=0;
    let lastTime=-1;
    let started=performance.now();

    try{

        while(liveActive){

            if(video.paused ||
               video.ended ||
               video.readyState<2 ||
               document.hidden){
                break;
            }

            if(video.currentTime===lastTime){
                await new Promise(r=>setTimeout(r,10));
                continue;
            }

            lastTime=video.currentTime;

            const start=performance.now();

            await test();

            button.disabled=true;

            if(!status.textContent.startsWith("AI INFERENCE: PASS")){
                throw new Error(status.textContent);
            }

            frames++;

            const elapsed=performance.now()-start;
            const fps=frames*1000/(performance.now()-started);

            status.textContent=
                "AI LIVE | ESPCN 3X | "+
                "FRAME: "+frames+
                " | AI FPS: "+fps.toFixed(1)+
                " | PROCESS: "+elapsed.toFixed(1)+" ms";

            await new Promise(
                r=>setTimeout(r,Math.max(8,40-elapsed))
            );
        }

        status.textContent="AI LIVE STOPPED | Ana yayin korunuyor";

    }catch(e){

        status.textContent="AI LIVE FALLBACK | "+e.message;
        status.style.color="#ffc66d";

    }finally{

        liveActive=false;
        liveBusy=false;

        button.disabled=false;
        turbo.disabled=false;

        live.textContent="AI TURBO LIVE: OFF";
        live.style.color="#70eaff";
    }
};


window.ICEHybridAI = Object.freeze({

    version: "51.0",

    async infer(input) {

        if(running || liveBusy || turbo.disabled)
            return null;

        if(!(input instanceof Float32Array) ||
           input.length !== 224*224)
            throw new Error("AI input size");

        running = true;

        let tensor = null;
        let result = null;

        try {

            await initialize();

            tensor = new ort.Tensor(
                "float32",
                input,
                [1,1,224,224]
            );

            const start = performance.now();

            result = await session.run({
                [session.inputNames[0]]: tensor
            });

            const output = result[
                session.outputNames[0]
            ];

            const data = await output.getData();

            if(data.length !== 672*672)
                throw new Error("AI output size");

            if(!data.every(Number.isFinite))
                throw new Error("AI invalid output");

            return {
                data: new Float32Array(data),
                width: 672,
                height: 672,
                ms: performance.now()-start
            };

        } finally {

            if(tensor) tensor.dispose();

            if(result){
                Object.values(result).forEach(
                    t => t.dispose()
                );
            }

            running = false;
        }
    },

    available() {
        return !!navigator.gpu &&
               !running &&
               !liveBusy &&
               !turbo.disabled;
    }

});

video.addEventListener("emptied",()=>{
    liveActive=false;
});

video.addEventListener("pause",()=>{
    liveActive=false;
});
})();