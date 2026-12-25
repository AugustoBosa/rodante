// Service worker: o app abre sem internet depois da primeira visita.
// vite.config.ts troca VERSAO e ARQUIVOS no build. O motor CAD (WASM, 23 MB) fica fora: src/cad/worker.ts guarda depois do 1º uso.
// Dos cães, só o Shiba vem na instalação; o modelo de cada raça é guardado quando aparece pela primeira vez.
const PREFIXO = 'rodante-app-' // o domínio github.io é dividido com outros projetos: só mexer no que é nosso
const NOME = PREFIXO + 'da457b1cb840'
const ARQUIVOS = ["./assets/PalcoMedida-BLEiRY3u.js","./assets/PalcoProjeto-BGuRgbWF.js","./assets/Prancha-PmpL3AxG.js","./assets/archivo-latin-ext-wdth-normal-7khWdh9v.woff2","./assets/archivo-latin-wdth-normal-DY7AcnAa.woff2","./assets/archivo-vietnamese-wdth-normal-rJmnGBSt.woff2","./assets/capacidade-KK_ylLOk.js","./assets/index-BCQMa5L4.css","./assets/index-QZvuLcur.js","./assets/usePecas-BCOIloc-.js","./assets/worker-BhmRce4R.js","./favicon.svg","./icone-192.png","./icone-512.png","./index.html","./manifest.webmanifest","./modelos/shiba.glb"]
const PAGINA = './index.html'

self.addEventListener('install', (e) => {
  // no-cache: confere com o servidor, para não guardar um index.html antigo
  e.waitUntil(caches.open(NOME).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'no-cache' })))))
})

// Sem skipWaiting: aba aberta na versão antiga continua com os arquivos dela até fechar.
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIXO) && k !== NOME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

const guardado = (pedido) => caches.open(NOME).then((c) => c.match(pedido, { ignoreVary: true }))

// Sem internet e raça nunca aberta: o Shiba entra no lugar (mesmo esqueleto).
const modelo = async (r) => {
  const c = await guardado(r)
  if (c) return c
  try {
    const nova = await fetch(r)
    if (nova.ok) (await caches.open(NOME)).put(r, nova.clone()).catch(() => {})
    return nova
  } catch {
    return (await guardado('./modelos/shiba.glb')) ?? Response.error()
  }
}

self.addEventListener('fetch', (e) => {
  const { request: r } = e
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return
  // Página: rede primeiro, para a versão nova chegar logo. Resto: cópia guardada primeiro.
  if (r.mode === 'navigate') e.respondWith(fetch(r).catch(async () => (await guardado(PAGINA)) ?? Response.error()))
  else if (r.url.endsWith('.glb')) e.respondWith(modelo(r))
  else e.respondWith(guardado(r).then((c) => c ?? fetch(r)))
})
