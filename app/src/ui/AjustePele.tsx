import { RotateCcw } from 'lucide-react'
import { checklist } from '../model/fixacao'
import type { Projeto } from '../model/types'
import { tr } from '../i18n'

/** Conferência de postura, pele e desgaste. As marcas ficam salvas até a pessoa recomeçar a lista. */
export function AjustePele({ p, feitos, onMudar }: { p: Projeto; feitos: string[]; onMudar: (feitos: string[]) => void }) {
  return (
    <>
      <h2>{tr('Ajuste e pele', 'Fit and skin')}</h2>
      <p className="mudo">{tr('No começo, 5 a 10 minutos por vez. O cão que perdeu a sensibilidade não reclama da ferida: quem acha é você, olhando.', 'At first, 5 to 10 minutes at a time. A dog that has lost feeling will not complain about a sore: you find it by looking.')}</p>
      {checklist(p).map((g) => {
        const id = (x: string) => `${g.id}.${x}`
        const n = g.itens.filter((x) => feitos.includes(id(x.id))).length
        return (
          <fieldset key={g.id} className="conferir">
            <legend>
              {g.titulo} <span className="mudo">{tr('{n} de {total}', '{n} of {total}', { n, total: g.itens.length })}</span>
            </legend>
            {g.itens.map((x) => (
              <label key={x.id} className="marcar">
                <input type="checkbox" checked={feitos.includes(id(x.id))} onChange={(e) => onMudar([...feitos.filter((f) => f !== id(x.id)), ...(e.target.checked ? [id(x.id)] : [])])} />
                <span>{x.texto}</span>
              </label>
            ))}
            {n > 0 && (
              <button type="button" className="btn btn-pequeno nao-imprimir" onClick={() => onMudar(feitos.filter((f) => !f.startsWith(`${g.id}.`)))}>
                <RotateCcw className="ico" aria-hidden="true" />
                {tr('Recomeçar esta lista', 'Restart this list')}
              </button>
            )}
          </fieldset>
        )
      })}
    </>
  )
}
