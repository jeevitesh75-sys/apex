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
    portrait: null, // e.g. import.meta.env.BASE_URL + 'assets/portrait.png'
    helmet: null,   // e.g. import.meta.env.BASE_URL + 'assets/helmet.png'
  },

  // Art canvas (portrait aspect = width / height)
  art: { width: 1200, height: 1600, mobileScale: 0.8 },

  // Where the head sits inside the art (0–1, y from top) — used for the pulse origin
  head: { x: 0.5, y: 0.4 },

  liveries: [
    {
      id: 'volt', name: 'Acid Volt', tag: 'Gloss yellow / matte black',
      shell: ['#f7d900', '#e8c600'], pattern: '#0f1011', patternMode: 'blobs',
      visor: ['#1a2030', '#8fa6c6', '#eef4ff', '#5b6f8c', '#10151f'], stripe: null,
    },
    {
      id: 'carbon', name: 'Carbon Mono', tag: 'Carbon weave / white stripe',
      shell: ['#202225', '#121315'], pattern: '#3b3f45', patternMode: 'blobs',
      visor: ['#0b0d10', '#4d535c', '#c9ced6', '#30343a', '#08090b'], stripe: '#f4f4ef',
    },
    {
      id: 'ember', name: 'Sunset Ember', tag: 'Orange → magenta fade',
      shell: ['#ff6a1a', '#d4145a'], pattern: '#2a0818', patternMode: 'blobs',
      visor: ['#2a1608', '#d9a24a', '#fff2cf', '#a8691f', '#1a0d05'], stripe: null,
    },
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

  store: [
    { id: 'cap', name: 'Team Cap', note: 'Washed cotton / embroidered', price: 45 },
    { id: 'visor', name: 'Mirror Visor', note: 'Chrome / anti-fog', price: 120 },
    { id: 'print', name: 'Signed Print', note: 'A2 giclée / numbered 04', price: 85 },
    { id: 'jacket', name: 'Paddock Jacket', note: 'Technical shell / reflective', price: 180 },
  ],
};
