# XenoBiome 3D

Procedural alien biosphere and xenobiology generator. Plain HTML, CSS and ES modules with Three.js r160 vendored locally. There is no build step and no CDN dependency.

## Run locally
Serve the folder over http (ES modules do not work from `file://`):
- VS Code: right-click `index.html`, then "Open with Live Server", or
- Terminal: `npm start` (or `python3 -m http.server 8080`)

## Structure
```
index.html        page shell, import map, semantic markup
css/style.css     glassmorphism UI; --acc is re-tinted from the star colour
js/main.js        entry point: state, render loop, wiring
js/config.js      exoplanet presets (JSON-style data) and slider definitions
js/utils.js       maths, seeded RNG, noise, black-body star colour
js/palettes.js    colour keyframes by star temperature (flora, regolith)
js/scene.js       renderer, camera, OrbitControls, lights, sky
js/atmosphere.js  sunlight colour, exponential fog, UI accent tint
js/terrain.js     100x100 displaced plane with vertex colours
js/flora.js       L-system plant generator, scattering, sway, glow
js/report.js      AI xenobiologist field report text
js/ui.js          preset dropdown and sliders
vendor/three/     Three.js r160 (MIT licence included)
_headers          security headers for Netlify / Cloudflare Pages
```

## Deploy
Upload the folder to any static host (Netlify, Cloudflare Pages, Vercel, GitHub Pages, S3 plus CDN, nginx).
- `_headers` carries a strict Content-Security-Policy (the hash covers the inline import map), `nosniff`, and a long cache for `/vendor/*`. On other hosts, set the same headers in server config. If you edit the import map, regenerate the sha256 hash in the CSP.
- The CSP is not in a `<meta>` tag on purpose, so Live Server's injected reload script keeps working in development.
- Serve over HTTPS and enable gzip or brotli. The vendored `three.module.min.js` is about 670 KB before compression.

## Extending
- Add a planet: append an object to `PRESETS` in `js/config.js` (`g` in g, `T` in K, `P` in atm, `uv` 0-100).
- Change plant morphology rules: `RULES` and `floraParams()` in `js/flora.js`.
- Upgrading Three.js: replace the three files in `vendor/three/`, keeping versions matched.

## Notes
- Gravity thresholds: above 1.5 g gives bulbous flora, below 0.8 g gives spires, in between gives branching trees.
- Bioluminescence needs both strong UV and a dense atmosphere (`bioGlow()` in `js/flora.js`).
- Respects `prefers-reduced-motion` (no auto-orbit, no sway or pulse) and shows a message if WebGL is unavailable.
