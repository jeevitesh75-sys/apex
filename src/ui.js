import gsap from 'gsap';
import { CONFIG } from './config.js';

const inr = (n) => CONFIG.currency + Number(n).toLocaleString('en-IN');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function initUI(api) {
  const body = document.body;
  const { sfx } = api;
  let open = null; // 'store' | 'menu' | null

  // ── brand text from config
  $$('[data-brand="1"]').forEach((e) => (e.textContent = CONFIG.brand.line1));
  $$('[data-brand="2"]').forEach((e) => (e.textContent = CONFIG.brand.line2));
  $('[data-store-label]').textContent = CONFIG.brand.storeLabel;
  document.title = CONFIG.brand.title;
  const ev = CONFIG.event;
  $$('[data-ev="name"]').forEach((e) => (e.textContent = ev.name));
  $$('[data-ev="round"]').forEach((e) => (e.textContent = ev.round));
  $$('[data-ev="place"]').forEach((e) => (e.textContent = ev.place));
  $('[data-badge="round"]').textContent = ev.round.replace(/\D/g, '') || '04';
  $('[data-badge="name"]').textContent = ev.name.replace(' GP', '');
  $('[data-badge="place"]').textContent = ev.place.split('·')[0].trim().toUpperCase();

  // ── sound hooks on buttons
  document.addEventListener('pointerdown', () => sfx.unlock(), { capture: true });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sfx]'); if (!b) return;
    sfx[b.dataset.sfx]?.();
  });

  // ── drawers
  const storeD = $('#storeDrawer'), menuO = $('#menuOverlay'), scrim = $('#scrim');
  const lenisStop = (v) => api.lenis && (v ? api.lenis.stop() : api.lenis.start());
  function closeAll(silent) {
    if (!open) return;
    const which = open; open = null;
    body.classList.remove('store-open', 'locked'); lenisStop(false);
    $('#menuBtn').setAttribute('aria-expanded', 'false');
    if (which === 'store') gsap.to(storeD, { x: '102%', duration: 0.5, ease: 'power3.inOut', onComplete: () => { storeD.style.visibility = 'hidden'; } });
    else gsap.to(menuO, { clipPath: 'inset(0 0 100% 0)', duration: 0.6, ease: 'power3.inOut', onComplete: () => { menuO.style.visibility = 'hidden'; } });
    storeD.setAttribute('aria-hidden', 'true'); menuO.setAttribute('aria-hidden', 'true');
    if (!silent) sfx.click();
  }
  function openStore(silent) {
    if (open) closeAll(true);
    open = 'store'; body.classList.add('store-open', 'locked'); lenisStop(true);
    storeD.style.visibility = 'visible'; storeD.setAttribute('aria-hidden', 'false');
    gsap.fromTo(storeD, { x: '102%' }, { x: '0%', duration: 0.6, ease: 'power3.out' });
    gsap.fromTo('#items li', { y: 18, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, duration: 0.5, delay: 0.2, ease: 'power2.out' });
    if (!silent) sfx.latch();
  }
  function openMenu(silent) {
    if (open) closeAll(true);
    open = 'menu'; body.classList.add('locked'); lenisStop(true);
    $('#menuBtn').setAttribute('aria-expanded', 'true');
    menuO.style.visibility = 'visible'; menuO.setAttribute('aria-hidden', 'false');
    gsap.fromTo(menuO, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 0.7, ease: 'power3.inOut' });
    gsap.fromTo('.ov-nav a', { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.07, duration: 0.7, delay: 0.35, ease: 'power3.out' });
    gsap.fromTo('.grp', { y: 24, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.07, duration: 0.6, delay: 0.45, ease: 'power2.out' });
    if (!silent) sfx.click();
  }
  api.openDrawer = (n) => (n === 'store' ? openStore(true) : n === 'menu' ? openMenu(true) : null);
  $('#storeBtn').addEventListener('click', () => (open === 'store' ? closeAll() : openStore()));
  $('#menuBtn').addEventListener('click', () => (open === 'menu' ? closeAll() : openMenu()));
  $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeAll()));
  scrim.addEventListener('click', () => closeAll());
  $('[data-open-store]').addEventListener('click', (e) => { e.preventDefault(); openStore(); });
  $$('[data-nav]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); closeAll(true); sfx.click();
    setTimeout(() => api.scrollTo(a.getAttribute('href')), 200);
  }));
  $$('.brand,.badge').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); api.scrollTo(a.getAttribute('href')); }));
  $('#scrollPill').addEventListener('click', () => api.scrollTo('#archive'));

  // ── store + mock cart
  const items = $('#items');
  const hues = [['#f7d900', '#0e0f10'], ['#c8cfd9', '#3a4150'], ['#f4f4ef', '#a8aca4'], ['#ff6a1a', '#2a0818']];
  items.innerHTML = CONFIG.store.map((p, i) => `<li><span class="sw" style="--c1:${hues[i % 4][0]};--c2:${hues[i % 4][1]}"></span><div><h5>${p.name}</h5><p>${p.note}<br/><b class="pr">${inr(p.price)}</b></p></div><button class="add" data-add="${p.id}" data-sfx="click" aria-label="Add ${p.name}">+ ADD</button></li>`).join('');
  let cart = {};
  try { cart = JSON.parse(localStorage.getItem('apex_cart') || '{}'); } catch { cart = {}; }
  const save = () => { try { localStorage.setItem('apex_cart', JSON.stringify(cart)); } catch {} };
  function renderCart() {
    const ids = Object.keys(cart).filter((k) => cart[k] > 0 && CONFIG.store.find((p) => p.id === k));
    const n = ids.reduce((a, k) => a + cart[k], 0);
    const total = ids.reduce((a, k) => a + cart[k] * CONFIG.store.find((p) => p.id === k).price, 0);
    const cc = $('#cartCount'); cc.hidden = !n; cc.textContent = n;
    $('#subtotal').textContent = inr(total);
    $('#cartLines').innerHTML = ids.length ? ids.map((k) => { const p = CONFIG.store.find((x) => x.id === k); return `<div class="cl"><span>${p.name}</span><span class="q"><button data-dec="${k}" aria-label="Less">−</button>${cart[k]}<button data-inc="${k}" aria-label="More">+</button></span></div>`; }).join('') : '<p class="empty">Your bag is empty.</p>';
  }
  storeD.addEventListener('click', (e) => {
    const a = e.target.closest('[data-add],[data-inc],[data-dec]'); if (!a) return;
    const k = a.dataset.add || a.dataset.inc || a.dataset.dec;
    cart[k] = Math.max(0, (cart[k] || 0) + (a.dataset.dec ? -1 : 1)); save(); renderCart();
    if (a.dataset.add) gsap.fromTo('#cartCount', { scale: 1.6 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
  });
  $('#checkout').addEventListener('click', () => {
    const b = $('#checkout'); b.textContent = Object.values(cart).some((v) => v > 0) ? 'Demo only — nothing charged' : 'Add something first';
    setTimeout(() => (b.textContent = 'Demo checkout'), 1800);
  });
  renderCart();

  // ── livery archive
  const cards = $('#cards');
  cards.innerHTML = CONFIG.liveries.map((l, i) => `<button class="card" data-liv="${i}" data-sfx="latch"><div class="cv"></div><div class="row"><div><h4>${l.name}</h4><p>${String(i + 1).padStart(2, '0')} · ${l.tag}</p></div><span class="tick">SELECT</span></div></button>`).join('');
  $$('.card .cv', cards).forEach((el, i) => el.replaceWith(api.thumbs[i]));
  const markCard = (i) => { $$('.card', cards).forEach((c, j) => { c.classList.toggle('on', i === j); $('.tick', c).textContent = i === j ? 'ACTIVE' : 'SELECT'; }); };
  cards.addEventListener('click', (e) => {
    const c = e.target.closest('.card'); if (!c) return;
    api.setLivery(+c.dataset.liv); markCard(+c.dataset.liv);
    api.scrollTo('#hero', () => api.pulse());
  });
  api.markCard = markCard; markCard(0);

  // ── countdown + animated circuit dot
  let target = new Date(ev.date).getTime();
  if (!(target > Date.now())) target = Date.now() + 18 * 864e5 + 5 * 36e5;
  const cd = (k) => $(`[data-c="${k}"]`); const z = (n) => String(n).padStart(2, '0');
  function tick() {
    const s = Math.max(0, Math.floor((target - Date.now()) / 1000));
    cd('d').textContent = z(Math.floor(s / 86400)); cd('h').textContent = z(Math.floor((s % 86400) / 3600));
    cd('m').textContent = z(Math.floor((s % 3600) / 60)); cd('s').textContent = z(s % 60);
  }
  tick(); setInterval(tick, 1000);
  const cp = $('#circuitPath'), cdot = $('#circuitDot'); const L = cp.getTotalLength();
  gsap.to({ t: 0 }, { t: 1, duration: 9, repeat: -1, ease: 'none', onUpdate() { const p = cp.getPointAtLength(this.targets()[0].t * L); cdot.setAttribute('cx', p.x); cdot.setAttribute('cy', p.y); } });
  // scroll-in entrances
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return; io.unobserve(en.target);
    gsap.to(en.target, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' });
  }), { threshold: 0.12 });
  $$('.sec h2,.sec-p,.card,.ev-card').forEach((el) => { gsap.set(el, { y: 44, opacity: 0 }); io.observe(el); });

  // ── menu controls
  $$('#modeSeg button').forEach((b) => b.addEventListener('click', () => {
    $$('#modeSeg button').forEach((x) => x.classList.toggle('on', x === b));
    api.setHeal(b.dataset.mode === 'heal'); sfx.latch();
  }));
  $('#clearBtn').addEventListener('click', () => api.clear());
  $('#visc').addEventListener('input', (e) => api.setVisc(+e.target.value / 100));
  $('#healSpeed').addEventListener('input', (e) => api.setHealSpeed(+e.target.value / 100));
  // asset swapper
  const bind = (id, fn) => {
    const el = $(id), inp = $('input', el);
    const take = (f) => { if (!f) return; fn(f).then((ok) => el.classList.toggle('ok', !!ok)); };
    inp.addEventListener('change', () => take(inp.files[0]));
    ['dragenter', 'dragover'].forEach((t) => el.addEventListener(t, (e) => { e.preventDefault(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => el.addEventListener(t, (e) => { e.preventDefault(); el.classList.remove('over'); }));
    el.addEventListener('drop', (e) => take(e.dataTransfer.files[0]));
  };
  bind('#dropPortrait', api.swapPortrait); bind('#dropHelmet', api.swapHelmet);
  $('#resetAssets').addEventListener('click', () => { api.resetAssets(); $$('.drop').forEach((d) => d.classList.remove('ok')); });

  // ── keyboard
  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input,textarea')) return;
    if (e.key === 'Escape') closeAll();
    else if (open) return;
    else if (e.code === 'Space') { e.preventDefault(); api.pulse(); }
    else if (e.key === 'r' || e.key === 'R') api.clear();
    else if (['1', '2', '3'].includes(e.key)) { const i = +e.key - 1; api.setLivery(i); markCard(i); sfx.latch(); }
  });

  // ── custom cursor (PC)
  if (matchMedia('(pointer:fine)').matches) {
    const cur = $('#cursor'); body.classList.add('has-cursor');
    let x = 0, y = 0, tx = 0, ty = 0, vx = 0, vy = 0;
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      tx = e.clientX; ty = e.clientY; cur.classList.add('on');
      cur.classList.toggle('hot', !!e.target.closest('button,a,input,label,.card'));
    });
    document.addEventListener('mouseleave', () => cur.classList.remove('on'));
    gsap.ticker.add(() => {
      vx = tx - x; vy = ty - y; x += vx * 0.32; y += vy * 0.32;
      const sp = Math.hypot(vx, vy), ang = Math.atan2(vy, vx) * 57.3;
      const st = cur.classList.contains('hot') ? 1 : 1 + Math.min(sp * 0.02, 0.9);
      cur.style.transform = `translate3d(${x}px,${y}px,0) rotate(${ang}deg) scale(${st},${cur.classList.contains('hot') ? 1 : 1 / Math.sqrt(st)})`;
    });
  }
  return { closeAll };
}
