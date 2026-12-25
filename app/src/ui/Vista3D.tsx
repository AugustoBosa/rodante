import { forwardRef, Suspense, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Bounds, Html, Line, OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Matrix4, Quaternion, Vector3, type Group } from 'three'
import type { ShapeMesh } from 'replicad'
import type { Design, Fixacao, Medidas, TipoCadeira, V3 } from '../model/types'
import { tr } from '../i18n'
import { COR, DepoisDoPrimeiroQuadro, gradiente, Tinta } from './tinta3d'
import { Cao3D, useCao } from './Cao3D'
import { movimentoReduzido } from './tela'
import { MedirQuadros, useNitidez } from './capacidade'
import { COR_ALMOFADA, COR_CINTA, COR_FUNDA, corPeca } from './coresPecas'
import { comprimentoClip } from '../model/design'
import { FITA_L } from '../model/defaults'
import { FIXACAO_PADRAO } from '../model/fixacao'
import type { EstadoPeca } from '../model/passos'

function useGeometria(mesh: ShapeMesh) {
  return useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(mesh.vertices), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(mesh.normals), 3))
    g.setIndex(mesh.triangles)
    return g
  }, [mesh])
}

function Junta({ mesh, pos, ex, ey, cor, r }: { mesh?: ShapeMesh; pos: V3; ex: V3; ey: V3; cor: string; r: number }) {
  const m = useMemo(() => {
    const x = new Vector3(...ex)
    const y = new Vector3(...ey)
    return new Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(...pos)
  }, [pos, ex, ey])
  // peça CAD ainda não gerada: um nó simples no lugar
  if (!mesh)
    return (
      <mesh position={pos}>
        <sphereGeometry args={[r, 16, 12]} />
        <Tinta cor={cor} />
      </mesh>
    )
  return <JuntaMalha mesh={mesh} m={m} cor={cor} />
}
function JuntaMalha({ mesh, m, cor }: { mesh: ShapeMesh; m: Matrix4; cor: string }) {
  const geo = useGeometria(mesh)
  return (
    <mesh geometry={geo} matrix={m} matrixAutoUpdate={false}>
      <Tinta cor={cor} />
    </mesh>
  )
}

function Tubo({ a, b, r, cor = COR.tubo }: { a: V3; b: V3; r: number; cor?: string }) {
  const { meio, quat, comp } = useMemo(() => {
    const va = new Vector3(...a)
    const dir = new Vector3(...b).sub(va)
    const comp = dir.length()
    return { comp, meio: va.add(dir.clone().multiplyScalar(0.5)), quat: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()) }
  }, [a, b])
  if (comp <= 0) return null
  return (
    <mesh position={meio} quaternion={quat}>
      <cylinderGeometry args={[r, r, comp, 20]} />
      <Tinta cor={cor} traco={1} />
    </mesh>
  )
}

function Roda({ pos, d, largura, giro, andar }: { pos: V3; d: number; largura: number; giro: number; andar: boolean }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (andar && g.current) g.current.rotation.y -= (dt * 260) / (d / 2) // ~26 cm/s
  })
  return (
    <group position={pos} rotation-x={giro}>
      <group ref={g}>
        <mesh>
          <cylinderGeometry args={[d / 2, d / 2, largura, 40]} />
          <Tinta cor={COR.cinza3} traco={1} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[d / 3.2, d / 3.2, largura + 2, 24]} />
          <Tinta cor={COR.papel} traco={1} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation-y={(i * Math.PI) / 3} position={[0, 0, 0]}>
            <boxGeometry args={[d / 1.7, largura + 3, 4]} />
            <meshBasicMaterial color={COR.tinta} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

const ENTRA_S = 1 // duração do encaixe de cada peça
const ESPERA_S = 0.4 // antes da primeira e entre uma e outra

