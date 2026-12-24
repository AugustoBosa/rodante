# Rodante: free custom dog wheelchair designer
[![en](https://img.shields.io/badge/lang-en-red.svg)](README.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](README.pt-br.md)

**Use it online:** https://augustobosa.github.io/rodante/

Free, open-source website that designs a **dog wheelchair** (rear, front or 4-wheel) from the animal's measurements. Available in Portuguese and English. You enter the measurements and the materials you have, and get:

- 3D model of the frame with dimensions and exploded view;
- bill of materials (BOM) and tube cut list (CSV);
- **STL** files for the 3D-printed connectors (tee, elbow, axle mount, end cap, saddle clip) and **STEP** files for each part and the full assembly;
- with **PVC** pipe, the option of store-bought metric solvent-weld tees and elbows (20, 25, 32 or 40 mm), with or without a 3D printer;
- a choice of straps, leg rings or fabric sling, plus belly strap, stirrups and padding, with a fit and skin checklist;
- step-by-step assembly and safety warnings;
- a `.zip` package with everything, a shareable link and a print-ready PDF sheet.

Everything runs in the browser. No account, no server; projects are stored in the user's `localStorage`.

> **Warning:** no design replaces an assessment by a veterinarian or physiotherapist. This is a homemade project and has not been lab tested. Default values (clearances, tube Ø by weight, 40 kg limit) are estimates and live in `app/src/model/defaults.ts` for calibration.

## Run

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm test         # frame rules, CAD parts, link, zip package
npm run build    # builds app/dist (static site)
```

## Deploy

Live at **https://augustobosa.github.io/rodante/**. GitHub Pages serves the `gh-pages` branch, which holds only the compiled `app/dist`.

- Automatic: `.github/workflows/deploy.yml` tests, builds and updates `gh-pages` on every push to `master`.
- Manual, if Actions is down: run `npm run build` in `app/` and push the contents of `app/dist` (plus a `.nojekyll`) to the `gh-pages` branch.

## Structure

| Folder | Contents |
|---|---|
| `app/src/model/` | Frame rules in plain TS (`design.ts`), BOM and cuts (`bom.ts`), calibration knobs (`defaults.ts`) |
| `app/src/cad/` | Parts in Replicad (`pecas.ts`), running in a Web Worker (`worker.ts`) |
| `app/src/ui/` | Screens: home, wizard, technical sheet with 3D, my projects |
| `app/src/store.ts` | localStorage, shareable link and validation of imported data |
| `app/src/i18n.ts` | Portuguese/English: each string carries both versions, `tr('pt', 'en')` |

## Licenses

- Code in this repository: MIT (`LICENSE`).
- `replicad`: MIT. `replicad-opencascadejs` (OpenCascade compiled to WASM): **LGPL-2.1**, used unmodified and loaded as a separate library.
- Weight and height ranges by breed: approximations of AKC standards, used only as warnings.
