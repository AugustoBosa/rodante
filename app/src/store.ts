// Persistência sem backend: localStorage + link com o projeto comprimido na URL.
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'
import type { Projeto } from './model/types'
import { AJUSTES_PADRAO, MATERIAIS_PADRAO } from './model/defaults'
import { ALMOFADAS, APOIOS, FIXACAO_PADRAO } from './model/fixacao'
import { tr } from './i18n'

const CHAVE = 'rodante.projetos'
const RASCUNHO = 'rodante.rascunho'
const GUIA = 'rodante.guia.'

// localStorage pode falhar (aba anônima, cota cheia): o que não coube fica aqui até fechar a página.
const memoria = new Map<string, string>()
function ler<T>(k: string, padrao: T): T {
  try {
    const s = memoria.get(k) ?? localStorage.getItem(k)
    return s ? (JSON.parse(s) as T) : padrao
  } catch {
    return padrao
  }
}
function gravar(k: string, v: unknown): boolean {
  const s = JSON.stringify(v)
  try {
    localStorage.setItem(k, s)
    memoria.delete(k)
    return true
  } catch {
    memoria.set(k, s)
    return false
  }
}
function apagar(k: string) {
  memoria.delete(k)
  try {
    localStorage.removeItem(k)
  } catch {
    /* sem storage: nada a limpar */
  }
}

export const listar = (): Projeto[] => ler<unknown[]>(CHAVE, []).map(validarProjeto).filter((p): p is Projeto => !!p)
export const obter = (id: string) => listar().find((p) => p.id === id)
export const novoId = () => crypto.randomUUID().slice(0, 8)

export function salvar(p: Projeto): boolean {
  const atualizado = { ...p, atualizadoEm: new Date().toISOString() }
  return gravar(CHAVE, [atualizado, ...listar().filter((x) => x.id !== p.id)])
}

export function excluir(id: string) {
  apagar(GUIA + id)
  gravar(CHAVE, listar().filter((p) => p.id !== id))
}

export function duplicar(p: Projeto): Projeto {
  const agora = new Date().toISOString()
  const copia = { ...p, id: novoId(), criadoEm: agora, cao: { ...p.cao, nome: `${p.cao.nome} ${tr('(cópia)', '(copy)')}` } }
  salvar(copia)
  return copia
}

/** Acrescenta sem sobrescrever: id repetido ganha id novo. */
function acrescentar(novos: Projeto[]): Projeto[] {
  const atuais = listar()
  const ids = new Set(atuais.map((p) => p.id))
  const entram = novos.map((p) => {
    const q = ids.has(p.id) ? { ...p, id: novoId() } : p
    ids.add(q.id)
    return q
  })
  gravar(CHAVE, [...entram, ...atuais])
  return entram
}

/** Importa um projeto ou uma lista deles. Retorna quantos entraram. */
export const importar = (dados: unknown): number =>
  acrescentar((Array.isArray(dados) ? dados : [dados]).map(validarProjeto).filter((p): p is Projeto => !!p)).length

/** Projeto que chegou por link: reabre o de conteúdo igual ou guarda uma cópia. Retorna o id a abrir. */
export function receber(p: Projeto): string {
  const conteudo = (x: Projeto) => JSON.stringify({ ...x, id: '', atualizadoEm: '' })
  return (listar().find((x) => conteudo(x) === conteudo(p)) ?? acrescentar([p])[0]).id
}

/** Progresso da montagem: fica só neste navegador, fora do projeto e do link compartilhado. */
interface Progresso {
  passo: string
  feitos: string[]
  ajuste: string[] // itens marcados na aba Ajuste e pele
}
export function lerProgresso(id: string): Progresso {
  const g = ler<Partial<Progresso> | null>(GUIA + id, null)
  const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [])
  return { passo: typeof g?.passo === 'string' ? g.passo : '', feitos: textos(g?.feitos), ajuste: textos(g?.ajuste) }
}
export const gravarProgresso = (id: string, g: Progresso) => gravar(GUIA + id, g)

export const lerRascunho = () => ler<Partial<Projeto> | null>(RASCUNHO, null)
export const gravarRascunho = (r: Partial<Projeto>) => gravar(RASCUNHO, r)
export const limparRascunho = () => apagar(RASCUNHO)

