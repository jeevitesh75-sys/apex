// Real-time 2D Eulerian Navier–Stokes on the GPU (ping-pong FBOs, WebGL2).
import { VERT, COPY, CLEAR, SPLAT, CURL, VORT, DIV, PRESSURE, GRAD, ADVECT } from './shaders.js';

export function compile(gl, vs, fs) {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => i + 1 + ': ' + l).join('\n'));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.bindAttribLocation(p, 0, 'aPos');
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); u[info.name] = gl.getUniformLocation(p, info.name); }
  return { p, u };
}

export function supportsFloatRT(gl) {
  const e = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  if (!e) return false;
  // verify by actually building a framebuffer
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 4, 4, 0, gl.RGBA, gl.HALF_FLOAT, null);
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(t);
  return ok;
}

function makeFBO(gl, w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  return { tex, fbo, w, h, texel: [1 / w, 1 / h] };
}
function makeDouble(gl, w, h) {
  let a = makeFBO(gl, w, h), b = makeFBO(gl, w, h);
  return {
    w, h, texel: a.texel,
    get read() { return a; }, get write() { return b; },
    swap() { const t = a; a = b; b = t; },
    free() { gl.deleteTexture(a.tex); gl.deleteFramebuffer(a.fbo); gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fbo); },
  };
}
const freeSingle = (gl, f) => { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fbo); };

function res(base, aspect) {
  if (aspect < 1) aspect = 1 / aspect;
  const mn = Math.round(base), mx = Math.round(base * aspect);
  return { mn, mx };
}

export class Fluid {
  constructor(gl, cfg, opts) {
    this.gl = gl; this.cfg = cfg;
    this.sim = opts.sim; this.dyeRes = opts.dye; this.jacobi = opts.jacobi;
    this.aspect = 1;
    this.viscosity = 0.5;           // 0 crisp … 1 silky
    this.heal = true;
    this.softness = 1;              // reduced-motion scalar for swirl amplitude
    const P = (fs) => compile(gl, VERT, fs);
    this.prog = {
      copy: P(COPY), clear: P(CLEAR), splat: P(SPLAT), curl: P(CURL), vort: P(VORT),
      div: P(DIV), pressure: P(PRESSURE), grad: P(GRAD), advect: P(ADVECT),
    };
    // fullscreen triangle
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.alloc();
  }

  alloc(keep) {
    const gl = this.gl;
    const s = res(this.sim, this.aspect), d = res(this.dyeRes, this.aspect);
    const sw = this.aspect >= 1 ? s.mx : s.mn, sh = this.aspect >= 1 ? s.mn : s.mx;
    const dw = this.aspect >= 1 ? d.mx : d.mn, dh = this.aspect >= 1 ? d.mn : d.mx;
    const old = { vel: this.vel, dye: this.dye };
    this.vel = makeDouble(gl, sw, sh);
    this.dye = makeDouble(gl, dw, dh);
    if (this.curlF) { freeSingle(gl, this.curlF); freeSingle(gl, this.divF); this.pres.free(); }
    this.curlF = makeFBO(gl, sw, sh); this.divF = makeFBO(gl, sw, sh);
    this.pres = makeDouble(gl, sw, sh);
    if (keep && old.dye) { // carry the current liquid over after a quality step-down
      this.blit(old.dye.read.tex, this.dye.read);
      this.blit(old.vel.read.tex, this.vel.read);
    }
    if (old.vel) { old.vel.free(); old.dye.free(); }
  }

  resize(aspect) {
    if (Math.abs(aspect - this.aspect) < 1e-3) return;
    this.aspect = aspect; this.alloc(true);
  }
  setQuality(dye, jacobi, sim) {
    this.dyeRes = dye; this.jacobi = jacobi; if (sim) this.sim = sim;
    this.alloc(true);
  }

