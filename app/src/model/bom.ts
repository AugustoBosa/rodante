import type { Design, Projeto } from './types'
import { raioExterno } from './design'
import { conexaoDe, medidaPvc } from './conexoesPvc'
import { ALMOFADAS, almofadas, fixacaoDe } from './fixacao'
import { formatoNumero, separadorCsv, tr } from '../i18n'

export interface LinhaBom {
  item: string
  especificacao: string
  qtd: number
  un: string
  obs: string
}

const PERDA_CORTE = 1.1 // +10% de tubo para erro de corte

export function bom(p: Projeto, d: Design): LinhaBom[] {
  const m = p.materiais
  const totalTubo = d.tubos.reduce((s, t) => s + Math.max(0, t.comprimento), 0)
  const encaixes = parafusosTrava(p, d)
  const loja = medidaPvc(m)
  const semImpressora = conexaoDe(m) === 'comprada'
  const ro = raioExterno({ tuboD: m.tuboD, folga: p.ajustes.folgaImpressao, parede: p.ajustes.paredeConexao })
  const anti = d.rodas.filter((r) => r.id.includes('anti'))
  const nRodas = d.rodas.length
  const rodas = nRodas - anti.length
  const un = tr('un', 'pcs')
  const linhas: LinhaBom[] = [
    {
      item: m.tubo === 'aluminio' ? tr('Tubo de alumínio', 'Aluminum tube') : tr('Tubo de PVC', 'PVC pipe'),
      especificacao: tr('Ø {tuboD} mm, parede {tuboParede} mm', 'Ø {tuboD} mm, wall {tuboParede} mm', { tuboD: m.tuboD, tuboParede: m.tuboParede }),
      qtd: Math.ceil((totalTubo * PERDA_CORTE) / 10) / 100,
      un: 'm',
      obs: tr('Inclui 10% de perda. Cortes na aba Cortes', 'Includes 10% waste. See the Cuts tab'),
    },
    ...d.pecas.map((pc) => ({
      item: `${pc.nome} ${tr('(impresso)', '(printed)')}`,
      especificacao: tr('PETG, 4 paredes, 40% preenchimento', 'PETG, 4 walls, 40% infill'),
      qtd: pc.qtd,
      un,
      obs: tr('STL na aba Peças', 'STL in the Parts tab'),
    })),
    ...conexoesLoja(d).map((pc) => ({
      item: pc.nome,
      especificacao: tr('PVC marrom, água fria (NBR 5648)', 'Metric PVC-U pressure fitting (ISO 1452)'),
      qtd: pc.qtd,
      un,
      obs: pc.spec.tipo === 'suporteEixo' ? tr('Você fura no meio da bolsa: Ø {d} mm', 'You drill it at mid socket: Ø {d} mm', { d: m.eixoD }) : '',
    })),
    ...(loja
      ? [
          { item: tr('Adesivo para PVC', 'PVC solvent cement'), especificacao: tr('Para tubo soldável, bisnaga de 75 g', 'For pressure pipe, 75 g tube'), qtd: 1, un, obs: tr('Não use cola comum', 'Do not use ordinary glue') },
          { item: tr('Solução preparadora e lixa', 'PVC cleaner and sandpaper'), especificacao: tr("Lixa d'água, grão ~100", 'Wet sandpaper, ~100 grit'), qtd: 1, un, obs: tr('Tira o brilho e a gordura antes do adesivo', 'Removes gloss and grease before the cement') },
        ]
      : []),
    ...(loja && semImpressora
      ? [
          {
            item: tr('Tarugo de madeira dura ou nylon', 'Hardwood or nylon dowel'),
            especificacao: tr('Ø {d} mm, {c} mm de comprimento', 'Ø {d} mm, {c} mm long', { d: Math.floor(m.tuboD - 2 * m.tuboParede), c: REFORCO_MM }),
            qtd: nRodas,
            un,
            obs: tr('Entra justo na ponta da perna: sem ele o eixo amassa o tubo', 'Fits snugly in the leg end: without it the axle crushes the pipe'),
          },
          { item: tr('Abraçadeira de nylon', 'Cable tie'), especificacao: tr('Uma de cada lado da fita', 'One on each side of the webbing'), qtd: 2 * d.juntas.filter((j) => j.spec.tipo === 'clipSela').length, un, obs: tr('Não deixa a fita correr no trilho', 'Keeps the webbing from sliding on the rail') },
        ]
      : []),
    {
      item: tr('Roda', 'Wheel'),
      especificacao: tr('Ø {rodaD} mm, largura {rodaLargura} mm, furo para eixo {eixoD} mm', 'Ø {rodaD} mm, width {rodaLargura} mm, {eixoD} mm axle bore', { rodaD: m.rodaD, rodaLargura: m.rodaLargura, eixoD: m.eixoD }),
      qtd: rodas,
      un,
      obs: tr('Com rolamento ou bucha', 'With bearing or bushing'),
    },
    {
      item: tr('Parafuso-eixo', 'Axle bolt'),
      especificacao: tr('M{eixoD}, comprimento ≥ {v} mm, sextavado', 'M{eixoD}, length ≥ {v} mm, hex head', { eixoD: m.eixoD, v: d.rodas[0].parafuso }),
      qtd: rodas,
      un,
      obs: tr('Parte lisa onde gira a roda', 'Smooth shank where the wheel turns'),
    },
    ...(anti.length
      ? [
          {
            item: tr('Rodinha anti-tombo', 'Anti-tip wheel'),
            especificacao: tr('Ø {rodaD} mm, largura {rodaLargura} mm, furo para eixo {eixoD} mm', 'Ø {rodaD} mm, width {rodaLargura} mm, {eixoD} mm axle bore', { rodaD: anti[0].d, rodaLargura: anti[0].largura, eixoD: m.eixoD }),
            qtd: anti.length,
            un,
            obs: tr('Só encosta quando a frente cai', 'Only touches when the front drops'),
          },
          {
            item: tr('Parafuso-eixo da rodinha', 'Anti-tip axle bolt'),
            especificacao: tr('M{eixoD}, comprimento ≥ {v} mm, sextavado', 'M{eixoD}, length ≥ {v} mm, hex head', { eixoD: m.eixoD, v: anti[0].parafuso }),
            qtd: anti.length,
            un,
            obs: '',
          },
        ]
      : []),
    { item: tr('Porca autotravante do eixo', 'Axle lock nut'), especificacao: `M${m.eixoD} (nylon)`, qtd: nRodas, un, obs: tr('Nunca porca comum', 'Never a plain nut') },
    { item: tr('Arruela do eixo', 'Axle washer'), especificacao: `M${m.eixoD}`, qtd: arruelasPorRoda(p) * nRodas, un, obs: '' },
  ]
  if (m.parafusoD > 0 && encaixes > 0)
    linhas.push(
      { item: tr('Parafuso de trava do tubo', 'Tube locking bolt'), especificacao: `M${m.parafusoD} × ${Math.ceil(2 * ro + 8)} mm`, qtd: encaixes, un, obs: tr('Um por encaixe', 'One per socket') },
      { item: tr('Porca autotravante', 'Lock nut'), especificacao: `M${m.parafusoD}`, qtd: encaixes, un, obs: '' },
    )
  const c = cintas(p, d)
  const f = fixacaoDe(p)
  linhas.push(
    {
      item: tr('Fita de nylon', 'Nylon webbing'),
      especificacao: '25 mm',
      qtd: c.fitaM,
      un: 'm',
      obs: tr('{lista}, com 10% de sobra (estimativa)', '{lista}, with 10% spare (estimate)', {
        lista: [
          tr('{n} cinta(s) de sela de ~{cm} cm', '{n} saddle strap(s) of ~{cm} cm', { n: c.sela, cm: Math.round(c.selaMm / 10) }),
          c.barriga && tr('1 cinta de barriga de ~{cm} cm', '1 belly strap of ~{cm} cm', { cm: Math.round(c.barrigaMm / 10) }),
          c.ligacoes && tr('{n} ligação(ões) ao arnês de ~{cm} cm', '{n} harness link(s) of ~{cm} cm', { n: c.ligacoes, cm: Math.round(c.ligacaoMm / 10) }),
        ].filter(Boolean).join(' + '),
      }),
    },
    { item: tr('Velcro (ou fivela) para a cinta', 'Velcro (or buckle) for the strap'), especificacao: tr('25 mm, ~10 cm por cinta', '25 mm, ~10 cm per strap'), qtd: c.velcros, un, obs: tr('Fecha cada cinta e permite ajustar', 'Closes each strap and allows adjusting') },
    ...(f.apoio === 'funda'
      ? [{ item: tr('Tecido da funda', 'Sling fabric'), especificacao: tr('Nylon ou lona resistente, ~{a} × {b} cm', 'Sturdy nylon or canvas, ~{a} × {b} cm', { a: c.funda[0], b: c.funda[1] }), qtd: 1, un, obs: tr('Costura dupla nas fitas; bainha nos furos das pernas', 'Double-stitched to the straps; hemmed leg holes') }]
      : []),
    ...(f.estribos
      ? [
          { item: tr('Cordão dos estribos', 'Stirrup cord'), especificacao: tr('~4 mm, com trava de cordão, ~{cm} cm cada', '~4 mm, with a cord lock, ~{cm} cm each', { cm: Math.round(c.estriboMm / 10) }), qtd: 2, un, obs: tr('Sempre os dois: um só desequilibra o cão', 'Always both: a single one throws the dog off balance') },
          { item: tr('Tubo macio para os estribos', 'Soft tubing for the stirrups'), especificacao: tr('Silicone ou espuma, ~15 cm cada', 'Silicone or foam, ~15 cm each'), qtd: 2, un, obs: tr('Envolve a perna acima do jarrete', 'Goes around the leg above the hock') },
        ]
      : []),
    {
      item: ALMOFADAS.find((a) => a.id === f.almofada)!.nome,
      especificacao: almofadas(p, d).map((a) => `${a.ponto} ${a.qtd}× ${a.comp} × ${a.larg} cm`).join(', '),
      qtd: 1,
      un,
      obs: tr('Um pedaço por ponto de contato (tamanhos estimados)', 'One piece per contact point (estimated sizes)'),
    },
    p.tipo === 'traseira'
      ? { item: tr('Peitoral (arnês)', 'Chest harness'), especificacao: tr('para cão de {pesoKg} kg', 'for a {pesoKg} kg dog', { pesoKg: p.cao.pesoKg }), qtd: 1, un, obs: tr('Comercial; prende nas ponteiras', 'Off the shelf; ties to the end caps') }
      : p.tipo === 'dianteira'
        ? { item: tr('Arnês de quadril', 'Hip harness'), especificacao: tr('para cão de {pesoKg} kg', 'for a {pesoKg} kg dog', { pesoKg: p.cao.pesoKg }), qtd: 1, un, obs: tr('Prende nas ponteiras de trás', 'Ties to the rear end caps') }
        : { item: tr('Sela de corpo inteiro', 'Full-body sling'), especificacao: tr('Tecido resistente com alças', 'Sturdy fabric with straps'), qtd: 1, un, obs: tr('Apoia peito e barriga; presa nas cintas', 'Supports chest and belly; hangs from the straps') },
  )
  return linhas
}

