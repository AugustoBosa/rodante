import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { ShapeMesh } from 'replicad'
import { Box, Dog, Download, Expand, Link2, Printer, Ruler, SlidersHorizontal } from 'lucide-react'
import { Carregando } from './Carregando'
import { Alerta } from './Alerta'
import { Campo, Marcar, Selecao } from './Campo'
import { AjustePele } from './AjustePele'
import { GuiaMontagem } from './GuiaMontagem'
import { MiniPeca, Vista3D, type GuiaVista, type Vista, type Vista3DHandle } from './Vista3D'
import { usePecas } from './usePecas'
import { corPeca } from './coresPecas'
import { cad } from '../cad/cliente'
import { computeDesign, medidasDoTipo, nomeTipo, pvcPeloPeso, specCupom, textoEstabilidade, TIPOS, validarCampo } from '../model/design'
import { bom, conexoesLoja, cortes, csv } from '../model/bom'
import { BITOLAS_PVC, comBitola, comConexao, comTubo, conexaoDe, CONEXOES } from '../model/conexoesPvc'
import { ALMOFADAS, APOIOS, fixacaoDe } from '../model/fixacao'
import { estadoNoPasso, passos as montarPassos } from '../model/passos'
import { FOLGAS_CUPOM, LIMITES, PVC_PESO_LIMITE_KG } from '../model/defaults'
import type { Ajustes, Design, Fixacao, Materiais, Medidas, PecaLista, Projeto } from '../model/types'
import { rotuloRaca } from '../data/racas'
import { formatoNumero, tr } from '../i18n'
import { gravarProgresso, lerProgresso, obter, paraLink, salvar } from '../store'
import { ARQ, baixar, DICA_IMPRESSAO, linhasCortes, nomeStl, pacoteZip, slug } from '../saidas'

type Aba = 'bom' | 'cortes' | 'pecas' | 'montagem' | 'pele' | 'alertas'
const ABAS: [Aba, string][] = [
  ['pecas', tr('Peças', 'Parts')],
  ['bom', tr('Materiais', 'Materials')],
  ['cortes', tr('Cortes', 'Cuts')],
  ['montagem', tr('Montagem', 'Assembly')],
  ['pele', tr('Ajuste e pele', 'Fit and skin')],
  ['alertas', tr('Alertas', 'Alerts')],
]
const VISTAS: Record<Vista, string> = { iso: '3D', tras: tr('Trás', 'Rear'), lado: tr('Lado', 'Side'), frente: tr('Frente', 'Front'), topo: tr('Topo', 'Top') }
const NIVEL: Record<string, string> = { erro: tr('erro', 'error'), aviso: tr('aviso', 'warning'), info: 'info' }

type NomeCampo = keyof typeof LIMITES
const CAMPOS_MEDIDAS: [keyof Medidas, string][] = [
  ['alturaPernaDianteiraCm', tr('Altura da perna dianteira', 'Front leg height')],
  ['alturaPernaCm', tr('Altura da perna traseira', 'Hind leg height')],
  ['comprimentoCm', tr('Comprimento do tronco', 'Body length')],
  ['larguraCm', tr('Largura do corpo', 'Body width')],
  ['alturaCostasCm', tr('Altura das costas', 'Back height')],
]
const CAMPOS_MATERIAIS: [keyof Omit<Materiais, 'tubo' | 'conexao'>, string, boolean][] = [
  ['tuboD', tr('Ø externo do tubo', 'Tube outer Ø'), false],
  ['tuboParede', tr('Parede do tubo', 'Tube wall'), true],
  ['rodaD', tr('Ø da roda', 'Wheel Ø'), false],
  ['rodaLargura', tr('Largura da roda', 'Wheel width'), false],
  ['eixoD', tr('Ø do eixo da roda', 'Wheel axle Ø'), false],
  ['parafusoD', tr('Ø do parafuso de trava', 'Locking bolt Ø'), false],
]
const CAMPOS_AJUSTES: [keyof Ajustes, string, string, string][] = [
  ['folgaLateralCm', tr('Folga lateral (por lado)', 'Side clearance (each side)'), 'cm', tr('Espaço entre o corpo e o quadro.', 'Space between body and frame.')],
  ['ajusteAlturaCm', tr('Abaixar o quadro em', 'Lower the frame by'), 'cm', tr('Comece mais baixo e suba aos poucos.', 'Start low and raise it gradually.')],
  ['extensaoTraseiraMm', tr('Trilho além do eixo', 'Rail past the axle'), 'mm', tr('Do eixo até a barra ou ponteira. É o mínimo: o projeto aumenta se as peças ou o corpo do cão não couberem.', 'From the axle to the crossbar or end cap. This is a minimum: the design grows it if the parts or the dog’s body do not fit.')],
  ['folgaImpressao', tr('Folga de impressão', 'Print clearance'), 'mm', tr('No diâmetro do encaixe. Calibre com uma peça de teste.', 'On the socket diameter. Calibrate with a test part.')],
  ['paredeConexao', tr('Parede das conexões', 'Connector wall'), 'mm', ''],
  ['profundidade', tr('Profundidade do encaixe', 'Socket depth'), 'mm', tr('Quanto o tubo entra na conexão.', 'How far the tube goes into the connector.')],
]

