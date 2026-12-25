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
| `app/src/model/` | Frame rules in plain TS (`design.ts`), BOM and cuts (`bom.ts`), assembly guide (`passos.ts`), harness and padding (`fixacao.ts`), PVC fittings (`conexoesPvc.ts`), calibration knobs (`defaults.ts`) |
| `app/src/cad/` | Parts in Replicad (`pecas.ts`), running in a Web Worker (`worker.ts`) |
| `app/src/ui/` | Screens: home, wizard, technical sheet with 3D, my projects |
| `app/src/store.ts` | localStorage, shareable link and validation of imported data |
| `app/src/data/racas.ts` | Breeds: size ranges, 3D model and preview proportions |
| `app/src/i18n.ts`, `app/src/locales/` | Six languages. Each string carries Portuguese and English, `tr('pt', 'en')`; the other four are catalogs keyed by the English string |
| `app/src/acesso.ts`, `app/src/ui/MenuAcesso.tsx` | Accessibility menu: color-blind palette, contrast, reduced motion |
| `app/sw.js` | Service worker: the app opens offline after the first visit; the CAD engine is cached after its first use |
| `app/scripts/racas.py` | Generates the breed models in `app/public/modelos/` (needs numpy, scipy and the `sculta` command) |

## Translations

`npm run i18n:faltando` lists the strings missing from each catalog, and `npm test` fails if any is missing. To add a language: a file in `locales/`, an entry in `IDIOMAS` (`i18n.ts`) and a flag in `SeletorIdioma.tsx`.

## Calibration

Default values (clearances, tube Ø by weight, 40 kg limit) are estimates and live in `app/src/model/defaults.ts`.

## Dependency licenses

- Code in this repository: MIT ([`LICENSE`](../LICENSE)).
- `replicad`: MIT. `replicad-opencascadejs` (OpenCascade compiled to WASM): **LGPL-2.1**, used unmodified and loaded as a separate library.
- Weight and height ranges by breed: approximations of AKC standards, used only as warnings.
