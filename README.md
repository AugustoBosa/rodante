# Rodante: cadeira de rodas para cachorro sob medida, grátis

**Usar online:** https://augustobosa.github.io/rodante/

> **In English:** Free, open-source designer for DIY dog wheelchairs (rear, front or 4-wheel). Enter your dog's measurements and the materials you have; get a 3D model with dimensions, bill of materials, tube cut list, STL/STEP files for the 3D-printed connectors, assembly steps and a printable PDF sheet. Runs in the browser, available in Portuguese and English.

Site gratuito e de código aberto que gera o projeto de uma **cadeira de rodas para cães** (traseira, dianteira ou de 4 rodas) a partir das medidas do animal. Em português e inglês. A pessoa informa as medidas e os materiais que tem e recebe:

- modelo 3D do quadro com cotas e vista explodida;
- lista de materiais (BOM) e lista de cortes de tubo (CSV);
- arquivos **STL** das conexões impressas (tê, cotovelo, suporte do eixo, ponteira, clip da sela) e **STEP** de cada peça e do conjunto montado;
- passo a passo de montagem e alertas de segurança;
- um pacote `.zip` com tudo, um link compartilhável e a prancha pronta para imprimir em PDF.

Tudo roda no navegador. Não há conta nem servidor, e os projetos ficam no `localStorage` de quem usa.

> **Aviso:** nenhum projeto substitui a avaliação de um veterinário ou fisioterapeuta. O projeto é caseiro e não passou por teste de laboratório. Os valores padrão (folgas, Ø do tubo por peso, limite de 40 kg) são estimativas e ficam em `app/src/model/defaults.ts` para calibração.

## Rodar

```bash
cd app
npm install
npm run dev      # http://localhost:5173
npm test         # regras do quadro, peças CAD, link, pacote zip
npm run build    # gera app/dist (site estático)
```

## Publicar

No ar em **https://augustobosa.github.io/rodante/**. O GitHub Pages publica a branch `gh-pages`, que contém só o `app/dist` compilado.

- Automático: `.github/workflows/deploy.yml` testa, compila e atualiza a `gh-pages` a cada push em `master`.
- Manual, se o Actions estiver fora: rode `npm run build` em `app/` e envie o conteúdo de `app/dist` (mais um `.nojekyll`) para a branch `gh-pages`.

## Estrutura

| Pasta | O que tem |
|---|---|
| `app/src/model/` | Regras do quadro em TS puro (`design.ts`), BOM e cortes (`bom.ts`), botões de calibração (`defaults.ts`) |
| `app/src/cad/` | Peças em Replicad (`pecas.ts`), rodando num Web Worker (`worker.ts`) |
| `app/src/ui/` | Telas: início, wizard, prancha técnica com 3D, meus projetos |
| `app/src/store.ts` | localStorage, link compartilhável e validação de dados importados |
| `app/src/i18n.ts` | Português/inglês: cada texto leva as duas versões, `tr('pt', 'en')` |
| `graphify-out/` | Grafo de conhecimento local (fora do git), atualizado a cada commit |
| `wiki/` | Pesquisa de apoio (medidas, biomecânica, materiais, licenças) |
| `docs/` | Proposta de interface e plano de execução |

## Licenças

- Código deste repositório: MIT (`LICENSE`).
- `replicad`: MIT. `replicad-opencascadejs` (OpenCascade compilado para WASM): **LGPL-2.1**, usado sem modificação e carregado como biblioteca separada.
- Faixas de peso e altura por raça: aproximações dos padrões AKC, usadas só como alerta.
