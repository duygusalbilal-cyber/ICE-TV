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
["1080","GPU: Full HD"],
["2160","GPU: 4K Upscale"]
].forEach(([v,t]) => select.add(new Option(t,v)));

const status = document.createElement("span");
status.style.color = "#70eaff";
status.textContent = "GPU SUPER RESOLUTION V38";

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

const fs = `
precision mediump float;
uniform sampler2D image;
uniform vec2 pixel;
varying vec2 uv;

void main(){
 vec2 p=vec2(uv.x,1.0-uv.y);
 vec3 c=texture2D(image,p).rgb;
 vec3 n=texture2D(image,p+vec2(0.0,pixel.y)).rgb;
 vec3 s=texture2D(image,p-vec2(0.0,pixel.y)).rgb;
 vec3 e=texture2D(image,p+vec2(pixel.x,0.0)).rgb;
 vec3 w=texture2D(image,p-vec2(pixel.x,0.0)).rgb;

 vec3 sharp=c+(4.0*c-n-s-e-w)*0.16;
 gl_FragColor=vec4(clamp(sharp,0.0,1.0),1.0);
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
let oldStyle=video.style.cssText;

function off(message){
 cancelAnimationFrame(frame);
 select.value="off";
 canvas.style.display="none";
 video.style.cssText=oldStyle;
 status.textContent=message||"Orijinal yayın";
}

function draw(){
 if(select.value==="off")return;

 if(video.readyState>=2 && video.videoWidth){
  try{
   const h=Number(select.value);
   const w=Math.round(h*video.videoWidth/video.videoHeight);
   const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);

   if(w>limit||h>limit)
    throw Error("GPU çözünürlük sınırı");

   if(canvas.width!==w||canvas.height!==h){
    canvas.width=w;
    canvas.height=h;
   }

   gl.viewport(0,0,w,h);
   gl.bindTexture(gl.TEXTURE_2D,tex);

   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,
   gl.RGBA,gl.UNSIGNED_BYTE,video);

   if(gl.getError()!==gl.NO_ERROR)
    throw Error("GPU video erişim hatası");

   gl.uniform2f(pixel,
   1/video.videoWidth,1/video.videoHeight);

   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);

   canvas.style.display="block";
   video.style.position="absolute";
   video.style.width="1px";
   video.style.height="1px";
   video.style.opacity="0";

   status.textContent=
   "Kaynak: "+video.videoWidth+"x"+video.videoHeight+
   " | GPU: "+w+"x"+h;

  }catch(e){
   off("GPU kullanılamıyor: "+e.message);
   return;
  }
 }

 frame=requestAnimationFrame(draw);
}

select.onchange=()=>{
 cancelAnimationFrame(frame);
 if(select.value==="off"){off();return;}
 if(canvas.style.display==="none")
 oldStyle=video.style.cssText;
 draw();
};

video.addEventListener("emptied",()=>off());
canvas.addEventListener("webglcontextlost",e=>{
 e.preventDefault();
 off("GPU bağlantısı kesildi");
});

canvas.ondblclick=()=>canvas.requestFullscreen?.();

const full=document.getElementById("fullscreen");
if(full){
 full.addEventListener("click",e=>{
  if(select.value!=="off"){
   e.stopImmediatePropagation();
   canvas.requestFullscreen?.();
  }
 },true);
}

})();