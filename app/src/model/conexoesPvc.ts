// Conexões soldáveis de PVC compradas em loja (água fria, série métrica). Medidas em mm.
// Paredes, centro → face e Ø externo: catálogo Amanco Wavin. Bolsa: mínimo da NBR 5648, igual à fórmula da ISO 727 (0,5·Ø + 6).
// A linha não tem tê de 45°: a diagonal sai de um tê 90° + toco + joelho 45°.
import type { Materiais, SpecPeca } from './types'
import { MATERIAIS_PADRAO } from './defaults'
import { tr } from '../i18n'

interface MedidaPvc {
  parede: number // do tubo
  bolsa: number // quanto o tubo entra
  face90: number // centro → face, joelho e tê 90°
  face45: number // centro → face, joelho 45°
  externo: number // Ø externo da conexão
}

export const PVC_SOLDAVEL: Record<number, MedidaPvc> = {
  20: { parede: 1.5, bolsa: 16, face90: 27.5, face45: 22.3, externo: 28 },
  25: { parede: 1.7, bolsa: 18.5, face90: 32.5, face45: 24.5, externo: 34 },
  32: { parede: 2.1, bolsa: 22, face90: 40, face45: 29.5, externo: 43 },
  40: { parede: 2.4, bolsa: 26, face90: 48.5, face45: 35.5, externo: 52 },
}
export const BITOLAS_PVC = Object.keys(PVC_SOLDAVEL).map(Number)
const BITOLA_PADRAO = 25

export const CONEXOES: { id: NonNullable<Materiais['conexao']>; nome: string; desc: string }[] = [
  { id: 'impressa', nome: tr('Impressas em 3D', '3D printed'), desc: tr('Todas as conexões saem da impressora, travadas com parafuso.', 'Every connector comes from the printer, locked with bolts.') },
  { id: 'mista', nome: tr('PVC de loja + suporte impresso', 'Store-bought PVC + printed mount'), desc: tr('Tês e joelhos comprados e colados. Só o suporte do eixo, a ponteira e os clips são impressos. É a opção que recomendamos para PVC.', 'Tees and elbows are bought and glued. Only the axle mount, end cap and clips are printed. This is the option we recommend for PVC.') },
  { id: 'comprada', nome: tr('Tudo comprado, sem impressora', 'All store-bought, no printer'), desc: tr('O eixo passa por um cap com reforço por dentro. As rodas ficam em pé, sem inclinação.', 'The axle goes through a cap reinforced on the inside. The wheels stay upright, with no tilt.') },
]

/** Medidas da conexão comprada, ou undefined se as conexões do projeto são impressas. */
export const medidaPvc = (m: Materiais): MedidaPvc | undefined => (m.tubo === 'pvc' && m.conexao && m.conexao !== 'impressa' ? PVC_SOLDAVEL[m.tuboD] : undefined)

/** Conexão em uso de fato: projeto com tubo fora da tabela volta para a impressa. */
export const conexaoDe = (m: Materiais): NonNullable<Materiais['conexao']> => (medidaPvc(m) ? m.conexao! : 'impressa')

export const comBitola = (m: Materiais, tuboD: number): Materiais => ({ ...m, tuboD, tuboParede: PVC_SOLDAVEL[tuboD].parede })
export const comConexao = (m: Materiais, conexao: Materiais['conexao']): Materiais => ({ ...comBitola(m, PVC_SOLDAVEL[m.tuboD] ? m.tuboD : BITOLA_PADRAO), tubo: 'pvc', conexao })
/** Troca o material do tubo; a medida só muda quando não existe no outro material. */
export function comTubo(m: Materiais, tubo: Materiais['tubo']): Materiais {
  const metrico = !!PVC_SOLDAVEL[m.tuboD]
  if (tubo === 'pvc') return { ...(metrico ? m : comBitola(m, BITOLA_PADRAO)), tubo }
  return { ...m, tubo, ...(metrico && { tuboD: MATERIAIS_PADRAO.tuboD, tuboParede: MATERIAIS_PADRAO.tuboParede }) }
}

/** Specs das peças compradas: a mesma forma das impressas, com as medidas da loja. */
export function specsPvc(tuboD: number, v: MedidaPvc) {
  const base = { tuboD, folga: 0, parede: (v.externo - tuboD) / 2, profundidade: v.bolsa, parafusoD: 0 }
  return {
    te90: { tipo: 'te', angulo: 90, ...base, compra: { face: v.face90 } },
    joelho90: { tipo: 'cotovelo', angulo: 90, ...base, compra: { face: v.face90 } },
    joelho45: { tipo: 'cotovelo', angulo: 135, ...base, compra: { face: v.face45 } }, // entre as duas bocas são 135°
    cap: { tipo: 'ponteira', ...base, compra: { face: v.bolsa } },
    capEixo: (eixoD: number) => ({ tipo: 'suporteEixo', eixoD, ...base, compra: { face: v.bolsa / 2 } }), // o eixo cruza o meio da bolsa
  } as const satisfies Record<string, SpecPeca | ((eixoD: number) => SpecPeca)>
}
