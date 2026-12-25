// Faixas aproximadas dos padrões de raça (peso e altura na cernelha).
// Servem só para sugerir e alertar; a medida do usuário é sempre a fonte.
interface Raca {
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

const PROP_DACHSHUND: Raca['prop'] = [0.45, 0.36, 1.4, 0.58]
const PROP_POODLE: Raca['prop'] = [0.51, 0.48, 0.6, 0.61]

const AKC = tr('Padrão de raça AKC (aprox.)', 'AKC breed standard (approx.)')
const FCI = tr('Padrões de raça FCI e AKC (aprox.)', 'FCI and AKC breed standards (approx.)')
const GUIAS = tr('Peso do padrão FCI ou AKC; altura de guias de raça (aprox.)', 'Weight from the FCI or AKC standard; height from breed guides (approx.)')

export const RACAS: Raca[] = [
  { id: 'srd', nome: 'SRD (vira-lata)', en: 'Mixed breed', fonte: '—' },
  { id: 'akita', nome: 'Akita', pesoKg: [32, 59], alturaCm: [58, 70], fonte: FCI, prop: [0.52, 0.43, 0.63, 0.65] },
  { id: 'basset', nome: 'Basset Hound', pesoKg: [18, 29], alturaCm: [30, 38], fonte: AKC, prop: [0.37, 0.34, 1.31, 0.69] },
  { id: 'beagle', nome: 'Beagle', pesoKg: [9, 14], alturaCm: [33, 38], fonte: AKC, prop: [0.5, 0.45, 0.63, 0.54] },
  { id: 'bichon', nome: 'Bichon Frisé', pesoKg: [5, 8], alturaCm: [25, 29], fonte: FCI, prop: [0.45, 0.42, 0.67, 0.74] },
  { id: 'heeler', nome: 'Boiadeiro Australiano (Blue Heeler)', en: 'Australian Cattle Dog', pesoKg: [16, 23], alturaCm: [43, 51], fonte: FCI, prop: [0.49, 0.44, 0.66, 0.61] },
  { id: 'bernese', nome: 'Boiadeiro de Berna (Bernese)', en: 'Bernese Mountain Dog', pesoKg: [32, 52], alturaCm: [58, 70], fonte: FCI, prop: [0.49, 0.42, 0.64, 0.67] },
  { id: 'border', nome: 'Border Collie', pesoKg: [14, 20], alturaCm: [46, 56], fonte: AKC, prop: [0.51, 0.42, 0.66, 0.59] },
  { id: 'boston', nome: 'Boston Terrier', pesoKg: [5.4, 11.3], alturaCm: [38, 43], fonte: GUIAS, prop: [0.52, 0.45, 0.54, 0.53] },
  { id: 'boxer', nome: 'Boxer', pesoKg: [25, 32], alturaCm: [53, 64], fonte: AKC, prop: [0.54, 0.48, 0.55, 0.52] },
  { id: 'bulldog-frances', nome: 'Buldogue Francês', en: 'French Bulldog', pesoKg: [8, 13], alturaCm: [28, 33], fonte: AKC, prop: [0.46, 0.38, 0.56, 0.66] },
  { id: 'bulldog-ingles', nome: 'Buldogue Inglês', en: 'English Bulldog', pesoKg: [18, 25], alturaCm: [36, 38], fonte: GUIAS, prop: [0.38, 0.33, 0.62, 0.8] },
  { id: 'cavalier', nome: 'Cavalier King Charles Spaniel', pesoKg: [5.4, 8], alturaCm: [30, 33], fonte: GUIAS, prop: [0.48, 0.44, 0.63, 0.58] },
  { id: 'chihuahua', nome: 'Chihuahua', pesoKg: [1, 3], alturaCm: [13, 20], fonte: GUIAS, prop: [0.54, 0.49, 0.62, 0.5] },
  { id: 'cocker', nome: 'Cocker Spaniel Inglês', en: 'English Cocker Spaniel', pesoKg: [12, 15], alturaCm: [38, 41], fonte: AKC, prop: [0.47, 0.43, 0.71, 0.65] },
  { id: 'corgi', nome: 'Corgi Pembroke', pesoKg: [10, 14], alturaCm: [25, 30], fonte: AKC, prop: [0.38, 0.35, 0.97, 0.65] },
  { id: 'dachshund', nome: 'Dachshund (Teckel)', en: 'Dachshund', pesoKg: [7, 15], alturaCm: [20, 23], fonte: AKC, prop: PROP_DACHSHUND },
  { id: 'dachshund-mini', nome: 'Dachshund miniatura', en: 'Miniature Dachshund', pesoKg: [3, 5], alturaCm: [13, 15], fonte: AKC, prop: PROP_DACHSHUND },
  { id: 'dalmata', nome: 'Dálmata', en: 'Dalmatian', pesoKg: [20, 32], alturaCm: [54, 62], fonte: FCI, prop: [0.55, 0.48, 0.67, 0.54] },
  { id: 'dobermann', nome: 'Dobermann', pesoKg: [27, 45], alturaCm: [63, 72], fonte: FCI, prop: [0.56, 0.48, 0.58, 0.53] },
  { id: 'fox-paulistinha', nome: 'Fox Paulistinha (Terrier Brasileiro)', en: 'Brazilian Terrier', pesoKg: [8, 12], alturaCm: [33, 40], fonte: FCI, prop: [0.57, 0.49, 0.56, 0.49] },
  { id: 'golden', nome: 'Golden Retriever', pesoKg: [25, 34], alturaCm: [51, 61], fonte: AKC, prop: [0.5, 0.42, 0.65, 0.59] },
  { id: 'husky', nome: 'Husky Siberiano', en: 'Siberian Husky', pesoKg: [15.5, 28], alturaCm: [50, 60], fonte: FCI, prop: [0.52, 0.44, 0.61, 0.58] },
  { id: 'jack-russell', nome: 'Jack Russell Terrier', pesoKg: [4, 7], alturaCm: [25, 30], fonte: FCI, prop: [0.53, 0.49, 0.7, 0.54] },
  { id: 'labrador', nome: 'Labrador', en: 'Labrador Retriever', pesoKg: [25, 36], alturaCm: [55, 62], fonte: AKC, prop: [0.51, 0.45, 0.65, 0.57] },
  { id: 'lhasa', nome: 'Lhasa Apso', pesoKg: [5, 8], alturaCm: [25, 28], fonte: AKC, prop: [0.43, 0.41, 0.75, 0.75] },
  { id: 'maltes', nome: 'Maltês', en: 'Maltese', pesoKg: [2, 4], alturaCm: [20, 25], fonte: FCI, prop: [0.43, 0.41, 0.88, 0.7] },
  { id: 'pastor-alemao', nome: 'Pastor Alemão', en: 'German Shepherd', pesoKg: [22, 40], alturaCm: [56, 66], fonte: AKC, prop: [0.56, 0.47, 0.72, 0.54] },
  { id: 'malinois', nome: 'Pastor Belga Malinois', en: 'Belgian Malinois', pesoKg: [18, 36], alturaCm: [56, 66], fonte: FCI, prop: [0.53, 0.45, 0.54, 0.52] },
  { id: 'pequines', nome: 'Pequinês', en: 'Pekingese', pesoKg: [3, 6.4], alturaCm: [15, 23], fonte: FCI, prop: [0.29, 0.28, 0.81, 0.74] },
  { id: 'pinscher', nome: 'Pinscher miniatura', en: 'Miniature Pinscher', pesoKg: [3.6, 6], alturaCm: [25, 30], fonte: FCI, prop: [0.56, 0.48, 0.56, 0.49] },
  { id: 'pit-bull', nome: 'Pit Bull / American Staffordshire', pesoKg: [18, 32], alturaCm: [43, 48], fonte: FCI, prop: [0.5, 0.43, 0.59, 0.65] },
  { id: 'poodle', nome: 'Poodle (padrão)', en: 'Standard Poodle', pesoKg: [18, 32], alturaCm: [45, 62], fonte: FCI, prop: PROP_POODLE },
  { id: 'poodle-mini', nome: 'Poodle miniatura', en: 'Miniature Poodle', pesoKg: [4.5, 7], alturaCm: [28, 35], fonte: FCI, prop: PROP_POODLE },
  { id: 'pug', nome: 'Pug', pesoKg: [6, 8], alturaCm: [25, 33], fonte: AKC, prop: [0.42, 0.39, 0.49, 0.57] },
  { id: 'rottweiler', nome: 'Rottweiler', pesoKg: [35, 60], alturaCm: [56, 69], fonte: AKC, prop: [0.51, 0.44, 0.66, 0.68] },
  { id: 'schnauzer', nome: 'Schnauzer miniatura', en: 'Miniature Schnauzer', pesoKg: [4, 9], alturaCm: [30, 35], fonte: FCI, prop: [0.48, 0.45, 0.55, 0.64] },
  { id: 'shiba', nome: 'Shiba Inu', pesoKg: [8, 10.5], alturaCm: [34, 42], fonte: FCI, prop: [0.55, 0.48, 0.72, 0.47] },
  { id: 'shih-tzu', nome: 'Shih Tzu', pesoKg: [4, 7], alturaCm: [23, 27], fonte: AKC, prop: [0.43, 0.4, 0.72, 0.74] },
  { id: 'spitz', nome: 'Spitz Alemão anão (Lulu da Pomerânia)', en: 'Pomeranian', pesoKg: [1.4, 3.5], alturaCm: [18, 24], fonte: FCI, prop: [0.39, 0.35, 0.51, 0.68] },
  { id: 'westie', nome: 'West Highland White Terrier (Westie)', pesoKg: [7, 9], alturaCm: [25, 30], fonte: FCI, prop: [0.44, 0.41, 0.64, 0.69] },
  { id: 'yorkshire', nome: 'Yorkshire Terrier', pesoKg: [2, 3.2], alturaCm: [18, 20], fonte: AKC, prop: [0.42, 0.39, 0.59, 0.71] },
]

export const nomeRaca = (r: Raca) => tr(r.nome, r.en ?? r.nome)
export const acharRaca = (id: string) => RACAS.find((r) => r.id === id)
export const rotuloRaca = (id: string) => {
  const r = acharRaca(id)
  return r ? nomeRaca(r) : tr('raça não informada', 'breed not given')
}