/** Leva a peça de `de` até `ate`, uma ordem por vez. Recomeça quando `chave` muda (outro passo ou "ver de novo"). */
function Movel({ mov, chave, children }: { mov?: EstadoPeca; chave?: string; children: ReactNode }) {
  const g = useRef<Group>(null)
  const t = useRef(0)
  const invalidate = useThree((s) => s.invalidate)
  const pondo = (k: number) => mov && g.current?.position.set(...(mov.de.map((v, i) => v + (mov.ate[i] - v) * k) as V3))
  useLayoutEffect(() => {
    t.current = movimentoReduzido() ? Infinity : 0
    if (!mov) g.current?.position.set(0, 0, 0)
    pondo(t.current ? 1 : 0)
    invalidate()
  }, [chave, mov]) // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((_, dt) => {
    if (!mov || t.current === Infinity) return
    t.current += Math.min(dt, 0.05) // o primeiro quadro depois de uma pausa vem com dt enorme
    const k = Math.min(1, Math.max(0, (t.current - ESPERA_S - mov.ordem * (ENTRA_S + ESPERA_S)) / ENTRA_S))
    pondo(1 - (1 - k) ** 3)
    if (k >= 1) t.current = Infinity
    invalidate()
  })
  return <group ref={g}>{children}</group>
}

/** Parafuso-eixo, arruelas e porca de uma roda: entram na ordem da montagem, de dentro para fora (a roda é a ordem 2). */
function Ferragem({ roda, eixoD, chave }: { roda: Design['rodas'][number]; eixoD: number; chave: string }) {
  const s = Math.sign(roda.pos[1])
  const partes = useMemo(() => {
    const roda0 = roda.haste - roda.largura / 2
    const fora = roda0 + roda.largura
    const alt = eixoD * 0.8
    const comp = fora + roda.dentro + 2 * alt
    // [posição ao longo do parafuso, raio, altura, lados, de onde vem, ordem]
    return (
      [
        [-roda.dentro - 2 - alt / 2, eixoD * 0.95, alt, 6, -90, 0],
        [-roda.dentro - 2 + comp / 2, eixoD / 2, comp, 16, -90, 0],
        [-roda.dentro - 1, eixoD * 1.3, 2, 24, -45, 0],
        [roda0 - 1, eixoD * 1.3, 2, 24, 60, 1],
        [fora + 1, eixoD * 1.3, 2, 24, 90, 3],
        [fora + 2 + alt / 2, eixoD * 0.95, alt, 6, 140, 4],
      ] as const
    ).map(([y, r, h, lados, de, ordem]) => ({ y, r, h, lados, mov: { id: '', de: [0, s * de, 0] as V3, ate: [0, 0, 0] as V3, ordem, nova: true } }))
  }, [roda, eixoD, s])
  return (
    <group position={roda.base} rotation-x={roda.giro}>
      {partes.map(({ y, r, h, lados, mov }, i) => (
        <Movel key={i} mov={mov} chave={chave}>
          <mesh position={[0, s * y, 0]}>
            <cylinderGeometry args={[r, r, h, lados]} />
            <Tinta cor={COR.azul} traco={1} />
          </mesh>
        </Movel>
      ))}
    </group>
  )
}

function Cota({ de, ate, texto }: { de: V3; ate: V3; texto: string }) {
  const meio: V3 = [(de[0] + ate[0]) / 2, (de[1] + ate[1]) / 2, (de[2] + ate[2]) / 2]
  return (
    <group>
      <Line points={[de, ate]} color={COR.azul} lineWidth={1.5} dashed dashSize={8} gapSize={5} />
      <Html position={meio} center zIndexRange={[1, 0]}>
        <span className="cota-rotulo">{texto}</span>
      </Html>
    </group>
  )
}

const curvaDe = (pontos: V3[], fechada = false) => new CatmullRomCurve3(pontos.map((p) => new Vector3(...p)), fechada)

/** Fita de nylon passando pelos pontos (tubo fino, cor de tecido). `espuma`: trecho [de, até] da fita coberto pela almofada. */
function Cinta({ pontos, fechada = false, espuma }: { pontos: V3[]; fechada?: boolean; espuma?: readonly [number, number] }) {
  const curva = useMemo(() => curvaDe(pontos, fechada), [pontos, fechada])
  const forro = useMemo(() => espuma && curvaDe(Array.from({ length: 13 }, (_, i) => curva.getPointAt(espuma[0] + ((espuma[1] - espuma[0]) * i) / 12).toArray())), [curva, espuma])
  return (
    <>
      <mesh>
        <tubeGeometry args={[curva, 64, 5, 8, fechada]} />
        <Tinta cor={COR_CINTA} traco={1} />
      </mesh>
      {forro && (
        <mesh>
          <tubeGeometry args={[forro, 32, 10, 10, false]} />
          <Tinta cor={COR_ALMOFADA} traco={1} />
        </mesh>
      )}
    </>
  )
}

