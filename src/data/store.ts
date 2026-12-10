import type { GameStats, Persisted, Profile } from './model'
import { defaultPersisted, emptyStats, STORE_VERSION } from './model'
import { evaluateUnlocked, getAchievement } from './achievements'
import type { Achievement } from './achievements'
import { LEGACY_IDS } from './legacyIds'

const KEY = 'arcade.save.v1'

export interface RecordResult {
  isBest: boolean
  best: number
  unlocked: Achievement[]
}

/**
 * Almacén local de perfil y progresión, persistido en localStorage. Es síncrono a
 * propósito (lee de una copia en memoria) para un consumo cómodo desde React. La Fase 3
 * añadirá un cliente de leaderboard aparte; este puerto se mantiene como fuente local.
 */
class LocalStore {
  private data: Persisted

  constructor() {
    this.data = load()
  }

  getProfile(): Profile {
    return { ...this.data.profile }
  }

  updateProfile(patch: Partial<Profile>) {
    this.data.profile = { ...this.data.profile, ...patch }
    this.save()
  }

  getStats(gameId: string): GameStats {
    return this.data.stats[gameId] ?? emptyStats()
  }

  getBest(gameId: string): number {
    return this.data.stats[gameId]?.best ?? 0
  }

  getUnlocked(): string[] {
    return this.data.achievements
  }

  getDeviceId(): string {
    if (!this.data.deviceId) {
      this.data.deviceId = crypto.randomUUID()
      this.save()
    }
    return this.data.deviceId
  }

  recordScore(gameId: string, score: number): RecordResult {
    const prev = this.data.stats[gameId] ?? emptyStats()
    const isBest = score > prev.best
    const next: GameStats = {
      best: Math.max(prev.best, score),
      plays: prev.plays + 1,
      totalScore: prev.totalScore + score,
      recent: [{ score, at: Date.now() }, ...prev.recent].slice(0, 8),
    }
    this.data.stats[gameId] = next

    const before = new Set(this.data.achievements)
    const all = evaluateUnlocked(this.data)
    this.data.achievements = all
    const unlocked = all
      .filter((id) => !before.has(id))
      .map((id) => getAchievement(id))
      .filter((a): a is Achievement => a !== undefined)

    this.save()
    return { isBest, best: next.best, unlocked }
  }

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data))
    } catch {
      /* almacenamiento no disponible: la sesión sigue funcionando en memoria */
    }
  }
}

function load(): Persisted {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Persisted
      if (parsed.version === STORE_VERSION) return migrateLegacyIds(parsed)
    }
  } catch {
    /* corrupto o no disponible: arrancamos limpio */
  }
  return defaultPersisted()
}

export const store = new LocalStore()

/** Pasa estadísticas y logros guardados con ids viejos (juegos renombrados) a los nuevos. */
function migrateLegacyIds(data: Persisted): Persisted {
  for (const [old, next] of Object.entries(LEGACY_IDS)) {
    const prev = data.stats[old]
    if (!prev) continue
    const cur = data.stats[next]
    data.stats[next] = !cur
      ? prev
      : {
          best: Math.max(cur.best, prev.best),
          plays: cur.plays + prev.plays,
          totalScore: cur.totalScore + prev.totalScore,
          recent: [...cur.recent, ...prev.recent].sort((a, b) => b.at - a.at).slice(0, 8),
        }
    delete data.stats[old]
  }
  data.achievements = [
    ...new Set(
      data.achievements.map((a) => {
        const old = Object.keys(LEGACY_IDS).find((o) => a.startsWith(`${o}-t`))
        return old ? `${LEGACY_IDS[old]}${a.slice(old.length)}` : a
      }),
    ),
  ]
  return data
}
