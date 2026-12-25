# Rodante: documentação técnica
[![en](https://img.shields.io/badge/lang-en-red.svg)](TECHNICAL.md) [![pt-br](https://img.shields.io/badge/lang-pt--br-green.svg)](TECHNICAL.pt-br.md)

[Voltar ao README](../README.pt-br.md)

## Requisitos

Node 22 (a versão do CI). Tudo roda no navegador, sem servidor; os projetos ficam no `localStorage`.

## Rodar, testar e compilar

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm test         # regras do quadro, peças CAD, link, pacote zip
npm run build    # gera app/dist (site estático)
```

## Publicar

No ar em **https://augustobosa.github.io/rodante/**. O GitHub Pages publica a branch `gh-pages`, que contém só o `app/dist` compilado.

- Automático: `.github/workflows/pages.yml` testa, compila e atualiza a `gh-pages` a cada push em `master`.
- Manual, se o Actions estiver fora: rode `npm run build` em `app/` e envie o conteúdo de `app/dist` (mais um `.nojekyll`) para a branch `gh-pages`.

## Estrutura

| Pasta | O que tem |
|---|---|
| `app/src/model/` | Regras do quadro em TS puro (`design.ts`), BOM e cortes (`bom.ts`), guia de montagem (`passos.ts`), fixação e almofadas (`fixacao.ts`), conexões de PVC (`conexoesPvc.ts`), botões de calibração (`defaults.ts`) |
| `app/src/cad/` | Peças em Replicad (`pecas.ts`), rodando num Web Worker (`worker.ts`) |
| `app/src/ui/` | Telas: início, wizard, prancha técnica com 3D, meus projetos |
| `app/src/store.ts` | localStorage, link compartilhável e validação de dados importados |
| `app/src/data/racas.ts` | Raças: faixas de tamanho, modelo 3D e proporções da prévia |
| `app/src/i18n.ts`, `app/src/locales/` | Seis idiomas. Cada texto leva português e inglês, `tr('pt', 'en')`; os outros quatro são catálogos cuja chave é a frase em inglês |
| `app/src/acesso.ts`, `app/src/ui/MenuAcesso.tsx` | Menu de acessibilidade: cores para daltônicos, contraste, menos movimento |
| `app/sw.js` | Service worker: o app abre sem internet depois da primeira visita; o motor CAD é guardado depois do primeiro uso |
| `app/scripts/racas.py` | Gera os modelos das raças em `app/public/modelos/` (precisa de numpy, scipy e do comando `sculta`) |

## Traduções

`npm run i18n:faltando` lista as frases que faltam em cada catálogo, e o `npm test` falha se faltar alguma. Para somar um idioma: um arquivo em `locales/`, uma entrada em `IDIOMAS` (`i18n.ts`) e uma bandeira em `SeletorIdioma.tsx`.

## Calibração

Os valores padrão (folgas, Ø do tubo por peso, limite de 40 kg) são estimativas e ficam em `app/src/model/defaults.ts`.

## Licenças

- Código deste repositório: MIT ([`LICENSE`](../LICENSE)).
- `replicad`: MIT. `replicad-opencascadejs` (OpenCascade compilado para WASM): **LGPL-2.1**, usado sem modificação e carregado como biblioteca separada.
- Faixas de peso e altura por raça: aproximações dos padrões AKC, usadas só como alerta.
