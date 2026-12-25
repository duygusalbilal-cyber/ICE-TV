(() => {
"use strict";

const video = document.getElementById("video");
if (!video) return;

const panel = document.createElement("div");
panel.style.cssText =
"padding:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center";

const select = document.createElement("select");
select.style.cssText =
"background:#102536;color:#70eaff;padding:10px;border:1px solid #28617b;border-radius:8px";

[
["off","GPU: Kapalı"],
["auto","GPU: Otomatik Ultra"],
["720","GPU: HD"],
["1080","GPU: Full HD"],
["1440","GPU: 2K QHD"],
["2160","GPU: 4K Ultra"],["4320","GPU: 8K Deneysel"]
].forEach(([v,t]) => select.add(new Option(t,v)));

const status = document.createElement("span");
status.style.color = "#70eaff";
status.textContent = "GPU ULTRA VISION PRO V42";

panel.append(select,status);
video.insertAdjacentElement("afterend",panel);

const canvas = document.createElement("canvas");
canvas.style.cssText =
"display:none;width:100%;max-height:72vh;object-fit:contain;background:#000";

video.insertAdjacentElement("afterend",canvas);

const gl = canvas.getContext("webgl",{
 alpha:false,
 antialias:false,
 powerPreference:"high-performance"
});

if(!gl){
 select.disabled=true;
 status.textContent="WebGL desteklenmiyor";
 return;
}

const vs = `
attribute vec2 position;
varying vec2 uv;
void main(){
 uv=position*0.5+0.5;
 gl_Position=vec4(position,0.0,1.0);
}`;

const fs = `precision highp float;

uniform sampler2D image;
uniform vec2 pixel;
uniform float splitMode;
uniform float hdrMode;
varying vec2 uv;

float sinc(float x){
    x=abs(x);
    if(x<0.0001)return 1.0;
    float p=3.14159265*x;
    return sin(p)/p;
}

float lanczos(float x){
    x=abs(x);
    if(x>=3.0)return 0.0;
    return sinc(x)*sinc(x/3.0);
}

vec3 sampleVideo(vec2 p){
    return texture2D(image,p).rgb;
}

vec3 upscale(vec2 p){
    vec2 pos=p/pixel-0.5;
    vec2 base=floor(pos);
    vec2 f=fract(pos);

    vec3 sum=vec3(0.0);
    float total=0.0;

    for(int y=-2;y<=3;y++){
        for(int x=-2;x<=3;x++){
            vec2 o=vec2(float(x),float(y));

            float w=lanczos(o.x-f.x)
                   *lanczos(o.y-f.y);

            sum+=sampleVideo(
                (base+o+0.5)*pixel
            )*w;

            total+=w;
        }
    }

    vec3 a=sampleVideo((base+0.5)*pixel);
    vec3 b=sampleVideo((base+vec2(1.5,0.5))*pixel);
    vec3 c=sampleVideo((base+vec2(0.5,1.5))*pixel);
    vec3 d=sampleVideo((base+1.5)*pixel);

    vec3 lo=min(min(a,b),min(c,d));
    vec3 hi=max(max(a,b),max(c,d));

    return clamp(sum/max(total,0.0001),lo,hi);
}

vec3 enhance(vec2 p){
    vec3 c=upscale(p);

    vec3 n=sampleVideo(p+vec2(0.0,pixel.y));
    vec3 s=sampleVideo(p-vec2(0.0,pixel.y));
    vec3 e=sampleVideo(p+vec2(pixel.x,0.0));
    vec3 w=sampleVideo(p-vec2(pixel.x,0.0));

    vec3 avg=(n+s+e+w)*0.25;

    float edge=length(c-avg);

    float clean=1.0-smoothstep(0.02,0.13,edge);

    c=mix(c,avg,clean*0.18);

    vec2 block=mod(floor(p/pixel),8.0);

    float bx=1.0-step(1.0,min(block.x,7.0-block.x));
    float by=1.0-step(1.0,min(block.y,7.0-block.y));

    c=mix(c,avg,max(bx,by)*clean*0.12);

    vec3 detail=c-avg;

    float sharp=smoothstep(0.015,0.12,edge)
               *(1.0-smoothstep(0.22,0.55,edge));

    vec3 lo=min(min(n,s),min(e,w));
    vec3 hi=max(max(n,s),max(e,w));

    c=clamp(c+detail*sharp*0.75,
            min(lo,c)-0.015,
            max(hi,c)+0.015);

    c=clamp(c,0.0,1.0);

    if(hdrMode>0.5){
        vec3 tone=c*c*(3.0-2.0*c);

        c=mix(c,tone,0.25);

        float l=dot(c,vec3(0.299,0.587,0.114));

        c=mix(vec3(l),c,1.10);
    }

    return clamp(c,0.0,1.0);
}

void main(){
    vec2 p=vec2(uv.x,1.0-uv.y);

    if(splitMode>0.5 && abs(p.x-0.5)<0.001){
        gl_FragColor=vec4(0.2,0.9,1.0,1.0);
        return;
    }

    if(splitMode>0.5 && p.x<0.5){
        gl_FragColor=vec4(sampleVideo(p),1.0);
        return;
    }

    gl_FragColor=vec4(enhance(p),1.0);
}`;

function shader(type,source){
 const s=gl.createShader(type);
 gl.shaderSource(s,source);
 gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))
 throw Error(gl.getShaderInfoLog(s));
 return s;
}

