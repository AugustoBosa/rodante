import { expect, test } from 'vitest'
import { alcance, comprimentoClip, computeDesign, pvcPeloPeso, raioExterno, recuo } from './design'
import { bom, cintas, cortes, csv } from './bom'
import { comConexao, comTubo, conexaoDe, PVC_SOLDAVEL } from './conexoesPvc'
import { validarProjeto } from '../store'
import { AJUSTES_PADRAO, ANTITOMBO, FITA_L, GARUPA_FRACAO, MATERIAIS_PADRAO, PEITO_FRACAO, SEGMENTO_MIN_MM } from './defaults'
import type { Projeto } from './types'

const projeto = (over: { peso: number; raca: string; perna: number; comp: number; larg: number; costas: number }, mat = {}): Projeto => ({
  versao: 1,
  id: 't',
  criadoEm: '',
  atualizadoEm: '',
  cao: { nome: 'Teste', raca: over.raca, pesoKg: over.peso },
  tipo: 'traseira',
  metodoMedida: 'deitado-de-lado',
  medidas: { alturaPernaCm: over.perna, alturaPernaDianteiraCm: 0, comprimentoCm: over.comp, larguraCm: over.larg, alturaCostasCm: over.costas },
  materiais: { ...MATERIAIS_PADRAO, ...mat },
  ajustes: AJUSTES_PADRAO,
  avisoVet: true,
})

const dachshund = projeto({ peso: 8, raca: 'dachshund', perna: 18, comp: 35, larg: 16, costas: 22 }, { tuboD: 12.7, rodaD: 100 })
const srd = projeto({ peso: 20, raca: 'srd', perna: 35, comp: 50, larg: 24, costas: 48 })
const labrador = projeto({ peso: 35, raca: 'labrador', perna: 45, comp: 65, larg: 32, costas: 58 }, { tuboD: 22.22, rodaD: 250 })
const emPe = (p: Projeto): Projeto => ({ ...p, ajustes: { ...p.ajustes, cambagemGraus: 0 } })
const erros = (p: Projeto) => computeDesign(p).alertas.filter((a) => a.nivel === 'erro')

test('casos típicos montam sem erro e com cortes positivos', () => {
  for (const [p, n] of [[dachshund, 7], [srd, 13], [labrador, 13]] as const) {
    const d = computeDesign(p)
    expect(erros(p)).toEqual([])
    expect(d.tubos).toHaveLength(n) // cão baixo: sem diagonal
    for (const t of d.tubos) expect(t.comprimento).toBeGreaterThanOrEqual(20)
  }
})

test('altura do trilho = perna − ajuste; eixo em pé = raio da roda', () => {
  const d = computeDesign(emPe(srd))
  expect(d.cotas.alturaTrilho).toBe((35 - AJUSTES_PADRAO.ajusteAlturaCm) * 10)
  expect(d.cotas.alturaEixo).toBe(75)
})

test('corte = distância entre centros − recuos das duas conexões', () => {
  const d = computeDesign(srd)
  const barra = d.tubos.find((t) => t.nome === 'Barra traseira')!
  const cot = d.juntas.find((j) => j.spec.tipo === 'cotovelo')!.spec
  const yC = Math.abs(d.juntas.find((j) => j.spec.tipo === 'cotovelo')!.pos[1])
  expect(barra.comprimento).toBe(Math.round(2 * yC - 2 * recuo(cot)))
})

test('roda grande demais vira erro', () => {
  expect(erros({ ...dachshund, materiais: { ...dachshund.materiais, rodaD: 300 } })).toHaveLength(1)
})

test('peso acima do limite vira erro; tubo fino vira aviso', () => {
  const pesado = { ...labrador, cao: { ...labrador.cao, pesoKg: 45 } }
  expect(erros(pesado).some((a) => a.texto.includes('40 kg'))).toBe(true)
  const fino = computeDesign({ ...labrador, materiais: { ...labrador.materiais, tuboD: 12.7 } })
  expect(fino.alertas.some((a) => a.nivel === 'aviso' && a.texto.includes('Tubo fino'))).toBe(true)
})

