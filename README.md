# APEX 04 — Liquid Cursor Reveal

Real-time WebGL2 fluid simulation (Navier–Stokes, ping-pong FBOs). Moving the cursor (or dragging a finger) swirls liquid that peels the bare portrait back to reveal a racing helmet underneath.

## Run
```
npm install
npm run dev        # local dev server
npm run build      # production build -> dist/
npm run preview
```
On Termux/phone: `npm install && npm run build`, then deploy the `dist/` folder (Vercel works).

## Controls
- PC: move to reveal · double-click or Space = Pulse · R = clear · 1/2/3 = liveries · Esc = close drawers
- Phone: drag on the portrait · double-tap = Pulse · side margins and the "Scroll" pill scroll the page
- Menu (square button): Heal / Sticky Paint, Reset, viscosity + heal-speed sliders, drag-and-drop Asset Swapper

## Dev URL params
`?state=rest` `?state=reveal` `?state=pulse` `?livery=2` `?drawer=store` `?drawer=menu` `?noadapt`

## Use your own images (one edit)
1. Make two TRANSPARENT PNG cut-outs on the SAME canvas size, with the head at the same position:
   - `portrait.png` (bare head and shoulders, no glasses)
   - `helmet.png` (helmet only, aligned over the head)
2. Put them in `public/assets/`.
3. Edit `src/config.js`:
```js
images: {
  portrait: import.meta.env.BASE_URL + 'assets/portrait.png',
  helmet:   import.meta.env.BASE_URL + 'assets/helmet.png',
}
```
Or test live without editing: Menu -> Asset Swapper -> drop both PNGs.
Brand text, event details, store items and helmet colourways are all in `src/config.js`.

## Notes
- Built-in portrait and helmets are drawn procedurally at load (no image files needed).
- Fallbacks: if the GPU cannot render to float textures, a lightweight brush-mask mode is used; no WebGL2 shows a static portrait.
- Adaptive quality: if FPS stays under ~40 for 2 s, the dye resolution and pressure iterations step down automatically.
