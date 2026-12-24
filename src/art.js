// Procedural studio art — drawn offscreen, pixel-locked on one coordinate system.
// Design space is 1200 x 1600; everything is scaled to the real canvas size.
import { CONFIG } from './config.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mk(scale) {
  const c = document.createElement('canvas');
  c.width = Math.round(CONFIG.art.width * scale);
  c.height = Math.round(CONFIG.art.height * scale);
  const g = c.getContext('2d');
  g.scale(scale, scale);
  return { c, g };
}

function blobPath(g, cx, cy, R, rnd, stretch = 1.6) {
  const a = rnd() * 6.28, b = rnd() * 6.28, d = rnd() * 6.28, rot = rnd() * 6.28;
  const k1 = 0.25 + rnd() * 0.2, k2 = 0.15 + rnd() * 0.15, k3 = 0.08 + rnd() * 0.1;
  g.beginPath();
  for (let i = 0; i <= 48; i++) {
    const t = (i / 48) * Math.PI * 2;
    const r = R * (1 + k1 * Math.sin(2 * t + a) + k2 * Math.sin(3 * t + b) + k3 * Math.sin(5 * t + d));
    let x = Math.cos(t) * r * stretch, y = Math.sin(t) * r;
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const px = cx + x * cr - y * sr, py = cy + x * sr + y * cr;
    i ? g.lineTo(px, py) : g.moveTo(px, py);
  }
  g.closePath();
}

// ── shared silhouettes ────────────────────────────────────────
const SHELL = (g) => {
  g.beginPath();
  g.moveTo(600, 290);
  g.bezierCurveTo(790, 290, 882, 430, 882, 610);
  g.bezierCurveTo(882, 770, 850, 900, 792, 985);
  g.bezierCurveTo(742, 1042, 664, 1056, 600, 1056);
  g.bezierCurveTo(536, 1056, 458, 1042, 408, 985);
  g.bezierCurveTo(350, 900, 318, 770, 318, 610);
  g.bezierCurveTo(318, 430, 410, 290, 600, 290);
  g.closePath();
};
const VISOR = (g) => {
  g.beginPath();
  g.moveTo(368, 566);
  g.bezierCurveTo(440, 536, 520, 524, 600, 524);
  g.bezierCurveTo(680, 524, 760, 536, 832, 566);
  g.bezierCurveTo(846, 626, 840, 694, 804, 736);
  g.bezierCurveTo(744, 772, 672, 782, 600, 782);
  g.bezierCurveTo(528, 782, 456, 772, 396, 736);
  g.bezierCurveTo(360, 694, 354, 626, 368, 566);
  g.closePath();
};

