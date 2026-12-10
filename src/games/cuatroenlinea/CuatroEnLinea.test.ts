import { describe, expect, it } from 'vitest'
import { CuatroEnLinea } from './CuatroEnLinea'
import { internals, recorder } from '../../test/helpers'

type Mark = 'R' | 'Y' | null
interface Priv {
  board: Mark[]
  score: number
  wins(m: Mark): boolean
  endIfDone(): boolean
  afterRound(): void
}

const COLS = 7
const ROWS = 6

function nuevo() {
  const rec = recorder()
  return { rec, p: internals<Priv>(new CuatroEnLinea(rec.emit, 'normal')) }
}
const put = (p: Priv, cells: [number, number][], m: Mark) => cells.forEach(([r, c]) => (p.board[r * COLS + c] = m))

describe('Cuatro en Línea', () => {
  it('tablero vacío: nadie gana', () => {
    const { p } = nuevo()
    expect(p.board).toHaveLength(COLS * ROWS)
    expect(p.wins('R')).toBe(false)
  })

  it('detecta horizontal, vertical y ambas diagonales', () => {
    const casos: [number, number][][] = [
      [[5, 0], [5, 1], [5, 2], [5, 3]],
      [[2, 4], [3, 4], [4, 4], [5, 4]],
      [[5, 0], [4, 1], [3, 2], [2, 3]],
      [[2, 3], [3, 4], [4, 5], [5, 6]],
    ]
    for (const c of casos) {
      const { p } = nuevo()
      put(p, c, 'R')
      expect(p.wins('R')).toBe(true)
      expect(p.wins('Y')).toBe(false)
    }
  })

  it('tres en línea no es victoria', () => {
    const { p } = nuevo()
    put(p, [[5, 0], [5, 1], [5, 2]], 'R')
    expect(p.wins('R')).toBe(false)
  })

  it('ganar suma 1 y perder emite gameover', () => {
    const a = nuevo()
    put(a.p, [[5, 0], [5, 1], [5, 2], [5, 3]], 'R')
    a.p.endIfDone()
    expect(a.p.score).toBe(1)

    const b = nuevo()
    b.p.score = 2
    put(b.p, [[5, 0], [5, 1], [5, 2], [5, 3]], 'Y')
    b.p.endIfDone()
    b.p.afterRound()
    expect(b.rec.events).toContainEqual({ type: 'gameover', score: 2 })
  })
})
