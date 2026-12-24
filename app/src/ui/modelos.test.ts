// @ts-expect-error o app não usa os tipos do Node; só este teste lê arquivo
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { RACAS } from '../data/racas'
import { COM_MODELO } from './Cao3D'

interface Gltf {
  nodes: { name: string }[]
  skins: { joints: number[] }[]
  materials: { name: string }[]
  animations: { name: string }[]
}
const ler = (nome: string) => {
  const b: Uint8Array & { readUInt32LE(i: number): number } = readFileSync(`public/modelos/${nome}.glb`)
  return { kb: b.length / 1024, j: JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + b.readUInt32LE(12)))) as Gltf }
}
const juntas = (j: Gltf) => j.skins[0].joints.map((i) => j.nodes[i].name)
const shiba = ler('shiba').j

test.each(COM_MODELO)('%s: raça existe, tem os ossos do Shiba, as 3 animações e até 250 KB', (nome) => {
  const { kb, j } = ler(nome)
  expect(RACAS.some((r) => r.id === nome)).toBe(true)
  expect(juntas(j)).toEqual(juntas(shiba))
  expect(j.nodes.map((n) => n.name)).toEqual(expect.arrayContaining(['FrontLowerLeg.L_end', 'BackLowerLeg.L_end'])) // medir() usa
  expect(j.animations.map((a) => a.name).sort()).toEqual(['Idle', 'Idle_2', 'Walk'])
  expect(j.materials.map((m) => m.name)).toEqual(['Main', 'Black']) // useCao() troca o material pelo nome
  expect(kb).toBeLessThan(250)
})