/** Pano entre a fita da frente e a de trás, com um furo por perna (centros em `furos`, raio em mm). */
function Funda({ frente, tras, furos, raio }: { frente: V3[]; tras: V3[]; furos: [number, number][]; raio: number }) {
  const g = useMemo(() => {
    const [NU, NV] = [60, 120]
    const [a, b] = [curvaDe(frente), curvaDe(tras)].map((c) => c.getSpacedPoints(NV))
    const pos: number[] = []
    for (let u = 0; u <= NU; u++) for (let v = 0; v <= NV; v++) pos.push(...a[v].clone().lerp(b[v], u / NU).toArray())
    const idx: number[] = []
    for (let u = 0; u < NU; u++)
      for (let v = 0; v < NV; v++) {
        const i = u * (NV + 1) + v
        if (furos.some(([x, y]) => Math.hypot(pos[i * 3] - x, pos[i * 3 + 1] - y) < raio)) continue
        idx.push(i, i + 1, i + NV + 1, i + 1, i + NV + 2, i + NV + 1)
      }
    const geo = new BufferGeometry()
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    // borda acolchoada de cada furo: segue o pano no ponto mais próximo da malha
    const z = (x: number, y: number) => {
      let [melhor, dist] = [0, Infinity]
      for (let i = 0; i < pos.length; i += 3) {
        const q = Math.hypot(pos[i] - x, pos[i + 1] - y)
        if (q < dist) [melhor, dist] = [pos[i + 2], q]
      }
      return melhor
    }
    const bordas = furos.map(([x, y]) =>
      Array.from({ length: 16 }, (_, i): V3 => {
        const [px, py] = [x + raio * Math.cos((i / 8) * Math.PI), y + raio * Math.sin((i / 8) * Math.PI)]
        return [px, py, z(px, py)]
      }),
    )
    return { geo, bordas }
  }, [frente, tras, furos, raio])
  return (
    <>
      <mesh geometry={g.geo}>
        <meshToonMaterial color={COR_FUNDA} gradientMap={gradiente} side={DoubleSide} />
      </mesh>
      {g.bordas.map((b, i) => (
        <Cinta key={i} pontos={b} fechada espuma={ESPUMA_FURO} />
      ))}
    </>
  )
}

const ESPUMA = [0.28, 0.72] as const // parte da fita que encosta no corpo
const ESPUMA_FURO = [0, 1] as const
const ESPUMA_PEITO = [0.62, 0.88] as const // parte de baixo do anel do peitoral

/**
 * Cão dentro do quadro: quadril sobre o eixo (traseira) ou ombro sobre o eixo dianteiro. As patas apoiadas
 * nas rodas não andam. Desenha o que segura o corpo (cintas, anéis de perna ou funda), a cinta de barriga,
 * os estribos e o arnês (peitoral ou de quadril) ligado às ponteiras.
 */