// ponytail: comprimentos de cinta estimados pela geometria; conferir na montagem real
const VOLTA_CLIP_MM = 80 // fita que dá a volta no clip e sobrepõe no velcro, de cada lado
const CONECTOR_MM = 200 // liga os dois anéis de perna
const LIGACAO_MM = 250 // ponteira → argola do arnês, com sobra para ajuste

export const REFORCO_MM = 60 // tarugo dentro da perna, dos dois lados do eixo

/** Conexões que se compram (a volta de fita do clip não é uma peça). */
export const conexoesLoja = (d: Design) => d.compradas.filter((pc) => pc.spec.tipo !== 'clipSela')

/** No cap não há ressalto: duas arruelas a mais afastam a roda do quadro. */
export const arruelasPorRoda = (p: Projeto) => (conexaoDe(p.materiais) === 'comprada' ? 5 : 3)

/** Um por encaixe impresso; com PVC colado, só a perna anti-tombo é parafusada no tê, para poder sair. */
export const parafusosTrava = (p: Projeto, d: Design) =>
  d.pecas.reduce((s, pc) => s + pc.qtd * encaixesPorPeca(pc.spec.tipo), 0) + (medidaPvc(p.materiais) && p.antitombo && p.tipo === 'traseira' ? 2 : 0)

