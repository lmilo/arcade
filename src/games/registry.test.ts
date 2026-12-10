import { describe, expect, it } from 'vitest'
import { GAMES, getGame } from './registry'
import { LEGACY_IDS, resolveGameId } from '../data/legacyIds'
import { ACHIEVEMENTS } from '../data/achievements'

describe('registro de juegos', () => {
  it('tiene ids únicos y en formato slug', () => {
    const ids = GAMES.map((g) => g.meta.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+$/)
  })

  it('cada juego trae nombre, controles y las 4 secciones de ayuda', () => {
    for (const { meta } of GAMES) {
      expect(meta.name.length).toBeGreaterThan(0)
      expect(meta.controls.length).toBeGreaterThan(0)
      for (const k of ['rules', 'howTo', 'win', 'lose'] as const) expect(meta.help[k].length).toBeGreaterThan(10)
    }
  })

  it('los juegos 3D se cargan de forma diferida y los 2D se crean directo', () => {
    for (const g of GAMES) {
      if (g.render === '3d') expect(typeof g.load).toBe('function')
      else expect(typeof g.create).toBe('function')
    }
  })

  it('getGame devuelve la entrada o undefined', () => {
    expect(getGame('snake')?.meta.name).toBe('Snake')
    expect(getGame('no-existe')).toBeUndefined()
  })

  it('no usa nombres de marcas ajenas en títulos ni slugs', () => {
    const marcas = /tetris|frogger|flappy|asteroids|invaders|crossy|pong|breakout|simon|battlezone|star ?fox|tron\b|connect ?4/i
    for (const { meta } of GAMES) {
      expect(`${meta.id} ${meta.name} ${meta.tagline}`).not.toMatch(marcas)
    }
  })
})

describe('ids heredados', () => {
  it('todo id viejo apunta a un juego existente', () => {
    for (const nuevo of Object.values(LEGACY_IDS)) expect(getGame(nuevo)).toBeDefined()
  })

  it('resolveGameId traduce los viejos y respeta los vigentes', () => {
    expect(resolveGameId('tetris')).toBe('bloques')
    expect(resolveGameId('snake')).toBe('snake')
  })

  it('los logros por juego usan ids que existen en el registro', () => {
    const porJuego = ACHIEVEMENTS.filter((a) => /-t[123]$/.test(a.id)).map((a) => a.id.replace(/-t[123]$/, ''))
    for (const id of new Set(porJuego)) expect(getGame(id), `logro de juego inexistente: ${id}`).toBeDefined()
  })
})
