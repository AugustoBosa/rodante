// Guia de montagem: cada passo diz que peças entram, de onde elas vêm e em que ordem.
// TS puro: a tela (Vista3D), a impressão e o LEIA-ME usam a mesma lista.
import type { Design, Projeto, V3 } from './types'
import { ANTITOMBO, FOLGAS_CUPOM } from './defaults'
import { nomePeca } from './design'
import { arruelasPorRoda, cintas, parafusosTrava, REFORCO_MM } from './bom'
import { conexaoDe, medidaPvc } from './conexoesPvc'
import { ALMOFADAS, fixacaoDe } from './fixacao'
import { formatoNumero, tr } from '../i18n'

/** Movimento de uma peça no passo, em mm a partir do lugar final. */
export interface Movimento {
  id: string
  de: V3
  ate: V3
  ordem: number // 0 entra primeiro
}

export interface Passo {
  id: string
  titulo: string
  texto: string
  alerta?: string
  ferramentas?: string
  move: Movimento[]
  itens?: string[] // o que se usa além dos tubos e conexões (ferragem, fita)
  mostra?: 'tudo' // passos sem peça nova antes da montagem: mostra onde se vai chegar
  cintas?: boolean
  cao?: boolean
}

const ZERO: V3 = [0, 0, 0]
const AFASTA_LADO = 150 // a lateral direita espera afastada até a barra entrar

