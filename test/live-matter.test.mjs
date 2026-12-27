import test from "node:test";
import assert from "node:assert/strict";
import { mountLiveMatter } from "../live-matter.mjs";

function fixture({ unavailable = false } = {}) {
  const frames = new Map(), uniforms = new Map();
  let nextFrame = 0, drawn = 0, disposedBuffers = 0, disposedPrograms = 0, removed = false, disconnected = false;
  const gl = {
    createShader: () => ({}), shaderSource(){}, compileShader(){}, getShaderParameter: () => true, deleteShader(){},
    createProgram: () => ({}), attachShader(){}, linkProgram(){}, getProgramParameter: () => true,
    deleteProgram(){ disposedPrograms++ }, createBuffer: () => ({}), deleteBuffer(){ disposedBuffers++ },
    useProgram(){}, bindBuffer(){}, bufferData(){}, getAttribLocation: () => 0, enableVertexAttribArray(){}, vertexAttribPointer(){},
    getUniformLocation: (_, name) => name, viewport(){}, uniform1f(n,v){uniforms.set(n,v)}, uniform2f(n,x,y){uniforms.set(n,[x,y])},
    drawArrays(){drawn++}, isContextLost: () => false,
  };
  const canvas = Object.assign(new EventTarget(), {
    getContext: () => unavailable ? null : gl, setAttribute(){}, getBoundingClientRect: () => ({left:0,top:0,width:500,height:400}),
    remove(){removed=true},
  });
  const document = Object.assign(new EventTarget(), {hidden:false, createElement: () => canvas});
  const window = Object.assign(new EventTarget(), {devicePixelRatio:2});
  const scene = {append(node){assert.equal(node,canvas)},classList:new Set()};
  scene.classList.remove = scene.classList.delete.bind(scene.classList);
  const chamber = new EventTarget();
  globalThis.document=document;
  globalThis.window=window;
  globalThis.ResizeObserver=class {observe(){} disconnect(){disconnected=true}};
  globalThis.requestAnimationFrame=(cb)=>{frames.set(++nextFrame,cb);return nextFrame};
  globalThis.cancelAnimationFrame=(id)=>frames.delete(id);
  return { scene,chamber,document,canvas,frames,uniforms,
    get drawn(){return drawn},get cleanup(){return {removed,disconnected,disposedBuffers,disposedPrograms}},
    tick(now=0){const entries=[...frames.entries()];frames.clear();entries.forEach(([,cb])=>cb(now));},
    move(x,y){const e=new Event("pointermove");Object.assign(e,{clientX:x,clientY:y});chamber.dispatchEvent(e)},
  };
}

test("returns undefined when WebGL is unavailable",()=>{
  const f=fixture({unavailable:true});
  assert.equal(mountLiveMatter(f.scene,f.chamber,()=>{}),undefined);
  assert.equal(f.frames.size,0);
});

test("renders, deforms under pointer and accepts optional sound amplitude",()=>{
  const f=fixture();
  const m=mountLiveMatter(f.scene,f.chamber,()=>{});
  assert.ok(m);f.tick(10);
  assert.equal(f.drawn,1);
  assert.equal(f.canvas.width,750);
  f.move(420,140);f.move(460,80);m.setSoundInput(()=>.5);f.tick(26);
  assert.ok(f.uniforms.get("pointer")[0]>0);assert.ok(f.uniforms.get("pull")[0]>0);
  assert.ok(f.uniforms.get("contact")>0);assert.ok(f.uniforms.get("sound")>0);
  m.dispose();
  assert.equal(f.frames.size,0);
  assert.deepEqual(f.cleanup,{removed:true,disconnected:true,disposedBuffers:1,disposedPrograms:1});
});

test("pauses when hidden, resumes and cleans up on WebGL context loss",()=>{
  const f=fixture();let loss=0;
  mountLiveMatter(f.scene,f.chamber,()=>loss++);
  f.tick();
  f.document.hidden=true;f.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.frames.size,0);
  f.document.hidden=false;f.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.frames.size,1);
  f.canvas.dispatchEvent(new Event("webglcontextlost"));
  assert.equal(loss,1);assert.equal(f.frames.size,0);assert.equal(f.cleanup.removed,true);
});
