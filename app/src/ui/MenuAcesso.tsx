import { useEffect, useRef, useState } from 'react'
import { Accessibility } from 'lucide-react'
import { OPCOES, acesso, definirAcesso, type Opcao } from '../acesso'
import { tr } from '../i18n'

const TEXTO: Record<Opcao, [string, string]> = {
  cores: [tr('Modo daltônico', 'Color blind mode'), tr('Cores das peças que se diferenciam também pelo claro e escuro', 'Part colors that also differ in light and dark')],
  contraste: [tr('Mais contraste', 'More contrast'), tr('Textos e contornos mais fortes', 'Stronger text and outlines')],
  movimento: [tr('Menos movimento', 'Less motion'), tr('O cão e as peças ficam parados', 'The dog and the parts stay still')],
}

/** Acessibilidade ao lado do idioma, em todas as telas: vale no app inteiro e fica salva. */
export function MenuAcesso() {
  const [aberto, setAberto] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!aberto) return
    const fora = (e: PointerEvent) => !raiz.current?.contains(e.target as Node) && setAberto(false)
    addEventListener('pointerdown', fora)
    return () => removeEventListener('pointerdown', fora)
  }, [aberto])
  const nome = tr('Acessibilidade', 'Accessibility')
  return (
    <div
      className="idioma acesso"
      ref={raiz}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && aberto) {
          setAberto(false)
          botao.current?.focus()
        }
      }}
    >
      <button ref={botao} type="button" className="idioma-botao" aria-expanded={aberto} aria-label={nome} title={nome} onClick={() => setAberto(!aberto)}>
        <Accessibility className="ico" aria-hidden="true" />
      </button>
      {aberto && (
        <div className="idioma-lista" role="group" aria-label={nome}>
          {OPCOES.map((k) => (
            <label key={k} className="marcar">
              <input type="checkbox" checked={acesso[k]} onChange={(e) => definirAcesso(k, e.target.checked)} />
              <span>
                {TEXTO[k][0]}
                <small>{TEXTO[k][1]}</small>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
