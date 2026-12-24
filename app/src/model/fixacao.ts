// Como o cão fica preso no quadro e o que vai entre a fita e a pele. TS puro.
// Quando usar cada item: manual Walkin' Wheels, porte grande. Medidas de almofada: estimativa nossa.
import type { Design, Fixacao, Projeto } from './types'
import { cintas } from './bom'
import { tr } from '../i18n'

export const FIXACAO_PADRAO: Fixacao = { apoio: 'cintas', barriga: false, estribos: false, almofada: 'fechada' }

export const APOIOS: { id: Fixacao['apoio']; nome: string; desc: string }[] = [
  { id: 'cintas', nome: tr('Duas cintas', 'Two straps'), desc: tr('Uma fita na frente e outra atrás das coxas. É a mais simples, mas o peso fica em duas faixas estreitas.', 'One strap in front of the thighs and one behind. The simplest, but the weight rests on two narrow bands.') },
  { id: 'aneis', nome: tr('Anéis de perna', 'Leg rings'), desc: tr('Cada perna passa por um anel acolchoado. Tira peso das pernas e ainda deixa o cão mexê-las.', 'Each leg goes through a padded ring. It takes weight off the legs and still lets the dog move them.') },
  { id: 'funda', nome: tr('Funda de tecido', 'Fabric sling'), desc: tr('Um pano com dois furos para as pernas. Espalha o peso numa área maior, mas exige costura forte.', 'A cloth with two leg holes. It spreads the weight over a larger area, but needs strong stitching.') },
]

export const ALMOFADAS: { id: Fixacao['almofada']; nome: string; desc: string }[] = [
  { id: 'fechada', nome: tr('Espuma de célula fechada', 'Closed-cell foam'), desc: tr('EVA ou polietileno, 5 a 10 mm. Não encharca com urina e limpa com pano.', 'EVA or polyethylene, 5 to 10 mm. Does not soak up urine and wipes clean.') },
  { id: 'capa', nome: tr('Espuma com capa de neoprene', 'Foam with neoprene cover'), desc: tr('Mais macia na pele. O neoprene segura urina e pelo: tire a capa para lavar e seque bem.', 'Softer on the skin. Neoprene holds urine and fur: take the cover off to wash and dry it well.') },
  { id: 'espaguete', nome: tr('Espaguete de piscina', 'Pool noodle'), desc: tr('O mais barato: corte no comprimento e vista na fita. Amassa com o uso, então troque quando afinar.', 'The cheapest: slit it lengthwise and slip it over the strap. It flattens with use, so replace it when it thins.') },
]

/** O que vale para o tipo de cadeira: apoio à escolha só na traseira; estribo é de pata de trás; na de 4 rodas a sela já segura a barriga. */
export function fixacaoDe(p: Pick<Projeto, 'tipo' | 'fixacao'>): Fixacao {
  const f = { ...FIXACAO_PADRAO, ...p.fixacao }
  return { ...f, apoio: p.tipo === 'traseira' ? f.apoio : 'cintas', barriga: f.barriga && p.tipo !== 'quatro', estribos: f.estribos && p.tipo !== 'dianteira' }
}

export interface Almofada {
  ponto: string
  qtd: number
  comp: number // cm
  larg: number // cm
}

/** Um pedaço de espuma por ponto de contato com o corpo. */
export function almofadas(p: Projeto, d: Design): Almofada[] {
  const f = fixacaoDe(p)
  const sob = Math.round(p.medidas.larguraCm * 0.8) // parte da fita que encosta por baixo do corpo
  const n = cintas(p, d).sela
  return [
    f.apoio === 'aneis'
      ? { ponto: tr('virilha', 'groin'), qtd: 2, comp: sob, larg: 8 }
      : f.apoio === 'funda'
        ? { ponto: tr('borda dos furos das pernas', 'edge of the leg holes'), qtd: 2, comp: Math.round(p.medidas.larguraCm * 1.3), larg: 5 }
        : { ponto: p.tipo === 'traseira' ? tr('virilha', 'groin') : p.tipo === 'dianteira' ? tr('axila', 'armpit') : tr('axila e virilha', 'armpit and groin'), qtd: n, comp: sob, larg: 6 },
    ...(f.barriga ? [{ ponto: tr('barriga', 'belly'), qtd: 1, comp: sob, larg: 8 }] : []),
    ...(p.tipo === 'traseira' ? [{ ponto: tr('peito', 'chest'), qtd: 1, comp: sob, larg: 5 }] : []),
    { ponto: tr('trilho', 'rail'), qtd: 2, comp: 15, larg: Math.ceil((Math.PI * (p.materiais.tuboD + 10)) / 10) },
  ]
}

