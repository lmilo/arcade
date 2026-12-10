import { describe, expect, it } from 'vitest'
import { LightsOut } from './LightsOut'
import { internals, recorder } from '../../test/helpers'

interface Priv {
  n: number
  grid: boolean[]
  score: number
  level: number
  toggle(i: number): void
  solved(): void
  gameOver(): void
}

function nuevo(size: 'small' | 'normal' | 'large' = 'small') {
  const rec = recorder()
  return { rec, p: internals<Priv>(new LightsOut(rec.emit, size)) }
}

describe('Apaga Luces', () => {
  it('alternar una casilla central cambia ella y sus 4 vecinas', () => {
    const { p } = nuevo()
    p.grid = Array(p.n * p.n).fill(false)
    const c = p.n + 1
    p.toggle(c)
    expect(p.grid.filter(Boolean)).toHaveLength(5)
    expect(p.grid[c]).toBe(true)
  })

  it('en una esquina cambia solo 3 casillas', () => {
    const { p } = nuevo()
    p.grid = Array(p.n * p.n).fill(false)
    p.toggle(0)
    expect(p.grid.filter(Boolean)).toHaveLength(3)
  })

  it('alternar dos veces la misma casilla restaura el tablero', () => {
    const { p } = nuevo()
    p.grid = Array(p.n * p.n).fill(false)
    p.toggle(3)
    p.toggle(3)
    expect(p.grid.every((v) => !v)).toBe(true)
  })

  it('resolver un tablero sube puntaje y nivel y emite el score', () => {
    const { p, rec } = nuevo()
    p.solved()
    expect(p.score).toBe(1)
    expect(p.level).toBe(2)
    expect(rec.events).toContainEqual({ type: 'score', value: 1 })
  })

  it('game over emite gameover con el puntaje', () => {
    const { p, rec } = nuevo()
    p.score = 4
    p.gameOver()
    expect(rec.events).toContainEqual({ type: 'gameover', score: 4 })
  })
})