const CAMPOS_RODAS: [keyof Ajustes, string, string, string, boolean][] = [
  ['cambagemGraus', tr('Inclinação das rodas', 'Wheel tilt'), '°', tr('Rodas mais abertas embaixo seguram melhor de lado. Em roda pequena o ganho é pouco.', 'Wheels wider at the bottom resist side tipping. On small wheels the gain is small.'), false],
  ['avancoEixoCm', tr('Eixo mais perto do meio do corpo', 'Axle closer to the middle of the body'), 'cm', tr('Tira peso das patas que andam. Mude 1 cm por vez: demais, a cadeira empina.', 'Takes weight off the walking legs. Change 1 cm at a time: too much and the cart tips up.'), false],
  ['espacadorRodaMm', tr('Vão entre roda e quadro', 'Gap between wheel and frame'), 'mm', '', true],
]

function invalidos(p: Projeto): string[] {
  const todos: [NomeCampo, number][] = [
    ['pesoKg', p.cao.pesoKg],
    ...medidasDoTipo(p.tipo).map((k) => [k, p.medidas[k]] as [NomeCampo, number]),
    ...CAMPOS_MATERIAIS.map(([k]) => [k, p.materiais[k]] as [NomeCampo, number]),
    ...[...CAMPOS_AJUSTES, ...CAMPOS_RODAS].map(([k]) => [k, p.ajustes[k]] as [NomeCampo, number]),
  ]
  return todos.filter(([k, v]) => validarCampo(k, v)).map(([k]) => k)
}

export default function Prancha({ id }: { id: string }) {
  const [p, setP] = useState(() => obter(id))
  if (!p)
    return (
      <div className="projetos vazio">
        <h1>{tr('Projeto não encontrado', 'Project not found')}</h1>
        <p>
          {tr(
            'Ele pode ter sido excluído ou criado em outro navegador. Projetos ficam salvos só no navegador onde foram feitos.',
            'It may have been deleted or created in another browser. Projects are saved only in the browser where they were made.',
          )}
        </p>
        <a className="btn btn-primario" href="#/projetos">
          {tr('Ver meus projetos', 'See my projects')}
        </a>
      </div>
    )
  return <PranchaProjeto p={p} setP={(f) => setP((x) => (x ? f(x) : x))} />
}

