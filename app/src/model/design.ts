// Regras do quadro (traseira, dianteira, quatro rodas). TS puro, sem React/Replicad. Unidades: mm.
// Eixos do mundo: X para trás (0 = ponta dianteira do trilho), Y lateral, Z para cima.
import type { Alerta, Design, Junta, Medidas, PecaLista, Projeto, Roda, SpecPeca, TipoCadeira, Tubo, V3 } from './types'
import {
  ANTITOMBO,
  VAO_RODAS_MM,
  CG_COMPRIMENTO,
  DIFERENCA_PERNAS_MAX,
  FITA_L,
  FOLGAS_CUPOM,
  FOLGA_LATERAL_MIN_CM,
  GARUPA_FRACAO,
  LIMITE_PESO_KG,
  LIMITES,
  PEITO_FRACAO,
  PVC_PESO_LIMITE_KG,
  PVC_PESO_MAX_KG,
  SEGMENTO_MIN_MM,
  TOMBAMENTO_MIN_GRAUS,
  tuboMinimo,
} from './defaults'
import { fixacaoDe } from './fixacao'
import { conexaoDe, medidaPvc, specsPvc } from './conexoesPvc'
import { acharRaca, nomeRaca } from '../data/racas'
import { formatoNumero, tr } from '../i18n'

const ARRUELA_MM = 2 // espessura reservada para cada arruela do eixo
const BATENTE = 2 // mm de material entre o fim do tubo e o miolo da conexão

/** Nome do tubo sem o lado: (esq)/(dir)/(left)/(right). */
export const semLado = (nome: string) => nome.replace(/ \([^)]*\)$/, '')

export const raioInterno = (s: { tuboD: number; folga: number }) => (s.tuboD + s.folga) / 2
export const raioExterno = (s: { tuboD: number; folga: number; parede: number }) => raioInterno(s) + s.parede

/** Menor ângulo entre os encaixes de uma conexão de tubo. */
function anguloMinimo(s: SpecPeca): number {
  if (s.tipo === 'cotovelo') return clamp(s.angulo, 30, 180)
  if (s.tipo === 'te') return Math.min(clamp(s.angulo, 30, 150), 180 - clamp(s.angulo, 30, 150))
  return 180
}

/** Distância do centro da conexão até onde o tubo encosta. */
export function recuo(s: SpecPeca): number {
  if (s.compra) return s.compra.face - s.profundidade
  if (s.tipo === 'ponteira' || s.tipo === 'clipSela' || s.tipo === 'cupom') return 0
  if (s.tipo === 'suporteEixo') return (s.eixoD + s.folga) / 2 + s.parede + BATENTE + raioExterno(s) * Math.tan(rad(s.cambagem ?? 0)) // o furo inclinado sobe até a borda
  const meio = (anguloMinimo(s) / 2) * (Math.PI / 180)
  return (meio >= Math.PI / 2 - 1e-9 ? 0 : raioInterno(s) / Math.tan(meio)) + BATENTE
}

/** Do centro do suporte à cabeça do parafuso-eixo: a parede do bloco ou, com a roda inclinada, a face perpendicular ao furo. */
export const assentoInterno = (s: Extract<SpecPeca, { tipo: 'suporteEixo' }>) =>
  s.cambagem ? raioExterno(s) / Math.cos(rad(s.cambagem)) + recuo(s) * Math.tan(rad(s.cambagem)) : raioExterno(s)

/** PVC pelo peso do cão: até o indicado, livre; um pouco acima, permitido com aviso; bem acima, bloqueado. */
export const pvcPeloPeso = (pesoKg: number): 'ok' | 'aviso' | 'bloqueado' =>
  pesoKg > PVC_PESO_LIMITE_KG ? 'bloqueado' : pesoKg > PVC_PESO_MAX_KG ? 'aviso' : 'ok'

/** Até onde a conexão ocupa o tubo, a partir do centro: recuo + boca do encaixe. Duas conexões no mesmo tubo não podem se cruzar. */
export function alcance(s: SpecPeca): number {
  return s.tipo === 'clipSela' ? 0 : recuo(s) + s.profundidade
}

/** Comprimento do clip ao longo do tubo: fita + 1 mm de folga + 4 mm de cada lado. */
export const comprimentoClip = (s: { fitaL: number }) => s.fitaL + 9

const NOMES_PECA: Record<SpecPeca['tipo'], string> = {
  cotovelo: tr('Cotovelo', 'Elbow'),
  te: tr('Tê', 'Tee'),
  suporteEixo: tr('Suporte do eixo', 'Axle mount'),
  ponteira: tr('Ponteira com passador', 'End cap with strap slot'),
  clipSela: tr('Clip da sela', 'Saddle clip'),
  cupom: tr('Peça de teste', 'Test part'),
}

