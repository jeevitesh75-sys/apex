import '@fontsource/anton/400.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/space-grotesk/500.css';
import '@fontsource/space-grotesk/700.css';
import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { CONFIG } from './config.js';
import { drawPortrait, drawHelmet, drawGhost, drawThumb } from './art.js';
import { Fluid, compile, supportsFloatRT } from './fluid.js';
import { LiteFluid } from './lite.js';
import { VERT, COMPOSITE } from './shaders.js';
import { Sfx } from './audio.js';
import { initUI } from './ui.js';

const $ = (s) => document.querySelector(s);
const qs = new URLSearchParams(location.search);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const isMobile = () => coarse || innerWidth < 720;
const sfx = new Sfx();
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

// ── loader choreography ─────────────────────────────────────
const ldNum = $('.ld-num'), ldFill = $('.ld-fill');
const prog = { v: 0 };
const setProg = (to) => gsap.to(prog, { v: to, duration: 0.5, ease: 'power2.out', onUpdate: () => { ldNum.textContent = String(Math.round(prog.v * 100)).padStart(3, '0'); ldFill.style.transform = `scaleX(${prog.v})`; } });
gsap.fromTo('.ld-w i', { yPercent: 105 }, { yPercent: 0, duration: 0.9, stagger: 0.1, ease: 'power4.out', delay: 0.05 });
for (const id of ['#ld-shell', '#ld-visor']) {
  const p = $(id), L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
  gsap.to(p, { strokeDashoffset: 0, duration: 1.7, ease: 'power2.inOut', delay: id === '#ld-visor' ? 0.3 : 0 });
}

