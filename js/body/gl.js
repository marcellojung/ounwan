// WebGL2 렌더러. 몸(뼈대로 움직이는 메시), 기구, 바닥 그림자만 그린다.
import { mul4, normalMat, perspective, lookAt } from './math.js';
import { VERTS, RANGE, BONES } from './bodymeta.js';
import { bones } from './skel.js';

// body.bin의 근육 번호 순서(0은 근육 아님)
export const MUSCLES = ['neck', 'traps', 'shoulders', 'chest', 'back', 'lowerBack', 'biceps', 'triceps', 'forearms', 'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'];

let body = null, ok;
export const bodyReady = new Promise((r) => { ok = r; });
export function loadBody(tries = 0) {
  if (body || loadBody.on) return; loadBody.on = true;
  fetch(new URL('./body.bin', import.meta.url)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
    .then((b) => { body = b; bodyReady.done = true; ok(); }, () => { loadBody.on = false; setTimeout(() => loadBody(tries + 1), Math.min(30000, 1000 * 2 ** tries)); });
}

const FLAT = 'if(uFlat>.5){ w.xz-=vec2(.25,-.12)*w.y; w.y=.003; }';
const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
uniform mat4 uVP, uM; uniform mat3 uN; uniform float uFlat;
out vec3 vN, vW;
void main(){ vec4 w=uM*vec4(aPos,1.); ${FLAT} vW=w.xyz; vN=uN*aNor; gl_Position=uVP*w; }`;
// 몸: 점마다 뼈 네 개의 움직임을 섞는다
const BVS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in float aAO; layout(location=3) in uvec4 aB; layout(location=4) in vec4 aW; layout(location=5) in uvec4 aG;
uniform mat4 uVP; uniform vec4 uB[${BONES.length * 3}]; uniform float uFlat, uHeat[17];
out vec3 vN, vW; out float vA, vH; flat out int vMat;
void main(){ mat3x4 m=mat3x4(0.);
  for(int i=0;i<4;i++){ int b=int(aB[i])*3; m[0]+=uB[b]*aW[i]; m[1]+=uB[b+1]*aW[i]; m[2]+=uB[b+2]*aW[i]; }
  vec4 p=vec4(aPos/16000.,1.), w=vec4(p*m,1.); ${FLAT}
  vW=w.xyz; vN=vec4(aNor,0.)*m; vA=aAO; vMat=int(aG.w); float k=float(aG.z)/255.; vH=uHeat[aG.x]*k+uHeat[aG.y]*(1.-k); gl_Position=uVP*w; }`;
const LIGHT = `
vec3 shade(vec3 base, vec3 n, vec3 v, float gloss, float rim){
  vec3 L1=normalize(vec3(.5,.85,.7)), L2=normalize(vec3(-.85,.25,.4)), L3=normalize(vec3(-.3,.45,-1.));
  float d1=max(dot(n,L1),0.), d2=max(dot(n,L2),0.), d3=max(dot(n,L3),0.), hemi=.5+.5*n.y;
  vec3 c=base*(d1*.86+d2*.22+d3*.3+mix(.07,.26,hemi)); vec3 H=normalize(L1+v), H2=normalize(L2+v);
  c+=vec3(1.)*(pow(max(dot(n,H),0.),34.)*gloss+pow(max(dot(n,H2),0.),20.)*gloss*.35);
  c+=vec3(.55,.6,.7)*pow(1.-max(dot(n,v),0.),3.2)*rim; return c; }
vec3 tone(vec3 c){ c=c/(c+.92)*1.72; return pow(c,vec3(1./1.75)); }`;
const FS = `#version 300 es
precision highp float;
in vec3 vN, vW; out vec4 o;
uniform vec3 uCol, uEye; uniform float uFlat, uGloss, uAlpha;
${LIGHT}
void main(){
  if(uFlat>.5){ o=vec4(0.,0.,0.,uAlpha); return; }
  if(uGloss>1.5){ o=vec4(uCol*uAlpha,uAlpha); return; }
  if(uGloss<0.){ float r=length(vW.xz-uCol.xz); o=vec4(vec3(.115,.115,.125),1.)*smoothstep(1.55,.25,r)*uAlpha; return; }
  o=vec4(tone(shade(uCol,normalize(vN),normalize(uEye-vW),uGloss,.22))*uAlpha,uAlpha);
}`;
const BFS = `#version 300 es
precision highp float;
in vec3 vN, vW; in float vA, vH; flat in int vMat; out vec4 o;
uniform vec3 uEye; uniform float uFlat, uAlpha, uXray;
${LIGHT}
void main(){
  if(uFlat>.5){ o=vec4(0.,0.,0.,uAlpha); return; }
  vec3 n=normalize(vN), v=normalize(uEye-vW); float h=clamp(vH,0.,1.), nv=max(dot(n,v),0.);
  vec3 hot=mix(vec3(.50,.17,.12),vec3(.80,.105,.035),smoothstep(.3,.9,h)); float hm=smoothstep(.04,.42,h);
  if(uXray>.5&&vMat<2){ // 엑스레이: 몸은 비치는 껍질, 일하는 근육만 붉게
    float f=pow(1.-nv,2.2); vec3 c=mix(vec3(.50,.55,.63)*(.32+f*.8),hot*(.75+.6*max(dot(n,normalize(vec3(.5,.85,.7))),0.))+f*.12,hm); float a=mix(.10+f*.36,.52+f*.2,hm); o=vec4(tone(c)*a,a); return; }
  vec3 base; float gloss=.10, rim=.24, k=1.;
  if(vMat==0) base=vec3(.215,.22,.24); else if(vMat==1){ base=vec3(.024,.025,.03); gloss=.05; k=.62; } else if(vMat==2){ base=vec3(.62,.63,.65); gloss=.06; } else if(vMat==3){ base=vec3(.74,.75,.77); gloss=.04; } else { base=vec3(.70,.66,.57); gloss=.08; rim=.12; }
  base=mix(base,hot*(vMat==1?.62:1.),hm*(vMat==1?.85:1.));
  o=vec4(tone(shade(base,n,v,gloss,rim)*mix(.32,1.,vA))*uAlpha,uAlpha);
}`;

function compile(gl, vs, fs, names) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (const n of names) u[n] = gl.getUniformLocation(p, n);
  return { p, u };
}