const program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
gl.linkProgram(program);

if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
 select.disabled=true;
 status.textContent="GPU motoru başlatılamadı";
 return;
}

gl.useProgram(program);

const buffer=gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER,buffer);

gl.bufferData(gl.ARRAY_BUFFER,
new Float32Array([-1,-1,1,-1,-1,1,1,1]),
gl.STATIC_DRAW);

const pos=gl.getAttribLocation(program,"position");
gl.enableVertexAttribArray(pos);
gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);

const tex=gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D,tex);

gl.texParameteri(gl.TEXTURE_2D,
gl.TEXTURE_MIN_FILTER,gl.LINEAR);

gl.texParameteri(gl.TEXTURE_2D,
gl.TEXTURE_MAG_FILTER,gl.LINEAR);

gl.texParameteri(gl.TEXTURE_2D,
gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);

gl.texParameteri(gl.TEXTURE_2D,
gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

const pixel=gl.getUniformLocation(program,"pixel");
gl.uniform1i(gl.getUniformLocation(program,"image"),0);

let frame=0;
let running=false;
let oldStyle=video.style.cssText;
let tier=select.value==="4320"?0:1;
let lastTime=0;
let count=0;
let fps=0;
let slow=0;
let fast=0;
let lastTotal=0;
let lastDropped=0;
let comparing=false;

const levels=[4320,2160,1440,1080,720];

const compare=document.createElement("button");
compare.textContent="Orijinal / GPU";
compare.style.cssText=select.style.cssText;
panel.append(compare);

const split = document.createElement("button");
split.textContent="Split Vision";
split.style.cssText=select.style.cssText;

const hdr = document.createElement("button");
hdr.textContent="HDR Vision: Kapali";
hdr.style.cssText=select.style.cssText;

panel.append(split,hdr);

let splitOn=false;
let hdrOn=false;

const splitLoc=gl.getUniformLocation(program,"splitMode");
const hdrLoc=gl.getUniformLocation(program,"hdrMode");

split.onclick=()=>{
 splitOn=!splitOn;
 split.textContent=splitOn
 ?"Split Vision: Acik":"Split Vision";
};

hdr.onclick=()=>{
 hdrOn=!hdrOn;
 hdr.textContent=hdrOn
 ?"HDR Vision: Acik":"HDR Vision: Kapali";
};


function quality(){
 return video.getVideoPlaybackQuality?.() || {
 totalVideoFrames:0,
 droppedVideoFrames:0
 };
}

function reset(){
 tier=select.value==="4320"?0:1;
 count=0;
 fps=0;
 slow=0;
 fast=0;
 lastTime=performance.now();
 const q=quality();
 lastTotal=q.totalVideoFrames;
 lastDropped=q.droppedVideoFrames;
}

function cancel(){
 running=false;
 if(video.cancelVideoFrameCallback)
 video.cancelVideoFrameCallback(frame);
 else cancelAnimationFrame(frame);
}

function off(message){
 cancel();
 select.value="off";
 comparing=false;
 canvas.style.display="none";
 video.style.cssText=oldStyle;
 status.textContent=message||"Orijinal yayin";
}

function schedule(){
 if(!running)return;
 frame=video.requestVideoFrameCallback
 ?video.requestVideoFrameCallback(draw)
 :requestAnimationFrame(draw);
}

function draw(){
 if(!running||select.value==="off")return;

 if(video.readyState>=2 && video.videoWidth){
  try{
   const now=performance.now();
   count++;

   const q=quality();
   const elapsed=now-lastTime;

   if(elapsed>=1000){
    fps=Math.round(count*1000/elapsed);

    const total=Math.max(0,
    q.totalVideoFrames-lastTotal);

    const dropped=Math.max(0,
    q.droppedVideoFrames-lastDropped);

    const ratio=total?dropped/total:0;

    if((select.value==="auto"||select.value==="4320")&&!comparing){
     if(ratio>0.05){
      slow++;
      fast=0;
     }else if(total>0&&ratio<0.01){
      fast++;
      slow=0;
     }else{
      slow=0;
      fast=0;
     }

     if(slow>=2&&tier<levels.length-1){
      tier++;
      slow=0;
     }

     if(fast>=30&&tier>(select.value==="4320"?0:1)){
      tier--;
      fast=0;
     }
    }

    lastTime=now;
    count=0;
    lastTotal=q.totalVideoFrames;
    lastDropped=q.droppedVideoFrames;
   }

   if(comparing){
    schedule();
    return;
   }

   const target=(select.value==="auto"||select.value==="4320")
   ?levels[tier]:Number(select.value);

   const limit=Math.min(
    gl.getParameter(gl.MAX_TEXTURE_SIZE),
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
         gl.getParameter(gl.MAX_VIEWPORT_DIMS)[0],
         gl.getParameter(gl.MAX_VIEWPORT_DIMS)[1]
   );

   const scale=Math.min(
    target/video.videoHeight,
    (target*16/9)/video.videoWidth,
    limit/video.videoWidth,
    limit/video.videoHeight
   );

   const w=Math.max(1,
   Math.round(video.videoWidth*scale));

   const h=Math.max(1,
   Math.round(video.videoHeight*scale));

   if(canvas.width!==w||canvas.height!==h){
    canvas.width=w;
    canvas.height=h;
   }

   gl.viewport(0,0,w,h);
   gl.bindTexture(gl.TEXTURE_2D,tex);

   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,
   gl.RGBA,gl.UNSIGNED_BYTE,video);

   if(gl.getError()!==gl.NO_ERROR)
    throw Error("GPU video erisim hatasi");

   gl.uniform2f(pixel,
   1/video.videoWidth,1/video.videoHeight);

   gl.uniform1f(splitLoc,splitOn?1:0);
         gl.uniform1f(hdrLoc,hdrOn?1:0);
         gl.drawArrays(gl.TRIANGLE_STRIP,0,4);

   if(gl.getError()!==gl.NO_ERROR)
    throw Error("GPU cizim hatasi");

   canvas.style.display="block";

   video.style.position="absolute";
   video.style.width="1px";
   video.style.height="1px";
   video.style.opacity="0";

   status.textContent=
   "V42 | Kaynak: "+
   video.videoWidth+"x"+video.videoHeight+
   " | GPU: "+w+"x"+h+
   " | FPS: "+fps+
   " | Dusen kare: "+q.droppedVideoFrames+
   (select.value==="auto"?" | ADAPTIVE":"");

  }catch(e){
   off("GPU kullanilamiyor: "+e.message);
   return;
  }
 }

 schedule();
}

select.onchange=()=>{
 cancel();

 if(select.value==="off"){
  off();
  return;
 }

 if(canvas.style.display==="none"&&!comparing)
 oldStyle=video.style.cssText;

 comparing=false;
 reset();
 running=true;
 draw();
};

compare.onclick=()=>{
 if(select.value==="off")return;

 comparing=!comparing;

 if(comparing){
  canvas.style.display="none";
  video.style.cssText=oldStyle;
  status.textContent="Orijinal goruntu";
 }else{
  reset();
 }
};

video.addEventListener("emptied",()=>off());

canvas.addEventListener("webglcontextlost",e=>{
 e.preventDefault();
 off("GPU baglantisi kesildi");
});

canvas.ondblclick=()=>{
 canvas.requestFullscreen?.();
};

const full=document.getElementById("fullscreen");

if(full){
 full.addEventListener("click",e=>{
  if(select.value!=="off"&&!comparing
  &&canvas.style.display==="block"){
   e.stopImmediatePropagation();
   canvas.requestFullscreen?.();
  }
 },true);
}

})();