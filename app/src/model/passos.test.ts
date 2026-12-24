import { describe, expect, it } from 'vitest'
import { computeDesign, TIPOS } from './design'
import { comConexao } from './conexoesPvc'
import { MATERIAIS_PADRAO } from './defaults'
import { projetoProvisorio } from '../ui/exemplo'
import { estadoNoPasso, passos, usaNoPasso } from './passos'

const todos = TIPOS.flatMap(({ id }) => [24, 45].flatMap((perna) => [false, true].flatMap((antitombo) => (['impressa', 'mista', 'comprada'] as const).map((conexao) => [id, perna, antitombo, conexao] as const)))).map(([tipo, perna, antitombo, conexao]) => {
  // perna curta: sem diagonal; perna longa: com o triângulo
  const p = { ...projetoProvisorio(tipo, { alturaPernaCm: perna, alturaPernaDianteiraCm: perna, alturaCostasCm: perna + 16, comprimentoCm: perna * 1.6 }, conexao === 'impressa' ? undefined : comConexao(MATERIAIS_PADRAO, conexao)), antitombo }
  const d = computeDesign(p)
  return { tipo, perna, antitombo, conexao, p, d, ps: passos(p, d) }
})

describe.each(todos)('guia da cadeira $tipo, perna $perna cm, anti-tombo $antitombo, conexão $conexao', ({ d, ps, p, perna, conexao }) => {
  const pecas = [...d.tubos, ...d.juntas, ...d.rodas].map((x) => x.id)

  it('triângulo só com perna longa', () => expect(ps.some((x) => x.id === 'tri-0')).toBe(perna === 45))

  it('ids são únicos', () => expect(new Set(pecas).size).toBe(pecas.length))

  it('cada peça entra em exatamente um passo', () => {
    const entrou = ps.flatMap((_, i) => (ps[i].mostra ? [] : [...estadoNoPasso(ps, i).values()].filter((m) => m.nova).map((m) => m.id)))
    expect([...entrou].sort()).toEqual([...pecas].sort())
  })

  it('no fim, tudo está no lugar', () => {
    const fim = estadoNoPasso(ps, ps.length - 1)
    for (const id of pecas) expect(fim.get(id)?.ate, id).toEqual([0, 0, 0])
  })

  it('a lista de cortes tem todos os tubos', () => {
    const i = ps.findIndex((x) => x.id === 'cortes')
    const n = usaNoPasso(ps, i, d).reduce((s, l) => s + parseInt(l), 0)
    expect(n).toBe(d.tubos.length)
  })

  it('conexão de PVC é colada; peça de teste só com impressora', () => {
    expect(!!ps.find((x) => x.id === 'travar')?.ferramentas?.includes('adesivo')).toBe(conexao !== 'impressa')
    expect(ps.some((x) => x.id === 'teste')).toBe(conexao !== 'comprada')
  })

  it.skipIf(conexao !== 'impressa')('sem parafuso nas conexões, não manda furar', () => {
    const q = { ...p, materiais: { ...p.materiais, parafusoD: 0 } }
    expect(passos(q, computeDesign(q)).find((x) => x.id === 'travar')?.ferramentas).toBeUndefined()
  })
})
