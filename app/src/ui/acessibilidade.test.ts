import { afterEach, expect, test, vi } from 'vitest'
import { criarGuarda } from './capacidade'
import { CORES_DALTONICO } from './coresPecas'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

test('guarda: reage a lentidão contínua e ignora engasgos, 30 fps e pausas', () => {
  const g = criarGuarda()
  const vezes = (n: number, dt: (i: number) => number) => Array.from({ length: n }, (_, i) => g(dt(i))).filter(Boolean).length
  expect(vezes(600, (i) => (i % 10 ? 0.016 : 0.2))).toBe(0)
  expect(vezes(600, () => 1 / 30)).toBe(0)
  expect(vezes(100, () => 5)).toBe(0)
  expect(vezes(60, () => 0.08)).toBe(2)
})

test('modo daltônico: cada peça tem um tom de claro/escuro próprio', () => {
  const luz = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2)
    return 116 * Math.cbrt(0.2126 * r + 0.7152 * g + 0.0722 * b) - 16
  }
  const l = Object.values(CORES_DALTONICO).map(luz).sort((a, b) => a - b)
  for (let i = 1; i < l.length; i++) expect(l[i] - l[i - 1]).toBeGreaterThan(6)
})

test('acesso: segue o sistema até a pessoa escolher, e a escolha fica salva', async () => {
  const guardado: Record<string, string> = {}
  const atributos = new Set<string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => guardado[k] ?? null, setItem: (k: string, v: string) => void (guardado[k] = v) })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('motion'), addEventListener: () => {} }))
  vi.stubGlobal('document', { documentElement: { toggleAttribute: (a: string, v: boolean) => (v ? atributos.add(a) : atributos.delete(a)) } })
  vi.resetModules()
  let m = await import('../acesso')
  expect(m.acesso).toEqual({ cores: false, contraste: false, movimento: true })
  m.definirAcesso('movimento', false)
  m.definirAcesso('cores', true)
  expect([...atributos]).toEqual(['data-cores'])
  vi.resetModules()
  m = await import('../acesso')
  expect(m.acesso).toEqual({ cores: true, contraste: false, movimento: false })
})