test('folga lateral pequena vira aviso', () => {
  const d = computeDesign({ ...srd, ajustes: { ...srd.ajustes, folgaLateralCm: 0.5 } })
  expect(d.alertas.some((a) => a.texto.includes('Folga lateral'))).toBe(true)
})

test('peças agrupadas: 2 tê90, 4 tê45, 2 cotovelos, 2 suportes, 2 ponteiras, 4 clips', () => {
  const qtd = Object.fromEntries(computeDesign(srd).pecas.map((p) => [p.nome, p.qtd]))
  expect(qtd).toEqual({ 'Tê 90°': 2, 'Tê 45°': 4, 'Cotovelo 90°': 2, 'Suporte do eixo 5°': 2, 'Ponteira com passador': 2, 'Clip da sela': 4 })
})

test('cortes somam os tubos; BOM e CSV saem', () => {
  const d = computeDesign(srd)
  const soma = cortes(d).reduce((s, c) => s + c.qtd * c.comprimento, 0)
  expect(soma).toBe(d.tubos.reduce((s, t) => s + t.comprimento, 0))
  const linhas = bom(srd, d)
  expect(linhas.find((l) => l.item.startsWith('Parafuso de trava'))!.qtd).toBe(2 * 3 + 4 * 3 + 2 * 2 + 2 + 2)
  const texto = csv(linhas as never)
  expect(texto.startsWith('﻿item;especificacao;qtd;un;obs')).toBe(true)
})

test('dianteira: espelho da traseira, ponteira atrás e barra na frente', () => {
  const p: Projeto = { ...srd, tipo: 'dianteira', medidas: { ...srd.medidas, alturaPernaDianteiraCm: 36 } }
  const d = computeDesign(p)
  expect(erros(p)).toEqual([])
  expect(d.tubos).toHaveLength(13)
  expect(d.tubos.some((t) => t.nome === 'Barra dianteira')).toBe(true)
  expect(d.cotas.alturaTrilho).toBe((36 - AJUSTES_PADRAO.ajusteAlturaCm) * 10)
  expect(d.rodas[0].pos[0]).toBeGreaterThanOrEqual(PEITO_FRACAO * 500) // barra à frente do peito
  expect(d.rodas.every((r) => r.pos[0] === d.rodas[0].pos[0])).toBe(true) // um eixo, sob o ombro
})

test('quatro rodas: dois eixos, duas barras, sem ponteira, nivelado pela perna mais curta', () => {
  const p: Projeto = { ...srd, tipo: 'quatro', medidas: { ...srd.medidas, alturaPernaDianteiraCm: 38 } }
  const d = computeDesign(p)
  expect(erros(p)).toEqual([])
  expect(d.rodas).toHaveLength(4)
  expect(d.tubos).toHaveLength(24)
  for (const t of d.tubos) expect(t.comprimento).toBeGreaterThanOrEqual(20)
  const qtd = Object.fromEntries(d.pecas.map((pc) => [pc.nome, pc.qtd]))
  expect(qtd).toEqual({ 'Tê 90°': 4, 'Tê 45°': 8, 'Cotovelo 90°': 4, 'Suporte do eixo 5°': 4, 'Clip da sela': 8 })
  expect(d.cotas.alturaTrilho).toBe((35 - AJUSTES_PADRAO.ajusteAlturaCm) * 10)
  const torto = computeDesign({ ...p, medidas: { ...p.medidas, alturaPernaDianteiraCm: 50 } })
  expect(torto.alertas.some((a) => a.texto.includes('muito diferentes'))).toBe(true)
})

test('cintas: uma por par de clips, uma ligação por ponteira, fita somada na lista', () => {
  const d = computeDesign(srd)
  const c = cintas(srd, d)
  expect(c.sela).toBe(2) // traseira: 2 pares de clips
  expect(c.ligacoes).toBe(2) // 2 ponteiras → peitoral
  expect(c.selaMm).toBe(Math.round(240 * 1.6 + 2 * 30 + 160))
  expect(c.fitaM).toBeCloseTo(Math.ceil(((2 * c.selaMm + 2 * c.ligacaoMm) * 1.1) / 100) / 10)
  const fita = bom(srd, d).slice(1).find((l) => l.un === 'm')!
  expect(fita.qtd).toBe(c.fitaM)
})

