# Rodante: technical documentation
[![en](https://img.shields.io/badge/lang-en-red.svg)](TECHNICAL.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](TECHNICAL.pt-br.md)

[Back to README](../README.md)

## Requirements

Node 22 (the version CI uses). Everything runs in the browser, with no server; projects are stored in `localStorage`.

## Run, test and build

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm test         # frame rules, CAD parts, link, zip package
npm run build    # builds app/dist (static site)
```

## Deploy

Live at **https://augustobosa.github.io/rodante/**. GitHub Pages serves the `gh-pages` branch, which holds only the compiled `app/dist`.

- Automatic: `.github/workflows/pages.yml` tests, builds and updates `gh-pages` on every push to `master`.
- Manual, if Actions is down: run `npm run build` in `app/` and push the contents of `app/dist` (plus a `.nojekyll`) to the `gh-pages` branch.

## Structure

| Folder | Contents |
|---|---|
| `app/src/model/` | Frame rules in plain TS (`design.ts`), BOM and cuts (`bom.ts`), calibration knobs (`defaults.ts`) |
| `app/src/cad/` | Parts in Replicad (`pecas.ts`), running in a Web Worker (`worker.ts`) |
| `app/src/ui/` | Screens: home, wizard, technical sheet with 3D, my projects |
| `app/src/store.ts` | localStorage, shareable link and validation of imported data |
| `app/src/i18n.ts` | Portuguese/English: each string carries both versions, `tr('pt', 'en')` |

## Calibration

Default values (clearances, tube Ø by weight, 40 kg limit) are estimates and live in `app/src/model/defaults.ts`.

## Dependency licenses

- Code in this repository: MIT ([`LICENSE`](../LICENSE)).
- `replicad`: MIT. `replicad-opencascadejs` (OpenCascade compiled to WASM): **LGPL-2.1**, used unmodified and loaded as a separate library.
- Weight and height ranges by breed: approximations of AKC standards, used only as warnings.