export function passos(p: Projeto, d: Design): Passo[] {
  const m = p.materiais
  const loja = medidaPvc(m) // conexões de PVC compradas: coladas, não parafusadas
  const semImpressora = conexaoDe(m) === 'comprada'
  const prof = p.ajustes.profundidade
  const eixos = d.rodas.filter((r) => r.id.startsWith('E-roda')).map((r) => r.pos[0])
  const temDiagonal = d.tubos.some((t) => t.id === 'E-diag-0')
  const meio = new Map<string, V3>([
    ...d.tubos.map((t) => [t.id, t.a.map((v, i) => (v + t.b[i]) / 2) as V3] as const),
    ...d.juntas.map((j) => [j.id, j.pos] as const),
    ...d.rodas.map((r) => [r.id, r.pos] as const),
  ])
  const mv = (id: string, de: V3, ordem = 0, ate: V3 = ZERO): Movimento => ({ id, de, ate, ordem })
  const ids = (re: RegExp) => [...meio.keys()].filter((id) => re.test(id))
  // 4 rodas: o trecho de trilho entre os dois eixos entra junto com o segundo eixo
  const entreEixos = eixos.length > 1 ? ids(/^E-trilho-/).filter((id) => meio.get(id)![0] > eixos[0] && meio.get(id)![0] < eixos[1]) : []

  const lateral = eixos.flatMap((_, e): Passo[] => {
    const nome = eixos.length > 1 ? (e === 0 ? tr(' da frente', ', front') : tr(' de trás', ', rear')) : ''
    const antes = e > 0 ? entreEixos.map((id) => mv(id, [120, 0, 0])) : []
    const dx = e > 0 ? 140 : 0
    const ligar = e > 0 ? tr(' Antes, encaixe o trilho do meio no eixo da frente.', ' First, fit the middle rail into the front axle.') : ''
    const lado = d.rodas[0].giro !== 0 ? ' ' + tr('A parte comprida do suporte fica para fora: é ela que inclina a roda.', 'The long part of the mount faces outward: it is what tilts the wheel.') : ''
    const furar = semImpressora
      ? tr(
          'Ponha o tarugo de {c} mm dentro da ponta de baixo da perna e encaixe o cap. Depois da cola curada, fure de lado a lado, no meio da bolsa, com broca de {d} mm. Os furos das duas pernas ficam na mesma altura.',
          'Put the {c} mm dowel inside the lower end of the leg and fit the cap. Once the cement has cured, drill straight through at mid socket with a {d} mm bit. The holes in both legs must be at the same height.',
          { c: REFORCO_MM, d: m.eixoD },
        )
      : ''
    const perna = (z: number) => [mv(`E-perna-${e}`, [dx, 0, -80 - z], 1), mv(`E-suporte-${e}`, [dx, 0, -160 - z], 2)]
    if (!temDiagonal)
      return [
        {
          id: `te-${e}`,
          titulo: tr('Perna do eixo{nome}', 'Axle leg{nome}', { nome }),
          texto: (semImpressora ? tr('Encaixe a perna no tê 90°.{ligar}', 'Fit the leg into the 90° tee.{ligar}', { ligar }) + ' ' + furar : tr('Encaixe a perna no tê 90° e o suporte do eixo na ponta de baixo.{ligar}', 'Fit the leg into the 90° tee and the axle mount on the lower end.{ligar}', { ligar })) + lado,
          move: [...antes, mv(`E-te90-${e}`, [dx, 0, 0], e), ...perna(0)],
        },
      ]
    if (loja) {
      // Com cola não dá para fechar o triângulo por igual. A perna com a diagonal é montada solta e sobra com
      // dois tubos verticais, que entram juntos nos dois tês do trilho. No 2º eixo tudo espera afastado em X.
      const longe = (id: string, de: V3, ordem = 0) => mv(id, [de[0] + dx, de[1], de[2]], ordem, [dx, 0, 0])
      const c0 = meio.get(`E-tediagp-${e}`)!
      const solta = ids(new RegExp(`^E-(tediagp|pernasup|tocop|joelhop|diag|joelhot|tocot)-${e}$`))
      const cima = ids(new RegExp(`^E-(te90|trilhotri|tediagt)-${e}$`))
      const baixo = [`E-perna-${e}`, `E-suporte-${e}`]
      return [
        {
          id: `tri-${e}`,
          titulo: tr('Perna com a diagonal{nome}', 'Leg with the brace{nome}', { nome }),
          texto: tr(
            'Monte fora do trilho: perna superior no tê, toco, joelho 45°, diagonal, joelho 45° e o outro toco. No fim, a perna e o último toco ficam paralelos, apontando para cima.',
            'Build it off the rail: upper leg into the tee, stub, 45° elbow, brace, 45° elbow and the other stub. At the end, the leg and the last stub are parallel, both pointing up.',
          ),
          alerta: tr('Monte em cima de uma mesa plana: se um joelho torcer, os dois tubos não entram no trilho.', 'Work on a flat table: if an elbow twists, the two pipes will not go into the rail.'),
          move: solta.map((id) => longe(id, meio.get(id)!.map((v, i) => (v - c0[i]) * 0.8) as V3)),
        },
        {
          id: `trilhotri-${e}`,
          titulo: tr('Desça o trilho sobre a perna{nome}', 'Lower the rail onto the leg{nome}', { nome }),
          texto: tr('Encaixe os dois tês no trecho curto do trilho, com as bocas livres para baixo. Desça sobre os dois tubos verticais ao mesmo tempo.', 'Fit the two tees onto the short rail pipe, with the free sockets facing down. Lower them onto the two upright pipes at the same time.'),
          move: cima.map((id) => longe(id, [0, 0, 90])),
        },
        {
          id: `perna-${e}`,
          titulo: tr('Perna e suporte da roda{nome}', 'Leg and wheel mount{nome}', { nome }),
          texto: (semImpressora ? tr('Encaixe a perna inferior no tê de baixo.', 'Fit the lower leg into the bottom tee.') + ' ' + furar : tr('Encaixe a perna inferior no tê de baixo e o suporte do eixo na ponta. O furo do suporte aponta para o lado.', 'Fit the lower leg into the bottom tee and the axle mount on its end. The hole in the mount points sideways.')) + lado,
          move: baixo.map((id, k) => longe(id, [0, 0, -80 * (k + 1)], k)),
        },
        ...(e > 0
          ? [
              {
                id: `unir-${e}`,
                titulo: tr('Una os dois eixos', 'Join the two axles'),
                texto: tr('Encaixe o trilho do meio no eixo da frente e traga o eixo de trás até o fundo.', 'Fit the middle rail into the front axle, then push the rear axle all the way in.'),
                move: [...antes, ...[...solta, ...cima, ...baixo].map((id) => mv(id, [dx, 0, 0], 1))],
              },
            ]
          : []),
      ]
    }
    // Três tubos em triângulo não entram um por vez: cada um fica preso entre duas bocas.
    // O triângulo abre por igual a partir do centro e fecha de uma vez.
    const tri = ids(new RegExp(`^E-(te90|tediagt|tediagp|trilhotri|pernasup|diag)-${e}$`))
    const vert = tri.filter((id) => /-te/.test(id)).map((id) => meio.get(id)!)
    const c = [0, 1, 2].map((i) => vert.reduce((s, v) => s + v[i], 0) / vert.length)
    const menor = Math.min(...vert.map((v, i) => Math.hypot(...v.map((x, k) => x - vert[(i + 1) % vert.length][k]))))
    const abre = (2 * prof + 20) / menor
    return [
      {
        id: `tri-${e}`,
        titulo: tr('Triângulo do eixo{nome}', 'Axle triangle{nome}', { nome }),
        texto: tr(
          'Encoste os três tubos nas três conexões, entrando poucos milímetros em cada boca. Depois feche tudo por igual, até o fundo.{ligar}',
          'Start the three tubes in the three connectors, just a few millimeters into each socket. Then close everything evenly, all the way in.{ligar}',
          { ligar },
        ),
        alerta: tr('Não encaixe um tubo até o fundo antes dos outros: o último não entra.', 'Do not push one tube all the way in before the others: the last one will not fit.'),
        move: [...antes, ...tri.map((id) => mv(id, meio.get(id)!.map((v, i) => (v - c[i]) * abre + (i === 0 ? dx : 0)) as V3, e > 0 ? 1 : 0))],
      },
      {
        id: `perna-${e}`,
        titulo: tr('Perna e suporte da roda{nome}', 'Leg and wheel mount{nome}', { nome }),
        texto: tr('Encaixe a perna inferior no tê 45° e o suporte do eixo na ponta de baixo. O furo do suporte aponta para o lado.', 'Fit the lower leg into the 45° tee and the axle mount on the lower end. The hole in the mount points sideways.') + lado,
        move: [mv(`E-perna-${e}`, [0, 0, -80], 0), mv(`E-suporte-${e}`, [0, 0, -160], 1)],
      },
    ]
  })

  // resto do trilho e pontas: saem do eixo mais próximo para fora
  const fora = (id: string, dist: number): V3 => [Math.sign(meio.get(id)![0] - (meio.get(id)![0] < eixos[0] ? eixos[0] : eixos[eixos.length - 1])) * dist, 0, 0]
  const barras = ids(/^barra-/)
  const direita = ids(/^D-(?!clip|roda|antiperna|antisuporte|antiroda)/)
  // do eixo para as pontas, uma peça de cada vez
  const distEixo = (id: string) => Math.min(...eixos.map((x) => Math.abs(meio.get(id)![0] - x)))
  const resto = ids(/^E-(trilho-|ponta-|antite)/).filter((id) => !entreEixos.includes(id)).sort((a, b) => distEixo(a) - distEixo(b))
  const naFrente = (id: string) => meio.get(id)![0] < eixos[0]
  const antitombo = ids(/-anti(perna|suporte|roda)$/)
  const c = cintas(p, d)
  const f = fixacaoDe(p)
  // pôr o cão nesta ordem; tirar na ordem contrária
  const ordem = (
    p.tipo === 'traseira'
      ? [
          tr('vista o peitoral', 'put the chest harness on'),
          f.apoio === 'aneis' ? tr('passe as pernas de trás pelos anéis', 'put the hind legs through the rings') : f.apoio === 'funda' ? tr('passe as pernas de trás pelos furos da funda', 'put the hind legs through the sling holes') : tr('feche as cintas sob o corpo', 'close the straps under the body'),
          tr('levante a frente dos trilhos e prenda no peitoral', 'lift the front of the rails and clip them to the harness'),
        ]
      : p.tipo === 'dianteira'
        ? [tr('vista o arnês de quadril', 'put the hip harness on'), tr('feche as cintas sob o corpo', 'close the straps under the body'), tr('prenda o arnês nas ponteiras de trás', 'tie the harness to the rear end caps')]
        : [tr('deite o cão sobre a sela, com as quatro pernas para baixo', 'lower the dog onto the sling, all four legs hanging down'), tr('feche as cintas sob o corpo', 'close the straps under the body')]
  ).concat(c.barriga ? tr('feche a cinta de barriga', 'close the belly strap') : [], f.estribos ? tr('ponha os dois estribos, acima do jarrete', 'put both stirrups on, above the hock') : [])
  const nRodas = d.rodas.length - antitombo.length / 3
  const encaixes = parafusosTrava(p, d)
  const nArruelas = arruelasPorRoda(p)
  // a roda é a ordem 2: antes entram o parafuso e as arruelas de dentro, depois a arruela e a porca (Vista3D)
  const deLado = (id: string, y: number): V3 => [0, Math.sign(meio.get(id)![1]) * y, 0]

  return [
    ...(d.pecas.length ? [{
      id: 'teste',
      titulo: tr('Imprima a peça de teste', 'Print the test part'),
      texto: tr(
        'Ela tem {n} anéis com folgas diferentes. Prove cada um no tubo e fique com o que entra firme, sem martelo. Marque o anel na aba Peças: as conexões se ajustam sozinhas. Só depois imprima o resto, em PETG.',
        'It has {n} rings with different clearances. Try each one on the tube and keep the one that fits snugly without a hammer. Pick that ring in the Parts tab: the connectors adjust themselves. Only then print the rest, in PETG.',
        { n: FOLGAS_CUPOM.length },
      ),
      move: [],
      mostra: 'tudo' as const,
    }] : []),
    {
      id: 'cortes',
      titulo: tr('Corte e etiquete os tubos', 'Cut and label the tubes'),
      texto: loja
        ? tr('Corte reto pela lista de cortes, lixe as rebarbas e escreva o nome em cada tubo com fita-crepe. Nas pontas que entram em conexão de PVC, marque {b} mm: é a profundidade da bolsa. Meça a sua conexão antes de cortar: se a bolsa for mais funda, corte essa diferença a mais em cada ponta.', 'Cut square following the cut list, sand off the burrs and write the name on each pipe with masking tape. On ends that go into a PVC fitting, mark {b} mm: that is the socket depth. Measure your fitting before cutting: if the socket is deeper, cut that much extra at each end.', { b: formatoNumero(loja.bolsa) }) +
          (semImpressora ? '' : ' ' + tr('Nas pontas que entram em peça impressa, marque {prof} mm.', 'On ends that go into a printed part, mark {prof} mm.', { prof }))
        : tr('Corte pela lista de cortes, lixe as rebarbas e escreva o nome em cada tubo com fita-crepe. Marque também {prof} mm em cada ponta: é o quanto o tubo entra na conexão.', 'Follow the cut list, sand off the burrs and write the name on each tube with masking tape. Also mark {prof} mm at each end: that is how far the tube goes into the connector.', { prof }),
      ferramentas: tr('Serra, lixa, trena, fita-crepe', 'Saw, sandpaper, tape measure, masking tape'),
      move: [],
      mostra: 'tudo',
    },
    ...lateral,
    {
      id: 'trilho',
      titulo: tr('Complete o trilho esquerdo', 'Finish the left rail'),
      texto: tr('Encaixe os tubos que faltam no trilho e feche as pontas. Ainda sem parafuso: tudo encaixado a seco.', 'Fit the remaining rail tubes and close the ends. No bolts yet: everything is dry-fitted.'),
      move: [true, false].flatMap((f) => resto.filter((id) => naFrente(id) === f).map((id, k) => mv(id, fora(id, 90 * (k + 1)), k))),
    },
    {
      id: 'direita',
      titulo: tr('Monte a lateral direita', 'Build the right side'),
      texto: tr('Repita os passos da lateral esquerda, espelhados. Ponha as duas lado a lado no chão e confira se as alturas batem.', 'Repeat the left side steps, mirrored. Lay both sides next to each other and check that the heights match.'),
      move: direita.map((id) => mv(id, [0, AFASTA_LADO + 220, 0], 0, [0, AFASTA_LADO, 0])),
    },
    {
      id: 'barra',
      titulo: barras.length > 1 ? tr('Una as laterais com as duas barras', 'Join the sides with both crossbars') : tr('Una as laterais com a barra', 'Join the sides with the crossbar'),
      texto: tr('Encaixe a barra na lateral esquerda e traga a direita até o fundo.', 'Fit the crossbar into the left side, then push the right side all the way in.'),
      move: [...barras.map((id) => mv(id, [0, 90, 0], 0)), ...direita.map((id) => mv(id, [0, AFASTA_LADO, 0], 1))],
    },
    {
      id: 'travar',
      titulo: loja ? tr('Confira o esquadro e cole', 'Check it is square and glue it') : tr('Confira o esquadro e trave', 'Check it is square and lock it'),
      texto: tr('Ponha o quadro em chão plano: ele não pode balançar. Meça as duas diagonais do quadro por cima; se baterem, está no esquadro.', 'Stand the frame on a flat floor: it must not rock. Measure both diagonals of the frame from above; if they match, it is square.') +
        (loja
          ? ' ' + tr(
              'A seco o tubo de PVC pode parar antes da marca: é normal. Risque uma linha atravessando cada tubo e conexão. Depois desmonte e, na mesma ordem dos passos: lixe, limpe com a solução preparadora, passe adesivo na bolsa e no tubo e empurre até a marca, sem torcer, com os riscos alinhados.',
              'Dry, the PVC pipe may stop before the mark: that is normal. Draw a line across each pipe and fitting. Then take it apart and, in the same order as the steps: sand, wipe with the cleaner, brush cement on the socket and the pipe and push to the mark, without twisting, with the lines matched.',
            ) + (semImpressora ? '' : ' ' + tr('As peças impressas não levam adesivo: fure o tubo pelo furo da peça e aperte com parafuso e porca autotravante.', 'Printed parts take no cement: drill the pipe through the hole in the part and tighten with bolt and lock nut.'))
          : m.parafusoD > 0 ? ' ' + tr('Fure cada tubo pelo furo da conexão e aperte com parafuso e porca autotravante.', 'Drill each tube through the hole in the connector and tighten with bolt and lock nut.') : ''),
      alerta: loja ? tr('O adesivo prende em segundos e não solta. Cole em lugar ventilado, longe de fogo, e espere 12 horas antes de pôr peso.', 'The cement grabs in seconds and does not let go. Work in a ventilated place, away from flames, and wait 12 hours before loading it.') : undefined,
      ferramentas: loja ? tr("Lixa d'água, solução preparadora, adesivo para PVC, caneta, luvas", 'Wet sandpaper, PVC cleaner, solvent cement, marker, gloves') : m.parafusoD > 0 ? tr('Furadeira, broca de {d} mm, chaves, óculos de proteção', 'Drill, {d} mm bit, wrenches, safety glasses', { d: m.parafusoD }) : undefined,
      itens: m.parafusoD > 0 && encaixes > 0 ? [`${encaixes}× ${tr('parafuso M{d} com porca autotravante', 'M{d} bolt with lock nut', { d: m.parafusoD })}`] : undefined,
      move: [],
    },
    {
      id: 'rodas',
      titulo: tr('Monte as rodas', 'Mount the wheels'),
      texto: tr(
        'De dentro para fora: cabeça do parafuso, arruela, suporte, arruela, roda, arruela, porca autotravante. Aperte até sumir a folga; a roda ainda deve girar solta.',
        'From inside out: bolt head, washer, mount, washer, wheel, washer, lock nut. Tighten until there is no play; the wheel must still spin freely.',
      ) + (semImpressora ? ' ' + tr('Entre o cap e a roda vão três arruelas, para a roda não raspar no quadro.', 'Put three washers between the cap and the wheel, so the wheel does not rub the frame.') : ''),
      alerta: tr('A cabeça do parafuso fica para dentro, para a porca não raspar na perna do cão.', "The bolt head goes on the inside, so the nut does not rub the dog's leg."),
      ferramentas: tr('Duas chaves para M{d}', 'Two wrenches for M{d}', { d: m.eixoD }),
      itens: [`${nRodas}× ${tr('roda', 'wheel')}`, `${nRodas}× ${tr('parafuso-eixo M{d} com porca autotravante', 'M{d} axle bolt with lock nut', { d: m.eixoD })}`, `${nRodas * nArruelas}× ${tr('arruela M{d}', 'M{d} washer', { d: m.eixoD })}`],
      move: ids(/-roda-/).map((id) => mv(id, deLado(id, 140), 2)),
    },
    ...(antitombo.length
      ? [
          {
            id: 'antitombo',
            titulo: tr('Monte as rodinhas anti-tombo', 'Mount the anti-tip wheels'),
            texto: tr(
              'Monte cada rodinha no suporte e na perna, na mesma ordem das rodas grandes. Encaixe a perna no tê da frente. A rodinha fica {v} mm acima do chão.',
              'Build each small wheel onto its mount and leg, in the same order as the big wheels. Fit the leg into the front tee. The wheel sits {v} mm above the ground.',
              { v: ANTITOMBO.vaoMm },
            ),
            alerta: (loja ? tr('Não cole esta perna no tê.', 'Do not glue this leg into the tee.') + ' ' : '') + tr('Trave a perna com porca borboleta, para tirar quando o cão já andar firme.', 'Lock the leg with a wing nut, so you can remove it once the dog walks steadily.'),
            itens: [`2× ${tr('rodinha', 'small wheel')}`, `2× ${tr('parafuso-eixo M{d} com porca autotravante', 'M{d} axle bolt with lock nut', { d: m.eixoD })}`, `${2 * nArruelas}× ${tr('arruela M{d}', 'M{d} washer', { d: m.eixoD })}`],
            move: antitombo.map((id) => mv(id, [0, 0, -130])),
          },
        ]
      : []),
    {
      id: 'cintas',
      titulo: semImpressora ? tr('Prenda as cintas', 'Attach the straps') : tr('Prenda os clips e as cintas', 'Attach the clips and straps'),
      texto: [
        semImpressora
          ? tr('Dê a volta no trilho com cada fita, feche com o velcro e ponha uma abraçadeira de nylon de cada lado, para ela não correr.', 'Loop each strap around the rail, close it with the velcro and put a cable tie on each side so it does not slide.')
          : tr('Encaixe os clips no trilho por baixo.', 'Snap the clips onto the rail from below.'),
        f.apoio === 'aneis'
          ? tr('Cada anel sai do trilho à frente da perna, passa por dentro da coxa e volta ao mesmo trilho atrás dela. Forre com a espuma o trecho que encosta na virilha. Ligue os dois anéis no meio com uma tira frouxa de velcro.', 'Each ring leaves the rail in front of the leg, passes inside the thigh and returns to the same rail behind it. Pad the part that touches the groin. Join the two rings in the middle with a loose velcro strip.')
          : f.apoio === 'funda'
            ? tr('Costure o pano em duas fitas, uma na borda da frente e outra na de trás, e prenda as pontas no trilho. Corte os furos das pernas e uma abertura para o xixi e o cocô, faça a bainha e forre as bordas com a espuma.', 'Stitch the cloth to two straps, one along the front edge and one along the rear, and attach the ends to the rail. Cut the leg holes and an opening for pee and poop, hem them and pad the edges with the foam.')
            : tr('Passe cada fita de um lado ao outro por baixo do corpo, com a espuma virada para o cão.', 'Run each strap from side to side under the body, with the foam facing the dog.'),
        c.barriga && tr('A cinta de barriga fica no meio do tronco: ela acompanha a barriga, sem puxar para cima.', 'The belly strap sits mid-body: it follows the belly without pulling up.'),
        c.ligacoes === 0 && tr('A sela de corpo inteiro fica pendurada nas cintas, com apoio no peito e na barriga.', 'The full-body sling hangs from the straps and supports chest and belly.'),
      ].filter(Boolean).join(' '),
      alerta:
        f.apoio === 'aneis'
          ? tr('Não deixe de pôr a tira do meio: ela segura os anéis no lugar. Em cão macho, puxe a tira para a frente ou para trás, longe dos genitais.', 'Do not skip the middle strip: it keeps the rings in place. On a male dog, slide it forward or back, away from the genitals.')
          : f.apoio === 'funda'
            ? tr('Antes de pôr o cão, pendure na funda um peso igual ao dele e veja se a costura aguenta.', "Before putting the dog in, hang a weight equal to the dog's from the sling and check that the stitching holds.")
            : undefined,
      itens: [
        `${formatoNumero(c.fitaM)} m ${tr('de fita de nylon', 'of nylon webbing')}`,
        `${c.velcros}× ${tr('velcro ou fivela', 'velcro or buckle')}`,
        ALMOFADAS.find((a) => a.id === f.almofada)!.nome,
        ...(f.apoio === 'funda' ? [tr('Tecido da funda', 'Sling fabric')] : []),
      ],
      move: ids(/-clip-/).map((id) => mv(id, [0, 0, -90])),
      cintas: true,
    },
    {
      id: 'arnes',
      titulo: c.ligacoes === 0 ? tr('Forre o trilho', 'Pad the rail') : tr('Prenda o arnês e forre o trilho', 'Attach the harness and pad the rail'),
      texto: [
        f.estribos && tr('Amarre um cordão com trava em cada ponta da barra de trás e ponha o tubo macio na alça da perna.', 'Tie a cord with a lock to each end of the rear crossbar and slip the soft tubing over the leg loop.'),
        tr('Forre o trilho com a espuma onde ele encosta no corpo.', 'Pad the rail with foam where it touches the body.'),
        c.ligacoes > 0 && (p.tipo === 'dianteira'
            ? tr('Amarre o arnês de quadril nas ponteiras de trás.', 'Tie the hip harness to the rear end caps.')
            : tr('Amarre o peitoral nas ponteiras da frente.', 'Tie the chest harness to the front end caps.')),
      ].filter(Boolean).join(' '),
      itens: [
        ...(p.tipo === 'traseira' ? [tr('Peitoral (arnês)', 'Chest harness')] : p.tipo === 'dianteira' ? [tr('Arnês de quadril', 'Hip harness')] : []),
        ...(f.estribos ? [`2× ${tr('estribo', 'stirrup')}`] : []),
        ALMOFADAS.find((a) => a.id === f.almofada)!.nome,
      ],
      move: [],
      cintas: true,
    },
    {
      id: 'cao',
      titulo: tr('Coloque o cão', 'Put the dog in'),
      texto:
        tr('Com duas pessoas: uma segura e acalma, a outra prende. Nesta ordem: {ordem}.', 'With two people: one holds and calms the dog, the other straps it in. In this order: {ordem}.', { ordem: ordem.join('; ') }) +
        ' ' +
        (f.estribos
          ? tr('Confira de lado e por trás: patas de trás suspensas, coluna reta, nada raspando.', 'Check from the side and from behind: hind paws off the ground, straight spine, nothing rubbing.')
          : tr('Confira de lado e por trás: patas tocando o chão, coluna reta, nada raspando.', 'Check from the side and from behind: paws touching the ground, straight spine, nothing rubbing.')),
      alerta: tr('Primeiras vezes de 5 a 10 minutos, sempre com alguém junto.', 'First sessions of 5 to 10 minutes, always with someone nearby.'),
      move: [],
      cintas: true,
      cao: true,
    },
    {
      id: 'tirar',
      titulo: tr('Tire o cão e olhe a pele', 'Take the dog out and check the skin'),
      texto:
        (f.estribos ? tr('Solte os dois estribos primeiro.', 'Release both stirrups first.') + ' ' : '') +
        tr('Desfaça na ordem contrária, com alguém segurando o corpo até o fim. Depois passe a mão onde a cadeira encosta: virilha, barriga, peito, axilas e quadril. A lista completa está em Ajuste e pele.', 'Undo everything in reverse order, with someone holding the body until the end. Then run your hand over every contact point: groin, belly, chest, armpits and hips. The full list is under Fit and skin.'),
      alerta: tr('Na cadeira o cão não consegue deitar: tire para descansar e nunca deixe sozinho.', 'A dog cannot lie down in the cart: take it out to rest and never leave it alone.'),
      move: [],
      cintas: true,
      cao: true,
    },
  ]
}