export function nomePeca(s: SpecPeca): string {
  if (s.compra) {
    if (s.tipo === 'te') return tr('Tê {g}° soldável {d} mm', '{d} mm solvent-weld {g}° tee', { g: s.angulo, d: s.tuboD })
    if (s.tipo === 'cotovelo') return tr('Joelho {g}° soldável {d} mm', '{d} mm solvent-weld {g}° elbow', { g: 180 - s.angulo, d: s.tuboD })
    if (s.tipo === 'suporteEixo') return tr('Cap soldável {d} mm, furado para o eixo', '{d} mm solvent-weld cap, drilled for the axle', { d: s.tuboD })
    if (s.tipo === 'clipSela') return tr('Volta de fita no trilho', 'Webbing loop on the rail')
    return tr('Cap soldável {d} mm', '{d} mm solvent-weld cap', { d: s.tuboD })
  }
  if (s.tipo === 'suporteEixo' && s.cambagem) return `${NOMES_PECA[s.tipo]} ${s.cambagem}°` // difere do suporte reto do anti-tombo
  return 'angulo' in s ? `${NOMES_PECA[s.tipo]} ${s.angulo}°` : NOMES_PECA[s.tipo]
}

/** Peça de teste para o tubo e a parede do projeto (a folga vem dos anéis, não do ajuste atual). */
export const specCupom = (p: Projeto): SpecPeca => ({ tipo: 'cupom', folgas: FOLGAS_CUPOM, tuboD: p.materiais.tuboD, parede: p.ajustes.paredeConexao, folga: 0, profundidade: 0, parafusoD: 0 })

export function validarCampo(campo: keyof typeof LIMITES, v: number): string | null {
  const [min, max] = LIMITES[campo]
  if (!Number.isFinite(v) || (v === 0 && min > 0)) return tr('Preencha este campo', 'Fill in this field')
  if (v < min || v > max) return tr('Entre {min} e {max}', 'Between {min} and {max}', { min, max })
  return null
}

export const TIPOS: { id: TipoCadeira; nome: string; desc: string }[] = [
  {
    id: 'traseira',
    nome: tr('Traseira', 'Rear'),
    desc: tr(
      'Para fraqueza ou paralisia só nas patas de trás, com a frente forte. Casos comuns: hérnia de disco (IVDD) e mielopatia degenerativa.',
      'For weakness or paralysis in the hind legs only, with strong front legs. Common causes: disc disease (IVDD) and degenerative myelopathy.',
    ),
  },
  { id: 'dianteira', nome: tr('Dianteira', 'Front'), desc: tr('Para fraqueza nas patas da frente, com a traseira sustentando o corpo.', 'For weak front legs, with the hind legs bearing the body.') },
  {
    id: 'quatro',
    nome: tr('Quatro rodas', 'Four wheels'),
    desc: tr(
      'Para fraqueza nas quatro patas ou falta de equilíbrio. Em cão com fraqueza só atrás, pesa e cansa mais.',
      'For weakness in all four legs or poor balance. On a dog that is weak only behind, it is heavier and more tiring.',
    ),
  },
]

/** Letra de cada tipo, como as vistas A/B/C de um manual. */
export const nomeTipo = (tipo: TipoCadeira) => TIPOS.find((t) => t.id === tipo)!.nome
export const LETRA_TIPO: Record<TipoCadeira, string> = { traseira: 'A', dianteira: 'B', quatro: 'C' }

const PATAS: Record<TipoCadeira, string> = {
  traseira: tr('as patas traseiras', 'the hind paws'),
  dianteira: tr('as patas dianteiras', 'the front paws'),
  quatro: tr('as patas', 'the paws'),
}

/** Medidas que cada tipo de cadeira usa (as outras ficam fora da validação). */
export function medidasDoTipo(tipo: TipoCadeira): (keyof Medidas)[] {
  const pernas: (keyof Medidas)[] =
    tipo === 'traseira' ? ['alturaPernaCm'] : tipo === 'dianteira' ? ['alturaPernaDianteiraCm'] : ['alturaPernaDianteiraCm', 'alturaPernaCm']
  return [...pernas, 'comprimentoCm', 'larguraCm', 'alturaCostasCm']
}

/** Resumo da conta de tombamento, igual na tela e no LEIA-ME. */
export function textoEstabilidade({ estabilidade: e }: Design): string {
  return (
    tr('Vira de lado a ~{g}° (estimativa). Base de {base} mm entre as rodas', 'Tips sideways at ~{g}° (estimate). Base of {base} mm between the wheels', { g: e.tombamentoGraus, base: e.baseMm }) +
    (e.ganhoMm > 0 ? tr(', {n} mm deles pela inclinação', ', {n} mm of it from the tilt', { n: e.ganhoMm }) : '') +
    '.' +
    (e.pesoPatasPct !== null ? ' ' + tr('Peso nas patas que andam: ~{n}%.', 'Weight on the walking legs: ~{n}%.', { n: e.pesoPatasPct }) : '')
  )
}

