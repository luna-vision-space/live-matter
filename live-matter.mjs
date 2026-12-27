// Fragment shader recovered from the published Luna Space Entrance bundle.
// Keep the field and lighting together so the reflections follow the deformation.
const fragmentSource = `precision highp float;
uniform vec2 resolution;
uniform float viewScale;
uniform float time;
uniform float sound;
uniform vec2 pointer;
uniform vec2 pull;
uniform float contact;
float field(vec3 p){
 // Gravity-biased motion: the lower lobe stretches down and broadens slowly.
 // The support plane contains it; pointer deformation still uses the v1 field.
 vec3 world=p;
 float settling=.11+.045*sin(time*.32);
 p.y+=settling;
 float local=exp(-dot(p.xy-pointer,p.xy-pointer)*2.8);
 p.xy-=pull*local*0.75;
 p.z-=contact*local*0.14;
 float n=sin(p.x*3.1+time*.19)*sin(p.y*3.4-time*.17)*sin(p.z*2.8+time*.15);
 float n2=sin(p.x*5.2-p.y*2.7+time*.45)*cos(p.z*4.1+time*.25);
 float radius=1.02+(0.13+sound*.26)*n+(.035+sound*.08)*n2;
 float lower=smoothstep(0.,1.1,-p.y);
 float spread=.10+.045*sin(time*.32-.8)+sound*.035;
 p.xz/=1.+lower*spread;
 p.y/=1.055+lower*.12;
 float body=length(p)-radius;
 return max(body,-world.y-1.40);
}
vec3 normalAt(vec3 p){vec2 e=vec2(.002,0.);return normalize(vec3(field(p+e.xyy)-field(p-e.xyy),field(p+e.yxy)-field(p-e.yxy),field(p+e.yyx)-field(p-e.yyx)));}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-resolution)/viewScale;
 vec3 ro=vec3(0.,0.,4.2);vec3 rd=normalize(vec3(uv*1.48,-4.2));
 float t=0.;float d=0.;bool hit=false;
 for(int i=0;i<72;i++){vec3 p=ro+rd*t;d=field(p);if(d<.002){hit=true;break;}t+=d*.72;if(t>7.)break;}
 if(!hit){gl_FragColor=vec4(0.);return;}
 vec3 p=ro+rd*t;vec3 n=normalAt(p);vec3 v=normalize(ro-p);
 vec3 light=normalize(vec3(-.7,1.1,1.8));vec3 secondary=normalize(vec3(1.4,.2,.4));
 float diffuse=max(dot(n,light),0.);float side=max(dot(n,secondary),0.);
 float fresnel=pow(1.-max(dot(n,v),0.),3.);
 float spec=pow(max(dot(n,normalize(light+v)),0.),38.);
 float softSpec=pow(max(dot(n,normalize(vec3(-.45,.65,1.6)+v)),0.),6.);
 // Studio light reflected in the original live v1 surface: chrome, not a painted shell.
 vec3 reflection=reflect(-v,n);
 float strip=pow(.5+.5*sin(reflection.y*5.2+reflection.x*1.8),8.);
 float wide=smoothstep(-.20,.55,reflection.y);
 vec3 color=mix(vec3(.075,.068,.12),vec3(.77,.78,.84),wide);
 color=mix(color,vec3(.93,.93,.99),strip*.9);
 float lavender=pow(max(dot(reflection,normalize(vec3(1.1,.35,.6))),0.),3.);
 color=mix(color,vec3(.56,.44,.91),lavender*.60);
 color+=vec3(.97,.97,1.)*spec*.65+vec3(.65,.57,.94)*softSpec*.12;
 color=mix(color,vec3(.76,.67,1.),fresnel*.50);
 gl_FragColor=vec4(color,1.);
}`;

const vertexSource = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0., 1.);
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Unable to allocate Live Matter shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

