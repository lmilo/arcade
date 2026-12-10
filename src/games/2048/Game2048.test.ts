import { describe, expect, it } from 'vitest'
import { lineMove } from './Game2048'

describe('2048: lineMove', () => {
  it('compacta hacia el índice 0', () => {
    expect(lineMove([0, 2, 0, 4]).result).toEqual([2, 4, 0, 0])
  })

  it('fusiona un par igual una sola vez', () => {
    expect(lineMove([2, 2, 2, 2]).result).toEqual([4, 4, 0, 0])
    expect(lineMove([2, 2, 4, 0]).result).toEqual([4, 4, 0, 0])
  })

  it('no fusiona valores distintos', () => {
    expect(lineMove([2, 4, 8, 16]).result).toEqual([2, 4, 8, 16])
  })

  it('marca la segunda ficha de cada fusión', () => {
    const { moves } = lineMove([4, 4, 0, 0])
    expect(moves.filter((m) => m.merge)).toHaveLength(1)
  })
})