test('nenhuma peça se sobrepõe: entre duas bocas sobra tubo e os clips ficam no tubo livre', () => {
  const prof = AJUSTES_PADRAO.profundidade
  const cl = comprimentoClip({ fitaL: FITA_L })
  for (const base of [dachshund, srd, labrador])
    for (const tipo of ['traseira', 'dianteira', 'quatro'] as const) {
      const p: Projeto = { ...base, tipo, medidas: { ...base.medidas, alturaPernaDianteiraCm: base.medidas.alturaPernaCm } }
      const d = computeDesign(p)
      expect(erros(p), `${base.cao.raca} ${tipo}`).toEqual([])
      // cada ponta de tubo entra `prof` na boca: o que sobra é o tubo visível entre duas conexões
      for (const t of d.tubos) expect(t.comprimento - 2 * prof, `${base.cao.raca} ${tipo} ${t.nome}`).toBeGreaterThanOrEqual(SEGMENTO_MIN_MM - 0.5)
      const H = d.juntas.find((j) => j.spec.tipo === 'clipSela')!.pos[2]
      for (const y of [-1, 1]) {
        const noTrilho = d.juntas.filter((j) => Math.sign(j.pos[1]) === y && j.pos[2] === H)
        const clips = noTrilho.filter((j) => j.spec.tipo === 'clipSela').map((j) => [j.pos[0], j.pos[0] + cl])
        const outras = noTrilho.filter((j) => j.spec.tipo !== 'clipSela').map((j) => [j.pos[0] - alcance(j.spec), j.pos[0] + alcance(j.spec)])
        for (const [a, b] of clips) {
          for (const [c, e] of [...outras, ...clips.filter(([x]) => x !== a)])
            expect(b <= c || e <= a, `${base.cao.raca} ${tipo}: clip em ${a} encosta em [${c}, ${e}]`).toBe(true)
        }
      }
    }
})

test('diagonal só quando cabe: cão baixo sai sem tê 45° e com aviso', () => {
  const baixo = computeDesign(dachshund)
  expect(baixo.pecas.some((pc) => pc.spec.tipo === 'te' && pc.spec.angulo === 45)).toBe(false)
  expect(baixo.alertas.some((a) => a.nivel === 'aviso' && a.texto.includes('diagonal'))).toBe(true)
  const alto = computeDesign(srd)
  expect(alto.pecas.some((pc) => pc.spec.tipo === 'te' && pc.spec.angulo === 45)).toBe(true)
  expect(alto.alertas.some((a) => a.texto.includes('diagonal'))).toBe(false)
})

test('barras fora do corpo: atrás da garupa e à frente do peito', () => {
  const L = 500
  const tras = computeDesign(srd)
  expect(tras.cotas.comprimentoTrilho - tras.rodas[0].pos[0]).toBeGreaterThanOrEqual(GARUPA_FRACAO * L)
  const quatro = computeDesign({ ...srd, tipo: 'quatro', medidas: { ...srd.medidas, alturaPernaDianteiraCm: 35 } })
  const xs = quatro.rodas.map((r) => r.pos[0])
  expect(Math.min(...xs)).toBeGreaterThanOrEqual(PEITO_FRACAO * L)
  expect(quatro.cotas.comprimentoTrilho - Math.max(...xs)).toBeGreaterThanOrEqual(GARUPA_FRACAO * L)
})

test('PVC pelo peso: até 12 kg livre, até 15 kg com aviso, acima bloqueia', () => {
  const comPvc = (pesoKg: number) => computeDesign({ ...dachshund, cao: { ...dachshund.cao, pesoKg }, materiais: { ...dachshund.materiais, tubo: 'pvc' } }).alertas
  expect(pvcPeloPeso(12)).toBe('ok')
  expect(pvcPeloPeso(14)).toBe('aviso')
  expect(pvcPeloPeso(15.5)).toBe('bloqueado')
  expect(comPvc(10).some((a) => a.texto.includes('PVC'))).toBe(false)
  expect(comPvc(14).some((a) => a.nivel === 'aviso' && a.texto.includes('PVC'))).toBe(true)
  expect(comPvc(20).some((a) => a.nivel === 'erro' && a.texto.includes('PVC'))).toBe(true)
})