function createProgram(gl) {
  const program = gl.createProgram();
  if (!program) throw new Error("Unable to allocate Live Matter program");
  const shaders = [];
  try {
    shaders.push(compileShader(gl, gl.VERTEX_SHADER, vertexSource));
    shaders.push(compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource));
    for (const shader of shaders) gl.attachShader(program, shader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program));
    }
    return program;
  } catch (error) {
    gl.deleteProgram(program);
    throw error;
  } finally {
    for (const shader of shaders) gl.deleteShader(shader);
  }
}

export function mountLiveMatter(scene, chamber, onContextLost) {
  const canvas = document.createElement("canvas");
  canvas.className = "live-material-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return;

  let program;
  try {
    program = createProgram(gl);
  } catch {
    return;
  }
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  const uniforms = Object.fromEntries(
    ["resolution", "viewScale", "time", "sound", "pointer", "pull", "contact"]
      .map(name => [name, gl.getUniformLocation(program, name)]),
  );
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, pullX: 0, pullY: 0, contact: 0, touching: false };
  const events = new AbortController();
  let frame = 0;
  let startedAt;
  let sound = 0;
  let readSound = null;
  // Retain the specimen scale while extending the render to the glass edges.
  const referenceAspect = 306 / 360;
  const resize = () => {
    const { width, height } = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uniforms.viewScale, Math.max(1, canvas.height * referenceAspect));
  };
  const observer = new ResizeObserver(resize);
  const listen = (target, name, callback) => {
    target.addEventListener(name, callback, { signal: events.signal });
  };

  function updatePointer(event) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const scale = 3.3 / (box.height * referenceAspect);
    const x = (event.clientX - box.left - box.width / 2) * scale;
    const y = (box.top + box.height / 2 - event.clientY) * scale;
    if (pointer.touching) {
      pointer.pullX += Math.max(-.35, Math.min(.35, x - pointer.targetX)) * 2.1;
      pointer.pullY += Math.max(-.35, Math.min(.35, y - pointer.targetY)) * 2.1;
    }
    pointer.targetX = x;
    pointer.targetY = y;
    pointer.touching = true;
  }

  function draw(now) {
    frame = 0;
    if (document.hidden || gl.isContextLost()) return;
    startedAt ??= now;
    pointer.x += (pointer.targetX - pointer.x) * .14;
    pointer.y += (pointer.targetY - pointer.y) * .14;
    pointer.contact += (Number(pointer.touching) - pointer.contact) * .08;
    pointer.pullX *= .91;
    pointer.pullY *= .91;
    gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
    gl.uniform1f(uniforms.time, (now - startedAt) / 1000);
    sound += ((readSound?.() ?? 0) - sound) * .2;
    gl.uniform1f(uniforms.sound, sound);
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform2f(
      uniforms.pull,
      pointer.pullX + pointer.x * pointer.contact * .12,
      pointer.pullY + pointer.y * pointer.contact * .12,
    );
    gl.uniform1f(uniforms.contact, pointer.contact);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    scene.classList.add("is-mounted");
    frame = requestAnimationFrame(draw);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    pointer.touching = false;
  }
  function resume() {
    if (!frame && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(draw);
  }
  function dispose() {
    pause();
    events.abort();
    observer.disconnect();
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    scene.classList.remove("is-mounted");
    canvas.remove();
  }
  listen(chamber, "pointerdown", updatePointer);
  listen(chamber, "pointermove", updatePointer);
  for (const name of ["pointerleave", "pointerup", "pointercancel"]) {
    listen(chamber, name, () => { pointer.touching = false; });
  }
  listen(document, "visibilitychange", () => document.hidden ? pause() : resume());
  listen(window, "pagehide", pause);
  listen(window, "pageshow", resume);
  listen(canvas, "webglcontextlost", () => {
    onContextLost();
    dispose();
  });

  scene.append(canvas);
  resize();
  observer.observe(canvas);
  resume();
  return {
    dispose,
    setSoundInput(source) { readSound = source; },
  };
}