export function paraLink(p: Projeto): string {
  const bytes = deflateSync(strToU8(JSON.stringify(p)), { level: 9 })
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function deLink(s: string): Projeto | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return validarProjeto(JSON.parse(strFromU8(inflateSync(bytes))))
  } catch {
    return null
  }
}

/** Fronteira de confiança: link e arquivo importado vêm de fora. Aceita só o formato esperado. */
export function validarProjeto(x: unknown): Projeto | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : null)
  const num = (v: unknown, padrao?: number) => (typeof v === 'number' && Number.isFinite(v) ? v : padrao)
  const str = (v: unknown, max = 80) => (typeof v === 'string' ? v.slice(0, max) : '')
  const cao = obj(o.cao)
  const md = obj(o.medidas)
  const mt = obj(o.materiais) ?? {}
  const aj = obj(o.ajustes) ?? {}
  if (o.versao !== 1 || !cao || !md) return null
  const medidas = {
    alturaPernaCm: num(md.alturaPernaCm),
    alturaPernaDianteiraCm: num(md.alturaPernaDianteiraCm, 0),
    comprimentoCm: num(md.comprimentoCm),
    larguraCm: num(md.larguraCm),
    alturaCostasCm: num(md.alturaCostasCm),
  }
  const pesoKg = num(cao.pesoKg)
  if (pesoKg === undefined || Object.values(medidas).some((v) => v === undefined)) return null
  const fx = obj(o.fixacao)
  const m = MATERIAIS_PADRAO
  const a = AJUSTES_PADRAO
  return {
    versao: 1,
    id: str(o.id, 20).replace(/[^\w-]/g, '') || novoId(),
    criadoEm: str(o.criadoEm, 40),
    atualizadoEm: str(o.atualizadoEm, 40),
    cao: { nome: str(cao.nome) || tr('Sem nome', 'Unnamed'), raca: str(cao.raca, 30), pesoKg },
    tipo: o.tipo === 'dianteira' || o.tipo === 'quatro' ? o.tipo : 'traseira',
    metodoMedida: 'deitado-de-lado',
    medidas: medidas as Projeto['medidas'],
    materiais: {
      tubo: mt.tubo === 'pvc' ? 'pvc' : 'aluminio',
      tuboD: num(mt.tuboD, m.tuboD)!,
      tuboParede: num(mt.tuboParede, m.tuboParede)!,
      rodaD: num(mt.rodaD, m.rodaD)!,
      rodaLargura: num(mt.rodaLargura, m.rodaLargura)!,
      eixoD: num(mt.eixoD, m.eixoD)!,
      parafusoD: num(mt.parafusoD, m.parafusoD)!,
      ...((mt.conexao === 'mista' || mt.conexao === 'comprada') && { conexao: mt.conexao }),
    },
    ajustes: {
      folgaLateralCm: num(aj.folgaLateralCm, a.folgaLateralCm)!,
      ajusteAlturaCm: num(aj.ajusteAlturaCm, a.ajusteAlturaCm)!,
      extensaoTraseiraMm: num(aj.extensaoTraseiraMm, a.extensaoTraseiraMm)!,
      folgaImpressao: num(aj.folgaImpressao, a.folgaImpressao)!,
      paredeConexao: num(aj.paredeConexao, a.paredeConexao)!,
      profundidade: num(aj.profundidade, a.profundidade)!,
      // projeto de antes destes campos: roda em pé, como foi montado
      cambagemGraus: num(aj.cambagemGraus, 0)!,
      avancoEixoCm: num(aj.avancoEixoCm, 0)!,
      espacadorRodaMm: num(aj.espacadorRodaMm, a.espacadorRodaMm)!,
    },
    avisoVet: o.avisoVet === true,
    ...(o.antitombo === true && { antitombo: true }),
    ...(fx && {
      fixacao: {
        apoio: APOIOS.find((x) => x.id === fx.apoio)?.id ?? FIXACAO_PADRAO.apoio,
        barriga: fx.barriga === true,
        estribos: fx.estribos === true,
        almofada: ALMOFADAS.find((x) => x.id === fx.almofada)?.id ?? FIXACAO_PADRAO.almofada,
      },
    }),
  }
}
