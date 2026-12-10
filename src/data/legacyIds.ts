/**
 * Ids anteriores de juegos renombrados (nombres propios en lugar de marcas ajenas).
 * Sirven para redirigir URLs viejas y migrar el progreso guardado en localStorage.
 * Los récords en Supabase se migran con supabase/migrations/rename_game_ids.sql.
 */
export const LEGACY_IDS: Record<string, string> = {
  tetris: 'bloques',
  breakout: 'ladrillos',
  flappy: 'aleteo',
  invaders: 'invasores',
  pong: 'paletas',
  simon: 'secuencia',
  asteroids: 'meteoros',
  tron: 'estelas',
  connect4: 'cuatroenlinea',
  frogger: 'cruce',
  crossy3d: 'cruce3d',
}

export function resolveGameId(id: string): string {
  return LEGACY_IDS[id] ?? id
}
