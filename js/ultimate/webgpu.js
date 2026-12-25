(() => {
"use strict";

const video = document.getElementById("video");
if (!video) return;

const panel = document.createElement("section");

panel.style.cssText = `
background:#081827;
border:1px solid #23516b;
border-radius:14px;
padding:15px;
margin:10px 0;
color:#70eaff;
`;

const title = document.createElement("h3");
title.textContent = "V50 WEBGPU COMPUTE ENGINE";

const status = document.createElement("div");
status.textContent = "GPU testi bekleniyor";

const button = document.createElement("button");
button.textContent = "RTX WEBGPU TEST";

button.style.cssText = `
background:#102536;
color:#70eaff;
border:1px solid #28617b;
padding:10px;
border-radius:8px;
cursor:pointer;
`;

let running = false;

async function test(){
    if(running)return;

    running=true;
    button.disabled=true;

    let device;
    const buffers=[];

    try{
        if(!navigator.gpu){
            throw new Error("WebGPU desteklenmiyor");
        }

        status.textContent="GPU baglantisi kuruluyor";

        const adapter=await navigator.gpu.requestAdapter({
            powerPreference:"high-performance"
        });

        if(!adapter){
            throw new Error("GPU adapter bulunamadi");
        }

        device=await adapter.requestDevice();

        const count=1024*1024;
        const bytes=count*4;

        const input=new Float32Array(count);

        for(let i=0;i<count;i++){
            input[i]=(i%1024)/1024;
        }

        const source=device.createBuffer({
            size:bytes,
            usage:GPUBufferUsage.STORAGE |
                  GPUBufferUsage.COPY_DST
        });

        buffers.push(source);

        const result=device.createBuffer({
            size:bytes,
            usage:GPUBufferUsage.STORAGE |
                  GPUBufferUsage.COPY_SRC
        });

        buffers.push(result);

        const readback=device.createBuffer({
            size:bytes,
            usage:GPUBufferUsage.COPY_DST |
                  GPUBufferUsage.MAP_READ
        });

        buffers.push(readback);

        device.queue.writeBuffer(source,0,input);

        const shader=device.createShaderModule({
            code:`
@group(0) @binding(0)
var<storage,read> src:array<f32>;

@group(0) @binding(1)
var<storage,read_write> dst:array<f32>;

@compute @workgroup_size(256)
fn main(@builtin(global_invocation_id) id:vec3<u32>){
    let i=id.x;

    if(i>=arrayLength(&src)){
        return;
    }

    let x=src[i];

    dst[i]=clamp(
        x+(x-x*x)*0.15,
        0.0,
        1.0
    );
}
`
        });

        const compilation=await shader.getCompilationInfo();

        const errors=compilation.messages.filter(
            m=>m.type==="error"
        );

        if(errors.length){
            throw new Error(
                errors.map(e=>e.message).join(" | ")
            );
        }

        const pipeline=await device.createComputePipelineAsync({
            layout:"auto",
            compute:{
                module:shader,
                entryPoint:"main"
            }
        });

        const bind=device.createBindGroup({
            layout:pipeline.getBindGroupLayout(0),
            entries:[
                {
                    binding:0,
                    resource:{buffer:source}
                },
                {
                    binding:1,
                    resource:{buffer:result}
                }
            ]
        });

        const start=performance.now();

        const encoder=device.createCommandEncoder();

        const pass=encoder.beginComputePass();

        pass.setPipeline(pipeline);
        pass.setBindGroup(0,bind);

        pass.dispatchWorkgroups(
            Math.ceil(count/256)
        );

        pass.end();

        encoder.copyBufferToBuffer(
            result,0,readback,0,bytes
        );

        device.queue.submit([encoder.finish()]);

        await readback.mapAsync(GPUMapMode.READ);

        const output=new Float32Array(
            readback.getMappedRange()
        );

        let maxError=0;

        for(let i=0;i<count;i++){
            const x=input[i];

            const expected=Math.min(
                1,Math.max(0,x+(x-x*x)*0.15)
            );

            const error=Math.abs(output[i]-expected);

            if(!Number.isFinite(error)){
                maxError=Infinity;
                break;
            }

            maxError=Math.max(maxError,error);
        }

        const elapsed=performance.now()-start;

        readback.unmap();

        if(maxError>0.00001){
            throw new Error("GPU sonuc dogrulama hatasi");
        }

        const gpuInfo=adapter.info;

        status.textContent=
            "WEBGPU COMPUTE: PASS | "+
            "1.048.576 deger islendi | "+
            "Toplam sure: "+elapsed.toFixed(2)+" ms | "+
            "Hesaplama hatasi: "+maxError.toExponential(2)+
            " | GPU: "+(gpuInfo?.vendor||"GPU");

        status.style.color="#62ef9c";

    }catch(e){

        status.textContent=
            "WEBGPU FALLBACK | "+e.message+
            " | V43/V50 WebGL korunuyor";

        status.style.color="#ffc66d";

    }finally{

        buffers.forEach(b=>b.destroy());

        if(device)device.destroy();

        running=false;
        button.disabled=false;
    }
}

button.onclick=test;

panel.append(title,button,status);
panel.hidden = true;
panel.style.setProperty("display", "none", "important");
video.parentElement.append(panel);

})();