export interface EstadoPeca extends Movimento {
  nova: boolean // entra neste passo (destaque)
}

/** Peças visíveis no passo `i`: as que já entraram ficam onde pararam; as do passo se movem. */
export function estadoNoPasso(ps: Passo[], i: number): Map<string, EstadoPeca> {
  const r = new Map<string, EstadoPeca>()
  const ate = ps[i].mostra === 'tudo' ? ps.length - 1 : i
  ps.slice(0, ate + 1).forEach((passo, n) => {
    for (const mov of passo.move) r.set(mov.id, n === i ? { ...mov, nova: !r.has(mov.id) } : { ...mov, de: mov.ate, nova: false })
  })
  return r
}

/** "Neste passo você usa": tubos com a medida de corte e conexões, só o que entra agora. */
export function usaNoPasso(ps: Passo[], i: number, d: Design): string[] {
  const conta = new Map<string, number>()
  const soma = (k: string) => conta.set(k, (conta.get(k) ?? 0) + 1)
  const novas = estadoNoPasso(ps, i)
  const entra = (id: string) => (ps[i].id === 'cortes' ? true : !!novas.get(id)?.nova)
  for (const t of d.tubos) if (entra(t.id)) soma(`${t.nome.replace(/ \([^)]*\)$/, '')}: ${t.comprimento} mm`)
  if (ps[i].id !== 'cortes') for (const j of d.juntas) if (entra(j.id)) soma(nomePeca(j.spec))
  return [...[...conta].map(([k, n]) => `${n}× ${k}`), ...(ps[i].itens ?? [])]
}