  use(p) { this.gl.useProgram(p.p); return p.u; }
  bindTex(unit, tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); return unit; }
  draw(target) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    if (target) gl.viewport(0, 0, target.w, target.h);
    gl.bindVertexArray(this.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  blit(tex, target) {
    const u = this.use(this.prog.copy);
    this.gl.uniform2fv(u.uTexel, target.texel);
    this.gl.uniform1i(u.uTex, this.bindTex(0, tex)); this.draw(target);
  }

  // inject along p0→p1 (screen uv)
  splat(p0, p1, strength = 1, radiusMul = 1) {
    const gl = this.gl, c = this.cfg;
    const dx = (p1[0] - p0[0]) * this.aspect, dy = p1[1] - p0[1];
    const sp = Math.hypot(dx, dy);
    const lim = sp > 0.12 ? 0.12 / sp : 1;
    let u = this.use(this.prog.splat);
    gl.uniform1f(u.uAspect, this.aspect);
    gl.uniform2f(u.uP0, p0[0], p0[1]); gl.uniform2f(u.uP1, p1[0], p1[1]);
    // velocity
    gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uTarget, this.bindTex(0, this.vel.read.tex));
    const f = c.splatForce * this.softness * strength * lim;
    gl.uniform3f(u.uColor, dx * f, dy * f, 0);
    gl.uniform1f(u.uRadius, c.velRadius * radiusMul); gl.uniform1f(u.uMax, 4000);
    this.draw(this.vel.write); this.vel.swap();
    // dye (reveal density)
    gl.uniform2fv(u.uTexel, this.dye.texel);
    gl.uniform1i(u.uTarget, this.bindTex(0, this.dye.read.tex));
    gl.uniform3f(u.uColor, c.dye.amount * strength, 0, 0);
    gl.uniform1f(u.uRadius, c.splatRadius * radiusMul); gl.uniform1f(u.uMax, c.dye.max);
    this.draw(this.dye.write); this.dye.swap();
  }

  step(dt) {
    const gl = this.gl, c = this.cfg;
    dt = Math.min(dt, 1 / 30);
    const v = this.viscosity;
    const velDiss = 2.2 - v * 1.9;        // crisp → silky
    const curl = (34 - v * 20) * this.softness;
    let u;
    // curl + vorticity confinement
    u = this.use(this.prog.curl); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uVel, this.bindTex(0, this.vel.read.tex)); this.draw(this.curlF);
    u = this.use(this.prog.vort); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uVel, this.bindTex(0, this.vel.read.tex));
    gl.uniform1i(u.uCurl, this.bindTex(1, this.curlF.tex));
    gl.uniform1f(u.uCurlAmt, curl); gl.uniform1f(u.uDt, dt);
    this.draw(this.vel.write); this.vel.swap();
    // divergence
    u = this.use(this.prog.div); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uVel, this.bindTex(0, this.vel.read.tex)); this.draw(this.divF);
    // pressure decay
    u = this.use(this.prog.clear); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uTex, this.bindTex(0, this.pres.read.tex)); gl.uniform1f(u.uValue, c.pressure);
    this.draw(this.pres.write); this.pres.swap();
    // Jacobi pressure projection
    u = this.use(this.prog.pressure); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uDiv, this.bindTex(1, this.divF.tex));
    for (let i = 0; i < this.jacobi; i++) {
      gl.uniform1i(u.uPressure, this.bindTex(0, this.pres.read.tex));
      this.draw(this.pres.write); this.pres.swap();
    }
    // gradient subtraction
    u = this.use(this.prog.grad); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform1i(u.uPressure, this.bindTex(0, this.pres.read.tex));
    gl.uniform1i(u.uVel, this.bindTex(1, this.vel.read.tex));
    this.draw(this.vel.write); this.vel.swap();
    // advect velocity
    u = this.use(this.prog.advect); gl.uniform2fv(u.uTexel, this.vel.texel);
    gl.uniform2fv(u.uVelTexel, this.vel.texel);
    gl.uniform1i(u.uVel, this.bindTex(0, this.vel.read.tex));
    gl.uniform1i(u.uSrc, this.bindTex(0, this.vel.read.tex));
    gl.uniform1f(u.uDt, dt); gl.uniform1f(u.uDiss, velDiss); gl.uniform1f(u.uContract, 0); gl.uniform1f(u.uDye, 0);
    this.draw(this.vel.write); this.vel.swap();
    // advect + heal the dye density
    gl.uniform2fv(u.uTexel, this.dye.texel);
    gl.uniform1i(u.uVel, this.bindTex(0, this.vel.read.tex));
    gl.uniform1i(u.uSrc, this.bindTex(1, this.dye.read.tex));
    const h = this.heal ? c.heal : { dissipation: 0, contract: 0 };
    gl.uniform1f(u.uDiss, h.dissipation); gl.uniform1f(u.uContract, h.contract); gl.uniform1f(u.uDye, 1);
    this.draw(this.dye.write); this.dye.swap();
  }

  clear() {
    const gl = this.gl;
    for (const f of [this.vel.read, this.vel.write, this.dye.read, this.dye.write, this.pres.read, this.pres.write]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo); gl.viewport(0, 0, f.w, f.h);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    }
  }
}