function PranchaProjeto({ p, setP }: { p: Projeto; setP: (f: (x: Projeto) => Projeto) => void }) {
  const [modo, setModo] = useState<'simples' | 'avancado'>('simples')
  const [aba, setAba] = useState<Aba>('pecas')
  const [largo] = useState(() => matchMedia('(min-width: 1101px)').matches) // celular: parâmetros começam fechados
  const [cotas, setCotas] = useState(largo) // celular: cotas começam desligadas (poluem a tela pequena)
  const [explodir, setExplodir] = useState(false)
  const [verCao, setVerCao] = useState(true)
  const [destaque, setDestaque] = useState<string | null>(null)
  const [status, setStatus] = useState(tr('Salvo neste navegador', 'Saved in this browser'))
  const vista = useRef<Vista3DHandle>(null)
  const ultimo = useRef<Design | null>(null)

  const conexao = conexaoDe(p.materiais)
  const fixacao = fixacaoDe(p)
  const ruins = invalidos(p)
  const d = useMemo(() => (ruins.length ? ultimo.current : computeDesign(p)), [p, ruins.length])
  if (d) ultimo.current = d
  const erros = d?.alertas.filter((a) => a.nivel === 'erro') ?? []
  const temErro = erros.length > 0 || ruins.length > 0 // com campo inválido, o desenho é o anterior e as medidas são as novas
  const { pecas, meshes, erro: erroCad, carga, prontas, feitas } = usePecas(d)

  // guia de montagem: o 3D principal acompanha o passo aberto
  const [progresso, setProgresso] = useState(() => lerProgresso(p.id))
  const [repeticao, setRepeticao] = useState(0)
  const passos = useMemo(() => (d ? montarPassos(p, d) : []), [p, d])
  const iPasso = Math.max(0, passos.findIndex((x) => x.id === progresso.passo))
  const passo = aba === 'montagem' ? passos[iPasso] : undefined
  const guia = useMemo<GuiaVista | undefined>(
    () => passo && { chave: `${passo.id}-${repeticao}`, estado: estadoNoPasso(passos, iPasso), ferragem: passo.id === 'rodas', soCintas: !passo.cao },
    [passo, passos, iPasso, repeticao],
  )
  useEffect(() => void gravarProgresso(p.id, progresso), [p.id, progresso])

  // salva automático
  useEffect(() => {
    setStatus(salvar(p) ? tr('Salvo neste navegador', 'Saved in this browser') : tr('Não foi possível salvar (armazenamento bloqueado)', 'Could not save (storage blocked)'))
  }, [p])

  const nomeArq = slug(p.cao.nome)

  /** Gera no motor CAD e baixa; se falhar, o motivo aparece no lugar do andamento. */
  async function gerar(arquivo: string, montar: () => Promise<Blob>, andamento = '', fim = '') {
    setStatus(andamento)
    try {
      baixar(arquivo, await montar())
      setStatus(fim)
    } catch (e) {
      setStatus(tr('Falha ao gerar {nome}: {e}', 'Failed to generate {nome}: {e}', { nome: arquivo, e: String(e) }))
    }
  }

  const stepConjunto = (dd: Design) =>
    cad.conjunto({ tubos: dd.tubos, juntas: dd.juntas, rodas: dd.rodas }, { d: p.materiais.tuboD, parede: p.materiais.tuboParede })

  const baixarTudo = () =>
    d &&
    gerar(
      `rodante_${nomeArq}.zip`,
      async () => {
        const stls = Object.fromEntries(Object.entries(pecas).map(([k, v]) => [k, v.stl]))
        if (d.pecas.length) stls.cupom = (await cad.peca(specCupom(p))).stl
        const steps = Object.fromEntries(await Promise.all(d.pecas.map(async (pc) => [pc.chave, await cad.step(pc.spec)] as const)))
        return pacoteZip(p, d, stls, steps, await stepConjunto(d))
      },
      tr('Montando o pacote…', 'Building the package…'),
      tr('Pacote baixado', 'Package downloaded'),
    )

  const baixarConjunto = () =>
    d && gerar(`rodante_${nomeArq}_conjunto.step`, () => stepConjunto(d), tr('Montando o STEP do conjunto…', 'Building the assembly STEP…'), tr('STEP do conjunto baixado', 'Assembly STEP downloaded'))

  async function copiarLink() {
    const url = `${location.origin}${location.pathname}#/p/${paraLink(p)}`
    try {
      await navigator.clipboard.writeText(url)
      setStatus(tr('Link copiado. Quem abrir recebe uma cópia do projeto.', 'Link copied. Whoever opens it gets a copy of the project.'))
    } catch {
      window.prompt(tr('Copie o link do projeto:', 'Copy the project link:'), url)
    }
  }

  const setCao = (v: Partial<Projeto['cao']>) => setP((x) => ({ ...x, cao: { ...x.cao, ...v } }))
  const setMed = (v: Partial<Medidas>) => setP((x) => ({ ...x, medidas: { ...x.medidas, ...v } }))
  const setMat = (v: Partial<Materiais>) => setP((x) => ({ ...x, materiais: { ...x.materiais, ...v } }))
  const setAj = (v: Partial<Ajustes>) => setP((x) => ({ ...x, ajustes: { ...x.ajustes, ...v } }))

  const setFix = (v: Partial<Fixacao>) => setP((x) => ({ ...x, fixacao: { ...fixacaoDe(x), ...x.fixacao, ...v } }))

  function teclaAbas(e: KeyboardEvent) {
    const i = ABAS.findIndex(([k]) => k === aba)
    const n = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!n) return
    const prox = ABAS[(i + n + ABAS.length) % ABAS.length][0]
    setAba(prox)
    document.getElementById(`aba-${prox}`)?.focus()
  }

  const semPvc = pvcPeloPeso(p.cao.pesoKg) === 'bloqueado'
  const nAlertas = d?.alertas.filter((a) => a.nivel !== 'info').length ?? 0

  return (
    <div className="prancha">
      <div className="prancha-topo">
        <div>
          <h1>{p.cao.nome}</h1>
          <span className="ficha">
            {nomeTipo(p.tipo)} · {rotuloRaca(p.cao.raca)} · {p.cao.pesoKg} kg
          </span>
        </div>
        <div className="acoes">
          <span className="status" role="status" aria-live="polite">{status}</span>
          <button className="btn btn-primario" onClick={baixarTudo} disabled={!prontas || temErro} title={temErro ? tr('Corrija os erros antes de baixar', 'Fix the errors before downloading') : undefined}>
            <Download className="ico" aria-hidden="true" />
            {prontas ? tr('Baixar pacote (.zip)', 'Download package (.zip)') : tr('Gerando peças…', 'Generating parts…')}
          </button>
          <button className="btn btn-pequeno" onClick={copiarLink}>
            <Link2 className="ico" aria-hidden="true" />
            {tr('Copiar link', 'Copy link')}
          </button>
          <button className="btn btn-pequeno" onClick={() => print()}>
            <Printer className="ico" aria-hidden="true" />
            {tr('Imprimir', 'Print')}
          </button>
        </div>
      </div>

      <aside className="painel" aria-label={tr('Parâmetros do projeto', 'Project parameters')}>
        <details open={largo}>
          <summary>
            <SlidersHorizontal className="ico" aria-hidden="true" />
            {tr('Parâmetros', 'Parameters')}
          </summary>
          <div className="alternador" role="group" aria-label={tr('Nível de detalhe', 'Detail level')}>
            <button aria-pressed={modo === 'simples'} onClick={() => setModo('simples')}>
              {tr('Simples', 'Simple')}
            </button>
            <button aria-pressed={modo === 'avancado'} onClick={() => setModo('avancado')}>
              {tr('Avançado', 'Advanced')}
            </button>
          </div>
          <fieldset>
            <legend>{tr('Cão', 'Dog')}</legend>
            <div className="campo">
              <label htmlFor="p-nome">{tr('Nome', 'Name')}</label>
              <div className="entrada">
                <input id="p-nome" type="text" value={p.cao.nome} onChange={(e) => setCao({ nome: e.target.value })} />
              </div>
            </div>
            <Campo rotulo={tr('Peso', 'Weight')} unidade="kg" valor={p.cao.pesoKg} onChange={(pesoKg) => setCao({ pesoKg })} erro={validarCampo('pesoKg', p.cao.pesoKg)} />
          </fieldset>
          <fieldset>
            <legend>{tr('Cadeira', 'Cart')}</legend>
            <Selecao rotulo={tr('Tipo', 'Type')} valor={p.tipo} opcoes={TIPOS} onChange={(tipo) => setP((x) => ({ ...x, tipo }))} />
          </fieldset>
          <fieldset>
            <legend>{tr('Medidas', 'Measurements')}</legend>
            {CAMPOS_MEDIDAS.filter(([k]) => medidasDoTipo(p.tipo).includes(k)).map(([k, r]) => (
              <Campo key={k} rotulo={r} unidade="cm" valor={p.medidas[k]} onChange={(v) => setMed({ [k]: v })} erro={validarCampo(k, p.medidas[k])} />
            ))}
          </fieldset>
          <fieldset>
            <legend>{tr('Materiais', 'Materials')}</legend>
            <Selecao
              rotulo={tr('Tubo', 'Tube')}
              valor={p.materiais.tubo}
              opcoes={[
                { id: 'aluminio', nome: tr('Alumínio', 'Aluminum') },
                semPvc ? { id: 'pvc', nome: tr('PVC (só até ~{PVC_PESO_LIMITE_KG} kg)', 'PVC (only up to ~{PVC_PESO_LIMITE_KG} kg)', { PVC_PESO_LIMITE_KG }), bloqueada: true } : { id: 'pvc', nome: 'PVC' },
              ]}
              onChange={(tubo) => setMat(comTubo(p.materiais, tubo))}
            />
            {p.materiais.tubo === 'pvc' && (
              <Selecao rotulo={tr('Conexões', 'Connectors')} valor={conexao} opcoes={CONEXOES} onChange={(c) => setMat(comConexao(p.materiais, c))} ajuda={CONEXOES.find((c) => c.id === conexao)!.desc} />
            )}
            {conexao !== 'impressa' && (
              <Selecao rotulo={tr('Ø externo do tubo', 'Tube outer Ø')} valor={p.materiais.tuboD} opcoes={BITOLAS_PVC.map((b) => ({ id: b, nome: `${b} mm` }))} onChange={(b) => setMat(comBitola(p.materiais, b))} />
            )}
            {CAMPOS_MATERIAIS.filter(([k, , av]) => (!av || modo === 'avancado') && !(conexao !== 'impressa' && (k === 'tuboD' || k === 'tuboParede'))).map(([k, r]) => (
              <Campo key={k} rotulo={r} unidade="mm" passo={k === 'tuboD' ? 0.01 : 0.5} valor={p.materiais[k]} onChange={(v) => setMat({ [k]: v })} erro={validarCampo(k, p.materiais[k])} />
            ))}
          </fieldset>
          <fieldset>
            <legend>{tr('Rodas e equilíbrio', 'Wheels and balance')}</legend>
            {CAMPOS_RODAS.filter(([k, , , , av]) => (!av || modo === 'avancado') && !(k === 'avancoEixoCm' && p.tipo === 'quatro') && !(k === 'cambagemGraus' && conexao === 'comprada')).map(([k, r, un, ajuda]) => (
              <Campo key={k} rotulo={r} unidade={un} passo={0.5} valor={p.ajustes[k]} onChange={(v) => setAj({ [k]: v })} erro={validarCampo(k, p.ajustes[k])} ajuda={ajuda || undefined} />
            ))}
            {p.tipo === 'traseira' && (
              <Marcar
                titulo={tr('Rodinhas anti-tombo na frente', 'Anti-tip wheels at the front')}
                ajuda={tr('Para o cão que cai de frente ou ainda não firma. São removíveis.', 'For a dog that falls forward or is not steady yet. They are removable.')}
                marcado={!!p.antitombo}
                onChange={(antitombo) => setP((x) => ({ ...x, antitombo }))}
              />
            )}
            {d && <p className="estabilidade" role="status">{textoEstabilidade(d)}</p>}
          </fieldset>
          <fieldset>
            <legend>{tr('Fixação e almofadas', 'Straps and padding')}</legend>
            <p className="ajuda">{tr('Quem indica é o veterinário. Aqui está o caso comum de cada uma.', 'The vet decides. Here is the common case for each one.')}</p>
            {p.tipo === 'traseira' && (
              <Selecao rotulo={tr('Apoio do quadril', 'Hip support')} valor={fixacao.apoio} opcoes={APOIOS} onChange={(apoio) => setFix({ apoio })} ajuda={APOIOS.find((x) => x.id === fixacao.apoio)!.desc} />
            )}
            {p.tipo !== 'quatro' && (
              <Marcar
                titulo={tr('Cinta de barriga', 'Belly strap')}
                ajuda={tr('Para coluna que cede para baixo, cão acima do peso ou com problema de disco.', 'For a sagging spine, an overweight dog or disc problems.')}
                marcado={fixacao.barriga}
                onChange={(barriga) => setFix({ barriga })}
              />
            )}
            {p.tipo !== 'dianteira' && (
              <Marcar
                titulo={tr('Estribos nas patas de trás', 'Hind paw stirrups')}
                ajuda={tr('Para pata que arrasta ou dobra para baixo. Sempre os dois.', 'For paws that drag or knuckle under. Always both.')}
                marcado={fixacao.estribos}
                onChange={(estribos) => setFix({ estribos })}
              />
            )}
            <Selecao rotulo={tr('Almofada', 'Padding')} valor={fixacao.almofada} opcoes={ALMOFADAS} onChange={(almofada) => setFix({ almofada })} ajuda={ALMOFADAS.find((x) => x.id === fixacao.almofada)!.desc} />
          </fieldset>
          {modo === 'avancado' && (
            <fieldset>
              <legend>{tr('Ajustes finos', 'Fine tuning')}</legend>
              {CAMPOS_AJUSTES.filter(([k]) => conexao !== 'comprada' || !['folgaImpressao', 'paredeConexao', 'profundidade'].includes(k)).map(([k, r, un, ajuda]) => (
                <Campo key={k} rotulo={r} unidade={un} passo={un === 'mm' && k === 'folgaImpressao' ? 0.05 : 0.5} valor={p.ajustes[k]} onChange={(v) => setAj({ [k]: v })} erro={validarCampo(k, p.ajustes[k])} ajuda={ajuda || undefined} />
              ))}
            </fieldset>
          )}
        </details>
      </aside>

      <section className="vista" data-guia={guia ? true : undefined} aria-label={tr('Modelo 3D', '3D model')}>
        {verCao && !guia && (
          <p className="aproximado">
            <Dog className="ico" aria-hidden="true" />
            {tr('Cão em posição aproximada, só para dar escala.', 'Dog in an approximate position, for scale only.')}
          </p>
        )}
        {d && (
          <Vista3D
            ref={vista}
            design={d}
            meshes={meshes}
            tuboD={p.materiais.tuboD}
            eixoD={p.materiais.eixoD}
            tipo={p.tipo}
            cotas={cotas && !guia}
            explodir={explodir && !guia ? 1 : 0}
            cao={(passo ? passo.cintas : verCao && !explodir) ? p.medidas : null}
            raca={p.cao.raca}
            destaque={destaque}
            guia={guia}
            fixacao={fixacao}
          />
        )}
        <div className="vista-controles" role="toolbar" aria-label={tr('Controles da vista', 'View controls')}>
          {(['iso', 'tras', 'lado', 'frente', 'topo'] as Vista[]).map((v) => (
            <button key={v} className="btn btn-pequeno" onClick={() => vista.current?.olhar(v)}>
              {v === 'iso' && <Box className="ico" aria-hidden="true" />}
              {VISTAS[v]}
            </button>
          ))}
          {!guia && (<>
          <span className="sep" aria-hidden="true" />
          <button className="btn btn-pequeno" aria-pressed={cotas} onClick={() => setCotas(!cotas)}>
            <Ruler className="ico" aria-hidden="true" />
            {tr('Cotas', 'Dimensions')}
          </button>
          <button className="btn btn-pequeno" aria-pressed={explodir} onClick={() => setExplodir(!explodir)}>
            <Expand className="ico" aria-hidden="true" />
            {tr('Explodir', 'Explode')}
          </button>
          <button className="btn btn-pequeno" aria-pressed={verCao} onClick={() => setVerCao(!verCao)} title={tr('Mostrar o cão na cadeira', 'Show the dog in the cart')}>
            <Dog className="ico" aria-hidden="true" />
            {tr('Cão', 'Dog')}
          </button>
          </>)}
        </div>
        {!prontas && !erroCad && d && (
          <Carregando
            fracao={carga < 1 ? carga : feitas / d.pecas.length}
            titulo={carga < 1 ? tr('Preparando o motor de desenho', 'Preparing the drawing engine') : tr('Desenhando as peças', 'Drawing the parts')}
            detalhe={
              carga < 1
                ? `${Math.round(carga * 100)}% · ${tr('só na primeira vez, depois fica guardado no navegador', 'first time only, then it stays cached in the browser')}`
                : tr('{feitas} de {length} peças', '{feitas} of {length} parts', { feitas, length: d.pecas.length })
            }
          />
        )}
      </section>

      <section className="lateral" aria-label={tr('Detalhes do projeto', 'Project details')}>
        {(temErro || erroCad) && (
          <div style={{ padding: '16px 16px 0' }} role="alert">
            {ruins.length > 0 && (
              <Alerta nivel="erro">{tr('Há campo com valor inválido nos parâmetros. Mostrando o último projeto válido.', 'A parameter has an invalid value. Showing the last valid design.')}</Alerta>
            )}
            {erros.map((a) => (
              <Alerta key={a.texto} nivel="erro">{a.texto}</Alerta>
            ))}
            {erroCad && (
              <Alerta nivel="erro">{erroCad}</Alerta>
            )}
          </div>
        )}
        <div className="abas" role="tablist" aria-label={tr('Seções do projeto', 'Project sections')} onKeyDown={teclaAbas}>
          {ABAS.map(([k, r]) => (
            <button key={k} id={`aba-${k}`} role="tab" aria-selected={aba === k} aria-controls={`painel-${k}`} tabIndex={aba === k ? 0 : -1} onClick={() => setAba(k)}>
              {r}
              {k === 'alertas' && nAlertas > 0 && <span className="conta">{nAlertas}</span>}
            </button>
          ))}
        </div>
        {d && (
          <>
            <div className="aba" role="tabpanel" id="painel-pecas" aria-labelledby="aba-pecas" hidden={aba !== 'pecas'}>
              {d.pecas.length > 0 && <h2>{tr('Peças para imprimir', 'Parts to print')}</h2>}
              {d.pecas.length > 0 && <p className="mudo">
                {tr('PETG, 4 paredes, 40% de preenchimento. Imprima uma peça e teste o encaixe no tubo antes das outras.', 'PETG, 4 walls, 40% infill. Print one part and test the fit on the tube before the others.')}
              </p>}
              <p>
                <button className="btn btn-pequeno nao-imprimir" disabled={!prontas || temErro} onClick={baixarConjunto}>
                  <Download className="ico" aria-hidden="true" />
                  {tr('Conjunto montado (.step)', 'Full assembly (.step)')}
                </button>
              </p>
              {d.pecas.length > 0 && <div className="teste-folga nao-imprimir">
                <h3>{tr('Comece pela peça de teste', 'Start with the test part')}</h3>
                <p>{tr('Um anel por folga; os sulcos por fora contam o anel. Qual entrou firme no seu tubo?', 'One ring per clearance; the grooves outside count the ring. Which one fits your tube snugly?')}</p>
                <div className="acoes" role="group" aria-label={tr('Folga de impressão', 'Print clearance')}>
                  {FOLGAS_CUPOM.map((f, i) => (
                    <button key={f} className="btn btn-pequeno" aria-pressed={p.ajustes.folgaImpressao === f} onClick={() => setAj({ folgaImpressao: f })}>
                      {i + 1} · {formatoNumero(f)} mm
                    </button>
                  ))}
                  <button className="btn btn-pequeno" disabled={carga < 1 || ruins.length > 0} onClick={() => gerar(ARQ.cupom, async () => (await cad.peca(specCupom(p))).stl)}>
                    <Download className="ico" aria-hidden="true" />
                    STL
                  </button>
                </div>
              </div>}
              <div className="pecas">
                {d.pecas.map((pc) => {
                  const r = pecas[pc.chave]
                  return (
                    <CartaoPeca key={pc.chave} pc={pc} mesh={r?.mesh} ativo={destaque === pc.chave} onDestaque={setDestaque}>
                      <p className="mudo" style={{ fontSize: '0.9rem' }}>{DICA_IMPRESSAO[pc.spec.tipo]}</p>
                      <div className="acoes">
                        <button className="btn btn-pequeno nao-imprimir" disabled={!r} onClick={() => baixar(nomeStl(pc), r.stl)}>STL</button>
                        <button className="btn btn-pequeno nao-imprimir" disabled={!r} onClick={() => gerar(nomeStl(pc).replace(/\.stl$/, '.step'), () => cad.step(pc.spec))}>STEP</button>
                      </div>
                    </CartaoPeca>
                  )
                })}
              </div>
              {d.compradas.length > 0 && (
                <>
                  <h2>{tr('Conexões para comprar', 'Fittings to buy')}</h2>
                  <p className="mudo">{tr('Loja de material de construção: PVC marrom soldável, de água fria. A linha branca de esgoto tem outras medidas.', 'Metric solvent-weld pressure PVC. Drain fittings and inch-size fittings have other dimensions.')}</p>
                  <div className="pecas">
                    {conexoesLoja(d).map((pc) => (
                      <CartaoPeca key={pc.chave} pc={pc} mesh={pecas[pc.chave]?.mesh} ativo={destaque === pc.chave} onDestaque={setDestaque} tabIndex={0} />
                    ))}
                  </div>
                </>
              )}
            </div>

            <div className="aba" role="tabpanel" id="painel-bom" aria-labelledby="aba-bom" hidden={aba !== 'bom'}>
              <h2>{tr('Lista de materiais', 'Bill of materials')}</h2>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Item', 'Item')}</th>
                    <th className="num">{tr('Qtd', 'Qty')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bom(p, d).map((l) => (
                    <tr key={l.item}>
                      <td>
                        <strong>{l.item}</strong>
                        <br />
                        <span className="mudo">{l.especificacao}{l.obs ? ` · ${l.obs}` : ''}</span>
                      </td>
                      <td className="num">{formatoNumero(l.qtd)} {l.un}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ marginTop: 12 }}>
                <button className="btn btn-pequeno nao-imprimir" disabled={ruins.length > 0} onClick={() => baixar(`${tr('materiais', 'materials')}_${nomeArq}.csv`, csv(bom(p, d) as never), 'text/csv;charset=utf-8')}>
                  <Download className="ico" aria-hidden="true" />
                  {tr('Baixar CSV', 'Download CSV')}
                </button>
              </p>
            </div>

            <div className="aba" role="tabpanel" id="painel-cortes" aria-labelledby="aba-cortes" hidden={aba !== 'cortes'}>
              <h2>{tr('Cortes de tubo', 'Tube cuts')}</h2>
              <p className="mudo">{tr('Medidas de ponta a ponta do tubo, já descontado o que entra nas conexões. Tubo Ø {tuboD} mm.', 'Tube end-to-end lengths, with the part that goes into the connectors already taken off. Tube Ø {tuboD} mm.', { tuboD: p.materiais.tuboD })}</p>
              <table>
                <thead>
                  <tr>
                    <th>{tr('Peça', 'Part')}</th>
                    <th className="num">{tr('Comprimento', 'Length')}</th>
                    <th className="num">{tr('Qtd', 'Qty')}</th>
                  </tr>
                </thead>
                <tbody>
                  {cortes(d).map((c) => (
                    <tr key={c.nome + c.comprimento}>
                      <td>{c.nome}</td>
                      <td className="num">{c.comprimento} mm</td>
                      <td className="num">{c.qtd}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ marginTop: 12 }}>
                <button className="btn btn-pequeno nao-imprimir" disabled={ruins.length > 0} onClick={() => baixar(`${tr('cortes', 'cuts')}_${nomeArq}.csv`, csv(linhasCortes(d)), 'text/csv;charset=utf-8')}>
                  <Download className="ico" aria-hidden="true" />
                  {tr('Baixar CSV', 'Download CSV')}
                </button>
              </p>
            </div>

            <div className="aba" role="tabpanel" id="painel-montagem" aria-labelledby="aba-montagem" hidden={aba !== 'montagem'}>
              <GuiaMontagem
                p={p}
                d={d}
                passos={passos}
                i={iPasso}
                feitos={progresso.feitos}
                onPasso={(i) => setProgresso((g) => ({ ...g, passo: passos[i].id }))}
                onFeito={(id, feito) => setProgresso((g) => ({ ...g, feitos: [...g.feitos.filter((x) => x !== id), ...(feito ? [id] : [])] }))}
                onRepetir={() => setRepeticao((n) => n + 1)}
              />
            </div>

            <div className="aba" role="tabpanel" id="painel-pele" aria-labelledby="aba-pele" hidden={aba !== 'pele'}>
              <AjustePele p={p} feitos={progresso.ajuste} onMudar={(ajuste) => setProgresso((g) => ({ ...g, ajuste }))} />
            </div>

            <div className="aba" role="tabpanel" id="painel-alertas" aria-labelledby="aba-alertas" hidden={aba !== 'alertas'}>
              <h2>{tr('Alertas de segurança', 'Safety alerts')}</h2>
              {d.alertas.map((a) => (
                <Alerta key={a.texto} nivel={a.nivel}>
                  <strong>{NIVEL[a.nivel]}</strong>
                  {a.texto}
                </Alerta>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

/** Cartão de uma peça, impressa ou comprada: com o mouse ou o foco nele, ela fica azul no 3D. */
function CartaoPeca({ pc, mesh, ativo, onDestaque, tabIndex, children }: { pc: PecaLista; mesh?: ShapeMesh; ativo: boolean; onDestaque: (chave: string | null) => void; tabIndex?: number; children?: ReactNode }) {
  const liga = () => onDestaque(pc.chave)
  const desliga = () => onDestaque(null)
  return (
    <div className="peca" tabIndex={tabIndex} onPointerEnter={liga} onPointerLeave={desliga} onFocus={liga} onBlur={desliga}>
      <div className="mini">
        {mesh ? <MiniPeca mesh={mesh} cor={corPeca(pc.spec)} rotulo={`${tr('Prévia', 'Preview')}: ${pc.nome}`} ativo={ativo} /> : <span className="mudo" style={{ display: 'block', padding: 8 }}>{tr('desenhando…', 'drawing…')}</span>}
      </div>
      <div>
        <div className="qtd">×{pc.qtd}</div>
        <h3><span className="amostra" style={{ background: corPeca(pc.spec) }} aria-hidden="true" />{pc.nome}</h3>
        {children}
      </div>
    </div>
  )
}
