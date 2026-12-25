import type { ComponentProps } from 'react'
import { Info, OctagonAlert, TriangleAlert } from 'lucide-react'
import type { Alerta as Modelo } from '../model/types'

const ICONE = { erro: OctagonAlert, aviso: TriangleAlert, info: Info }

export function Alerta({ nivel, children, ...props }: { nivel: Modelo['nivel'] } & ComponentProps<'p'>) {
  const Ico = ICONE[nivel]
  return (
    <p className="alerta" data-nivel={nivel} {...props}>
      <Ico className="ico" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