function CaoNoQuadro({ med, raca, d, tipo, andar, onCorpo, fixacao: f, soCintas = false }: { med: Medidas; raca?: string; d: Design; tipo: TipoCadeira; fixacao: Fixacao; andar: boolean; onCorpo: (b: Box3) => void; soCintas?: boolean }) {
  const cao = useCao(med, tipo, raca)
  const m = cao.marcos
  const ombro = tipo === 'traseira' ? d.xCao - m.quadril : d.xCao
  const H = d.cotas.alturaTrilho
  // caixa do corpo para a câmera enquadrar o cão inteiro
  useEffect(() => {
    onCorpo(new Box3(new Vector3(ombro + m.xNariz, -m.largura / 2, 0), new Vector3(ombro + m.xCauda, m.largura / 2, m.altura)))
  }, [ombro, m, onCorpo])
  const cintas = useMemo(() => {
    const yC = Math.abs(d.juntas.find((j) => j.spec.tipo === 'clipSela')?.pos[1] ?? d.cotas.larguraInterna / 2)
    // a cinta encosta por baixo do corpo: barriga no meio do tronco, prega da coxa atrás, axila na frente
    const fundo = (x: number) => (x > ombro + m.quadril * 0.8 ? m.virilha : x < ombro + m.quadril * 0.2 ? m.axila : m.barriga) - 6
    const meia = m.largura * 0.36
    const meioClip = comprimentoClip({ fitaL: FITA_L }) / 2
    const xs = [...new Set(d.juntas.filter((j) => j.spec.tipo === 'clipSela' && j.pos[1] < 0 && !j.id.endsWith('barriga')).map((j) => Math.round(j.pos[0] + meioClip)))]
    const sob = (x: number): V3[] => {
      const z = fundo(x)
      return [[x, -yC, H], [x, -meia, z + 18], [x, 0, z], [x, meia, z + 18], [x, yC, H]]
    }
    const xBarriga = d.juntas.find((j) => j.id === 'E-clip-barriga')?.pos[0]
    const barriga = xBarriga === undefined ? null : sob(xBarriga + meioClip)
    const yPerna = m.largura * 0.25
    const xQuadril = ombro + m.quadril
    // anel: do clip da frente ao de trás do mesmo lado, por dentro da coxa
    const zAnel = m.virilha - 6
    const [xa0, xa1] = [Math.min(...xs), Math.max(...xs)]
    const aneis: V3[][] = f.apoio === 'aneis' ? [-1, 1].map((s) => [[xa0, s * yC, H], [(xa0 + xQuadril) / 2, s * yPerna, zAnel + 6], [xQuadril, s * 16, zAnel], [(xa1 + xQuadril) / 2, s * yPerna, zAnel + 6], [xa1, s * yC, H]]) : []
    const conector: V3[] | null = aneis.length ? [[xQuadril, -16, zAnel], [xQuadril, 0, zAnel - 4], [xQuadril, 16, zAnel]] : null
    const sela: V3[][] = f.apoio === 'aneis' ? aneis : xs.map(sob)
    const funda = f.apoio === 'funda' ? { frente: sob(xa0), tras: sob(xa1), furos: [-1, 1].map((s): [number, number] => [xQuadril, s * yPerna]), raio: m.largura * 0.2 } : null
    // estribo: alça na perna, acima do jarrete, e cordão até a barra de trás
    const xPata = ombro + m.xPataT + m.quadril * 0.05 // a perna passa atrás dos dedos nesta altura
    const zJarrete = m.virilha * 0.58
    const [pernaX, pernaY] = [m.quadril * 0.13, m.largura * 0.22]
    const estribos = f.estribos
      ? [-1, 1].map((s) => ({
          alca: Array.from({ length: 12 }, (_, i): V3 => [xPata + pernaX * Math.cos((i / 6) * Math.PI), s * yPerna + pernaY * Math.sin((i / 6) * Math.PI), zJarrete]),
          cordao: [[xPata + pernaX, s * yPerna, zJarrete], [d.cotas.comprimentoTrilho, s * yPerna * 1.4, H]] as V3[],
        }))
      : []
    const comum = { sela, barriga, conector, funda, estribos }
    // arnês: anel no peito (ponteiras na frente) ou no quadril (ponteiras atrás), ligado às ponteiras
    const pont = d.juntas.filter((j) => j.spec.tipo === 'ponteira')
    if (!pont.length) return { ...comum, anel: null, ligas: [] as V3[][] }
    const naFrente = pont[0].pos[0] < ombro + m.quadril / 2
    const xa = naFrente ? ombro + m.quadril * 0.1 : ombro + m.quadril * 0.95
    const base = naFrente ? m.axila : m.virilha
    const cz = (base + m.costas) / 2
    const rz = (m.costas - base) / 2 + 10
    const ry = m.largura / 2 + 10
    const anel: V3[] = Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2
      return [xa, ry * Math.cos(a), cz + rz * Math.sin(a)]
    })
    const ligas: V3[][] = pont.map((j) => [j.pos, [xa, Math.sign(j.pos[1]) * ry, cz - rz * 0.3]])
    return { ...comum, anel, ligas }
  }, [d, m, ombro, H, f.apoio, f.estribos])
  return (
    <>
      {!soCintas && (
        <group position={[ombro, 0, 0]}>
          <Cao3D cao={cao} anim={andar ? 'Walk' : 'Idle'} parado={tipo} />
        </group>
      )}
      {cintas.sela.map((p, i) => (
        <Cinta key={`s${i}`} pontos={p} espuma={cintas.funda ? undefined : ESPUMA} />
      ))}
      {cintas.barriga && <Cinta pontos={cintas.barriga} espuma={ESPUMA} />}
      {cintas.conector && <Cinta pontos={cintas.conector} />}
      {cintas.funda && <Funda {...cintas.funda} />}
      {!soCintas && cintas.estribos.map((e, i) => (
        <group key={`e${i}`}>
          <Cinta pontos={e.alca} fechada />
          <Cinta pontos={e.cordao} />
        </group>
      ))}
      {!soCintas && cintas.anel && <Cinta pontos={cintas.anel} fechada espuma={tipo === 'traseira' ? ESPUMA_PEITO : undefined} />}
      {!soCintas && cintas.ligas.map((p, i) => (
        <Cinta key={`l${i}`} pontos={p} />
      ))}
    </>
  )
}