/** Fitas: uma por par de clips (passa sob o corpo) ou, nos anéis, uma por perna; e uma por ponteira (liga ao arnês). */
export function cintas(p: Projeto, d: Design) {
  const f = fixacaoDe(p)
  const clips = d.juntas.filter((j) => j.spec.tipo === 'clipSela')
  const barriga = clips.some((j) => j.id.endsWith('barriga'))
  const sela = clips.length / 2 - (barriga ? 1 : 0)
  const ligacoes = d.juntas.filter((j) => j.spec.tipo === 'ponteira').length
  const corpo = p.medidas.larguraCm * 10
  // de um trilho ao outro por baixo da barriga: ~1,6× a largura do corpo, mais a folga dos dois lados
  // sem clip, a fita ainda dá a volta no tubo
  const volta = VOLTA_CLIP_MM + (conexaoDe(p.materiais) === 'comprada' ? Math.ceil(Math.PI * p.materiais.tuboD) : 0)
  const sob = corpo * 1.6 + 2 * p.ajustes.folgaLateralCm * 10
  const barrigaMm = Math.round(sob + 2 * volta)
  // anel: do clip da frente ao de trás do mesmo lado, passando por dentro da coxa, no meio do corpo
  const xs = clips.filter((j) => j.pos[1] < 0 && !j.id.endsWith('barriga')).map((j) => j.pos[0])
  const anel = xs.reduce((s, x) => s + Math.hypot(x - d.xCao, Math.abs(clips[0].pos[1])), 0) * 1.15
  const selaMm = f.apoio === 'aneis' ? Math.round(anel + 2 * volta) : barrigaMm
  const conector = f.apoio === 'aneis' ? 1 : 0 // tira que liga os dois anéis
  const fitaM = Math.ceil(((sela * selaMm + (barriga ? barrigaMm : 0) + conector * CONECTOR_MM + ligacoes * LIGACAO_MM) * PERDA_CORTE) / 100) / 10
  return {
    sela,
    selaMm,
    barriga,
    barrigaMm,
    ligacoes,
    ligacaoMm: LIGACAO_MM,
    fitaM,
    velcros: sela + (barriga ? 1 : 0) + conector + ligacoes,
    funda: [Math.round((Math.max(...xs) - Math.min(...xs)) / 10) + 6, Math.round(sob / 10) + 6] as const, // cm, com bainha
    estriboMm: Math.round(d.cotas.alturaTrilho * 0.7 + 250), // do trilho até acima do jarrete, volta na perna e nó
  }
}

