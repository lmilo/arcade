import type { GameEvent } from '../engine/Game'

/** Captura los eventos que un juego emite al shell (score, state, gameover). */
export function recorder() {
  const events: GameEvent[] = []
  return { emit: (e: GameEvent) => events.push(e), events }
}

/** Acceso a miembros privados para probar reglas sin pasar por input ni render. */
export function internals<T>(game: unknown): T {
  return game as T
}
