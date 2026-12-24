export type V3 = [number, number, number]

export interface Cao {
  nome: string
  raca: string // id em data/racas.ts ou '' (não informada)
  pesoKg: number
}

/** Medidas do cão em cm, método "deitado de lado" (ver wiki 02). */
export interface Medidas {
  alturaPernaCm: number // traseira: prega da coxa → almofada da pata, deitado de lado
  alturaPernaDianteiraCm: number // dianteira: axila → almofada da pata, deitado de lado
  comprimentoCm: number // meio do ombro → meio do quadril
  larguraCm: number // ponto mais largo do corpo
  alturaCostasCm: number // costas → chão, em pé
}

/** Materiais que o usuário tem. Tudo em mm. */
export interface Materiais {
  tubo: 'aluminio' | 'pvc'
  tuboD: number // Ø externo
  tuboParede: number
  rodaD: number
  rodaLargura: number
  eixoD: number // Ø do parafuso-eixo da roda
  parafusoD: number // parafuso que trava o tubo na conexão (0 = sem)
  conexao?: 'impressa' | 'mista' | 'comprada' // só com tubo de PVC; ausente = impressa
}

/** Botões de calibração (modo Avançado). */
export interface Ajustes {
  folgaLateralCm: number // por lado, entre o corpo e o quadro
  ajusteAlturaCm: number // abaixa o quadro para começar mais baixo
  extensaoTraseiraMm: number // trilho além do eixo até a barra traseira
  folgaImpressao: number // mm no diâmetro dos encaixes
  paredeConexao: number // mm
  profundidade: number // mm que o tubo entra na conexão
  cambagemGraus: number // inclinação das rodas: mais abertas embaixo (0 = em pé)
  avancoEixoCm: number // eixo mais perto do meio do corpo (não vale para 4 rodas)
  espacadorRodaMm: number // vão mínimo entre a roda e o quadro
}

export type TipoCadeira = 'traseira' | 'dianteira' | 'quatro'

/** Como o cão fica preso e acolchoado. */
export interface Fixacao {
  apoio: 'cintas' | 'aneis' | 'funda' // o que segura o quadril (só a traseira escolhe)
  barriga: boolean // cinta no meio do tronco
  estribos: boolean // alças que suspendem as patas de trás, sempre o par
  almofada: 'fechada' | 'capa' | 'espaguete'
}

export interface Projeto {
  versao: 1
  id: string
  criadoEm: string
  atualizadoEm: string
  cao: Cao
  tipo: TipoCadeira
  metodoMedida: 'deitado-de-lado'
  medidas: Medidas
  materiais: Materiais
  ajustes: Ajustes
  avisoVet: boolean
  antitombo?: boolean // rodinhas dianteiras removíveis (só na traseira)
  fixacao?: Fixacao // ausente = duas cintas, como nos projetos antigos
}

export interface ParamsImpressao {
  tuboD: number
  folga: number
  parede: number
  profundidade: number
  parafusoD: number
  compra?: { face: number } // peça de loja, não impressa: mm do centro à face da bolsa
}

export type SpecPeca = ParamsImpressao &
  (
    | { tipo: 'cotovelo' | 'te'; angulo: number }
    | { tipo: 'suporteEixo'; eixoD: number; cambagem?: number; ressalto?: number } // ressalto: do centro até a face inclinada onde encosta a arruela
    | { tipo: 'ponteira' }
    | { tipo: 'clipSela'; fitaL: number }
    | { tipo: 'cupom'; folgas: number[] } // anéis para calibrar a folga; não faz parte da cadeira
  )

export interface Tubo {
  id: string // estável: lado (E/D), papel e eixo; o guia de montagem escolhe as peças por ele
  nome: string
  a: V3 // ponta do tubo (já descontado o encaixe)
  b: V3
  comprimento: number // mm de corte
}

/** Conexão posicionada: origem local em `pos`, eixos locais X=ex, Y=ey, Z=ex×ey. */
export interface Junta {
  id: string
  spec: SpecPeca
  pos: V3
  ex: V3
  ey: V3
}

export interface Alerta {
  nivel: 'erro' | 'aviso' | 'info'
  texto: string
}

export interface PecaLista {
  chave: string
  nome: string
  spec: SpecPeca
  qtd: number
}

export interface Roda {
  id: string
  pos: V3 // centro da roda
  d: number
  largura: number
  giro: number // rad em torno de X: leva o eixo Y até o parafuso inclinado
  base: V3 // centro do suporte, por onde passa o parafuso
  haste: number // mm da base ao centro da roda, ao longo do parafuso
  dentro: number // mm da base à cabeça do parafuso
  parafuso: number // comprimento mínimo do parafuso-eixo
}

export interface Design {
  tubos: Tubo[]
  juntas: Junta[]
  rodas: Roda[]
  xCao: number // onde fica o quadril (traseira) ou o ombro (dianteira e 4 rodas)
  pecas: PecaLista[] // para imprimir
  compradas: PecaLista[] // conexões de loja (e as voltas de fita que fazem o papel do clip)
  alertas: Alerta[]
  cotas: {
    alturaTrilho: number
    comprimentoTrilho: number
    larguraInterna: number
    larguraTotal: number
    alturaEixo: number
  }
  estabilidade: {
    tombamentoGraus: number // inclinação lateral em que a cadeira começa a virar (estimativa)
    baseMm: number // entre os pontos de apoio das rodas
    ganhoMm: number // quanto da base vem da inclinação das rodas
    pesoPatasPct: number | null // peso nas patas que ficam no chão; null em 4 rodas
  }
}