test('rodas inclinadas: não tocam o quadro, encostam no chão e abrem a base', () => {
  for (const base of [dachshund, srd, labrador])
    for (const g of [0, 3, 5, 10]) {
      const p = { ...base, ajustes: { ...base.ajustes, cambagemGraus: g } }
      const d = computeDesign(p)
      expect(erros(p), `${base.cao.raca} ${g}°`).toEqual([])
      const r = d.rodas.find((x) => x.id === 'D-roda-0')!
      const [c, s] = [Math.cos(r.giro), Math.sin(r.giro)]
      const quadro = r.base[1] + raioExterno({ tuboD: p.materiais.tuboD, folga: p.ajustes.folgaImpressao, parede: p.ajustes.paredeConexao })
      const topoDentro = r.pos[1] - (r.largura / 2) * c - (r.d / 2) * s
      expect(topoDentro - quadro).toBeCloseTo(p.ajustes.espacadorRodaMm)
      expect(r.pos[2] - (r.d / 2) * c).toBeCloseTo(0) // chão
      // o centro da roda está no parafuso que sai do suporte
      expect(r.base[1] + r.haste * c).toBeCloseTo(r.pos[1])
      expect(r.base[2] + r.haste * s).toBeCloseTo(r.pos[2])
      expect(d.estabilidade.ganhoMm > 0).toBe(g > 0)
      const esq = d.rodas.find((x) => x.id === 'E-roda-0')!
      expect([esq.pos[1], esq.giro]).toEqual([-r.pos[1], -r.giro])
    }
})

test('projeto antigo (sem os campos novos) sai igual ao de antes', () => {
  const { cambagemGraus: _a, avancoEixoCm: _b, espacadorRodaMm: _c, ...velhos } = AJUSTES_PADRAO
  const p = validarProjeto({ ...srd, ajustes: velhos })!
  const d = computeDesign(p)
  expect(d.cotas).toEqual({ alturaTrilho: 330, comprimentoTrilho: 683, larguraInterna: 300, larguraTotal: 431, alturaEixo: 75 })
  expect(cortes(d).map((c) => c.comprimento)).toEqual([347, 90, 160, 90, 93, 129, 302])
})

test('tombamento: conta à mão e aviso com a folga que resolve', () => {
  // srd em pé: apoio = 150 + 12,725 (tubo) + 12,725 + 5 + 17,5 = 197,95; CG = (48 + 35) / 2 = 41,5 cm → 25,5°
  const d = computeDesign(emPe(srd))
  expect(d.estabilidade.tombamentoGraus).toBe(26)
  expect(d.estabilidade.baseMm).toBe(396)
  const aviso = d.alertas.find((a) => a.texto.includes('virar de lado'))!
  const cm = Number(/lateral em ([\d,]+) cm/.exec(aviso.texto)![1].replace(',', '.'))
  const largo = computeDesign({ ...emPe(srd), ajustes: { ...emPe(srd).ajustes, folgaLateralCm: 3 + cm } })
  expect(largo.alertas.some((a) => a.texto.includes('virar de lado'))).toBe(false)
})

test('tombamento: quando nem a folga máxima resolve, não manda aumentar a folga', () => {
  const estreito = computeDesign({ ...srd, medidas: { ...srd.medidas, larguraCm: 12, alturaCostasCm: 80 } })
  expect(estreito.alertas.some((a) => a.texto.includes('piso plano'))).toBe(true)
  expect(estreito.alertas.some((a) => a.texto.includes('Aumente a folga lateral'))).toBe(false)
})

test('eixo mais à frente tira peso das patas e não move o cão', () => {
  for (const tipo of ['traseira', 'dianteira'] as const) {
    const base: Projeto = { ...srd, tipo, medidas: { ...srd.medidas, alturaPernaDianteiraCm: 35 } }
    const [a, b] = [0, 5].map((avancoEixoCm) => computeDesign({ ...base, ajustes: { ...base.ajustes, avancoEixoCm } }))
    expect(Math.abs(b.rodas[0].pos[0] - b.xCao)).toBeCloseTo(50)
    expect(a.rodas[0].pos[0]).toBeCloseTo(a.xCao)
    expect(b.estabilidade.pesoPatasPct!).toBeLessThan(a.estabilidade.pesoPatasPct!)
  }
})

