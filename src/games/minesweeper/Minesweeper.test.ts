import { describe, expect, it } from 'vitest'
import { Minesweeper } from './Minesweeper'
import { internals, recorder } from '../../test/helpers'

interface Cell {
  mine: boolean
  revealed: boolean
  adj: number
}
interface Priv {
  cells: Cell[]
  n: number
  mines: number
  placeMines(safe: number): void
  flood(start: number): void
  neighbors(i: number): number[]
}

function nuevo() {
  const rec = recorder()
  const g = new Minesweeper(rec.emit, 'small')
  return internals<Priv>(g)
}

describe('Buscaminas', () => {
  it('coloca exactamente las minas pedidas y deja segura la primera casilla y su entorno', () => {
    const p = nuevo()
    const safe = Math.floor((p.n * p.n) / 2)
    p.placeMines(safe)
    expect(p.cells.filter((c) => c.mine)).toHaveLength(p.mines)
    for (const i of [safe, ...p.neighbors(safe)]) expect(p.cells[i].mine).toBe(false)
  })

  it('adj cuenta las minas vecinas', () => {
    const p = nuevo()
    p.placeMines(0)
    p.cells.forEach((c, i) => expect(c.adj).toBe(p.neighbors(i).filter((n) => p.cells[n].mine).length))
  })

  it('las esquinas tienen 3 vecinos y el centro 8', () => {
    const p = nuevo()
    expect(p.neighbors(0)).toHaveLength(3)
    expect(p.neighbors(p.n + 1)).toHaveLength(8)
  })

  it('flood nunca revela una mina', () => {
    const p = nuevo()
    p.placeMines(0)
    p.flood(0)
    expect(p.cells.some((c) => c.revealed && c.mine)).toBe(false)
    expect(p.cells[0].revealed).toBe(true)
  })
})
