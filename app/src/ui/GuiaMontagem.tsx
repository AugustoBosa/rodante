import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight, Check, RotateCcw, TriangleAlert, Wrench } from 'lucide-react'
import { estadoNoPasso, usaNoPasso, type Passo } from '../model/passos'
import type { Design, Projeto } from '../model/types'
import { tr } from '../i18n'
import { Miniatura } from './Miniatura'

interface Props {
  p: Projeto
  d: Design
  passos: Passo[]
  i: number
  feitos: string[]
  onPasso: (i: number) => void
  onFeito: (id: string, feito: boolean) => void
  onRepetir: () => void
}

/** Um passo por vez; o 3D ao lado mostra o mesmo passo. Na impressão saem todos, com desenho. */
export function GuiaMontagem({ p, d, passos, i, feitos, onPasso, onFeito, onRepetir }: Props) {
  const passo = passos[i]
  const usa = usaNoPasso(passos, i, d)
  const feito = feitos.includes(passo.id)
  const titulo = useRef<HTMLHeadingElement>(null)
  const primeiro = useRef(true)
  // ao trocar de passo, o leitor de tela e o teclado vão para o título (menos ao abrir a aba)
  useEffect(() => {
    if (primeiro.current) primeiro.current = false
    else titulo.current?.focus({ preventScroll: true })
  }, [i])
  const ultimo = i === passos.length - 1

  return (
    <>
      <div className="guia nao-imprimir">
        <ol className="guia-trilha" aria-label={tr('Passos da montagem', 'Assembly steps')}>
          {passos.map((x, n) => (
            <li key={x.id}>
              <button aria-current={n === i ? 'step' : undefined} data-feito={feitos.includes(x.id)} onClick={() => onPasso(n)} title={x.titulo}>
                {feitos.includes(x.id) ? <Check className="ico" aria-hidden="true" /> : <span aria-hidden="true">{n + 1}</span>}
                <span className="visualmente-oculto">
                  {n + 1}. {x.titulo}
                  {feitos.includes(x.id) ? ` (${tr('feito', 'done')})` : ''}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="mudo guia-conta">{tr('Passo {n} de {total}', 'Step {n} of {total}', { n: i + 1, total: passos.length })}</p>
        <h2 ref={titulo} tabIndex={-1}>{passo.titulo}</h2>
        <p>{passo.texto}</p>
        {passo.alerta && (
          <p className="alerta" data-nivel="aviso">
            <TriangleAlert className="ico" aria-hidden="true" />
            <span>{passo.alerta}</span>
          </p>
        )}
        {usa.length > 0 && (
          <>
            <h3>{passo.id === 'cortes' ? tr('Lista de cortes', 'Cut list') : tr('Neste passo você usa', 'In this step you use')}</h3>
            <ul className="guia-usa">
              {usa.map((u) => (
                <li key={u}>{u}</li>
              ))}
            </ul>
          </>
        )}
        {passo.ferramentas && (
          <p className="guia-ferramentas mudo">
            <Wrench className="ico" aria-hidden="true" />
            {passo.ferramentas}
          </p>
        )}
        {passo.move.length > 0 && (
          <button className="btn btn-pequeno" onClick={onRepetir}>
            <RotateCcw className="ico" aria-hidden="true" />
            {tr('Ver o encaixe de novo', 'Replay the fit')}
          </button>
        )}
        <div className="guia-acoes">
          <button className="btn" disabled={i === 0} onClick={() => onPasso(i - 1)}>
            <ArrowLeft className="ico" aria-hidden="true" />
            {tr('Voltar', 'Back')}
          </button>
          <button
            className="btn btn-primario"
            onClick={() => {
              onFeito(passo.id, ultimo ? !feito : true)
              if (!ultimo) onPasso(i + 1)
            }}
          >
            {ultimo ? (feito ? tr('Montagem concluída', 'Assembly complete') : tr('Concluir montagem', 'Finish assembly')) : tr('Feito, próximo', 'Done, next')}
            {ultimo ? <Check className="ico" aria-hidden="true" /> : <ArrowRight className="ico" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <h2 className="guia-impressa">{tr('Montagem', 'Assembly')}</h2>
      <ol className="guia-impressa">
        {passos.map((x, n) => (
          <li key={x.id}>
            <Miniatura p={p} estado={estadoNoPasso(passos, n)} />
            <div>
              <h3>{n + 1}. {x.titulo}</h3>
              <p>{x.texto}</p>
              {x.alerta && <p><strong>{x.alerta}</strong></p>}
              <p>{usaNoPasso(passos, n, d).join(' · ')}</p>
            </div>
          </li>
        ))}
      </ol>
    </>
  )
}