test('anti-tombo: duas rodinhas acima do chão, só na traseira', () => {
  const d = computeDesign({ ...srd, antitombo: true })
  expect(erros({ ...srd, antitombo: true })).toEqual([])
  const anti = d.rodas.filter((r) => r.id.includes('anti'))
  expect(anti).toHaveLength(2)
  for (const r of anti) expect(r.pos[2] - r.d / 2).toBeCloseTo(ANTITOMBO.vaoMm)
  expect(bom(srd, d).find((l) => l.item === 'Roda')!.qtd).toBe(2)
  expect(bom(srd, d).find((l) => l.item === 'Rodinha anti-tombo')!.qtd).toBe(2)
  expect(computeDesign({ ...srd, tipo: 'quatro', antitombo: true }).rodas).toHaveLength(4)
})

const pvc = (p: Projeto, conexao: 'mista' | 'comprada', bitola = 25): Projeto => ({ ...p, cao: { ...p.cao, pesoKg: 10 }, materiais: comConexao({ ...p.materiais, tuboD: bitola }, conexao) })

test.each([20, 25, 32, 40])('PVC %i mm: cortes seguem a tabela da loja', (b) => {
  const t = PVC_SOLDAVEL[b]
  for (const c of ['mista', 'comprada'] as const) {
    const p = pvc(labrador, c, b)
    const d = computeDesign(p)
    expect(erros(p)).toEqual([])
    const yC = Math.abs(d.juntas.find((j) => j.spec.tipo === 'cotovelo')!.pos[1])
    // barra: cada ponta para a (centro → face − bolsa) do centro do joelho
    expect(d.tubos.find((x) => x.id === 'barra-t')!.comprimento).toBe(Math.round(2 * yC - 2 * (t.face90 - t.bolsa)))
    // toco: duas bolsas e 2 mm entre as faces
    expect(d.tubos.find((x) => x.id === 'E-tocot-0')!.comprimento).toBe(Math.round(2 * t.bolsa + 2))
  }
})

test('PVC: a diagonal fica a 45° e cada joelho aponta para o tubo dela', () => {
  const d = computeDesign(pvc(labrador, 'mista'))
  for (const l of ['E', 'D']) {
    const t = d.tubos.find((x) => x.id === `${l}-diag-0`)!
    const u = t.b.map((v, i) => (v - t.a[i]) / Math.hypot(...t.b.map((w, k) => w - t.a[k])))
    expect(Math.abs(u[0])).toBeCloseTo(Math.SQRT1_2)
    expect(Math.abs(u[2])).toBeCloseTo(Math.SQRT1_2)
    for (const [id, s] of [['joelhot', 1], ['joelhop', -1]] as const) {
      const j = d.juntas.find((x) => x.id === `${l}-${id}-0`)!
      const braco = j.ex.map((v, i) => (j.ey[i] - v) * Math.SQRT1_2) // segunda boca, a 135° da primeira
      braco.forEach((v, i) => expect(v).toBeCloseTo(s * u[i]))
    }
  }
})

test('PVC: mista imprime só suporte, ponteira e clip; comprada não imprime nada e deixa a roda em pé', () => {
  const m = computeDesign(pvc(labrador, 'mista'))
  expect(m.pecas.map((x) => x.spec.tipo).sort()).toEqual(['clipSela', 'ponteira', 'suporteEixo'])
  expect(m.rodas[0].giro).not.toBe(0)
  const c = computeDesign(pvc(labrador, 'comprada'))
  expect(c.pecas).toEqual([])
  expect(c.rodas[0].giro).toBeCloseTo(0)
  // a perna passa do eixo: o cap fica centrado nele
  const perna = c.tubos.find((x) => x.id === 'E-perna-0')!
  expect(c.rodas[0].pos[2] - perna.b[2]).toBeCloseTo(PVC_SOLDAVEL[25].bolsa / 2)
})

