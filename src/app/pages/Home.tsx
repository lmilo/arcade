import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GAMES } from '../../games/registry'
import { store } from '../../data/store'
import { isOnline } from '../../data/supabase'
import { getTheme, toggleTheme } from '../../data/theme'
import { useSession } from '../useSession'
import { Avatar, GameIcon, Icon } from '../components/Icon'

export function Home() {
  const profile = store.getProfile()
  const { session } = useSession()
  const guest = isOnline() && !session
  const [theme, setTheme] = useState(getTheme())

  return (
    <div className="home">
      <header className="home-header">
        <button className="theme-toggle" onClick={() => setTheme(toggleTheme())} title="Cambiar tema" aria-label="Cambiar tema">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
        {guest ? (
          <Link to="/profile" className="profile-chip guest">
            <span className="profile-chip-avatar"><Icon name="user" size={18} /></span>
            <span className="profile-chip-name">Invitado</span>
            <span className="login-cta">Iniciar sesión</span>
          </Link>
        ) : (
          <Link to="/profile" className="profile-chip">
            <span className="profile-chip-avatar"><Avatar value={profile.avatar} size={28} /></span>
            <span className="profile-chip-name">{profile.name}</span>
            {session && <span className="online-dot" title="Conectado" />}
          </Link>
        )}
        <h1 className="logo">PIXEL PULSE</h1>
        <p className="tagline">Clásicos que se sienten vivos</p>
        {guest && <p className="guest-hint">Juegas como invitado · inicia sesión para competir en los rankings</p>}
      </header>

      <div className="grid">
        {GAMES.map((entry) => {
          const { meta } = entry
          const best = store.getBest(meta.id)
          return (
            <Link key={meta.id} to={`/play/${meta.id}`} className="card">
              {entry.render === '3d' && <span className="card-badge">3D</span>}
              <span className="card-emoji"><GameIcon id={meta.id} size={40} /></span>
              <span className="card-name">{meta.name}</span>
              <span className="card-tagline">{meta.tagline}</span>
              {best > 0 && <span className="card-best">Récord {best}</span>}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
