// Fallback for GPUs that cannot render to float textures (old iOS / Android):
// a cheap RGBA8 brush-trail mask drives the very same composite shader, so no black screens.
export class LiteFluid {
  constructor(gl, cfg) {
    this.gl = gl; this.cfg = cfg; this.aspect = 1; this.heal = true; this.viscosity = 0.5; this.softness = 1;
    this.c = document.createElement('canvas'); this.c.width = 256; this.c.height = 256;
    this.g = this.c.getContext('2d');
    const mk = (src) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.dyeTex = mk(); this.velTex = mk();
    gl.bindTexture(gl.TEXTURE_2D, this.velTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 0, 255]));
    this.dye = { texel: [1 / 256, 1 / 256], read: { tex: this.dyeTex } };
    this.vel = { texel: [1 / 256, 1 / 256], read: { tex: this.velTex } };
    this.lite = true; this.sim = 128; this.dyeRes = 256; this.jacobi = 0;
    this.clear();
  }
  resize(a) { this.aspect = a; }
  setQuality() {}
  clear() { this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 256, 256); this.upload(); }
  splat(p0, p1, strength = 1, radiusMul = 1) {
    const g = this.g, W = 256;
    const r = Math.sqrt(this.cfg.splatRadius * radiusMul * 0.7) * 1.1 * W / 1; // in dye px (height = 1)
    const dx = (p1[0] - p0[0]) * W, dy = (1 - p1[1] - (1 - p0[1])) * W;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.35)));
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = (p0[0] + (p1[0] - p0[0]) * t) * W, y = (1 - (p0[1] + (p1[1] - p0[1]) * t)) * W;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 1.6);
      gr.addColorStop(0, `rgba(255,255,255,${0.9 * strength})`); gr.addColorStop(0.6, `rgba(255,255,255,${0.55 * strength})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.6, 0, 6.28); g.fill();
    }
  }
  step(dt) {
    if (this.heal) { this.g.fillStyle = `rgba(0,0,0,${Math.min(0.2, 0.9 * dt)})`; this.g.fillRect(0, 0, 256, 256); }
    this.upload();
  }
  upload() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.dyeTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.c);
  }
}
