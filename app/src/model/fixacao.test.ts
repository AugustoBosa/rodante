import { describe, expect, it, test } from 'vitest'
import { bom, cintas } from './bom'
import { comConexao } from './conexoesPvc'
import { MATERIAIS_PADRAO } from './defaults'
import { computeDesign, TIPOS } from './design'
import { ALMOFADAS, almofadas, APOIOS, checklist, fixacaoDe, FIXACAO_PADRAO } from './fixacao'
import { estadoNoPasso, passos } from './passos'
import type { Fixacao, Projeto } from './types'
import { validarProjeto } from '../store'
import { projetoProvisorio } from '../ui/exemplo'

const cao = { alturaPernaCm: 45, alturaPernaDianteiraCm: 45, alturaCostasCm: 61, comprimentoCm: 72, larguraCm: 20 }
const projeto = (tipo: Projeto['tipo'], f?: Partial<Fixacao>, comprada = false): Projeto => ({
  ...projetoProvisorio(tipo, cao, comprada ? comConexao(MATERIAIS_PADRAO, 'comprada') : undefined),
  ...(f && { fixacao: { ...FIXACAO_PADRAO, ...f } }),
})
const clips = (p: Projeto) => computeDesign(p).juntas.filter((j) => j.spec.tipo === 'clipSela')

test('projeto antigo, sem fixação, sai igual ao de duas cintas', () => {
  for (const { id } of TIPOS) expect(computeDesign(projeto(id, {}))).toEqual(computeDesign(projeto(id)))
})

describe.each(TIPOS.flatMap(({ id }) => APOIOS.flatMap((a) => [false, true].map((comprada) => [id, a.id, comprada] as const))))('%s com %s, comprada %s', (tipo, apoio, comprada) => {
  const p = projeto(tipo, { apoio, barriga: true, estribos: true }, comprada)
  const d = computeDesign(p)
  const ps = passos(p, d)

  it('cinta de barriga ganha um par de clips sem encostar nos outros (menos nas 4 rodas)', () => {
    expect(clips(p).length - clips(projeto(tipo, undefined, comprada)).length).toBe(tipo === 'quatro' ? 0 : 2)
    const xs = clips(p).filter((j) => j.pos[1] < 0).map((j) => j.pos[0]).sort((a, b) => a - b)
    for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeGreaterThan(50)
  })

  it('toda peça entra em um passo só', () => {
    const entrou = ps.flatMap((x, i) => (x.mostra ? [] : [...estadoNoPasso(ps, i).values()].filter((m) => m.nova).map((m) => m.id)))
    expect(entrou.sort()).toEqual([...d.tubos, ...d.juntas, ...d.rodas].map((x) => x.id).sort())
  })

  it('estribo só com pata de trás na cadeira, e sai primeiro', () => {
    const usa = tipo !== 'dianteira'
    expect(bom(p, d).some((l) => /estribos/.test(l.item))).toBe(usa)
    expect(ps.at(-1)!.texto.startsWith('Solte os dois estribos primeiro')).toBe(usa)
  })

  it('números da lista são válidos', () => {
    const c = cintas(p, d)
    for (const v of [c.selaMm, c.barrigaMm, c.fitaM, c.estriboMm, ...c.funda, ...almofadas(p, d).flatMap((a) => [a.qtd, a.comp, a.larg])]) expect(v).toBeGreaterThan(0)
  })
})

test('anéis e funda só valem na traseira', () => {
  expect(fixacaoDe(projeto('traseira', { apoio: 'aneis' })).apoio).toBe('aneis')
  expect(fixacaoDe(projeto('dianteira', { apoio: 'aneis' })).apoio).toBe('cintas')
  expect(fixacaoDe(projeto('quatro', { apoio: 'funda' })).apoio).toBe('cintas')
})

test('sem espaço no trilho, a cinta de barriga sai com aviso', () => {
  const p = projeto('traseira', { barriga: true })
  const curto = { ...p, antitombo: true, medidas: { ...p.medidas, comprimentoCm: 30, alturaPernaCm: 18 } }
  const d = computeDesign(curto)
  const tem = d.juntas.some((j) => j.id === 'E-clip-barriga')
  expect(d.alertas.some((a) => a.texto.startsWith('A cinta de barriga não cabe'))).toBe(!tem)
  expect(tem).toBe(false)
})

test('validação: campo de fora da lista volta ao padrão', () => {
  const p = projeto('traseira', { apoio: 'funda', almofada: 'capa', estribos: true })
  expect(validarProjeto(p)!.fixacao).toEqual(p.fixacao)
  expect(validarProjeto({ ...p, fixacao: { apoio: 'x', almofada: 3, barriga: 'sim' } })!.fixacao).toEqual(FIXACAO_PADRAO)
  expect(validarProjeto(projeto('traseira'))!.fixacao).toBeUndefined()
})

test('checklist: até 5 itens por grupo, ids únicos', () => {
  for (const { id } of TIPOS)
    for (const a of ALMOFADAS)
      for (const g of checklist(projeto(id, { almofada: a.id, estribos: true }))) {
        expect(g.itens.length).toBeLessThanOrEqual(5)
        expect(new Set(g.itens.map((x) => x.id)).size).toBe(g.itens.length)
      }
})
