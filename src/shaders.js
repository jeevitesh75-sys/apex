// All GLSL for the fluid simulation and the layered composite.
const HEAD = '#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n';

export const VERT = `#version 300 es
precision highp float;
in vec2 aPos;
uniform vec2 uTexel;
out vec2 vUv; out vec2 vL; out vec2 vR; out vec2 vT; out vec2 vB;
void main(){
  vUv = aPos*0.5+0.5;
  vL = vUv - vec2(uTexel.x,0.); vR = vUv + vec2(uTexel.x,0.);
  vT = vUv + vec2(0.,uTexel.y); vB = vUv - vec2(0.,uTexel.y);
  gl_Position = vec4(aPos,0.,1.);
}`;

const IN = 'in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB; out vec4 o;\n';

export const COPY = HEAD + IN + `uniform sampler2D uTex; void main(){ o = texture(uTex, vUv); }`;
export const CLEAR = HEAD + IN + `uniform sampler2D uTex; uniform float uValue; void main(){ o = uValue*texture(uTex, vUv); }`;

// segment splat — unbroken streaks even on ultra-fast swipes
export const SPLAT = HEAD + IN + `
uniform sampler2D uTarget; uniform float uAspect; uniform vec2 uP0; uniform vec2 uP1;
uniform vec3 uColor; uniform float uRadius; uniform float uMax;
void main(){
  vec2 ab = uP1-uP0; ab.x *= uAspect;
  vec2 pa = vUv-uP0; pa.x *= uAspect;
  float dd = dot(ab,ab);
  float h = dd < 1e-9 ? 0. : clamp(dot(pa,ab)/dd, 0., 1.);
  vec2 d = pa - ab*h;
  float g = exp(-dot(d,d)/uRadius);
  vec3 base = texture(uTarget, vUv).xyz;
  o = vec4(min(base + uColor*g, vec3(uMax)), 1.);
  o.xyz = max(o.xyz, vec3(-uMax));
}`;

export const CURL = HEAD + IN + `
uniform sampler2D uVel;
void main(){
  float L = texture(uVel,vL).y; float R = texture(uVel,vR).y;
  float T = texture(uVel,vT).x; float B = texture(uVel,vB).x;
  o = vec4(0.5*(R-L-T+B), 0., 0., 1.);
}`;

export const VORT = HEAD + IN + `
uniform sampler2D uVel; uniform sampler2D uCurl; uniform float uCurlAmt; uniform float uDt;
void main(){
  float L = texture(uCurl,vL).x; float R = texture(uCurl,vR).x;
  float T = texture(uCurl,vT).x; float B = texture(uCurl,vB).x;
  float C = texture(uCurl,vUv).x;
  vec2 f = 0.5*vec2(abs(T)-abs(B), abs(R)-abs(L));
  f /= length(f)+0.0001; f *= uCurlAmt*C; f.y *= -1.;
  vec2 v = texture(uVel,vUv).xy + f*uDt;
  o = vec4(clamp(v,-1000.,1000.), 0., 1.);
}`;

export const DIV = HEAD + IN + `
uniform sampler2D uVel;
void main(){
  float L = texture(uVel,vL).x; float R = texture(uVel,vR).x;
  float T = texture(uVel,vT).y; float B = texture(uVel,vB).y;
  vec2 C = texture(uVel,vUv).xy;
  if(vL.x<0.) L=-C.x; if(vR.x>1.) R=-C.x; if(vT.y>1.) T=-C.y; if(vB.y<0.) B=-C.y;
  o = vec4(0.5*(R-L+T-B), 0., 0., 1.);
}`;

export const PRESSURE = HEAD + IN + `
uniform sampler2D uPressure; uniform sampler2D uDiv;
void main(){
  float L = texture(uPressure,vL).x; float R = texture(uPressure,vR).x;
  float T = texture(uPressure,vT).x; float B = texture(uPressure,vB).x;
  float d = texture(uDiv,vUv).x;
  o = vec4((L+R+B+T-d)*0.25, 0., 0., 1.);
}`;

export const GRAD = HEAD + IN + `
uniform sampler2D uPressure; uniform sampler2D uVel;
void main(){
  float L = texture(uPressure,vL).x; float R = texture(uPressure,vR).x;
  float T = texture(uPressure,vT).x; float B = texture(uPressure,vB).x;
  vec2 v = texture(uVel,vUv).xy - vec2(R-L, T-B);
  o = vec4(v,0.,1.);
}`;

export const ADVECT = HEAD + IN + `
uniform sampler2D uVel; uniform sampler2D uSrc; uniform vec2 uVelTexel;
uniform float uDt; uniform float uDiss; uniform float uContract; uniform float uDye;
void main(){
  vec2 coord = vUv - uDt*texture(uVel,vUv).xy*uVelTexel;
  vec4 r = texture(uSrc, coord) / (1.0 + uDiss*uDt);
  if(uDye > 0.5) r.x = max(r.x - uContract*uDt, 0.);
  o = r;
}`;

