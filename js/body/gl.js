// WebGL2 렌더러. 몸, 기구, 바닥 그림자만 그리면 되므로 필요한 것만 갖췄다.
import { mul4, normalMat, perspective, lookAt } from './math.js';
import { bodyParts, MUSCLES } from './sculpt.js';

const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aShade; layout(location=3) in float aHeat;
uniform mat4 uVP, uM; uniform mat3 uN; uniform float uFlat;
out vec3 vN, vW; out vec2 vS; out float vH;
void main(){ vec4 w=uM*vec4(aPos,1.); 
  if(uFlat>.5){ w.xz-=vec2(.25,-.12)*w.y; w.y=.003; }
  vW=w.xyz; vN=uN*aNor; vS=aShade; vH=aHeat; gl_Position=uVP*w; }`;
const FS = `#version 300 es
precision highp float;
in vec3 vN, vW; in vec2 vS; in float vH; out vec4 o;
uniform vec3 uCol, uEye, uShorts; uniform float uFlat, uGloss, uAlpha;
void main(){
  if(uFlat>.5){ o=vec4(0.,0.,0.,uAlpha); return; }
  if(uGloss<0.){ float r=length(vW.xz-uCol.xz); o=vec4(vec3(.115,.115,.125),1.)*smoothstep(1.55,.25,r)*uAlpha; return; }
  vec3 n=normalize(vN), v=normalize(uEye-vW);
  vec3 L1=normalize(vec3(.55,.85,.65)), L2=normalize(vec3(-.8,.25,.35)), L3=normalize(vec3(-.25,.5,-1.));
  vec3 base=mix(uCol,uShorts,vS.y);
  float h=clamp(vH,0.,1.); 
  vec3 hot=mix(vec3(.62,.24,.19),vec3(.80,.085,.035),smoothstep(.35,.9,h));
  base=mix(base,hot,smoothstep(.04,.42,h));
  float d1=max(dot(n,L1),0.), d2=max(dot(n,L2),0.), d3=max(dot(n,L3),0.);
  float hemi=.5+.5*n.y;
  vec3 c=base*(d1*.80+d2*.16+d3*.26+mix(.05,.24,hemi));
  vec3 H=normalize(L1+v); c+=vec3(1.)*pow(max(dot(n,H),0.),38.)*uGloss;
  c+=vec3(.55,.6,.7)*pow(1.-max(dot(n,v),0.),3.5)*.22;
  c*=mix(.16,1.,vS.x);
  c=c/(c+.92)*1.72; o=vec4(pow(c,vec3(1./1.75))*uAlpha,uAlpha);
}`;

function compile(gl) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  for (const n of ['uVP', 'uM', 'uN', 'uFlat', 'uCol', 'uEye', 'uShorts', 'uGloss', 'uAlpha']) u[n] = gl.getUniformLocation(p, n);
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
    this.prog = compile(gl);
    this.meshes = {};
    const parts = bodyParts();
    for (const k in parts) this.meshes[k] = this.upload(parts[k].pos, parts[k].normal, parts[k].shade, parts[k].index, true);
    for (const [k, m] of [['box', boxMesh()], ['cyl', cylMesh()]]) {
      this.meshes[k] = this.upload(new Float32Array(m.pos), new Float32Array(m.nor), new Float32Array((m.pos.length / 3) * 2).map((_, i) => (i % 2 ? 0 : 1)), new Uint16Array(m.idx), false);
    }
    this.heatKey = '';
  }

  upload(pos, nor, shade, idx, heat) {
    const gl = this.gl, vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const attr = (loc, data, size, usage = gl.STATIC_DRAW) => {
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); return b;
    };
    attr(0, pos, 3); attr(1, nor, 3); attr(2, shade, 2);
    const heatBuf = heat ? attr(3, new Float32Array(pos.length / 3), 1, gl.DYNAMIC_DRAW) : null;
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: idx.length, heatBuf };
  }

  // heat: { chest: 1, triceps: .45 } 처럼 근육별 강조 정도
  setHeat(heat) {
    const key = JSON.stringify(heat);
    if (key === this.heatKey) return;
    this.heatKey = key;
    const gl = this.gl, parts = bodyParts(), lv = MUSCLES.map((m) => heat[m] || 0), M = MUSCLES.length;
    for (const k in parts) {
      const w = parts[k].weights, out = new Float32Array(w.length / M);
      for (let v = 0; v < out.length; v++) { let s = 0; for (let m = 0; m < M; m++) s += w[v * M + m] * lv[m]; out[v] = s; }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.meshes[k].heatBuf); gl.bufferData(gl.ARRAY_BUFFER, out, gl.DYNAMIC_DRAW);
    }
  }

  draw(items, cam, { floor = true } = {}) {
    const gl = this.gl, { p, u } = this.prog, c = this.canvas;
    gl.viewport(0, 0, c.width, c.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(p); gl.enable(gl.DEPTH_TEST);
    const vp = mul4(perspective(cam.fov, c.width / c.height, 0.1, 30), lookAt(cam.eye, cam.target));
    gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uEye, cam.eye); gl.uniform3f(u.uShorts, 0.05, 0.052, 0.06);
    const put = (it) => {
      const m = this.meshes[it.mesh];
      gl.uniformMatrix4fv(u.uM, false, it.m); gl.uniformMatrix3fv(u.uN, false, normalMat(it.m));
      gl.uniform3fv(u.uCol, it.col); gl.uniform1f(u.uGloss, it.gloss ?? 0.12);
      gl.bindVertexArray(m.vao); gl.frontFace(it.flip ? gl.CW : gl.CCW); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    };
    gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uAlpha, 1);
    if (floor) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      put({ mesh: 'box', m: [3.4, 0, 0, 0, 0, 0.001, 0, 0, 0, 0, 3.4, 0, cam.target[0], 0, cam.target[2], 1], col: [cam.target[0], 0, cam.target[2]], gloss: -1 });
      // 그림자가 겹쳐도 한 번만 어두워지도록 스텐실을 쓴다.
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
      gl.uniform1f(u.uFlat, 1); gl.uniform1f(u.uAlpha, 0.5);
      for (const it of items) if (!it.noShadow) put(it);
      gl.disable(gl.STENCIL_TEST); gl.uniform1f(u.uFlat, 0); gl.uniform1f(u.uAlpha, 1);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.enable(gl.CULL_FACE);
    for (const it of items) put(it);
    gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
  }
}