// ── PORTRAIT ──────────────────────────────────────────────────
export function drawPortrait(scale = 1) {
  const { c, g } = mk(scale);
  const rnd = rng(7);

  // jacket / shoulders
  g.save();
  g.beginPath();
  g.moveTo(20, 1600);
  g.bezierCurveTo(40, 1340, 190, 1150, 420, 1075);
  g.lineTo(780, 1075);
  g.bezierCurveTo(1010, 1150, 1160, 1340, 1180, 1600);
  g.closePath();
  g.clip();
  const jg = g.createLinearGradient(0, 1050, 0, 1600);
  jg.addColorStop(0, '#34323a'); jg.addColorStop(1, '#1f1e23');
  g.fillStyle = jg; g.fillRect(0, 1000, 1200, 600);
  // organic camo pattern
  const tones = ['#8a8790', '#6b6870', '#55535b', '#9b98a0', '#15141a'];
  for (let i = 0; i < 230; i++) {
    const x = rnd() * 1200, y = 1060 + rnd() * 560;
    g.fillStyle = tones[(rnd() * tones.length) | 0];
    g.globalAlpha = 0.55 + rnd() * 0.4;
    blobPath(g, x, y, 14 + rnd() * 42, rnd, 1.2 + rnd() * 1.6);
    g.fill();
  }
  g.globalAlpha = 1;
  // fold shading
  const sh = g.createRadialGradient(600, 1350, 120, 600, 1350, 700);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = sh; g.fillRect(0, 1000, 1200, 600);
  g.restore();

  // neck
  g.save();
  const ng = g.createLinearGradient(505, 0, 695, 0);
  ng.addColorStop(0, '#a9704e'); ng.addColorStop(0.5, '#c58b66'); ng.addColorStop(1, '#9b6445');
  g.fillStyle = ng;
  g.beginPath(); g.moveTo(500, 840); g.lineTo(700, 840); g.lineTo(716, 1085); g.lineTo(484, 1085); g.closePath(); g.fill();
  const ns = g.createLinearGradient(0, 860, 0, 1010);
  ns.addColorStop(0, 'rgba(60,28,16,0.75)'); ns.addColorStop(1, 'rgba(60,28,16,0)');
  g.fillStyle = ns; g.fillRect(480, 860, 240, 160);
  g.restore();

  // collar
  g.save();
  g.fillStyle = '#1b1a1f';
  g.beginPath();
  g.moveTo(430, 1070); g.bezierCurveTo(445, 1000, 480, 975, 520, 985);
  g.bezierCurveTo(560, 1030, 640, 1030, 680, 985);
  g.bezierCurveTo(720, 975, 755, 1000, 770, 1070);
  g.bezierCurveTo(700, 1110, 500, 1110, 430, 1070); g.closePath(); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#8f8c95'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.beginPath(); g.ellipse(600, 1010, 60, 12, 0, 0, 6.28); g.fill();
  g.restore();

  // ears
  for (const sx of [385, 815]) {
    const eg = g.createRadialGradient(sx, 665, 8, sx, 665, 70);
    eg.addColorStop(0, '#c98e69'); eg.addColorStop(1, '#a56a49');
    g.fillStyle = eg; g.beginPath(); g.ellipse(sx, 668, 36, 64, 0, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(110,52,32,0.45)';
    g.beginPath(); g.ellipse(sx + (sx < 600 ? 5 : -5), 672, 15, 36, 0, 0, 6.28); g.fill();
  }

  // face base
  const facePath = () => {
    g.beginPath();
    g.moveTo(600, 400);
    g.bezierCurveTo(742, 400, 816, 520, 812, 660);
    g.bezierCurveTo(810, 792, 742, 922, 600, 952);
    g.bezierCurveTo(458, 922, 390, 792, 388, 660);
    g.bezierCurveTo(384, 520, 458, 400, 600, 400);
    g.closePath();
  };
  g.save();
  facePath(); g.clip();
  const fg = g.createRadialGradient(585, 640, 40, 600, 660, 340);
  fg.addColorStop(0, '#e9b48c'); fg.addColorStop(0.55, '#d79e78'); fg.addColorStop(1, '#a96e4c');
  g.fillStyle = fg; g.fillRect(360, 380, 480, 600);
  // side shading
  for (const [x, a] of [[392, 0.5], [808, 0.62]]) {
    const sg = g.createLinearGradient(x, 0, x + (x < 600 ? 120 : -120), 0);
    sg.addColorStop(0, `rgba(70,32,18,${a})`); sg.addColorStop(1, 'rgba(70,32,18,0)');
    g.fillStyle = sg; g.fillRect(360, 400, 480, 580);
  }
  // cheek warmth
  for (const x of [498, 704]) {
    const cg = g.createRadialGradient(x, 790, 5, x, 790, 80);
    cg.addColorStop(0, 'rgba(214,110,96,0.28)'); cg.addColorStop(1, 'rgba(214,110,96,0)');
    g.fillStyle = cg; g.fillRect(x - 90, 700, 180, 180);
  }
  // forehead highlight & jaw shade
  const hg = g.createRadialGradient(610, 520, 10, 610, 520, 150);
  hg.addColorStop(0, 'rgba(255,230,205,0.35)'); hg.addColorStop(1, 'rgba(255,230,205,0)');
  g.fillStyle = hg; g.fillRect(440, 400, 340, 240);
  const jg2 = g.createLinearGradient(0, 850, 0, 955);
  jg2.addColorStop(0, 'rgba(80,38,22,0)'); jg2.addColorStop(1, 'rgba(80,38,22,0.6)');
  g.fillStyle = jg2; g.fillRect(380, 850, 440, 110);
  // stubble
  for (let i = 0; i < 5200; i++) {
    const x = 400 + rnd() * 400, y = 740 + rnd() * 212;
    const dx = (x - 600) / 215, dy = (y - 860) / 110;
    const inside = dx * dx * 0.7 + dy * dy < 1.0;
    const mouth = Math.abs(x - 600) < 70 && y > 820 && y < 880;
    if (!inside || mouth) continue;
    g.fillStyle = `rgba(40,22,14,${0.05 + rnd() * 0.16})`;
    g.fillRect(x, y, 1.4 + rnd(), 1.4 + rnd());
  }
  g.restore();

  // eyes
  for (const sx of [525, 675]) {
    const dir = sx < 600 ? -1 : 1;
    // socket
    const so = g.createRadialGradient(sx, 640, 8, sx, 640, 80);
    so.addColorStop(0, 'rgba(90,44,26,0.38)'); so.addColorStop(1, 'rgba(90,44,26,0)');
    g.fillStyle = so; g.fillRect(sx - 90, 570, 180, 140);
    // sclera
    g.save();
    g.beginPath();
    g.moveTo(sx - 44, 646);
    g.bezierCurveTo(sx - 24, 618, sx + 24, 618, sx + 44, 644);
    g.bezierCurveTo(sx + 24, 664, sx - 24, 666, sx - 44, 646);
    g.closePath();
    g.clip();
    g.fillStyle = '#f1ece6'; g.fillRect(sx - 50, 610, 100, 60);
    const sg2 = g.createLinearGradient(0, 618, 0, 650);
    sg2.addColorStop(0, 'rgba(80,40,30,0.4)'); sg2.addColorStop(0.5, 'rgba(80,40,30,0)');
    g.fillStyle = sg2; g.fillRect(sx - 50, 610, 100, 40);
    const ix = sx + dir * -1;
    const ir = g.createRadialGradient(ix, 641, 2, ix, 641, 22);
    ir.addColorStop(0, '#2b3a3a'); ir.addColorStop(0.45, '#6f8a76'); ir.addColorStop(0.85, '#4a6154'); ir.addColorStop(1, '#1d2825');
    g.fillStyle = ir; g.beginPath(); g.arc(ix, 641, 21, 0, 6.28); g.fill();
    g.fillStyle = '#080808'; g.beginPath(); g.arc(ix, 641, 8.5, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(ix - 7, 633, 4, 0, 6.28); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(ix + 7, 649, 2.5, 0, 6.28); g.fill();
    g.restore();
    // lids
    g.strokeStyle = '#2a140c'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(sx - 46, 647); g.bezierCurveTo(sx - 24, 614, sx + 24, 612, sx + 46, 643); g.stroke();
    g.strokeStyle = 'rgba(70,32,20,0.55)'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(sx - 40, 625); g.bezierCurveTo(sx - 20, 596, sx + 22, 594, sx + 42, 620); g.stroke();
    g.strokeStyle = 'rgba(110,56,40,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(sx - 38, 652); g.bezierCurveTo(sx - 16, 668, sx + 18, 668, sx + 40, 650); g.stroke();
    // brows
    g.strokeStyle = '#1e120c';
    for (let i = 0; i < 70; i++) {
      const t = i / 69;
      const bx = sx + dir * (t * 68 - 52) * -1;
      const by = 586 - Math.sin(t * Math.PI) * 14 - (dir > 0 ? t * 6 : (1 - t) * 6) + 12;
      g.lineWidth = 2.6 + rnd() * 1.6; g.globalAlpha = 0.55 + rnd() * 0.4;
      g.beginPath(); g.moveTo(bx, by + 6);
      g.lineTo(bx + (rnd() - 0.4) * 9 * dir * -1, by - 6 - rnd() * 4); g.stroke();
    }
    g.globalAlpha = 1;
  }

  // nose
  for (const sx of [-1, 1]) {
    const ng2 = g.createLinearGradient(600 + sx * 20, 0, 600 + sx * 64, 0);
    ng2.addColorStop(0, 'rgba(100,50,30,0.0)'); ng2.addColorStop(0.5, 'rgba(100,50,30,0.32)'); ng2.addColorStop(1, 'rgba(100,50,30,0)');
    g.fillStyle = ng2; g.fillRect(sx < 0 ? 530 : 600, 640, 70, 140);
  }
  const nt = g.createRadialGradient(600, 770, 4, 600, 772, 46);
  nt.addColorStop(0, 'rgba(255,225,200,0.5)'); nt.addColorStop(1, 'rgba(255,225,200,0)');
  g.fillStyle = nt; g.fillRect(540, 720, 120, 100);
  g.fillStyle = 'rgba(70,28,18,0.7)';
  g.beginPath(); g.ellipse(578, 795, 12, 7, -0.3, 0, 6.28); g.fill();
  g.beginPath(); g.ellipse(622, 795, 12, 7, 0.3, 0, 6.28); g.fill();
  g.strokeStyle = 'rgba(90,40,26,0.55)'; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(556, 775); g.bezierCurveTo(548, 792, 560, 806, 580, 806); g.stroke();
  g.beginPath(); g.moveTo(644, 775); g.bezierCurveTo(652, 792, 640, 806, 620, 806); g.stroke();
  const sn = g.createLinearGradient(0, 800, 0, 850);
  sn.addColorStop(0, 'rgba(80,36,22,0.35)'); sn.addColorStop(1, 'rgba(80,36,22,0)');
  g.fillStyle = sn; g.fillRect(560, 800, 80, 50);

  // mouth
  g.save();
  g.fillStyle = '#b4605a';
  g.beginPath();
  g.moveTo(538, 872);
  g.bezierCurveTo(566, 852, 586, 846, 600, 856);
  g.bezierCurveTo(614, 846, 634, 852, 662, 872);
  g.bezierCurveTo(632, 876, 568, 876, 538, 872); g.closePath(); g.fill();
  const lg = g.createLinearGradient(0, 872, 0, 914);
  lg.addColorStop(0, '#c4726a'); lg.addColorStop(1, '#a8544e');
  g.fillStyle = lg;
  g.beginPath();
  g.moveTo(540, 873);
  g.bezierCurveTo(572, 880, 628, 880, 660, 873);
  g.bezierCurveTo(644, 912, 560, 912, 540, 873); g.closePath(); g.fill();
  g.strokeStyle = '#4a1e1a'; g.lineWidth = 3.5; g.lineCap = 'round';
  g.beginPath(); g.moveTo(534, 872); g.bezierCurveTo(568, 880, 632, 880, 666, 872); g.stroke();
  g.fillStyle = 'rgba(255,230,225,0.28)';
  g.beginPath(); g.ellipse(600, 893, 22, 5, 0, 0, 6.28); g.fill();
  const ls = g.createLinearGradient(0, 912, 0, 940);
  ls.addColorStop(0, 'rgba(80,36,22,0.35)'); ls.addColorStop(1, 'rgba(80,36,22,0)');
  g.fillStyle = ls; g.fillRect(550, 912, 100, 28);
  g.restore();

  // hair — curly mass
  const hairline = (x) => 486 + Math.pow((x - 600) / 215, 2) * 90 - Math.cos((x - 600) / 38) * 6;
  const draw = (x, y, r) => {
    const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r);
    gr.addColorStop(0, '#4a3326'); gr.addColorStop(0.45, '#271912'); gr.addColorStop(1, '#0f0907');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.28); g.fill();
  };
  // back volume first
  for (let i = 0; i < 520; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = 600 + Math.cos(a) * rr * 245, y = 440 + Math.sin(a) * rr * 175;
    if (y > hairline(x) + 6) continue;
    draw(x, y, 20 + rnd() * 30);
  }
  // sideburns
  for (let i = 0; i < 60; i++) {
    for (const sx of [-1, 1]) {
      const y = 500 + rnd() * 150, x = 600 + sx * (206 + rnd() * 18 - (y - 500) * 0.04);
      draw(x, y, 10 + rnd() * 13);
    }
  }
  // front curls along hairline + top texture
  for (let i = 0; i < 160; i++) {
    const x = 392 + rnd() * 416;
    draw(x, hairline(x) - 4 - rnd() * 40, 13 + rnd() * 17);
  }
  for (let i = 0; i < 240; i++) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = 600 + Math.cos(a) * rr * 235, y = 430 + Math.sin(a) * rr * 150;
    if (y > hairline(x) - 8) continue;
    g.fillStyle = `rgba(120,86,62,${0.1 + rnd() * 0.18})`;
    g.beginPath(); g.arc(x - 5, y - 6, 3 + rnd() * 6, 0, 6.28); g.fill();
  }

  // soft contact shadow under chin on collar
  const cs = g.createRadialGradient(600, 1000, 10, 600, 1000, 150);
  cs.addColorStop(0, 'rgba(0,0,0,0.35)'); cs.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = cs; g.fillRect(420, 940, 360, 140);
  g.globalCompositeOperation = 'source-over';
  return c;
}

