import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { LEGACY_IDS } from '../../data/legacyIds'
import { getGame } from '../../games/registry'
import { GameIcon } from '../components/Icon'
import { GameHost } from '../components/GameHost'
import type { Challenge } from '../components/GameHost'

export function Play() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const entry = id ? getGame(id) : undefined

  if (id && LEGACY_IDS[id]) {
    return <Navigate to={`/play/${LEGACY_IDS[id]}${location.search}`} replace />
  }

  if (!entry) {
    return (
      <div className="play">
        <nav className="play-nav">
          <Link to="/" className="back">
            ← Arcade
          </Link>
        </nav>
        <p className="not-found">Ese juego no existe (todavía).</p>
      </div>
    )
  }

  const reto = Number(params.get('reto'))
  const challenge: Challenge | undefined =
    params.get('reto') && Number.isFinite(reto) ? { score: reto, by: params.get('por') } : undefined

  return (
    <div className="play">
      <nav className="play-nav">
        <Link to="/" className="back">
          ← Arcade
        </Link>
        <span className="play-title">
          <GameIcon id={entry.meta.id} size={20} /> {entry.meta.name}
        </span>
        <span className="play-controls">{entry.meta.controls}</span>
      </nav>
      <GameHost key={entry.meta.id} entry={entry} challenge={challenge} />
    </div>
  )
}