export function computeDesign(p: Projeto): Design {
  const { medidas: md, materiais: m, ajustes: aj, cao } = p
  const alertas: Alerta[] = []
  const fix = fixacaoDe(p)
  const imp = { tuboD: m.tuboD, folga: aj.folgaImpressao, parede: aj.paredeConexao, profundidade: aj.profundidade, parafusoD: m.parafusoD }
  // conexões de loja: todas (comprada) ou só tês e joelhos (mista)
  const medida = medidaPvc(m)
  const pvcLoja = medida && specsPvc(m.tuboD, medida)
  const semImpressora = conexaoDe(m) === 'comprada'
  const te90: SpecPeca = pvcLoja?.te90 ?? { tipo: 'te', angulo: 90, ...imp }
  const teDiag: SpecPeca = pvcLoja?.te90 ?? { tipo: 'te', angulo: 45, ...imp } // tês da diagonal, no trilho e na perna
  const j45 = pvcLoja?.joelho45
  const cot: SpecPeca = pvcLoja?.joelho90 ?? { tipo: 'cotovelo', angulo: 90, ...imp }
  const pont: SpecPeca = pvcLoja && semImpressora ? pvcLoja.cap : { tipo: 'ponteira', ...imp }
  const clip: SpecPeca = { tipo: 'clipSela', fitaL: FITA_L, ...imp, ...(semImpressora && { folga: 0, parede: 2, profundidade: 0, parafusoD: 0, compra: { face: 0 } }) }
  const ro = Math.max(raioExterno(te90), semImpressora ? 0 : raioExterno(imp)) // a peça mais grossa do quadro

  // Altura do trilho: perna do lado das rodas. Quatro rodas: nivela pela perna mais curta.
  const pernaT = md.alturaPernaCm
  const pernaD = md.alturaPernaDianteiraCm
  const pernaBase = p.tipo === 'traseira' ? pernaT : p.tipo === 'dianteira' ? pernaD : Math.min(pernaT, pernaD)
  const H = (pernaBase - aj.ajusteAlturaCm) * 10 // centro do trilho
  const L = md.comprimentoCm * 10 // ombro → quadril
  const larguraInterna = (md.larguraCm + 2 * aj.folgaLateralCm) * 10
  const yC = larguraInterna / 2 + ro
  // Roda inclinada: o parafuso sobe para fora e a roda abre embaixo. O topo recua para dentro,
  // então o centro se afasta para manter o vão até o quadro.
  const cambagem = semImpressora ? 0 : aj.cambagemGraus // furo reto no cap: só roda em pé
  const teta = rad(cambagem)
  const [cos, sen] = [Math.cos(teta), Math.sin(teta)]
  const rodaEm = (d: number, w: number, chao: number, inclinada: boolean) => {
    const [c, s] = inclinada ? [cos, sen] : [1, 0]
    const y = yC + ro + aj.espacadorRodaMm + (w / 2) * c + (d / 2) * s
    const haste = (y - yC) / c
    // Apoio no meio do pneu (redondo); pneu chato encosta pela borda de dentro, ~1 mm de diferença
    const z = chao + (d / 2) * c
    // ressalto: também com roda em pé quando o suporte impresso é mais fino que as conexões de loja
    const ressalto = (s > 0 || ro > raioExterno(imp) + 0.01) && { ressalto: Math.round((haste - w / 2 - ARRUELA_MM) * 100) / 100 }
    const spec: Extract<SpecPeca, { tipo: 'suporteEixo' }> =
      pvcLoja && semImpressora ? pvcLoja.capEixo(m.eixoD) : { tipo: 'suporteEixo', eixoD: m.eixoD, ...(s > 0 && { cambagem }), ...ressalto, ...imp }
    const dentro = assentoInterno(spec)
    const roda = (id: string, x: number, lado: 1 | -1): Roda => ({
      id,
      pos: [x, lado * y, z],
      d,
      largura: w,
      giro: lado * (inclinada ? teta : 0),
      base: [x, lado * yC, z - haste * s],
      haste,
      dentro,
      // assento, roda, 3 arruelas, porca (~1 Ø) e 3 mm de rosca sobrando
      parafuso: Math.ceil(dentro + haste + w / 2 + 2 * ARRUELA_MM + m.eixoD + 3),
    })
    return { spec, roda, zEixo: z - haste * s, apoio: y + (d / 2) * s, fora: y + (w / 2) * c + (d / 2) * s }
  }
  const principal = rodaEm(m.rodaD, m.rodaLargura, 0, true)
  const sup: SpecPeca = principal.spec
  const zE = principal.zEixo // centro do suporte do eixo
  const G = SEGMENTO_MIN_MM // tubo visível mínimo entre duas bocas
  const cl = comprimentoClip({ fitaL: FITA_L })
  const [a90, aD] = [alcance(te90), alcance(teDiag)]
  const Gp = semImpressora ? FITA_L + 5 : G // ao lado do cap a fita dá a volta no tubo
  // conexão de loja: do centro do tê ao centro do joelho 45°, com 2 mm de toco à vista
  const toco = j45 ? alcance(teDiag) + alcance(j45) + 2 : 0

  const pontaFrente = p.tipo === 'traseira' ? pont : cot
  const pontaTras = p.tipo === 'dianteira' ? pont : cot
  // Trilho além do eixo até a ponta: o que o usuário pediu, mas no mínimo o tê + um clip + a ponta,
  // e com a barra atrás da garupa (traseira) ou à frente do peito (dianteira).
  const extensao = (fracao: number, ponta: SpecPeca) => Math.ceil(Math.max(aj.extensaoTraseiraMm, a90 + G + cl + Gp + alcance(ponta), fracao * L + ro + 20))
  const extF = p.tipo === 'traseira' ? 0 : extensao(PEITO_FRACAO, pontaFrente)
  const extT = p.tipo === 'dianteira' ? 0 : extensao(GARUPA_FRACAO, pontaTras)
  // Eixo mais perto do meio do corpo: tira peso das patas que andam. O cão não muda de lugar.
  const av = p.tipo === 'quatro' ? 0 : aj.avancoEixoCm * 10
  const xCao = p.tipo === 'traseira' ? L : p.tipo === 'dianteira' ? extF - Math.min(av, Math.max(0, extF - (PEITO_FRACAO * L + ro + 20))) : extF
  const xEixo = p.tipo === 'traseira' ? L - av : xCao + av
  const xFim = p.tipo === 'traseira' ? Math.max(xEixo + extensao(0, pontaTras), L + Math.ceil(GARUPA_FRACAO * L + ro + 20)) : xCao + L + extT

  // X para trás. Cada eixo tem diagonal a 45° apontando para dentro do quadro (s = sentido em X).
  // traseira: ponteira na frente (x=0, sob o ombro), eixo sob o quadril, barra atrás da garupa.
  // dianteira: barra à frente do peito, eixo sob o ombro, ponteira atrás (presa no arnês do quadril).
  // quatro: barra nas duas pontas, um eixo sob o ombro e outro sob o quadril.
  const eixos: { x: number; s: 1 | -1; nome: string }[] =
    p.tipo === 'traseira'
      ? [{ x: xEixo, s: -1, nome: '' }]
      : p.tipo === 'dianteira'
        ? [{ x: xEixo, s: 1, nome: '' }]
        : [
            { x: extF, s: 1, nome: tr(' dianteira', ' (front)') },
            { x: extF + L, s: -1, nome: tr(' traseira', ' (rear)') },
          ]
  // espaço de cada eixo para dentro: até a boca da ponta oposta, ou até o meio (4 rodas)
  const anti = p.tipo === 'traseira' && p.antitombo ? rodaEm(ANTITOMBO.rodaD, ANTITOMBO.rodaLargura, ANTITOMBO.vaoMm, false) : null
  const xAnti = alcance(pontaFrente) + Gp + a90 // logo atrás da ponteira
  const espaco = p.tipo === 'quatro' ? L / 2 : L - av - (anti ? xAnti + a90 : alcance(p.tipo === 'traseira' ? pontaFrente : pontaTras))
  // Diagonal: as bocas dos tês não podem se cruzar no trilho, na perna nem na própria diagonal.
  // Ideal: metade do espaço livre; no máximo o que ainda deixa lugar para o clip de dentro.
  const spanMax = espaco - (aD + G + cl + G)
  const span = Math.max(a90 + aD + G, toco + (2 * alcance(j45 ?? teDiag) + G) / Math.SQRT2, Math.min(espaco * 0.5, (H - zE) * 0.5, spanMax))
  const temDiagonal = span <= spanMax && H - zE - span >= aD + alcance(sup) + G
  const z1 = H - span
  const interno = temDiagonal ? span + aD : a90 // até onde vão as peças do eixo, para dentro
  const semLugarClip = interno + G + cl + G > espaco

  // livre: distâncias do eixo onde o centro do clip da barriga cabe; se der, 40 mm mais longe da cinta vizinha
  const livre = [interno + G + cl + G + cl / 2, espaco - Gp - cl / 2]
  const s0 = eixos[0].s
  const meioTronco = p.tipo === 'traseira' ? xCao - L / 2 : xCao + L / 2
  const cabeBarriga = livre[0] <= livre[1]
  const xBarriga = fix.barriga && cabeBarriga ? xEixo + s0 * Math.min(Math.max(s0 * (meioTronco - xEixo), livre[0] + 40), livre[1]) : null

  const tubos: Tubo[] = []
  const juntas: Junta[] = []
  const curtos: string[] = []
  const tubo = (id: string, nome: string, A: V3, B: V3, sA: SpecPeca, sB: SpecPeca, visivel = G) => {
    const d = dist(A, B)
    const u = scale(sub(B, A), 1 / (d || 1))
    const rA = recuo(sA)
    const rB = recuo(sB)
    tubos.push({ id, nome, a: add(A, scale(u, rA)), b: sub(B, scale(u, rB)), comprimento: round(d - rA - rB) })
    if (d - alcance(sA) - alcance(sB) < visivel - 0.01) curtos.push(nome)
  }
  /** Conexão na ponta do trilho: ponteira (tubo sai para dentro) ou cotovelo virando para o outro lado. */
  const juntaPonta = (id: string, spec: SpecPeca, x: number, y: number, dentro: 1 | -1): Junta =>
    spec.tipo === 'ponteira'
      ? { id, spec, pos: [x, y, H], ex: [0, 0, 1], ey: [0, dentro, 0] }
      : { id, spec, pos: [x, y, H], ex: [dentro, 0, 0], ey: [0, Math.sign(-y), 0] }
  /** Clip da sela centrado em x (origem na borda do clip, Z local = +X). */
  const juntaClip = (id: string, x: number, y: number): Junta => ({ id, spec: clip, pos: [x - cl / 2, y, H], ex: [0, 0, 1], ey: [0, -1, 0] })

  /** Suporte com o ressalto para fora: a mesma peça serve nos dois lados, girada. */
  const paraFora = (y: number): Pick<Junta, 'ex' | 'ey'> => ({ ex: [Math.sign(y), 0, 0], ey: [0, Math.sign(y), 0] })

  for (const [l, lado, y] of [['E', tr('esq', 'left'), -yC], ['D', tr('dir', 'right'), yC]] as const) {
    // paradas ao longo do trilho, em ordem de X
    const paradas: { x: number; spec: SpecPeca; eixo?: number }[] = [
      { x: 0, spec: pontaFrente },
      ...eixos.flatMap((e, n) => [{ x: e.x, spec: te90, eixo: n }, ...(temDiagonal ? [{ x: e.x + e.s * span, spec: teDiag, eixo: n }] : [])]),
      ...(anti ? [{ x: xAnti, spec: te90 }] : []),
      { x: xFim, spec: pontaTras },
    ].sort((a, b) => a.x - b.x)
    paradas.forEach((pa, i) => {
      // o trecho entre os dois tês do mesmo eixo é um lado do triângulo da diagonal
      const tri = i > 0 && pa.eixo !== undefined && pa.eixo === paradas[i - 1].eixo
      if (i > 0) tubo(tri ? `${l}-trilhotri-${pa.eixo}` : `${l}-trilho-${i}`, `${tr('Trilho', 'Rail')} ${i} (${lado})`, [paradas[i - 1].x, y, H], [pa.x, y, H], paradas[i - 1].spec, pa.spec)
    })
    juntas.push(juntaPonta(`${l}-ponta-f`, pontaFrente, 0, y, 1), juntaPonta(`${l}-ponta-t`, pontaTras, xFim, y, -1))
    for (const [n, e] of eixos.entries()) {
      const E: V3 = [e.x, y, H]
      const S: V3 = [e.x, y, zE]
      if (temDiagonal) {
        const D: V3 = [e.x + e.s * span, y, H]
        const P: V3 = [e.x, y, z1]
        tubo(`${l}-pernasup-${n}`, `${tr('Perna superior', 'Upper leg')}${e.nome} (${lado})`, E, P, te90, teDiag)
        tubo(`${l}-perna-${n}`, `${tr('Perna inferior', 'Lower leg')}${e.nome} (${lado})`, P, S, teDiag, sup)
        const diag = `${tr('Diagonal', 'Brace')}${e.nome} (${lado})`
        juntas.push({ id: `${l}-tediagt-${n}`, spec: teDiag, pos: D, ex: [-e.s, 0, 0], ey: [0, 0, -1] }, { id: `${l}-tediagp-${n}`, spec: teDiag, pos: P, ex: [0, 0, 1], ey: [e.s, 0, 0] })
        if (j45) {
          const Dj: V3 = [D[0], y, H - toco]
          const Pj: V3 = [P[0] + e.s * toco, y, z1]
          const nomeToco = `${tr('Toco da diagonal', 'Brace stub')}${e.nome} (${lado})`
          tubo(`${l}-tocot-${n}`, nomeToco, D, Dj, teDiag, j45, 0)
          tubo(`${l}-tocop-${n}`, nomeToco, P, Pj, teDiag, j45, 0)
          tubo(`${l}-diag-${n}`, diag, Dj, Pj, j45, j45)
          juntas.push({ id: `${l}-joelhot-${n}`, spec: j45, pos: Dj, ex: [0, 0, 1], ey: [-e.s, 0, 0] }, { id: `${l}-joelhop-${n}`, spec: j45, pos: Pj, ex: [-e.s, 0, 0], ey: [0, 0, 1] })
        } else tubo(`${l}-diag-${n}`, diag, D, P, teDiag, teDiag)
      } else tubo(`${l}-perna-${n}`, `${tr('Perna', 'Leg')}${e.nome} (${lado})`, E, S, te90, sup)
      juntas.push({ id: `${l}-te90-${n}`, spec: te90, pos: E, ex: [1, 0, 0], ey: [0, 0, -1] }, { id: `${l}-suporte-${n}`, spec: sup, pos: S, ...paraFora(y) })
      // clips da sela, um de cada lado da perna do cão: logo depois das peças do eixo (para dentro)
      // e no meio do trecho livre entre o eixo e a ponta (para fora)
      const ponta = e.s === -1 ? xFim : 0
      const aPonta = alcance(e.s === -1 ? pontaTras : pontaFrente)
      // cinta de barriga: no meio do tronco, no trecho livre entre o clip de dentro e a ponta oposta
      if (xBarriga !== null) juntas.push(juntaClip(`${l}-clip-barriga`, xBarriga, y))
      juntas.push(juntaClip(`${l}-clip-${n}-i`, e.x + e.s * (interno + G + cl / 2), y), juntaClip(`${l}-clip-${n}-x`, (e.x - e.s * a90 + ponta + e.s * aPonta) / 2, y))
    }
    if (anti) {
      const A: V3 = [xAnti, y, H]
      const B: V3 = [xAnti, y, anti.zEixo]
      tubo(`${l}-antiperna`, `${tr('Perna anti-tombo', 'Anti-tip leg')} (${lado})`, A, B, te90, anti.spec)
      juntas.push({ id: `${l}-antite`, spec: te90, pos: A, ex: [1, 0, 0], ey: [0, 0, -1] }, { id: `${l}-antisuporte`, spec: anti.spec, pos: B, ...paraFora(y) })
    }
  }
  if (pontaFrente.tipo === 'cotovelo') tubo('barra-f', tr('Barra dianteira', 'Front crossbar'), [0, -yC, H], [0, yC, H], cot, cot)
  if (pontaTras.tipo === 'cotovelo') tubo('barra-t', tr('Barra traseira', 'Rear crossbar'), [xFim, -yC, H], [xFim, yC, H], cot, cot)

  if (H - zE <= 0 || curtos.length || semLugarClip)
    alertas.push({
      nivel: 'erro',
      texto: ((lista) =>
        tr(
          'Não cabe: {lista} fica curto demais. Use roda menor (hoje Ø {rodaD} mm) ou confira a altura da perna.',
          'Does not fit: {lista} is too short. Use a smaller wheel (now Ø {rodaD} mm) or check the leg height.', { lista: lista || tr('perna', 'leg'), rodaD: m.rodaD },
        ))([...new Set([...curtos.map((t) => semLado(t).toLowerCase()), ...(semLugarClip ? [tr('trilho', 'rail')] : [])])].join(', ')),
    })
  else if (!temDiagonal)
    alertas.push({
      nivel: 'aviso',
      texto: tr(
        'Quadro baixo para a diagonal de reforço: sai sem ela e fica menos rígido. Uma roda menor (hoje Ø {rodaD} mm) devolve a diagonal.',
        'Frame too low for the 45° brace: it is left out and the frame is less rigid. A smaller wheel (now Ø {rodaD} mm) brings the brace back.', { rodaD: m.rodaD },
      ),
    })
  if (p.tipo === 'quatro' && m.rodaD > L - VAO_RODAS_MM)
    alertas.push({
      nivel: 'erro',
      texto: tr(
        'As rodas da frente e de trás se tocam: o comprimento do tronco não comporta duas rodas de Ø {rodaD} mm em fila. Use roda de até Ø {max} mm.',
        'The front and rear wheels touch: the body length does not fit two Ø {rodaD} mm wheels in a row. Use wheels up to Ø {max} mm.', { rodaD: m.rodaD, max: Math.floor(L - VAO_RODAS_MM) },
      ),
    })
  if (anti) {
    const [r, a] = [principal.roda('', xEixo, 1), anti.roda('', xAnti, 1)]
    if (Math.hypot(r.pos[0] - a.pos[0], r.pos[2] - a.pos[2]) < (r.d + a.d) / 2 + VAO_RODAS_MM)
      alertas.push({
        nivel: 'erro',
        texto: tr(
          'A rodinha anti-tombo encosta na roda principal. Use roda menor (hoje Ø {rodaD} mm), traga o eixo mais para trás ou tire as rodinhas.',
          'The anti-tip wheel touches the main wheel. Use a smaller wheel (now Ø {rodaD} mm), move the axle further back or remove the anti-tip wheels.', { rodaD: m.rodaD },
        ),
      })
  }
  if (fix.barriga && !cabeBarriga)
    alertas.push({ nivel: 'aviso', texto: tr('A cinta de barriga não cabe neste trilho: ele é curto demais entre as peças. O projeto saiu sem ela.', 'The belly strap does not fit on this rail: it is too short between the parts. The design leaves it out.') })
  // Tombamento lateral: vira quando o centro de gravidade passa da linha de apoio das rodas.
  const alturaCG = Math.max(H, ((md.alturaCostasCm + pernaBase) / 2) * 10) // meio do tronco
  const graus = (y: number) => (Math.atan(y / alturaCG) * 180) / Math.PI
  const tombamentoGraus = Math.round(graus(principal.apoio))
  if (tombamentoGraus < TOMBAMENTO_MIN_GRAUS) {
    const cm = Math.ceil((alturaCG * Math.tan(rad(TOMBAMENTO_MIN_GRAUS)) - principal.apoio) / 5) / 2
    alertas.push({
      nivel: 'aviso',
      texto: aj.folgaLateralCm + cm > LIMITES.folgaLateralCm[1] ? tr(
        'Pode virar de lado numa inclinação de ~{g}° (o recomendado é {min}° ou mais). Alargar o quadro não basta: confira a largura do corpo e use só em piso plano, com alguém ao lado.',
        'It may tip sideways on a slope of ~{g}° ({min}° or more is recommended). Widening the frame is not enough: check the body width and use it only on flat ground, with someone beside the dog.',
        { g: tombamentoGraus, min: TOMBAMENTO_MIN_GRAUS },
      ) : tr(
        'Pode virar de lado numa inclinação de ~{g}° (o recomendado é {min}° ou mais). Aumente a folga lateral em {cm} cm por lado; isso rende mais que inclinar a roda.',
        'It may tip sideways on a slope of ~{g}° ({min}° or more is recommended). Increase the side clearance by {cm} cm per side; that helps more than tilting the wheel.',
        { g: tombamentoGraus, min: TOMBAMENTO_MIN_GRAUS, cm: formatoNumero(cm) },
      ),
    })
  }
  if (cao.pesoKg > LIMITE_PESO_KG)
    alertas.push({ nivel: 'erro', texto: tr('Peso acima de {LIMITE_PESO_KG} kg: este projeto caseiro não é indicado. Procure um fabricante profissional.', 'Weight above {LIMITE_PESO_KG} kg: this home-made design is not suitable. Look for a professional manufacturer.', { LIMITE_PESO_KG }) })
  const tMin = tuboMinimo(cao.pesoKg, m.tubo)
  if (m.tuboD < tMin)
    alertas.push({ nivel: 'aviso', texto: tr('Tubo fino para {pesoKg} kg: use Ø ≥ {tMin} mm (estimativa).', 'Tube too thin for {pesoKg} kg: use Ø ≥ {tMin} mm (estimate).', { pesoKg: cao.pesoKg, tMin }) })
  const pvc = pvcPeloPeso(cao.pesoKg)
  if (m.tubo === 'pvc' && pvc === 'bloqueado')
    alertas.push({ nivel: 'erro', texto: tr('PVC não aguenta {pesoKg} kg (vai até ~{PVC_PESO_LIMITE_KG} kg). Use alumínio.', 'PVC cannot carry {pesoKg} kg (up to ~{PVC_PESO_LIMITE_KG} kg). Use aluminum.', { pesoKg: cao.pesoKg, PVC_PESO_LIMITE_KG }) })
  else if (m.tubo === 'pvc' && pvc === 'aviso')
    alertas.push({ nivel: 'aviso', texto: tr('PVC é indicado até ~{PVC_PESO_MAX_KG} kg e o cão tem {pesoKg} kg. Dá para usar, mas confira se o quadro não verga; alumínio é mais seguro.', 'PVC is meant for up to ~{PVC_PESO_MAX_KG} kg and the dog weighs {pesoKg} kg. It can work, but check that the frame does not bend; aluminum is safer.', { PVC_PESO_MAX_KG, pesoKg: cao.pesoKg }) })
  if (aj.folgaLateralCm < FOLGA_LATERAL_MIN_CM)
    alertas.push({ nivel: 'aviso', texto: tr('Folga lateral de {folgaLateralCm} cm pode raspar no corpo. Recomendado ≥ {FOLGA_LATERAL_MIN_CM} cm.', 'Side clearance of {folgaLateralCm} cm may rub the body. Recommended ≥ {FOLGA_LATERAL_MIN_CM} cm.', { folgaLateralCm: aj.folgaLateralCm, FOLGA_LATERAL_MIN_CM }) })
  if (md.alturaCostasCm > 0 && H + ro > md.alturaCostasCm * 10)
    alertas.push({ nivel: 'aviso', texto: tr('O trilho fica acima da linha das costas. Confira a altura da perna e a altura das costas.', 'The rail sits above the back line. Check the leg height and the back height.') })
  if (p.tipo === 'quatro' && Math.abs(pernaT - pernaD) > DIFERENCA_PERNAS_MAX * Math.max(pernaT, pernaD))
    alertas.push({ nivel: 'aviso', texto: tr('Pernas da frente ({pernaD} cm) e de trás ({pernaT} cm) muito diferentes: o quadro fica na altura da mais curta. Confira as medidas.', 'Front legs ({pernaD} cm) and hind legs ({pernaT} cm) differ a lot: the frame follows the shorter one. Check the measurements.', { pernaD, pernaT }) })
  if (p.tipo === 'dianteira')
    alertas.push({ nivel: 'aviso', texto: tr('Cadeira dianteira só funciona se as patas traseiras sustentam o corpo. Confirme com o veterinário.', 'A front cart only works if the hind legs bear the body. Confirm with the vet.') })
  if (p.tipo === 'quatro')
    alertas.push({ nivel: 'aviso', texto: tr('Cadeira de 4 rodas pesa mais e cansa mais. Use só se o veterinário indicar fraqueza nas quatro patas.', 'A 4-wheel cart is heavier and more tiring. Use it only if the vet finds weakness in all four legs.') })
  const raca = acharRaca(cao.raca)
  if (raca?.pesoKg && (cao.pesoKg < raca.pesoKg[0] * 0.7 || cao.pesoKg > raca.pesoKg[1] * 1.3))
    alertas.push({ nivel: 'aviso', texto: tr('Peso fora do comum para {nomeRaca} ({pesoKg0}–{pesoKg1} kg). Confira.', 'Unusual weight for {nomeRaca} ({pesoKg0}–{pesoKg1} kg). Please check.', { nomeRaca: nomeRaca(raca), pesoKg0: raca.pesoKg[0], pesoKg1: raca.pesoKg[1] }) })
  if (raca?.alturaCm && (md.alturaCostasCm < raca.alturaCm[0] * 0.75 || md.alturaCostasCm > raca.alturaCm[1] * 1.25))
    alertas.push({ nivel: 'aviso', texto: tr('Altura das costas fora do comum para {nomeRaca} ({alturaCm0}–{alturaCm1} cm). Confira a medida.', 'Unusual back height for {nomeRaca} ({alturaCm0}–{alturaCm1} cm). Check the measurement.', { nomeRaca: nomeRaca(raca), alturaCm0: raca.alturaCm[0], alturaCm1: raca.alturaCm[1] }) })
  alertas.push(
    { nivel: 'info', texto: tr('Avaliação de veterinário ou fisioterapeuta é obrigatória antes do uso.', 'A vet or physiotherapist assessment is required before use.') },
    fix.estribos && p.tipo === 'traseira'
      ? { nivel: 'info', texto: tr('Com estribos, as patas de trás ficam suspensas. Se o cão ainda mexe as pernas, pergunte ao veterinário antes de usar.', 'With stirrups, the hind paws hang clear of the ground. If the dog still moves its legs, ask the vet before using them.') }
      : { nivel: 'info', texto: tr('Comece com o quadro mais baixo: {v} devem tocar o chão. Ajuste aos poucos.', 'Start with the frame low: {v} must touch the ground. Adjust gradually.', { v: PATAS[fix.estribos ? 'dianteira' : p.tipo] }) },
    { nivel: 'info', texto: tr('Use porca autotravante no eixo e nos parafusos. Não use trava química: ela pode trincar o plástico das conexões. Inspecione toda semana.', 'Use lock nuts on the axle and bolts. Do not use threadlocker: it can crack the plastic connectors. Inspect every week.') },
    { nivel: 'info', texto: tr('Primeiros usos curtos (5–10 min) e sempre supervisionados.', 'Keep first sessions short (5–10 min) and always supervised.') },
  )

  const mapa = new Map<string, PecaLista>()
  for (const j of juntas) {
    const chave = JSON.stringify(j.spec)
    const atual = mapa.get(chave)
    if (atual) atual.qtd++
    else mapa.set(chave, { chave, nome: nomePeca(j.spec), spec: j.spec, qtd: 1 })
  }

  return {
    tubos,
    juntas,
    rodas: [
      ...eixos.flatMap((e, n) => ([-1, 1] as const).map((s) => principal.roda(`${s < 0 ? 'E' : 'D'}-roda-${n}`, e.x, s))),
      ...(anti ? ([-1, 1] as const).map((s) => anti.roda(`${s < 0 ? 'E' : 'D'}-antiroda`, xAnti, s)) : []),
    ],
    xCao,
    pecas: [...mapa.values()].filter((pc) => !pc.spec.compra),
    compradas: [...mapa.values()].filter((pc) => pc.spec.compra),
    alertas,
    cotas: {
      alturaTrilho: round(H),
      comprimentoTrilho: round(xFim),
      larguraInterna: round(larguraInterna),
      larguraTotal: round(2 * principal.fora),
      alturaEixo: round(zE),
    },
    estabilidade: {
      tombamentoGraus,
      baseMm: round(2 * principal.apoio),
      ganhoMm: round(2 * (principal.apoio - (yC + ro + aj.espacadorRodaMm + m.rodaLargura / 2))),
      // alavanca entre as patas no chão e o eixo; o cão na dianteira apoia as patas de trás
      pesoPatasPct: p.tipo === 'quatro' ? null : round(100 * (1 - ((p.tipo === 'traseira' ? CG_COMPRIMENTO : 1 - CG_COMPRIMENTO) * L) / (L - av))),
    },
  }
}

const rad = (graus: number) => (graus * Math.PI) / 180
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)
const round = (v: number) => Math.round(v)
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k]
const dist = (a: V3, b: V3) => Math.hypot(...sub(a, b))