export interface ItemAjuste {
  id: string
  texto: string
}

/** Conferência com o cão na cadeira, depois de tirar e toda semana. */
export function checklist(p: Projeto): { id: string; titulo: string; itens: ItemAjuste[] }[] {
  const f = fixacaoDe(p)
  return [
    {
      id: 'uso',
      titulo: tr('Com o cão na cadeira', 'With the dog in the cart'),
      itens: [
        { id: 'coluna', texto: tr('Coluna reta, sem ceder para baixo.', 'Straight spine, not sagging.') + (!f.barriga && p.tipo !== 'quatro' ? ' ' + tr('Se ela cede, use a cinta de barriga.', 'If it sags, use the belly strap.') : '') },
        { id: 'trilhos', texto: p.tipo === 'traseira' ? tr('Trilhos paralelos ao chão, sem passar das patas da frente.', 'Rails parallel to the ground, not reaching past the front legs.') : tr('Trilhos paralelos ao chão.', 'Rails parallel to the ground.') },
        {
          id: 'patas',
          texto: f.estribos
            ? tr('Os dois estribos acima do jarrete, patas de trás sem tocar o chão.', 'Both stirrups above the hock, hind paws off the ground.')
            : tr('Os dedos tocam o chão. Se a pata arrasta ou dobra para baixo, proteja com botinha', 'The toes touch the ground. If a paw drags or knuckles under, protect it with a boot') + (p.tipo === 'dianteira' ? '.' : ' ' + tr('ou use os estribos.', 'or use the stirrups.')),
        },
        { id: 'dedos', texto: tr('Cabem dois dedos sob cada cinta. Menos aperta; mais, a fita corre e raspa.', 'Two fingers fit under each strap. Less is too tight; more and the strap slides and rubs.') },
        { id: 'livre', texto: tr('Nada aperta a virilha nem os genitais, e o cão consegue fazer xixi e cocô.', 'Nothing presses on the groin or genitals, and the dog can pee and poop.') },
      ],
    },
    {
      id: 'pele',
      titulo: tr('Depois de cada uso', 'After each use'),
      itens: [
        { id: 'mao', texto: tr('Passe a mão onde a cadeira encosta: virilha, barriga, peito, axilas e quadril. Procure pele vermelha, quente ou com pelo ralo.', 'Run your hand over every contact point: groin, belly, chest, armpits and hips. Look for red or hot skin and thinning fur.') },
        { id: 'parar', texto: tr('Se há ferida, inchaço ou vermelhidão que não some, pare de usar e fale com o veterinário.', 'If there is a sore, swelling or redness that does not fade, stop using the cart and talk to the vet.') },
        { id: 'pes', texto: tr('Olhe as patas por cima e por baixo: raspou, precisa de proteção.', 'Check the paws, top and bottom: if they are scraped, they need protection.') },
        { id: 'limpar', texto: f.almofada === 'capa' ? tr('Molhou? Tire a capa de neoprene, lave e seque antes do próximo uso.', 'Wet? Take off the neoprene cover, wash it and dry it before the next use.') : tr('Limpe a espuma e seque as fitas antes do próximo uso.', 'Wipe the foam and dry the straps before the next use.') },
      ],
    },
    {
      id: 'semana',
      titulo: tr('Toda semana', 'Every week'),
      itens: [
        { id: 'porcas', texto: tr('Porcas e parafusos firmes; rodas girando soltas, sem folga.', 'Nuts and bolts tight; wheels spinning freely, with no play.') },
        { id: 'trincas', texto: tr('Conexões e tubos sem trinca nem amassado.', 'No cracks or dents in connectors and tubes.') },
        { id: 'costura', texto: tr('Costuras, velcro e fitas sem desfiar.', 'Stitching, velcro and straps not fraying.') },
        { id: 'espuma', texto: tr('Espuma ainda grossa. Se afundou ou rasgou, troque.', 'Foam still thick. If it is flattened or torn, replace it.') },
      ],
    },
  ]
}
