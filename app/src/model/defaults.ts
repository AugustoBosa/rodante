// Botões de calibração. Nenhum destes valores tem fonte validada (ver wiki 02/07):
// ajustar com impressão, montagem e, se possível, revisão de fisioterapeuta veterinário.
import type { Ajustes, Materiais, Medidas } from './types'

export const LIMITE_PESO_KG = 40 // acima disso: recomendar fabricante profissional
export const SEGMENTO_MIN_MM = 20 // tubo visível mínimo entre as bocas de duas conexões (menos que isso não monta)
// Quanto o corpo passa da articulação na altura do trilho, em fração do ombro → quadril.
// Medido no modelo 3D do cão (Shiba): a barra traseira fica atrás da garupa e a dianteira à frente do peito.
export const GARUPA_FRACAO = 0.3
export const PEITO_FRACAO = 0.17
export const FOLGA_LATERAL_MIN_CM = 1.5
export const PVC_PESO_MAX_KG = 12 // indicado para PVC
export const PVC_PESO_LIMITE_KG = 15 // até aqui o PVC ainda é permitido, com aviso; acima, bloqueado
export const DIFERENCA_PERNAS_MAX = 0.15 // 4 rodas: acima disso o quadro nivelado fica torto para o cão

// ponytail: tabela heurística peso → Ø mínimo de tubo de alumínio; trocar por teste de carga
export const TUBO_MIN_POR_PESO: [pesoAteKg: number, tuboMinD: number][] = [
  [8, 12.7], // 1/2"
  [18, 15.88], // 5/8"
  [28, 19.05], // 3/4"
  [40, 22.22], // 7/8"
]

// ponytail: PVC verga bem antes de quebrar; estimativa nossa por conta de flexão, sem teste de carga
const PVC_MIN_POR_PESO: typeof TUBO_MIN_POR_PESO = [
  [6, 20],
  [15, 25],
]

export function tuboMinimo(pesoKg: number, tubo: Materiais['tubo'] = 'aluminio'): number {
  const tabela = tubo === 'pvc' ? PVC_MIN_POR_PESO : TUBO_MIN_POR_PESO
  return (tabela.find(([ate]) => pesoKg <= ate) ?? tabela.at(-1)!)[1]
}

export const MATERIAIS_PADRAO: Materiais = {
  tubo: 'aluminio',
  tuboD: 19.05,
  tuboParede: 1.5,
  rodaD: 150,
  rodaLargura: 35,
  eixoD: 8,
  parafusoD: 5,
}

export const AJUSTES_PADRAO: Ajustes = {
  folgaLateralCm: 3,
  ajusteAlturaCm: 2,
  extensaoTraseiraMm: 60,
  folgaImpressao: 0.4, // calibrar com o cotovelo de teste (F1)
  paredeConexao: 3,
  profundidade: 30,
  cambagemGraus: 5, // valor nosso: não achamos ângulo publicado para cães (humanos: 0–3° no uso diário)
  avancoEixoCm: 0,
  espacadorRodaMm: 5,
}

// ponytail: centro de gravidade estimado, sem pesar o cão nem a cadeira; trocar por medição se houver
export const CG_COMPRIMENTO = 0.4 // do ombro ao quadril: ~60% do peso fica nas patas da frente
export const TOMBAMENTO_MIN_GRAUS = 30 // menor valor do estudo de Fowler 2008 com três carrinhos de PVC (30–61°); só o resumo foi lido

/** Rodinhas anti-tombo: pequenas e um pouco acima do chão, só encostam quando a frente cai. */
export const VAO_RODAS_MM = 10 // 4 rodas: vão mínimo entre a da frente e a de trás (estimativa nossa)
export const ANTITOMBO = { rodaD: 50, rodaLargura: 20, vaoMm: 18 }

export const MEDIDAS_VAZIAS: Medidas = { alturaPernaCm: 0, alturaPernaDianteiraCm: 0, comprimentoCm: 0, larguraCm: 0, alturaCostasCm: 0 }

/** Faixas aceitas na entrada [min, max]. Fora disso o campo é inválido. */
export const LIMITES = {
  pesoKg: [1, 80],
  alturaPernaCm: [8, 80],
  alturaPernaDianteiraCm: [8, 80],
  comprimentoCm: [15, 110],
  larguraCm: [8, 60],
  alturaCostasCm: [15, 100],
  tuboD: [8, 40],
  tuboParede: [0.5, 5],
  rodaD: [50, 400],
  rodaLargura: [10, 80],
  eixoD: [4, 20],
  parafusoD: [0, 10],
  folgaLateralCm: [0, 10],
  ajusteAlturaCm: [-5, 10],
  extensaoTraseiraMm: [30, 200],
  folgaImpressao: [0, 2],
  paredeConexao: [2, 8],
  profundidade: [15, 80],
  cambagemGraus: [0, 10],
  avancoEixoCm: [0, 10],
  espacadorRodaMm: [3, 30],
} as const satisfies Record<string, readonly [number, number]>

export const FOLGAS_CUPOM = [0.2, 0.4, 0.6, 0.8] // mm no diâmetro, um anel cada (peça de teste)

export const FITA_L = 25 // mm, fita de nylon da sela
