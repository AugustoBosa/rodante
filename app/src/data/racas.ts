// Faixas aproximadas dos padrões de raça (peso e altura na cernelha).
// Servem só para sugerir e alertar; a medida do usuário é sempre a fonte (wiki 04).
export interface Raca {
  id: string
  nome: string
  en?: string // nome em inglês, quando difere
  pesoKg?: [number, number]
  alturaCm?: [number, number]
  fonte: string
  /** Só para a prévia, nunca vira medida: perna traseira, dianteira, comprimento e largura ÷ altura das costas, tirados do modelo 3D. */
  prop?: [number, number, number, number]
}

import { tr } from '../i18n'

const PROP_DACHSHUND: Raca['prop'] = [0.44, 0.35, 1.38, 0.58]

const AKC = tr('Padrão de raça AKC (aprox.)', 'AKC breed standard (approx.)')

export const RACAS: Raca[] = [
  { id: 'srd', nome: 'SRD (vira-lata)', en: 'Mixed breed', fonte: '—' },
  { id: 'basset', nome: 'Basset Hound', pesoKg: [18, 29], alturaCm: [30, 38], fonte: AKC, prop: [0.37, 0.34, 1.31, 0.69] },
  { id: 'beagle', nome: 'Beagle', pesoKg: [9, 14], alturaCm: [33, 38], fonte: AKC, prop: [0.5, 0.45, 0.63, 0.54] },
  { id: 'border', nome: 'Border Collie', pesoKg: [14, 20], alturaCm: [46, 56], fonte: AKC, prop: [0.51, 0.42, 0.66, 0.59] },
  { id: 'boxer', nome: 'Boxer', pesoKg: [25, 32], alturaCm: [53, 64], fonte: AKC, prop: [0.54, 0.48, 0.55, 0.52] },
  { id: 'bulldog-frances', nome: 'Buldogue Francês', en: 'French Bulldog', pesoKg: [8, 13], alturaCm: [28, 33], fonte: AKC, prop: [0.46, 0.38, 0.56, 0.66] },
  { id: 'cocker', nome: 'Cocker Spaniel Inglês', en: 'English Cocker Spaniel', pesoKg: [12, 15], alturaCm: [38, 41], fonte: AKC, prop: [0.47, 0.43, 0.71, 0.65] },
  { id: 'corgi', nome: 'Corgi Pembroke', pesoKg: [10, 14], alturaCm: [25, 30], fonte: AKC, prop: [0.38, 0.35, 0.97, 0.65] },
  { id: 'dachshund', nome: 'Dachshund (Teckel)', en: 'Dachshund', pesoKg: [7, 15], alturaCm: [20, 23], fonte: AKC, prop: PROP_DACHSHUND },
  { id: 'dachshund-mini', nome: 'Dachshund miniatura', en: 'Miniature Dachshund', pesoKg: [3, 5], alturaCm: [13, 15], fonte: AKC, prop: PROP_DACHSHUND },
  { id: 'golden', nome: 'Golden Retriever', pesoKg: [25, 34], alturaCm: [51, 61], fonte: AKC, prop: [0.5, 0.42, 0.65, 0.59] },
  { id: 'labrador', nome: 'Labrador', en: 'Labrador Retriever', pesoKg: [25, 36], alturaCm: [55, 62], fonte: AKC, prop: [0.51, 0.45, 0.65, 0.57] },
  { id: 'lhasa', nome: 'Lhasa Apso', pesoKg: [5, 8], alturaCm: [25, 28], fonte: AKC, prop: [0.37, 0.35, 0.65, 0.64] },
  { id: 'pastor-alemao', nome: 'Pastor Alemão', en: 'German Shepherd', pesoKg: [22, 40], alturaCm: [56, 66], fonte: AKC, prop: [0.56, 0.47, 0.72, 0.54] },
  { id: 'pug', nome: 'Pug', pesoKg: [6, 8], alturaCm: [25, 33], fonte: AKC, prop: [0.42, 0.39, 0.49, 0.57] },
  { id: 'rottweiler', nome: 'Rottweiler', pesoKg: [35, 60], alturaCm: [56, 69], fonte: AKC, prop: [0.51, 0.44, 0.66, 0.68] },
  { id: 'shih-tzu', nome: 'Shih Tzu', pesoKg: [4, 7], alturaCm: [23, 27], fonte: AKC, prop: [0.36, 0.33, 0.6, 0.62] },
  { id: 'yorkshire', nome: 'Yorkshire Terrier', pesoKg: [2, 3.2], alturaCm: [18, 20], fonte: AKC, prop: [0.42, 0.39, 0.59, 0.71] },
]

export const nomeRaca = (r: Raca) => tr(r.nome, r.en ?? r.nome)
