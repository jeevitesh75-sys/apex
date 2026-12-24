// ─────────────────────────────────────────────────────────────
//  APEX — single source of truth for brand text, images, colours
//  Swap real PNGs in here (one edit) or use the Asset Swapper
//  in the menu drawer to test live.
// ─────────────────────────────────────────────────────────────
export const CONFIG = {
  brand: {
    line1: 'APEX',
    line2: '04',
    title: 'APEX 04 — Liquid Reveal',
    storeLabel: 'STORE',
  },

  // Set to a URL (e.g. './assets/portrait.png') to replace the built-in procedural art.
  // Both PNGs must be TRANSPARENT cut-outs on the SAME canvas size / head position,
  // so the helmet sits exactly over the face. Leave null to use the generated art.
  images: {
    portrait: import.meta.env.BASE_URL + 'assets/portrait.webp',
    helmet: null,   // e.g. import.meta.env.BASE_URL + 'assets/helmet.png'
  },

  // Art canvas (portrait aspect = width / height)
  art: { width: 1200, height: 1600, mobileScale: 0.8 },

  // Where the head sits inside the art (0–1, y from top) — used for the pulse origin
  head: { x: 0.5, y: 0.43 },

  // fraction of art height (from top) below which the portrait (neck / jacket) stays visible
  // under the revealed helmet — everything above is hidden so no hair pokes out
  headCut: 0.60,

  liveries: [
    { id: 'volt', name: 'Acid Volt', tag: 'Gloss yellow / black graphic', image: 'assets/h1.webp', crop: [600, 730, 780] },
    { id: 'carbon', name: 'Carbon Prism', tag: 'Carbon weave / rainbow visor', image: 'assets/h2.webp', crop: [600, 800, 880] },
    { id: 'ember', name: 'Sunset Ember', tag: 'Orange / white / navy', image: 'assets/h3.webp', crop: [600, 765, 820] },
    { id: 'crimson', name: 'Crimson Gold', tag: 'Red / white / gold visor', image: 'assets/h4.webp', crop: [600, 780, 840] },
  ],

  colours: {
    ink: '#0E0F10',
    slate: '#A8ACA4',
    contour: '#E5E7E2',
    lime: '#D2FF00',
  },

  // GPU fluid — desktop vs phone
  fluid: {
    desktop: { sim: 256, dye: 1024, jacobi: 20 },
    mobile: { sim: 128, dye: 512, jacobi: 12 },
    splatRadius: 0.0085,   // dye brush (aspect-corrected, in screen-height² units)
    velRadius: 0.014,
    splatForce: 5200,
    curl: 26,
    pressure: 0.8,
    velDissipation: 0.9,   // overridden by viscosity slider
    dye: { amount: 1.0, max: 1.6 },
    heal: { dissipation: 0.35, contract: 0.16 }, // "Heal" mode — Sticky Paint uses 0 / 0
    threshold: 0.5,
  },

  pulse: { up: 0.8, hold: 1.5, down: 1.0, radius: 1.6 },

  event: {
    round: 'ROUND 04',
    name: 'MONTE VERDE GP',
    place: 'Costa Verde · 4.318 km',
    // ISO date of the next race (a rolling date is used if this is in the past)
    date: '2027-03-14T14:00:00Z',
  },

  // prices in Indian rupees (₹)
  currency: '₹',
  store: [
    { id: 'cap', name: 'Team Cap', note: 'Washed cotton / embroidered', price: 1499 },
    { id: 'visor', name: 'Mirror Visor', note: 'Chrome / anti-fog', price: 3999 },
    { id: 'print', name: 'Signed Print', note: 'A2 giclée / numbered 04', price: 2999 },
    { id: 'jacket', name: 'Paddock Jacket', note: 'Technical shell / reflective', price: 7999 },
  ],
};