test('PVC: lista traz conexões, adesivo e só os parafusos das peças impressas', () => {
  const p = pvc(labrador, 'mista')
  const l = bom(p, computeDesign(p))
  expect(l.find((x) => x.item === 'Tê 90° soldável 25 mm')?.qtd).toBe(6)
  expect(l.find((x) => x.item === 'Joelho 45° soldável 25 mm')?.qtd).toBe(4)
  expect(l.find((x) => x.item === 'Joelho 90° soldável 25 mm')?.qtd).toBe(2)
  expect(l.find((x) => x.item === 'Adesivo para PVC')).toBeTruthy()
  expect(l.find((x) => x.item === 'Parafuso de trava do tubo')?.qtd).toBe(4) // 2 suportes + 2 ponteiras
  const c = pvc(labrador, 'comprada')
  expect(bom(c, computeDesign(c)).some((x) => x.item === 'Parafuso de trava do tubo' || x.item.includes('impresso'))).toBe(false)
})

test('PVC: roda não encosta nas conexões de loja', () => {
  for (const b of [20, 25, 32, 40])
    for (const c of ['mista', 'comprada'] as const)
      for (const g of [0, 5, 10]) {
        const p = pvc(labrador, c, b)
        const d = computeDesign({ ...p, ajustes: { ...p.ajustes, cambagemGraus: g } })
        const r = d.rodas[0]
        const yC = Math.abs(d.juntas.find((j) => j.spec.tipo === 'cotovelo')!.pos[1])
        const topo = Math.abs(r.pos[1]) - (r.d / 2) * Math.abs(Math.sin(r.giro)) - (r.largura / 2) * Math.cos(r.giro)
        expect(topo - yC - PVC_SOLDAVEL[b].externo / 2).toBeGreaterThanOrEqual(4.99)
      }
})

test('troca de tubo: PVC vai para bitola da loja, alumínio volta à polegada; conexão fora da tabela é impressa', () => {
  const m = comTubo(MATERIAIS_PADRAO, 'pvc')
  expect([m.tuboD, m.tuboParede]).toEqual([25, 1.7])
  expect(comTubo(m, 'aluminio').tuboD).toBe(MATERIAIS_PADRAO.tuboD)
  expect(conexaoDe({ ...MATERIAIS_PADRAO, tubo: 'pvc', conexao: 'mista' })).toBe('impressa')
  expect(validarProjeto(JSON.parse(JSON.stringify(pvc(srd, 'mista'))))?.materiais.conexao).toBe('mista')
})

test('4 rodas: avisa quando a roda da frente toca na de trás', () => {
  const quatro = (rodaD: number): Projeto => ({ ...srd, tipo: 'quatro', medidas: { ...srd.medidas, comprimentoCm: 30, alturaPernaCm: 45, alturaPernaDianteiraCm: 45, alturaCostasCm: 61 }, materiais: { ...srd.materiais, rodaD } })
  const toca = (p: Projeto) => computeDesign(p).alertas.some((a) => a.nivel === 'erro' && a.texto.includes('até Ø 290 mm'))
  expect(toca(quatro(290))).toBe(false)
  expect(toca(quatro(291))).toBe(true)
  expect(toca({ ...quatro(291), tipo: 'traseira' })).toBe(false) // só um par de rodas
})

test('anti-tombo: rodinha que encosta na roda principal vira erro', () => {
  const p = projeto({ peso: 20, raca: 'srd', perna: 45, comp: 30, larg: 20, costas: 72 }, { rodaD: 400 })
  const curto = { ...p, antitombo: true, ajustes: { ...p.ajustes, avancoEixoCm: 5 } }
  expect(erros(curto).some((a) => a.texto.includes('anti-tombo encosta'))).toBe(true)
  expect(erros({ ...curto, antitombo: false }).some((a) => a.texto.includes('anti-tombo'))).toBe(false)
})

test.each([32, 40])('PVC %i mm: o parafuso atravessa o tê da perna anti-tombo', (b) => {
  for (const c of ['mista', 'comprada'] as const) {
    const p = { ...pvc(labrador, c, b), antitombo: true }
    const d = computeDesign(p)
    const mm = Number(bom(p, d).find((x) => x.item === 'Parafuso de trava do tubo')!.especificacao.match(/× (\d+)/)![1])
    expect(mm).toBeGreaterThanOrEqual(2 * raioExterno(d.juntas.find((j) => j.id === 'E-antite')!.spec) + 8)
  }
})