// ── HELMET (per livery) ───────────────────────────────────────
export function drawHelmet(liv, scale = 1, seed = 3) {
  const { c, g } = mk(scale);
  const rnd = rng(seed * 101 + liv.id.length);

  // drop shadow of the helmet on neck/jacket
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.38)'; g.shadowBlur = 40; g.shadowOffsetY = 18;
  SHELL(g); g.fillStyle = '#000'; g.fill();
  g.restore();
  g.globalCompositeOperation = 'destination-over';
  g.globalCompositeOperation = 'source-over';

  // shell base
  g.save();
  SHELL(g); g.clip();
  const bg = g.createLinearGradient(330, 300, 880, 1050);
  bg.addColorStop(0, liv.shell[0]); bg.addColorStop(1, liv.shell[1]);
  g.fillStyle = bg; g.fillRect(300, 270, 600, 800);

  // organic pattern
  g.fillStyle = liv.pattern;
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.28, rr = Math.sqrt(rnd());
    const x = 600 + Math.cos(a) * rr * 300, y = 660 + Math.sin(a) * rr * 400;
    blobPath(g, x, y, 22 + rnd() * 62, rnd, 1.3 + rnd() * 1.6);
    g.globalAlpha = 0.92; g.fill();
    if (rnd() > 0.55) {
      g.save(); g.fillStyle = liv.shell[(rnd() * 2) | 0];
      blobPath(g, x + 4, y + 2, 8 + rnd() * 18, rnd, 1.4); g.fill(); g.restore();
    }
  }
  g.globalAlpha = 1;

  if (liv.stripe) {
    g.fillStyle = liv.stripe;
    g.fillRect(578, 270, 20, 270); g.fillRect(606, 270, 8, 270);
    g.fillRect(578, 790, 20, 280); g.fillRect(606, 790, 8, 280);
  }

  // crown vent wedge
  g.fillStyle = 'rgba(8,8,9,0.92)';
  g.beginPath(); g.moveTo(560, 322); g.lineTo(640, 322); g.lineTo(628, 380); g.lineTo(572, 380); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(566, 336, 68, 3);

  // 3D shading
  let sh = g.createRadialGradient(480, 420, 20, 600, 640, 470);
  sh.addColorStop(0, 'rgba(255,255,255,0.55)'); sh.addColorStop(0.28, 'rgba(255,255,255,0.12)');
  sh.addColorStop(0.62, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.62)');
  g.fillStyle = sh; g.fillRect(300, 270, 600, 800);
  sh = g.createLinearGradient(318, 0, 882, 0);
  sh.addColorStop(0, 'rgba(0,0,0,0.38)'); sh.addColorStop(0.16, 'rgba(0,0,0,0)');
  sh.addColorStop(0.82, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = sh; g.fillRect(300, 270, 600, 800);
  // soft top specular streak
  g.save();
  g.rotate(-0.3); g.translate(-90, 120);
  const sp = g.createLinearGradient(0, 330, 0, 360);
  sp.addColorStop(0, 'rgba(255,255,255,0)'); sp.addColorStop(0.5, 'rgba(255,255,255,0.45)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sp; g.beginPath(); g.ellipse(470, 345, 150, 18, 0, 0, 6.28); g.fill();
  g.restore();
  // chin bar vents
  g.fillStyle = 'rgba(8,8,9,0.9)';
  for (let i = 0; i < 4; i++) { g.fillRect(560, 944 + i * 18, 80, 8); }
  // brow band + sticker
  const bb = g.createLinearGradient(0, 470, 0, 536);
  bb.addColorStop(0, 'rgba(0,0,0,0)'); bb.addColorStop(1, 'rgba(0,0,0,0.35)');
  g.fillStyle = bb; g.fillRect(300, 470, 600, 70);
  g.fillStyle = 'rgba(244,244,239,0.95)';
  g.beginPath(); g.roundRect(552, 462, 96, 34, 6); g.fill();
  g.fillStyle = '#0e0f10'; g.font = '700 24px Impact, "Arial Narrow", sans-serif'; g.textAlign = 'center';
  g.fillText('APEX', 600, 488);
  g.restore();

  // visor recess
  g.save();
  VISOR(g);
  g.lineWidth = 34; g.strokeStyle = '#0a0a0b'; g.lineJoin = 'round'; g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.2)'; g.stroke();
  g.restore();

  // chrome visor
  g.save();
  VISOR(g); g.clip();
  const v = liv.visor;
  const vg = g.createLinearGradient(0, 520, 0, 790);
  vg.addColorStop(0, v[0]); vg.addColorStop(0.32, v[1]); vg.addColorStop(0.46, v[2]);
  vg.addColorStop(0.54, v[3]); vg.addColorStop(1, v[4]);
  g.fillStyle = vg; g.fillRect(340, 500, 520, 300);
  // studio reflections: softboxes + horizon curve
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.beginPath(); g.roundRect(420, 548, 120, 30, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.32)';
  g.beginPath(); g.roundRect(640, 556, 150, 22, 8); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(350, 652); g.bezierCurveTo(480, 628, 720, 628, 850, 652); g.stroke();
  const dk = g.createLinearGradient(0, 652, 0, 790);
  dk.addColorStop(0, 'rgba(0,0,0,0)'); dk.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = dk; g.fillRect(340, 652, 520, 140);
  g.save(); g.rotate(-0.35);
  const st = g.createLinearGradient(300, 0, 420, 0);
  st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(0.5, 'rgba(255,255,255,0.5)'); st.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = st; g.fillRect(300, 560, 130, 420);
  g.restore();
  const side = g.createLinearGradient(360, 0, 840, 0);
  side.addColorStop(0, 'rgba(0,0,0,0.45)'); side.addColorStop(0.14, 'rgba(0,0,0,0)');
  side.addColorStop(0.86, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.fillStyle = side; g.fillRect(340, 500, 520, 300);
  g.restore();

  // visor pivots
  for (const x of [352, 848]) {
    const pg = g.createRadialGradient(x - 5, 650, 2, x, 655, 26);
    pg.addColorStop(0, '#f2f2f2'); pg.addColorStop(0.5, '#8d9097'); pg.addColorStop(1, '#2a2b2e');
    g.fillStyle = pg; g.beginPath(); g.arc(x, 655, 24, 0, 6.28); g.fill();
    g.fillStyle = '#1a1a1c'; g.beginPath(); g.arc(x, 655, 7, 0, 6.28); g.fill();
  }

  // rim light on the right edge
  g.save();
  SHELL(g); g.clip();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 7;
  g.translate(-3, 0); SHELL(g); g.stroke();
  g.restore();
  g.save();
  SHELL(g);
  g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.stroke();
  g.restore();
  return c;
}

// razor-thin ghost outline of the default helmet (shell, visor, chin)
export function drawGhost(scale = 1) {
  const { c, g } = mk(scale);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = 'rgba(168,172,164,1)'; g.lineWidth = 2.4;
  SHELL(g); g.stroke();
  VISOR(g); g.stroke();
  g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(560, 322); g.lineTo(640, 322); g.lineTo(628, 380); g.lineTo(572, 380); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(520, 940); g.lineTo(680, 940); g.moveTo(540, 990); g.lineTo(660, 990); g.stroke();
  g.beginPath(); g.arc(352, 655, 22, 0, 6.28); g.arc(848, 655, 22, 0, 6.28); g.stroke();
  return c;
}

export function drawThumb(helmetCanvas, crop) {
  const s = helmetCanvas.width / CONFIG.art.width;
  if (crop) {
    const [cx, cy, cw] = crop, ch = cw * 420 / 360;
    const t2 = document.createElement('canvas'); t2.width = 360; t2.height = 420;
    t2.getContext('2d').drawImage(helmetCanvas, (cx - cw / 2) * s, (cy - ch / 2) * s, cw * s, ch * s, 0, 0, 360, 420);
    return t2;
  }
  const t = document.createElement('canvas');
  t.width = 360; t.height = 420;
  const g = t.getContext('2d');
  g.drawImage(helmetCanvas, 260 * s, 250 * s, 680 * s, 800 * s, 0, 0, 360, 420);
  return t;
}