// ── boot ────────────────────────────────────────────────────
async function boot() {
  const mob = isMobile();
  const scale = mob ? CONFIG.art.mobileScale : 1;
  await nextFrame();
  const art = {};
  art.portrait = drawPortrait(scale); setProg(0.25); await nextFrame();
  art.helmets = [];
  for (let i = 0; i < CONFIG.liveries.length; i++) { { const L = CONFIG.liveries[i]; if (L.image) { const c = document.createElement('canvas'); c.width = Math.round(CONFIG.art.width * scale); c.height = Math.round(CONFIG.art.height * scale); art.helmets.push(c); } else art.helmets.push(drawHelmet(L, scale, i + 1)); } setProg(0.25 + 0.15 * (i + 1)); await nextFrame(); }
  art.ghost = drawGhost(scale);
  // real helmet PNGs from config.liveries[].image replace the procedural ones
  const loadImg0 = (url) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
  const base = import.meta.env.BASE_URL;
  const thumbCrop = [];
  for (let i = 0; i < CONFIG.liveries.length; i++) {
    const L = CONFIG.liveries[i]; if (!L.image) continue;
    try {
      const im = await loadImg0(base + L.image);
      const c = document.createElement('canvas'); c.width = art.helmets[i].width; c.height = art.helmets[i].height;
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); art.helmets[i] = c; thumbCrop[i] = L.crop;
    } catch (e) { console.warn('helmet png failed', L.image, e); }
  }
  const realHelmets = thumbCrop.some(Boolean);
  setProg(0.75);
  const thumbs = art.helmets.map((c, i) => drawThumb(c, thumbCrop[i]));

  // optional real PNGs from config
  const loadImg = (url) => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = url; });
  let customPortrait = null, customHelmet = null;
  try { if (CONFIG.images.portrait) customPortrait = await loadImg(CONFIG.images.portrait); } catch (e) { console.warn('portrait png failed, using built-in', e); }
  try { if (CONFIG.images.helmet) customHelmet = await loadImg(CONFIG.images.helmet); } catch (e) { console.warn('helmet png failed, using built-in', e); }

  // ── WebGL2
  const canvas = $('#gl');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return fallbackStatic(art.portrait);
  const floatOK = supportsFloatRT(gl);
  const preset = mob ? CONFIG.fluid.mobile : CONFIG.fluid.desktop;
  const fl = floatOK ? new Fluid(gl, CONFIG.fluid, preset) : new LiteFluid(gl, CONFIG.fluid);
  fl.softness = reduce ? 0.55 : 1;

  const comp = compile(gl, VERT, COMPOSITE);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // textures (premultiplied alpha, mipmapped, freed when swapped)
  const makeTex = (src) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  const del = (t) => t && gl.deleteTexture(t);
  const builtin = { portrait: makeTex(art.portrait), helmets: art.helmets.map(makeTex), ghost: makeTex(art.ghost) };
  const S = {
    portraitTex: builtin.portrait, portraitCustom: false,
    aspect: art.portrait.width / art.portrait.height,
    helm: [...builtin.helmets], customHelm: null,
    cur: 0, A: builtin.helmets[0], B: builtin.helmets[0], mixH: 0, ghostFromAlpha: 0,
    heal: true, healScale: 1,
  };
  if (realHelmets) S.ghostFromAlpha = 1;
  if (customPortrait) { S.portraitTex = makeTex(customPortrait); S.portraitCustom = true; S.aspect = customPortrait.width / customPortrait.height; }
  if (customHelmet) { S.customHelm = makeTex(customHelmet); S.helm.push(S.customHelm); S.A = S.B = S.customHelm; S.cur = S.helm.length - 1; S.ghostFromAlpha = 1; }
  setProg(1);

  // ── layout
  const hero = $('#hero'), hit = $('#hit');
  const F = { x: 0, y: 0, w: 1, h: 1, vw: 1, vh: 1, dpr: 1 };
  let dprMax = mob ? 1.5 : 2;
  function layout() {
    const r = hero.getBoundingClientRect(); const vw = r.width, vh = r.height;
    const dpr = Math.min(window.devicePixelRatio || 1, dprMax);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    F.vw = vw; F.vh = vh; F.dpr = dpr;
    let H = vh * 0.96, W = H * S.aspect;
    if (vw < 720) { W = Math.min(vw * 1.5, vh * 0.98 * S.aspect); H = W / S.aspect; }
    else if (W > vw * 0.94) { W = vw * 0.94; H = W / S.aspect; }
    F.w = W / vw; F.h = H / vh; F.x = (vw - W) / 2 / vw; F.y = 0;
    fl.resize(vw / vh);
  }
  layout();
  new ResizeObserver(layout).observe(hero);
  const headScreen = () => [F.x + CONFIG.head.x * F.w, F.y + (1 - CONFIG.head.y) * F.h];

  // ── scroll
  let lenis = null;
  if (!reduce) {
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);
  }
  const api = {
    sfx, lenis, thumbs, isMobile: mob,
    scrollTo(sel, cb) {
      const el = typeof sel === 'string' ? $(sel) : sel; if (!el) return;
      if (lenis) lenis.scrollTo(el, { duration: 1.2, onComplete: cb });
      else { el.scrollIntoView({ behavior: 'smooth' }); cb && setTimeout(cb, 700); }
    },
  };

  // ── livery / pulse / modes
  let mixTween = null;
  api.setLivery = (i) => {
    if (i >= CONFIG.liveries.length || i === S.cur) return;
    if (mixTween) { mixTween.kill(); S.A = S.B; S.mixH = 0; }
    const tgt = S.helm[i];
    S.cur = i; S.B = tgt; S.ghostFromAlpha = realHelmets ? 1 : 0;
    mixTween = gsap.to(S, { mixH: 1, duration: 0.85, ease: 'power2.inOut', onComplete: () => { S.A = tgt; S.mixH = 0; mixTween = null; } });
    api.markCard?.(i);
  };
  const P = { t: -1, up: 0, hold: 0, down: 0, r: 0, freeze: false };
  api.pulse = (o) => {
    const c = Object.assign({}, CONFIG.pulse, o || {});
    Object.assign(P, { t: 0, up: c.up, hold: c.hold, down: c.down, R: c.radius });
    sfx.pulse();
    // radial burst of liquid around the head
    const h = headScreen();
    if (fl.step && !fl.lite) for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.283 + Math.random() * 0.4, r0 = 0.05, r1 = 0.28 + Math.random() * 0.12;
      fl.splat([h[0] + Math.cos(a) * r0 / (F.vw / F.vh), h[1] + Math.sin(a) * r0], [h[0] + Math.cos(a) * r1 / (F.vw / F.vh), h[1] + Math.sin(a) * r1], 1, 1.2);
    }
  };
  api.clear = () => { fl.clear(); P.t = -1; sfx.click(); };
  api.setHeal = (h) => { S.heal = h; fl.heal = h; };
  api.setVisc = (v) => { fl.viscosity = v; };
  api.setHealSpeed = (v) => { S.healScale = 0.25 + (v * 2.2); };
  CONFIG._healBase = { ...CONFIG.fluid.heal };

  // asset swapper
  const readFile = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = fr.result; }; fr.onerror = rej; fr.readAsDataURL(file); });
  api.swapPortrait = async (f) => {
    try { const img = await readFile(f); if (S.portraitCustom) del(S.portraitTex); S.portraitTex = makeTex(img); S.portraitCustom = true; S.aspect = img.width / img.height; layout(); return true; } catch { return false; }
  };
  api.swapHelmet = async (f) => {
    try {
      const img = await readFile(f); if (S.customHelm) { const k = S.helm.indexOf(S.customHelm); del(S.customHelm); S.helm.splice(k, 1); }
      S.customHelm = makeTex(img); S.helm.push(S.customHelm); S.A = S.B = S.customHelm; S.mixH = 0; S.cur = S.helm.length - 1; S.ghostFromAlpha = 1; return true;
    } catch { return false; }
  };
  api.resetAssets = () => {
    if (S.portraitCustom) { del(S.portraitTex); S.portraitTex = builtin.portrait; S.portraitCustom = false; S.aspect = art.portrait.width / art.portrait.height; layout(); }
    if (S.customHelm) { del(S.customHelm); S.helm.length = builtin.helmets.length; S.customHelm = null; }
    S.cur = 0; S.A = S.B = S.helm[0]; S.mixH = 0; S.ghostFromAlpha = realHelmets ? 1 : 0; api.markCard?.(0);
  };


  // ── scroll helmet: the chosen livery follows you down the page, spinning in 3D
  {
    const el = document.createElement('div'); el.id = 'scrollHelmet';
    const im = document.createElement('img'); im.alt = ''; el.appendChild(im); document.body.appendChild(el);
    const setImg = () => { const t = api.thumbs[Math.min(S.cur, api.thumbs.length - 1)]; im.src = t.toDataURL('image/png'); };
    setImg();
    const sl = api.setLivery; api.setLivery = (i) => { sl(i); setImg(); gsap.fromTo(im, { rotateY: -180, scale: 0.7 }, { rotateY: 0, scale: 1, duration: 0.9, ease: 'power3.out' }); };
    let cur = { p: 0, y: 0 };
    gsap.ticker.add(() => {
      const vh = innerHeight, vw = innerWidth, max = Math.max(1, document.documentElement.scrollHeight - vh);
      const sy = scrollY, t = sy / max;
      const hero = Math.min(1, Math.max(0, (sy - vh * 0.35) / (vh * 0.5)));
      const end = Math.min(1, Math.max(0, (max - sy) / (vh * 0.6)));
      cur.p += (t - cur.p) * 0.08; cur.y += (sy - cur.y) * 0.12;
      const small = vw < 720, w = small ? 90 : Math.min(190, vw * 0.14);
      const x = vw * (0.5 + 0.38 * Math.sin(cur.p * Math.PI * 5)) - w / 2;
      const y = vh * (0.55 + 0.12 * Math.cos(cur.p * Math.PI * 7)) - w * 0.58;
      el.style.width = w + 'px';
      el.style.opacity = (hero * end * (small ? 0.55 : 1)).toFixed(3);
      el.style.transform = `translate3d(${x}px,${y}px,0) rotateZ(${Math.sin(cur.p * 18) * 9}deg)`;
      im.style.transform = `rotateY(${cur.p * 1080}deg) scale(${1 + Math.sin(cur.p * 12) * 0.12})`;
    });
  }

  const ui = initUI(api);
  $('#sfxBtn').addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); $('#sfxBtn').setAttribute('aria-pressed', String(!sfx.muted)); });
  $('#pulseBtn').addEventListener('click', () => api.pulse());
  window.addEventListener('keydown', () => sfx.unlock());

  // ── pointer → fluid
  const queue = []; const ptr = { uv: null, speed: 0 };
  let interacted = false;
  const hint = $('#hint');
  const touched = () => { if (interacted) return; interacted = true; gsap.to(hint, { opacity: 0, duration: 0.6 }); };
  const toUV = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
  const blocked = (e) => !!e.target.closest?.('button,a,.drawer,.overlay,.ctrl,.badge') || document.body.classList.contains('locked');
  function move(e) {
    if (blocked(e)) { ptr.uv = null; return; }
    const p = toUV(e);
    if (ptr.uv) { queue.push([ptr.uv, p]); touched(); }
    ptr.uv = p;
  }
  hero.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e); });
  hero.addEventListener('pointerleave', () => { ptr.uv = null; });
  hero.addEventListener('dblclick', (e) => { if (!blocked(e)) api.pulse(); });
  let lastTap = 0, tapStart = 0, tapXY = [0, 0];
  hit.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; ptr.uv = toUV(e); tapStart = performance.now(); tapXY = [e.clientX, e.clientY]; sfx.unlock(); });
  hit.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') move(e); });
  const end = (e) => {
    if (e.pointerType === 'mouse') return; ptr.uv = null;
    const now = performance.now();
    if (e.type === 'pointerup' && now - tapStart < 260 && Math.hypot(e.clientX - tapXY[0], e.clientY - tapXY[1]) < 14) {
      if (now - lastTap < 340) { api.pulse(); lastTap = 0; } else lastTap = now;
    }
  };
  hit.addEventListener('pointerup', end); hit.addEventListener('pointercancel', end);

  // ── adaptive quality governor
  let gAcc = 0, gN = 0, gT = 0, steps = 0;
  const governor = (dt) => {
    if (qs.has('noadapt') || fl.lite) return;
    gAcc += dt; gN++; gT += dt;
    if (gT < 2) return;
    const fps = gN / gAcc; gAcc = 0; gN = 0; gT = 0;
    if (fps < 40 && steps < 5) {
      steps++;
      const dye = Math.max(256, Math.round(fl.dyeRes * 0.75)), j = Math.max(6, fl.jacobi - 4);
      fl.setQuality(dye, j);
      if (steps >= 3) { dprMax = Math.max(1, dprMax - 0.4); layout(); }
    }
  };

  // ── dev states
  const state = qs.get('state'); const frozen = { v: false };
  if (qs.has('livery')) { const i = Math.max(0, Math.min(CONFIG.liveries.length - 1, +qs.get('livery') - 1)); S.cur = i; S.A = S.B = S.helm[i]; api.markCard?.(i); }
  if (qs.get('heal') === '0') { api.setHeal(false); }

  // scripted ribbon pose across the eyes + jaw (dev ?state=reveal)
  let script = null;
  function runRibbon() {
    const h = headScreen();
    const s1 = (t) => [h[0] + (-0.24 + 0.48 * t) * F.w, h[1] + 0.02 * F.h + Math.sin(t * 6.3) * 0.045 * F.h - t * 0.03 * F.h];
    const s2 = (t) => [h[0] + (0.22 - 0.44 * t) * F.w, h[1] - 0.2 * F.h + Math.sin(t * 5.2 + 1) * 0.04 * F.h - t * 0.02 * F.h];
    script = { f: 0, n: 52, s1, s2, p: null };
  }
  function scriptStep() {
    if (!script) return;
    const n = script.n, f = script.f;
    if (f < n) {
      const first = f < n / 2; const t = first ? f / (n / 2) : (f - n / 2) / (n / 2);
      const p = (first ? script.s1 : script.s2)(t);
      if (f === Math.floor(n / 2)) script.p = null;
      if (script.p) queue.push([script.p, p]); script.p = p;
    } else if (f > n + 34) { script = null; frozen.v = true; return; }
    script.f++;
  }

  // ── main loop
  let last = performance.now(), time = 0, energy = 0, visible = true, frames = 0, fpsT = 0, fpsN = 0;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(hero);
  const fpsEl = $('#fps');
  const easeOut = (x) => 1 - Math.pow(1 - x, 3), easeIO = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  const U = comp.u;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!visible) return;
    time += dt; fpsT += dt; fpsN++;
    governor(dt);
    if (fpsT >= 0.5) { fpsEl.textContent = `${Math.round(fpsN / fpsT)} FPS · ${fl.sim}/${fl.dyeRes}`; fpsT = 0; fpsN = 0; }

    // pulse timeline
    let pulseR = 0;
    if (P.t >= 0) {
      if (!(P.freeze && P.t > P.up + P.hold * 0.5)) P.t += dt;
      const { up, hold, down, R } = P;
      if (P.t < up) pulseR = R * easeOut(P.t / up);
      else if (P.t < up + hold) pulseR = R;
      else if (P.t < up + hold + down) pulseR = R * (1 - easeIO((P.t - up - hold) / down));
      else { P.t = -1; pulseR = 0; }
    }

    scriptStep();
    if (!frozen.v) {
      // paint queued segments (merge extras so fast flicks never gap or stall)
      let segs = queue.splice(0, queue.length);
      if (segs.length > 8) { const keep = segs.slice(0, 7); keep.push([segs[7][0], segs[segs.length - 1][1]]); segs = keep; }
      let len = 0;
      for (const [a, b] of segs) { fl.splat(a, b, 1, 1); len += Math.hypot((b[0] - a[0]) * (F.vw / F.vh), b[1] - a[1]); }
      ptr.speed = len / Math.max(dt, 1e-3);
      const heal = CONFIG.fluid.heal; const base = CONFIG._healBase;
      heal.dissipation = base.dissipation * S.healScale; heal.contract = base.contract * S.healScale;
      fl.step(dt);
    }
    energy += (Math.min(1, ptr.speed * 0.5) - energy) * Math.min(1, dt * 8);
    sfx.update(frozen.v ? 0 : energy * (reduce ? 0.6 : 1));
    ptr.speed *= 0.8;

    // composite
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(comp.p); gl.bindVertexArray(vao);
    const bind = (u, unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U[u], unit); };
    bind('uDye', 0, fl.dye.read.tex); bind('uVel', 1, fl.vel.read.tex); bind('uPortrait', 2, S.portraitTex);
    bind('uHelA', 3, S.A); bind('uHelB', 4, S.B); bind('uGhost', 5, builtin.ghost);
    const h = headScreen();
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform4f(U.uFrame, F.x, F.y, F.w, F.h);
    gl.uniform2fv(U.uDyeTexel, fl.dye.texel);
    gl.uniform2f(U.uHead, h[0], h[1]);
    gl.uniform1f(U.uAspect, F.vw / F.vh); gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uMixH, S.mixH); gl.uniform1f(U.uPulseR, pulseR); gl.uniform1f(U.uThresh, CONFIG.fluid.threshold);
    gl.uniform1f(U.uDrift, reduce ? 0 : 1); gl.uniform1f(U.uChroma, reduce ? 0.4 : 1);
    gl.uniform1f(U.uRefr, reduce ? 0.6 : 1); gl.uniform1f(U.uGrain, 1);
    gl.uniform1f(U.uHeadCut, 1 - CONFIG.headCut); gl.uniform1f(U.uGhostOn, 1); gl.uniform1f(U.uGhostFromAlpha, S.ghostFromAlpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frames++;
  }

  // hit zone on phones: portrait area only, side margins stay scrollable
  const sizeHit = () => { if (!coarse) return; };
  sizeHit();

  // ── intro
  document.body.classList.remove('is-loading');
  const wrap = $('#glWrap'); const hs = headScreen();
  const cx = (hs[0] * 100).toFixed(1) + '%', cy = ((1 - hs[1]) * 100).toFixed(1) + '%';
  gsap.set(wrap, { clipPath: `circle(0% at ${cx} ${cy})` });
  requestAnimationFrame(frame);
  const intro = gsap.timeline({ delay: 0.6 });
  intro.to('#loader', { opacity: 0, duration: 0.55, ease: 'power2.inOut', onComplete: () => { $('#loader').style.display = 'none'; } }, 0.15)
    .to(wrap, { clipPath: `circle(150% at ${cx} ${cy})`, duration: 1.25, ease: 'power3.inOut' }, 0)
    .add(() => { /* no intro pulse ring — reveal is cursor-driven only */ }, 0.5)
    .from('.brand span', { yPercent: 110, duration: 0.8, stagger: 0.08, ease: 'power4.out' }, 0.9)
    .from('.mono,.bar-r > *', { y: -16, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' }, 1.0)
    .from('.badge,.ctrl', { y: 22, opacity: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out' }, 1.2)
    .from('.hint', { opacity: 0, duration: 0.8 }, 1.5);
  if (reduce) intro.progress(1);

  // dev states fire after the intro
  if (state === 'reveal') { setTimeout(runRibbon, 1000); }
  if (state === 'pulse') { setTimeout(() => { P.freeze = true; api.pulse({ up: 0.7, hold: 1.5, down: 1 }); }, 900); }
  if (state === 'rest') { /* nothing */ }
  const dr = qs.get('drawer'); if (dr) setTimeout(() => api.openDrawer(dr), 900);
  if (qs.has('scrollTo')) setTimeout(() => lenis ? lenis.scrollTo(qs.get('scrollTo'), { immediate: true }) : $(qs.get('scrollTo'))?.scrollIntoView(), 900);
  window.__apex = { S, P, fl, frozen, api };
}

function fallbackStatic(portrait) {
  document.body.classList.remove('is-loading'); $('#loader').style.display = 'none';
  const wrap = $('#glWrap'); wrap.innerHTML = ''; portrait.style.cssText = 'position:absolute;bottom:0;left:50%;transform:translateX(-50%);height:92%;width:auto;max-width:100%'; wrap.appendChild(portrait);
  $('#hint').textContent = 'WebGL2 is not available on this device';
}

boot().catch((e) => { console.error(e); document.body.classList.remove('is-loading'); $('#loader').style.display = 'none'; });