// 기구용 기본 도형: 모서리를 살짝 깎은 상자와 원기둥(높이 1, 반지름 1)
function boxMesh() {
  const pos = [], nor = [], idx = [];
  const faces = [[0, 1, 2], [1, 2, 0], [2, 0, 1]];
  for (const [a, b, c] of faces) for (const s of [-1, 1]) {
    const o = pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s * 0.5; p[b] = i * 0.5; p[c] = j * 0.5; n[a] = s; pos.push(...p); nor.push(...n);
    }
    if (s > 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  return { pos, nor, idx };
}
function ballMesh(n = 14) {
  const pos = [], idx = [], w = n * 2 + 1;
  for (let j = 0; j <= n; j++) for (let i = 0; i < w; i++) { const a = (j / n) * Math.PI, b = (i / (w - 1)) * Math.PI * 2; pos.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); }
  for (let j = 0; j < n; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i, b = a + w; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  return { pos, nor: pos, idx };
}
function cylMesh(seg = 28) {
  const pos = [], nor = [], idx = [], bev = 0.94;
  const rings = [[-0.5, bev, 0, -1], [-0.5, bev, 0.7, -0.7], [-0.485, 1, 1, 0], [0.485, 1, 1, 0], [0.5, bev, 0.7, 0.7], [0.5, bev, 0, 1]];
  for (const [y, r, nr, ny] of rings) for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2; pos.push(Math.cos(t) * r, y, Math.sin(t) * r); nor.push(Math.cos(t) * nr, ny, Math.sin(t) * nr); }
  const w = seg + 1;
  for (const k of [0, 2, 4, 1, 3]) if (k < rings.length - 1) for (let i = 0; i < seg; i++) idx.push(k * w + i, (k + 1) * w + i, (k + 1) * w + i + 1, k * w + i, (k + 1) * w + i + 1, k * w + i + 1);
  for (const [k, y, up] of [[0, -0.5, 0], [5, 0.5, 1]]) { const c = pos.length / 3; pos.push(0, y, 0); nor.push(0, up ? 1 : -1, 0); for (let i = 0; i < seg; i++) up ? idx.push(c, k * w + i + 1, k * w + i) : idx.push(c, k * w + i, k * w + i + 1); }
  return { pos, nor, idx };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, stencil: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl2');
    this.prog = compile(gl, VS, FS, ['uVP', 'uM', 'uN', 'uFlat', 'uCol', 'uEye', 'uGloss', 'uAlpha']);
    this.skin = compile(gl, BVS, BFS, ['uVP', 'uB', 'uFlat', 'uHeat', 'uEye', 'uAlpha', 'uXray']);
    this.meshes = {}; this.heat = new Float32Array(17);
    for (const [k, m] of [['box', boxMesh()], ['cyl', cylMesh()], ['ball', ballMesh()]]) this.meshes[k] = this.upload(new Float32Array(m.pos), new Float32Array(m.nor), new Uint16Array(m.idx));
    loadBody();
  }

  upload(pos, nor, idx) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    [pos, nor].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: idx.length };
  }
  // body.bin: 점마다 24바이트(위치, 법선, 어두움, 뼈 4개, 비중 4개, 근육과 재질) 뒤에 면 번호
  uploadBody() {
    const gl = this.gl, vao = this.body = gl.createVertexArray(), n = VERTS * 24; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(body, 0, n), gl.STATIC_DRAW);
    for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 24, 8); gl.vertexAttribPointer(2, 1, gl.UNSIGNED_BYTE, true, 24, 11);
    gl.vertexAttribIPointer(3, 4, gl.UNSIGNED_BYTE, 24, 12); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 24, 16); gl.vertexAttribIPointer(5, 4, gl.UNSIGNED_BYTE, 24, 20);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(body, n), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  // heat: { chest: 1, triceps: .45 } 처럼 근육별 강조 정도
  setHeat(heat) { MUSCLES.forEach((m, i) => { this.heat[i + 1] = heat[m] || 0; }); }

  draw({ items, J, marks = [] }, cam, { floor = true, xray = false } = {}) {
    const gl = this.gl, { p, u } = this.prog, s = this.skin, c = this.canvas;
    gl.viewport(0, 0, c.width, c.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const vp = mul4(perspective(cam.fov, c.width / c.height, 0.1, 30), lookAt(cam.eye, cam.target));
    if (body && !this.body) this.uploadBody();
    const pose = this.body && J ? [bones(J, false), bones(J, true)] : [];
    gl.useProgram(s.p); gl.uniformMatrix4fv(s.u.uVP, false, vp); gl.uniform3fv(s.u.uEye, cam.eye); gl.uniform1fv(s.u.uHeat, this.heat); gl.uniform1f(s.u.uXray, xray ? 1 : 0);
    gl.useProgram(p); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, cam.eye);
    const put = (it) => {
      const m = this.meshes[it.mesh];
      gl.uniformMatrix4fv(u.uM, false, it.m); gl.uniformMatrix3fv(u.uN, false, normalMat(it.m));
      gl.uniform3fv(u.uCol, it.col); gl.uniform1f(u.uGloss, it.gloss ?? 0.12);
      gl.bindVertexArray(m.vao); gl.frontFace(gl.CCW); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    };
    const man = (parts, flat, alpha) => {
      if (!pose.length) return;
      gl.useProgram(s.p); gl.uniform1f(s.u.uFlat, flat); gl.uniform1f(s.u.uAlpha, alpha); gl.bindVertexArray(this.body);
      pose.forEach((b, i) => { gl.uniform4fv(s.u.uB, b); gl.frontFace(i ? gl.CW : gl.CCW); for (const k of parts) gl.drawElements(gl.TRIANGLES, RANGE[k][1], gl.UNSIGNED_SHORT, RANGE[k][0] * 2); });
      gl.useProgram(p);
    };
    gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uAlpha, 1);
    if (floor) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      put({ mesh: 'box', m: [3.4, 0, 0, 0, 0, 0.001, 0, 0, 0, 0, 3.4, 0, cam.target[0], 0, cam.target[2], 1], col: [cam.target[0], 0, cam.target[2]], gloss: -1 });
      // 그림자가 겹쳐도 한 번만 어두워지도록 스텐실을 쓴다.
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.uniform1f(u.uFlat, 1); gl.uniform1f(u.uAlpha, 0.5);
      for (const it of items) if (!it.noShadow) put(it);
      man(['open', 'shorts', 'shoe'], 1, 0.5);
      gl.disable(gl.STENCIL_TEST); gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uAlpha, 1);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.enable(gl.CULL_FACE);
    for (const it of items) put(it);
    if (!xray) man(['open', 'shorts', 'shoe'], 0, 1);
    else {
      man(['bone', 'shoe'], 0, 1);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); man(['open', 'cover'], 0, 1); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    if (marks.length) { gl.disable(gl.DEPTH_TEST); for (const it of marks) put(it); gl.enable(gl.DEPTH_TEST); } // 안내선은 몸에 가리지 않는다
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
}