/** Itens comprados (sem tubo e sem conexões): para contar à parte. */
export function comprados(p: Projeto, d: Design): LinhaBom[] {
  return bom(p, d).slice(1 + d.pecas.length + conexoesLoja(d).length)
}

function encaixesPorPeca(tipo: string): number {
  return ({ te: 3, cotovelo: 2, suporteEixo: 1, ponteira: 1 } as Record<string, number>)[tipo] ?? 0
}

export function cortes(d: Design) {
  const mapa = new Map<string, { nome: string; comprimento: number; qtd: number }>()
  for (const t of d.tubos) {
    const nome = t.nome.replace(/ \([^)]*\)$/, '') // tira o lado: (esq)/(dir)/(left)/(right)
    const k = `${nome}|${t.comprimento}`
    const atual = mapa.get(k)
    if (atual) atual.qtd++
    else mapa.set(k, { nome, comprimento: t.comprimento, qtd: 1 })
  }
  return [...mapa.values()]
}

export function csv(linhas: Record<string, string | number>[]): string {
  if (!linhas.length) return ''
  // pt-BR: ';' e vírgula decimal (Excel brasileiro); en: ',' e ponto
  const sep = separadorCsv
  const cab = Object.keys(linhas[0])
  const cel = (v: string | number) => {
    const s = typeof v === 'number' ? formatoNumero(v) : v
    return new RegExp(`[${sep}"\\n]`).test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + [cab.join(sep), ...linhas.map((l) => cab.map((c) => cel(l[c])).join(sep))].join('\r\n')
}
