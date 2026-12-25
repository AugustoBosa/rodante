import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Grava dist/sw.js com a lista do que o app precisa para abrir sem internet. O WASM fica fora (23 MB). */
function offline(): Plugin {
  let dist = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved: (c) => void (dist = join(c.root, c.build.outDir)),
    closeBundle() {
      const arquivos = readdirSync(dist, { recursive: true, encoding: 'utf8' })
        .map((a) => a.replaceAll('\\', '/'))
        .filter((a) => statSync(join(dist, a)).isFile() && !/\.(wasm|txt)$|^sw\.js$|modelos\/(?!shiba)/.test(a))
        .sort()
      const modelo = readFileSync('sw.js', 'utf8')
      const h = createHash('sha256').update(modelo)
      for (const a of arquivos) h.update(a).update(readFileSync(join(dist, a)))
      const lista = JSON.stringify(arquivos.map((a) => `./${a}`))
      writeFileSync(join(dist, 'sw.js'), modelo.replace('__VERSAO__', h.digest('hex').slice(0, 12)).replace("['__ARQUIVOS__']", lista))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: './', // hospedagem estática em subpasta (GitHub Pages)
  plugins: [react(), offline()],
  build: { chunkSizeWarningLimit: 1100 }, // prancha (three.js) carrega sob demanda; o WASM do CAD é separado
})
