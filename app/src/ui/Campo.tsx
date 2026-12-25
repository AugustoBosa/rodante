import { useId } from 'react'
import { tr } from '../i18n'

interface Props {
  rotulo: string
  valor: number
  onChange: (v: number) => void
  unidade?: string
  ajuda?: string
  erro?: string | null
  passo?: number
  vazioSeZero?: boolean
}

/** Campo numérico com unidade, ajuda e erro ligados por aria. Vazio vira 0. */
export function Campo({ rotulo, valor, onChange, unidade, ajuda, erro, passo = 0.1, vazioSeZero }: Props) {
  const cid = useId()
  const desc = [ajuda && `${cid}-ajuda`, erro && `${cid}-erro`].filter(Boolean).join(' ') || undefined
  return (
    <div className="campo" data-erro={!!erro}>
      <label htmlFor={cid}>
        {rotulo}
        {unidade && <span className="visualmente-oculto"> {tr('em', 'in')} {unidade}</span>}
      </label>
      <div className="entrada">
        <input
          id={cid}
          type="number"
          inputMode="decimal"
          step={passo}
          value={vazioSeZero && valor === 0 ? '' : valor}
          onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
          aria-invalid={!!erro}
          aria-describedby={desc}
        />
        {unidade && <span className="un" aria-hidden="true">{unidade}</span>}
      </div>
      {ajuda && <p className="ajuda" id={`${cid}-ajuda`}>{ajuda}</p>}
      {erro && <p className="erro" id={`${cid}-erro`}>{erro}</p>}
    </div>
  )
}

interface Opcao<T> {
  id: T
  nome: string
  bloqueada?: boolean
}

/** Lista de opções com rótulo e ajuda ligados por aria. */
export function Selecao<T extends string | number>({ rotulo, valor, opcoes, onChange, ajuda }: { rotulo: string; valor: T; opcoes: Opcao<T>[]; onChange: (v: T) => void; ajuda?: string }) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <div className="entrada">
        <select id={id} value={valor} onChange={(e) => onChange(opcoes[e.target.selectedIndex].id)} aria-describedby={ajuda && `${id}-ajuda`}>
          {opcoes.map((o) => (
            <option key={o.id} value={o.id} disabled={o.bloqueada}>{o.nome}</option>
          ))}
        </select>
      </div>
      {ajuda && <p className="ajuda" id={`${id}-ajuda`}>{ajuda}</p>}
    </div>
  )
}

export function Marcar({ titulo, ajuda, marcado, onChange }: { titulo: string; ajuda?: string; marcado: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="marcar">
      <input type="checkbox" checked={marcado} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {titulo}
        {ajuda && <small>{ajuda}</small>}
      </span>
    </label>
  )
}