// ── composite ────────────────────────────────────────────────
export const COMPOSITE = HEAD + IN + `
uniform sampler2D uDye, uVel, uPortrait, uHelA, uHelB, uGhost;
uniform vec2 uRes;          // canvas px
uniform vec4 uFrame;        // art frame in screen uv: x,y,w,h
uniform vec2 uDyeTexel;
uniform vec2 uHead;         // head centre in screen uv
uniform float uAspect, uTime, uMixH, uPulseR, uThresh;
uniform float uDrift, uChroma, uRefr, uGrain, uGhostOn, uGhostFromAlpha, uPulseK, uHeadCut;

float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
}
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(7.1,3.7); a*=.5; } return s; }

float pulseField(vec2 uv){
  if(uPulseR <= 0.001) return 0.;
  vec2 q = uv - uHead; q.x *= uAspect;
  float r = length(q) + (fbm(q*5.5 + uTime*.4) - .5)*0.16;
  return clamp((uPulseR - r)*18., 0., 1.);
}
float field(vec2 uv){ return max(texture(uDye, uv).r, pulseField(uv)); }

vec4 tx(sampler2D t, vec2 f){
  float ins = step(0.,f.x)*step(f.x,1.)*step(0.,f.y)*step(f.y,1.);
  return texture(t, f)*ins;
}
// premultiplied layer with per-channel offset (chromatic split)
vec4 txc(sampler2D t, vec2 f, vec2 ca){
  vec4 a = tx(t, f+ca), b = tx(t, f), c = tx(t, f-ca);
  return vec4(a.r, b.g, c.b, b.a);
}

void main(){
  vec2 uv = vUv;
  // ── background studio white + topographic contours (nudged by the flow)
  vec3 bg = mix(vec3(.973,.973,.961), vec3(1.), smoothstep(0.,1., uv.y*.85 + .12*uv.x));
  vec2 vel = texture(uVel, uv).xy;
  vec2 cp = vec2(uv.x*uAspect, uv.y)*1.65 - vel*0.0011;
  cp += vec2(sin(uTime*.05), cos(uTime*.04))*0.35*uDrift;
  float f = fbm(cp + vec2(uTime*.004*uDrift, 0.)) + .06*sin(uTime*.18*uDrift + cp.x*2.);
  float v = f*14.;
  float gl = abs(fract(v)-.5)/max(fwidth(v),1e-4);
  float line = 1. - clamp(gl-.35, 0., 1.);
  bg = mix(bg, vec3(.898,.906,.886), line*.9);

  // ── frame (pixel-locked art layers)
  vec2 fuv = (uv - uFrame.xy)/uFrame.zw;

  // ── liquid field + meniscus
  float d = field(uv);
  vec2 tx2 = uDyeTexel*1.6;
  float dl = field(uv-vec2(tx2.x,0.)), dr = field(uv+vec2(tx2.x,0.));
  float db = field(uv-vec2(0.,tx2.y)), dt = field(uv+vec2(0.,tx2.y));
  vec2 g = vec2(dr-dl, dt-db);
  float th = uThresh;
  float band = exp(-pow((d-th)/.16, 2.));
  float sp = clamp(length(vel)*.012, 0., 1.);
  vec2 rf = fuv + g*band*uRefr/uFrame.zw*0.5;
  vec2 dirv = normalize(vel+vec2(1e-5));
  vec2 ca = dirv*(.0045*sp*band*uChroma)/uFrame.zw*0.25;

  vec4 P = txc(uPortrait, rf, ca);
  vec4 H = txc(uHelA, rf, ca);
  if(uMixH > .001){ vec4 H2 = txc(uHelB, rf, ca); H = mix(H, H2, uMixH); }

  float aa = max(fwidth(d)*.8, .0015);
  float m = smoothstep(th-aa, th+aa, d);

  vec3 col = bg;
  col = col*(1.-P.a) + P.rgb;
  // portrait with the head removed (neck/jacket only) — used under the revealed helmet so no hair pokes out
  float body = smoothstep(uHeadCut+.035, uHeadCut-.01, fuv.y);
  vec3 colNoHead = bg*(1.-P.a*body) + P.rgb*body;

  // ghost silhouette (bare head only)
  float gh;
  if(uGhostFromAlpha > .5){
    vec2 o1 = vec2(1.6)/(uRes*uFrame.zw);
    float a1 = tx(uHelA, fuv+vec2(o1.x,0.)).a, a2 = tx(uHelA, fuv-vec2(o1.x,0.)).a;
    float a3 = tx(uHelA, fuv+vec2(0.,o1.y)).a, a4 = tx(uHelA, fuv-vec2(0.,o1.y)).a;
    gh = clamp((abs(a1-a2)+abs(a3-a4))*1.4, 0., 1.);
  } else gh = tx(uGhost, rf).a;
  float shim = .72 + .28*sin(uTime*.9 + fuv.y*9.);
  col = mix(col, vec3(.659,.675,.643), gh*.6*shim*(1.-m)*uGhostOn);

  // soft wet shadow hugging the outside of the cut
  float outer = (1.-m) * exp(-pow((d-th+.09)/.1, 2.));
  col *= 1. - .07*outer;

  // reveal the helmet
  vec3 withH = colNoHead*(1.-H.a) + H.rgb;
  col = mix(col, withH, m);

  // glossy meniscus glint + micro shade
  vec2 n = normalize(g + vec2(1e-5));
  float edge = 1. - smoothstep(0., aa*3.2 + .006, abs(d-th));
  float s1 = pow(max(dot(n, normalize(vec2(-.55,.84))), 0.), 7.);
  float s2 = pow(max(dot(n, normalize(vec2(.6,-.8))), 0.), 7.);
  float gmag = clamp(length(g)*9., 0., 1.);
  col += vec3(1.)*s1*edge*.55*gmag;
  col -= vec3(.16,.16,.15)*s2*edge*.5*gmag;

  // film grain (ultra fine)
  col += (hash(gl_FragCoord.xy + fract(uTime)*91.7) - .5) * .018 * uGrain;
  o = vec4(clamp(col,0.,1.), 1.);
}`;

// plain RGBA8 fallback uses the same composite; velocity texture is just zero.
