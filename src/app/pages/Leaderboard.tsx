import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { LEGACY_IDS } from '../../data/legacyIds'
import { getGame } from '../../games/registry'
import { fetchLeaderboard } from '../../data/leaderboard'
import type { Leaderboard as LeaderboardData } from '../../data/leaderboard'
import { isOnline } from '../../data/supabase'
import { useSession } from '../useSession'
import { Avatar, Icon } from '../components/Icon'

const RANK_CLASS = ['r1', 'r2', 'r3']

export function Leaderboard() {
  const { id } = useParams()
  const entry = id ? getGame(id) : undefined
  const { session } = useSession()
  // El resultado guarda el id que lo originó: si cambia el juego, el estado derivado vuelve
  // a 'loading' sin llamar setState de forma síncrona dentro del efecto.
  const [result, setResult] = useState<{ id: string; data: LeaderboardData | null } | null>(null)

  useEffect(() => {
    if (!id) return
    let alive = true
    fetchLeaderboard(id).then((d) => {
      if (alive) setResult({ id, data: d })
    })
    return () => {
      alive = false
    }
  }, [id])

  const current = result && result.id === id ? result : null
  const data = current?.data ?? null
  const status: 'loading' | 'ok' | 'error' = !current ? 'loading' : current.data ? 'ok' : 'error'

  const youInTop = data?.entries.some((e) => e.isYou) ?? false

  if (id && LEGACY_IDS[id]) return <Navigate to={`/leaderboard/${LEGACY_IDS[id]}`} replace />

  return (
    <div className="leaderboard">
      <nav className="play-nav">
        <Link to="/" className="back">
          ← Arcade
        </Link>
        <span className="play-title">
          <Icon name="trophy" size={18} /> Ranking{entry ? ` · ${entry.meta.name}` : ''}
        </span>
        {entry && (
          <Link to={`/play/${entry.meta.id}`} className="play-controls lb-play-link">
            Jugar →
          </Link>
        )}
      </nav>

      <div className="lb-body">
        {isOnline() && !session && (
          <Link to="/profile" className="lb-login">
            Inicia sesión para aparecer en el ranking →
          </Link>
        )}
        {status === 'loading' && <p className="lb-msg">Cargando ranking…</p>}
        {status === 'error' && (
          <p className="lb-msg">
            El ranking online no está disponible (sin conexión o sin configurar).
            <br />
            Tus récords locales se siguen guardando igual.
          </p>
        )}
        {status === 'ok' && data && (
          <>
            {data.entries.length === 0 && (
              <p className="lb-msg">Aún no hay marcas. ¡Sé el primero!</p>
            )}
            <ol className="lb-list">
              {data.entries.map((e, i) => (
                <li key={i} className={e.isYou ? 'lb-row you' : 'lb-row'}>
                  <span className={`lb-rank ${RANK_CLASS[i] ?? ''}`}>{i + 1}</span>
                  <span className="lb-avatar"><Avatar value={e.avatar} size={28} /></span>
                  <span className="lb-name">
                    {e.name}
                    {e.isYou && <span className="lb-tag">tú</span>}
                  </span>
                  <span className="lb-score">{e.score}</span>
                </li>
              ))}
            </ol>
            {!youInTop && data.you && data.yourRank && (
              <div className="lb-you-summary">
                <span className="lb-rank">{data.yourRank}</span>
                <span className="lb-avatar"><Avatar value={data.you.avatar} size={28} /></span>
                <span className="lb-name">
                  {data.you.name}
                  <span className="lb-tag">tú</span>
                </span>
                <span className="lb-score">{data.you.score}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