export type Vista = 'iso' | 'tras' | 'lado' | 'frente' | 'topo'
export interface Vista3DHandle {
  olhar: (v: Vista) => void
}

/** Passo do guia de montagem: que peças aparecem e como se movem. */
export interface GuiaVista {
  chave: string // muda a cada passo ou repetição
  estado: Map<string, EstadoPeca>
  ferragem: boolean
  soCintas: boolean // cintas sem o cão
}

interface Props {
  design: Design
  meshes: Record<string, ShapeMesh>
  tuboD: number
  eixoD?: number
  tipo: TipoCadeira
  cotas?: boolean
  explodir?: number // 0 = montado, 1 = explodido
  raca?: string
  cao?: Medidas | null
  destaque?: string | null
  andar?: boolean
  controles?: boolean
  girar?: boolean
  ativo?: boolean
  folga?: number // margem do enquadramento (1 = justo, <1 sangra)
  inicial?: Vista
  guia?: GuiaVista
  fixacao?: Fixacao
}

const DIRS: Record<Vista, V3> = { iso: [-0.9, -1.1, 0.75], tras: [0.55, -1, 0.32], lado: [0, -1, 0.0001], frente: [-1, 0, 0.0001], topo: [0.0001, -0.01, 1] }

/** Enquadra a caixa na tela: projeta os 8 cantos nos eixos da câmera e ajusta zoom e centro. */
function Camera({ caixa, folga, inicial, ctl, onOlhar }: { caixa: Box3; folga: number; inicial: Vista; ctl: React.RefObject<OrbitControlsImpl | null>; onOlhar: (f: (v: Vista) => void) => void }) {
  const { camera, size, invalidate } = useThree()
  const olhar = (v: Vista) => {
    const centro = caixa.getCenter(new Vector3())
    const raio = caixa.getSize(new Vector3()).length()
    camera.position.copy(centro.clone().add(new Vector3(...DIRS[v]).normalize().multiplyScalar(raio * 4)))
    camera.lookAt(centro)
    camera.updateMatrixWorld()
    const dir = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion)
    const cima = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
    const [a, b] = [caixa.min, caixa.max]
    const cantos = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new Vector3(i & 1 ? b.x : a.x, i & 2 ? b.y : a.y, i & 4 ? b.z : a.z))
    const faixa = (eixo: Vector3) => {
      const ds = cantos.map((c) => c.dot(eixo))
      return Math.max(...ds) - Math.min(...ds)
    }
    camera.zoom = Math.min(size.width / faixa(dir), size.height / faixa(cima)) / folga
    camera.updateProjectionMatrix()
    ctl.current?.target.copy(centro)
    ctl.current?.update()
    invalidate()
  }
  onOlhar(olhar)
  const chave = [caixa.min.toArray(), caixa.max.toArray()].flat().map((n) => Math.round(n / 20)).join()
  useEffect(() => olhar(inicial), [chave, size.width, size.height]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

export const Vista3D = forwardRef<Vista3DHandle, Props>(function Vista3D(
  { design: d, meshes, tuboD, eixoD = 8, tipo, cotas = false, explodir = 0, cao, raca, destaque, andar = false, controles = true, girar = false, ativo = true, folga = 1.15, inicial = 'iso', guia, fixacao = FIXACAO_PADRAO },
  ref,
) {
  const ctl = useRef<OrbitControlsImpl>(null)
  const olharRef = useRef<(v: Vista) => void>(() => {})
  useImperativeHandle(ref, () => ({ olhar: (v) => olharRef.current(v) }))
  const c = d.cotas
  const centro = useMemo(() => new Vector3(c.comprimentoTrilho / 2, 0, c.alturaTrilho / 2), [c.comprimentoTrilho, c.alturaTrilho])
  const [corpo, setCorpo] = useState<Box3 | null>(null) // medido no modelo do cão quando ele carrega
  // caixa do que aparece: quadro + rodas e, com o cão, o corpo dele
  const caixa = useMemo(() => {
    if (guia) {
      // no guia: enquadra só o que já entrou, com o caminho das peças que se movem
      const b = new Box3()
      const inclui = (id: string, ...pts: V3[]) => {
        const mov = guia.estado.get(id)
        if (mov) for (const q of pts) for (const o of [mov.de, mov.ate]) b.expandByPoint(new Vector3(...q).add(new Vector3(...o)))
      }
      for (const t of d.tubos) inclui(t.id, t.a, t.b)
      for (const j of d.juntas) inclui(j.id, j.pos)
      for (const r of d.rodas) inclui(r.id, [r.pos[0] - r.d / 2, r.pos[1], 0], [r.pos[0] + r.d / 2, r.pos[1], r.d])
      if (cao && corpo && !guia.soCintas) b.union(corpo)
      return b.expandByScalar(tuboD * 2)
    }
    const b = new Box3(new Vector3(0, -c.larguraTotal / 2, 0), new Vector3(c.comprimentoTrilho, c.larguraTotal / 2, c.alturaTrilho + tuboD))
    for (const r of d.rodas) b.expandByPoint(new Vector3(r.pos[0] - r.d / 2, 0, 0)).expandByPoint(new Vector3(r.pos[0] + r.d / 2, 0, r.d))
    if (cao && corpo) b.union(corpo)
    // vista explodida: as peças se afastam do centro (ver posições das juntas abaixo)
    if (explodir > 0) {
      const meio = b.getCenter(new Vector3())
      const k = new Vector3(1 + 0.3 * explodir, 1 + 0.6 * explodir, 1 + 0.4 * explodir)
      b.min.sub(meio).multiply(k).add(meio)
      b.max.sub(meio).multiply(k).add(meio)
    }
    return b
  }, [d, c, cao, corpo, tuboD, explodir, guia])
  const anima = ativo && !movimentoReduzido() && (andar || (!!cao && !guia?.soCintas) || girar)

  const yC = Math.abs(d.juntas.find((j) => j.spec.tipo === 'cotovelo' || j.spec.tipo === 'ponteira')?.pos[1] ?? 0)
  const yCota = -(c.larguraTotal / 2 + 40)
  const e = explodir
  const nitidez = useNitidez()

  return (
    <Canvas
      className="cena"
      orthographic
      frameloop={!ativo ? 'never' : anima ? 'always' : 'demand'}
      dpr={nitidez}
      gl={{ preserveDrawingBuffer: true, antialias: true }}
      camera={{ position: [-3000, -3000, 3000], up: [0, 0, 1], zoom: 0.5, near: 1, far: 40000 }}
      aria-label={tr('Modelo 3D do quadro. Arraste para girar, role para aproximar.', 'Frame 3D model. Drag to rotate, scroll to zoom.')}
    >
      <hemisphereLight args={['#ffffff', '#9a958a', 1.3]} />
      <directionalLight position={[-600, -1200, 2000]} intensity={1.7} />
      {d.tubos.map((t) => {
        const mov = guia?.estado.get(t.id)
        if (guia && !mov) return null
        return (
          <Movel key={t.id} mov={mov} chave={guia?.chave}>
            <Tubo a={t.a} b={t.b} r={tuboD / 2} cor={mov?.nova ? COR.azul : undefined} />
          </Movel>
        )
      })}
      {d.juntas.map((j) => {
        const mov = guia?.estado.get(j.id)
        if (guia && !mov) return null
        const chave = JSON.stringify(j.spec)
        // vista explodida: conexões se afastam do centro do quadro, tubos ficam no lugar
        const pos: V3 = [j.pos[0] + (j.pos[0] - centro.x) * 0.3 * e, j.pos[1] * (1 + 0.6 * e), j.pos[2] + (j.pos[2] - c.alturaTrilho / 2) * 0.4 * e]
        return (
          <Movel key={j.id} mov={mov} chave={guia?.chave}>
            <Junta mesh={meshes[chave]} pos={pos} ex={j.ex} ey={j.ey} r={tuboD * 0.9} cor={mov?.nova || destaque === chave ? COR.azul : corPeca(j.spec)} />
          </Movel>
        )
      })}
      {d.rodas.map((r) => {
        const mov = guia?.estado.get(r.id)
        if (guia && !mov) return null
        return (
          <Movel key={r.id} mov={mov} chave={guia?.chave}>
            <Roda pos={[r.pos[0], r.pos[1] * (1 + 0.6 * e), r.pos[2]]} d={r.d} largura={r.largura} giro={r.giro} andar={anima && andar} />
          </Movel>
        )
      })}
      {guia?.ferragem && d.rodas.filter((r) => guia.estado.has(r.id)).map((r) => <Ferragem key={r.id} roda={r} eixoD={eixoD} chave={guia.chave} />)}
      {cao && (
        <Suspense fallback={null}>
          <CaoNoQuadro fixacao={fixacao} med={cao} raca={raca} d={d} tipo={tipo} andar={anima && andar} onCorpo={setCorpo} soCintas={guia?.soCintas} />
        </Suspense>
      )}
      {cotas && (
        <DepoisDoPrimeiroQuadro>
          <Cota de={[0, yCota, -10]} ate={[c.comprimentoTrilho, yCota, -10]} texto={`${tr('comprimento', 'length')} ${c.comprimentoTrilho} mm`} />
          <Cota de={[c.comprimentoTrilho + 50, -yC, c.alturaTrilho]} ate={[c.comprimentoTrilho + 50, yC, c.alturaTrilho]} texto={`${tr('entre trilhos', 'between rails')} ${Math.round(2 * yC)} mm`} />
          <Cota de={[-50, yCota, 0]} ate={[-50, yCota, c.alturaTrilho]} texto={`${tr('altura', 'height')} ${c.alturaTrilho} mm`} />
          <Cota de={[c.comprimentoTrilho / 2, -c.larguraTotal / 2, 0]} ate={[c.comprimentoTrilho / 2, c.larguraTotal / 2, 0]} texto={`${tr('largura total', 'overall width')} ${c.larguraTotal} mm`} />
        </DepoisDoPrimeiroQuadro>
      )}
      <OrbitControls ref={ctl} makeDefault enabled={controles} enableZoom={controles} autoRotate={girar && !movimentoReduzido()} autoRotateSpeed={0.6} target={centro} />
      <Camera caixa={caixa} folga={folga} inicial={inicial} ctl={ctl} onOlhar={(f) => (olharRef.current = f)} />
      <Acordar ativo={ativo} />
      {anima && <MedirQuadros />}
    </Canvas>
  )
})

/** Volta a desenhar ao reaparecer na tela (o frameloop 'never' → 'demand' sozinho não pede quadro). */
function Acordar({ ativo }: { ativo: boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (ativo) invalidate()
  }, [ativo, invalidate])
  return null
}

/** Miniatura de uma peça: enquadrada sozinha, girando devagar quando visível. */
export function MiniPeca({ mesh, rotulo, cor, ativo = true }: { mesh: ShapeMesh; rotulo: string; cor?: string; ativo?: boolean }) {
  const geo = useGeometria(mesh)
  const nitidez = useNitidez()
  return (
    <Canvas className="cena" frameloop={ativo && !movimentoReduzido() ? 'always' : 'demand'} dpr={nitidez} camera={{ position: [60, -80, 60], up: [0, 0, 1], fov: 30 }} aria-label={rotulo} gl={{ preserveDrawingBuffer: true }}>
      <hemisphereLight args={['#ffffff', '#9a958a', 1.3]} />
      <directionalLight position={[50, -100, 150]} intensity={1.6} />
      <Bounds fit clip observe margin={1.9}>
        <Giro>
          <mesh geometry={geo}>
            <Tinta cor={cor} traco={1} />
          </mesh>
        </Giro>
      </Bounds>
    </Canvas>
  )
}
function Giro({ children }: { children: ReactNode }) {
  const g = useRef<Group>(null)
  useFrame((_, dt) => {
    if (g.current) g.current.rotation.z += dt * 0.5
  })
  return <group ref={g}>{children}</group>
}
