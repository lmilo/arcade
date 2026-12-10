import { describe, expect, it } from 'vitest'
import { TicTacToe } from './TicTacToe'
import { internals, recorder } from '../../test/helpers'

type Mark = 'X' | 'O' | null
interface Priv {
  board: Mark[]
  score: number
  result: string | null
  winner(): Mark
  endIfDone(): boolean
  afterRound(): void
}

function nuevo() {
  const rec = recorder()
  const g = new TicTacToe(rec.emit, 'normal')
  return { rec, p: internals<Priv>(g) }
}

describe('Tic-Tac-Toe', () => {
  it('detecta las 8 líneas ganadoras', () => {
    const lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
    for (const l of lines) {
      const { p } = nuevo()
      l.forEach((i) => (p.board[i] = 'X'))
      expect(p.winner()).toBe('X')
    }
  })

  it('una victoria suma un punto y emite el score', () => {
    const { p, rec } = nuevo()
    ;[0, 1, 2].forEach((i) => (p.board[i] = 'X'))
    expect(p.endIfDone()).toBe(true)
    expect(p.score).toBe(1)
    expect(rec.events).toContainEqual({ type: 'score', value: 1 })
  })

  it('el empate no suma ni termina la partida', () => {
    const { p, rec } = nuevo()
    p.board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X']
    expect(p.endIfDone()).toBe(true)
    expect(p.result).toBe('draw')
    p.afterRound()
    expect(rec.events.some((e) => e.type === 'gameover')).toBe(false)
  })

  it('perder una ronda emite gameover con la racha acumulada', () => {
    const { p, rec } = nuevo()
    p.score = 3
    ;[0, 4, 8].forEach((i) => (p.board[i] = 'O'))
    p.endIfDone()
    p.afterRound()
    expect(rec.events).toContainEqual({ type: 'gameover', score: 3 })
  })
})
