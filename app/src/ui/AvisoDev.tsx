import { useEffect, useRef } from 'react'
import { tr } from '../i18n'

// Aviso de projeto concluído, com pedido de relatos: abre uma vez por aba/sessão.
const CHAVE = 'rodante.aviso'
const jaViu = () => {
  try {
    return sessionStorage.getItem(CHAVE) === '1'
  } catch {
    return false
  }
}

export function AvisoDev() {
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!jaViu()) d.current?.showModal()
  }, [])
  const fechar = () => {
    try {
      sessionStorage.setItem(CHAVE, '1')
    } catch {
      /* sem storage: aparece de novo ao recarregar */
    }
    d.current?.close()
  }
  return (
    <dialog ref={d} className="aviso" aria-labelledby="aviso-t" onCancel={fechar}>
      <h2 id="aviso-t">{tr('Projeto concluído', 'Project complete')}</h2>
      <p>
        {tr(
          'O Rodante está pronto para usar. Se você montou uma cadeira, conte como foi: os relatos ajudam a corrigir o projeto.',
          'Rodante is ready to use. If you built a wheelchair, tell us how it went: reports help fix the project.',
        )}
      </p>
      <div className="aviso-acoes">
        <a className="btn" href="https://github.com/AugustoBosa/rodante/issues/new" target="_blank" rel="noreferrer">
          {tr('Enviar relato', 'Send a report')}
        </a>
        <button type="button" className="btn btn-primario" autoFocus onClick={fechar}>
          {tr('Entendi', 'Got it')}
        </button>
      </div>
    </dialog>
  )
}
