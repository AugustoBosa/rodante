import { useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'

// Ajusta a nitidez do 3D ao que o aparelho aguenta: começa no máximo, mede cada quadro e desce um nível
// quando a animação fica lenta por um tempo. Vale para todos os palcos até recarregar a página.
export const NIVEIS = [2, 1.5, 1, 0.75] // pixels desenhados por pixel de tela, no máximo
const LENTO_S = 0.04 // menos de 25 quadros por segundo (30, comum em economia de bateria, não conta)
const PAUSA_S = 1 // acima disso a aba estava escondida ou o palco parado

/** Recebe a duração de cada quadro; true = lento por uns 30 quadros. Cada quadro bom desconta um lento. */
export function criarGuarda() {
  let lentos = 0
  return (s: number) => {
    if (s > PAUSA_S) return false
    lentos = Math.max(0, lentos + (s > LENTO_S ? 1 : -1))
    if (lentos < 30) return false
    lentos = 0
    return true
  }
}

let nivel = 0
const guarda = criarGuarda()
const ouvintes = new Set<() => void>()
const ouvir = (f: () => void) => {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

/** Faixa de `dpr` do <Canvas> para este aparelho. */
export function useNitidez(): [number, number] {
  const max = NIVEIS[useSyncExternalStore(ouvir, () => nivel)]
  return [Math.min(1, max), max]
}

/** Dentro do <Canvas>, só enquanto ele anima sem parar: com quadros sob demanda o intervalo não diz nada. */
export function MedirQuadros() {
  useFrame((_, dt) => {
    if (nivel === NIVEIS.length - 1 || !guarda(dt)) return
    nivel++
    ouvintes.forEach((f) => f())
  })
  return null
}
