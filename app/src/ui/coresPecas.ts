import type { SpecPeca } from '../model/types'
import { acesso } from '../acesso'

// Uma cor por tipo de peça impressa: a mesma no 3D, no inventário, na lista e nas miniaturas.
// Tons médios que leem no claro e no escuro; nenhum é o azul de ação (destaque) nem o vermelho de erro.
const COR_TIPO = {
  ponteira: '#d08c3c', // ocre
  cotovelo: '#5f9e6e', // verde
  te90: '#cf6f5a', // terracota
  te45: '#8e7cc3', // lilás
  suporteEixo: '#3f8f98', // petróleo
  clipSela: '#c4648f', // rosa
  cupom: '#8e897e', // cinza: não vai na cadeira
  loja: '#a5714a', // marrom do PVC soldável: conexões compradas
} as const

/** Modo daltônico: do mais claro ao mais escuro, para não depender só do matiz. */
export const CORES_DALTONICO: Record<keyof typeof COR_TIPO, string> = {
  ponteira: '#f0e442',
  te45: '#e0b0d2',
  cotovelo: '#35b394',
  cupom: '#8e897e',
  te90: '#c64f08',
  suporteEixo: '#1f6f6b',
  clipSela: '#7d2c5c',
  loja: '#4a2f16',
}

export function corPeca(s: SpecPeca): string {
  const cor = acesso.cores ? CORES_DALTONICO : COR_TIPO
  if (s.compra) return s.tipo === 'clipSela' ? COR_CINTA : cor.loja
  if (s.tipo === 'te') return s.angulo >= 90 ? cor.te90 : cor.te45
  return cor[s.tipo]
}

/** Cintas, arnês e sela (fita de nylon): cor de tecido, longe das cores das peças. */
export const COR_CINTA = '#3b3a46'
/** Espuma, onde a fita encosta no corpo. */
export const COR_ALMOFADA = '#a3a04e'
/** Pano da funda. */
export const COR_FUNDA = '#6b6880'
