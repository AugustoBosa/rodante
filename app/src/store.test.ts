import { afterEach, expect, test, vi } from 'vitest'
import { deLink, excluir, importar, listar, obter, paraLink, receber, salvar, validarProjeto } from './store'
import { AJUSTES_PADRAO, MATERIAIS_PADRAO } from './model/defaults'
import type { Projeto } from './model/types'

const p: Projeto = {
  versao: 1,
  id: 'abc123',
  criadoEm: '2026-11-20T00:00:00.000Z',
  atualizadoEm: '2026-11-20T00:00:00.000Z',
  cao: { nome: 'Pipoca', raca: 'dachshund', pesoKg: 8 },
  tipo: 'traseira',
  metodoMedida: 'deitado-de-lado',
  medidas: { alturaPernaCm: 18, alturaPernaDianteiraCm: 0, comprimentoCm: 35, larguraCm: 16, alturaCostasCm: 22 },
  materiais: MATERIAIS_PADRAO,
  ajustes: AJUSTES_PADRAO,
  avisoVet: true,
}

afterEach(() => {
  for (const x of listar()) excluir(x.id)
  vi.unstubAllGlobals()
})

test('link ida e volta recria o mesmo projeto', () => {
  const link = paraLink(p)
  expect(link).toMatch(/^[\w-]+$/)
  expect(deLink(link)).toEqual(p)
})

test('entrada de fora inválida é recusada', () => {
  expect(deLink('lixo!!')).toBeNull()
  expect(validarProjeto({ versao: 2 })).toBeNull()
  expect(validarProjeto({ ...p, medidas: { ...p.medidas, larguraCm: '16' } })).toBeNull()
  expect(validarProjeto({ ...p, id: '<script>' })!.id).toBe('script')
})

test('sem armazenamento, o projeto segue aberto na memória', () => {
  const falha = () => {
    throw new Error('bloqueado')
  }
  vi.stubGlobal('localStorage', { getItem: falha, setItem: falha, removeItem: falha })
  expect(salvar(p)).toBe(false)
  expect(obter(p.id)?.cao.nome).toBe('Pipoca')
  excluir(p.id)
  expect(obter(p.id)).toBeUndefined()
})

test('importar: ids repetidos no arquivo viram projetos separados, na ordem e com a data de origem', () => {
  expect(importar([p, { ...p, cao: { ...p.cao, nome: 'Bidu' } }])).toBe(2)
  expect(listar().map((x) => x.cao.nome)).toEqual(['Pipoca', 'Bidu'])
  expect(new Set(listar().map((x) => x.id)).size).toBe(2)
  expect(listar()[0].atualizadoEm).toBe(p.atualizadoEm)
})

test('link: conteúdo igual reabre o mesmo projeto; conteúdo novo entra como cópia', () => {
  expect(receber(p)).toBe(p.id)
  expect(receber({ ...p, atualizadoEm: '' })).toBe(p.id)
  const novo = { ...p, medidas: { ...p.medidas, alturaPernaCm: 20 } }
  const id = receber(novo)
  expect(id).not.toBe(p.id)
  expect(obter(id)!.medidas.alturaPernaCm).toBe(20)
  expect(obter(p.id)!.medidas.alturaPernaCm).toBe(18)
  expect(receber(novo)).toBe(id)
})
