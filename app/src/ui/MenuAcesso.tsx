import { Accessibility } from 'lucide-react'
import { OPCOES, acesso, definirAcesso, type Opcao } from '../acesso'
import { tr } from '../i18n'
import { Marcar } from './Campo'
import { useMenu } from './useMenu'

const TEXTO: Record<Opcao, [string, string]> = {
  cores: [tr('Modo daltônico', 'Color blind mode'), tr('Cores das peças que se diferenciam também pelo claro e escuro', 'Part colors that also differ in light and dark')],
  contraste: [tr('Mais contraste', 'More contrast'), tr('Textos e contornos mais fortes', 'Stronger text and outlines')],
  movimento: [tr('Menos movimento', 'Less motion'), tr('O cão e as peças ficam parados', 'The dog and the parts stay still')],
}

/** Acessibilidade ao lado do idioma, em todas as telas: vale no app inteiro e fica salva. */
export function MenuAcesso() {
  const { aberto, setAberto, raiz, botao, onKeyDown } = useMenu()
  const nome = tr('Acessibilidade', 'Accessibility')
  return (
    <div className="idioma acesso" ref={raiz} onKeyDown={onKeyDown}>
      <button ref={botao} type="button" className="idioma-botao" aria-expanded={aberto} aria-label={nome} title={nome} onClick={() => setAberto(!aberto)}>
        <Accessibility className="ico" aria-hidden="true" />
      </button>
      {aberto && (
        <div className="idioma-lista" role="group" aria-label={nome}>
          {OPCOES.map((k) => (
            <Marcar key={k} titulo={TEXTO[k][0]} ajuda={TEXTO[k][1]} marcado={acesso[k]} onChange={(v) => definirAcesso(k, v)} />
          ))}
        </div>
      )}
    </div>
  )
}
