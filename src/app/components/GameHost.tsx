import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { GameLoop } from '../../engine/GameLoop'
import { Input } from '../../engine/Input'
import { Renderer } from '../../engine/Renderer'
import type { GameEvent, Playable } from '../../engine/Game'
import type { BoardSize } from '../../engine/types'
import type { GameEntry } from '../../games/registry'
import { audio } from '../../engine/Audio'
import { store } from '../../data/store'
import type { Achievement } from '../../data/achievements'
import { submitScore } from '../../data/leaderboard'
import { isOnline } from '../../data/supabase'
import { useSession } from '../useSession'
import { HelpModal } from './HelpModal'
import { Icon } from './Icon'

export interface Challenge {
  score: number
  by: string | null
}

type Phase = 'ready' | 'playing' | 'over'

const SIZE_LABELS: Record<BoardSize, string> = {
  small: 'Pequeño',
  normal: 'Normal',
  large: 'Grande',
}

/**
 * Puente React <-> motor: monta el canvas, instancia el juego con el tamaño elegido,
 * arranca el loop e input, y traduce los eventos del juego a estado de UI (fase, score).
 * El loop se congela mientras el modal de ayuda está abierto.
 */
export function GameHost({ entry, challenge }: { entry: GameEntry; challenge?: Challenge }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Playable | null>(null)
  const pausedRef = useRef(false)
  const challengeRef = useRef(challenge)
  const beatenRef = useRef(false)

  const [size, setSize] = useState<BoardSize>(entry.defaultSize ?? 'normal')
  const [phase, setPhase] = useState<Phase>('ready')
  const [score, setScore] = useState(0)
  const [finalScore, setFinalScore] = useState(0)
  const [showHelp, setShowHelp] = useState(false)
  const [muted, setMuted] = useState(audio.muted)
  // Inicia en true para juegos 3D: el overlay de carga se muestra mientras llega el chunk de three.
  // (GameHost se remonta por juego —key en Play— así que este valor se recalcula en cada montaje.)
  const [loading3d, setLoading3d] = useState(entry.render === '3d')
  const [best, setBest] = useState(() => store.getBest(entry.meta.id))
  const [newBest, setNewBest] = useState(false)
  const [won, setWon] = useState(false)
  const [toasts, setToasts] = useState<Achievement[]>([])
  const [copied, setCopied] = useState(false)
  const { session } = useSession()

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    // input se crea antes del juego: el constructor del juego emite 'ready',
    // y el handler emit referencia input.
    const input = new Input()

    const emit = (e: GameEvent) => {
      if (e.type === 'score') {
        setScore(e.value)
        const ch = challengeRef.current
        if (ch && !beatenRef.current && e.value > ch.score) {
          beatenRef.current = true
          setToasts((t) => [
            ...t,
            { id: 'reto', name: '¡Reto superado!', desc: `Pasaste los ${ch.score} puntos`, icon: 'flame' },
          ])
        }
      } else if (e.type === 'gameover') {
        setFinalScore(e.score)
        setWon(e.won ?? false)
        const res = store.recordScore(entry.meta.id, e.score)
        setBest(res.best)
        setNewBest(res.isBest)
        if (res.unlocked.length > 0) setToasts((t) => [...t, ...res.unlocked])
        if (e.score > 0) void submitScore(entry.meta.id, e.score)
      } else if (e.type === 'state') {
        if (e.state === 'playing') {
          setPhase('playing')
          setNewBest(false)
          setWon(false)
          beatenRef.current = false
          input.setLocked(false)
        } else {
          setPhase(e.state === 'over' ? 'over' : 'ready')
          input.setLocked(e.state === 'over')
        }
      }
    }

    let cancelled = false
    // cleanup arranca como no-op: si se desmonta antes de instanciar el juego 3D
    // (import dinámico en curso), no hay nada que liberar.
    let cleanup = () => {}

    // El montaje es async porque los juegos 3D cargan Three.js por import() diferido.
    // El camino 2D no tiene await, así que corre síncrono dentro de esta misma llamada.
    const mount = async () => {
      let game: Playable
      let fitFn: (w: number, h: number) => void
      let renderFrame: () => void

      if (entry.render === '3d') {
        const make = await entry.load()
        if (cancelled) return // se desmontó durante la carga: abortamos sin crear contexto WebGL
        const g = make(emit, size, canvas)
        game = g
        fitFn = (w, h) => g.resize(w, h)
        renderFrame = () => g.render()
        setLoading3d(false)
      } else {
        const g = entry.create(emit, size)
        game = g
        const renderer = new Renderer(canvas, g.width, g.height)
        fitFn = (w, h) => renderer.fit(w, h)
        renderFrame = () => g.render(renderer.ctx)
      }

      gameRef.current = game
      input.attach(wrap, canvas)
      game.init()

      const fit = () => {
        // El canvas debe caber en el área útil: se descuenta el padding del contenedor.
        const rect = wrap.getBoundingClientRect()
        const cs = getComputedStyle(wrap)
        const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)
        const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
        fitFn(rect.width - padX, rect.height - padY)
      }
      fit()
      window.addEventListener('resize', fit)

      const loop = new GameLoop(
        (dt) => {
          if (!pausedRef.current) game.update(dt, input)
        },
        renderFrame,
      )
      loop.start()

      cleanup = () => {
        loop.stop()
        input.detach()
        game.destroy()
        gameRef.current = null
        window.removeEventListener('resize', fit)
      }
    }

    void mount()

    return () => {
      cancelled = true
      cleanup()
    }
  }, [entry, size])

  useEffect(() => {
    pausedRef.current = showHelp
  }, [showHelp])

  // Cola de logros: se muestra solo el primero y va avanzando uno a uno.
  useEffect(() => {
    if (toasts.length === 0) return
    const t = setTimeout(() => setToasts((q) => q.slice(1)), 3200)
    return () => clearTimeout(t)
  }, [toasts])

  useEffect(() => {
    challengeRef.current = challenge
  }, [challenge])

  const start = () => {
    audio.unlock()
    gameRef.current?.start()
  }
  const restart = () => {
    const game = gameRef.current
    if (!game) return
    game.reset()
    game.start()
  }
  const toggleMute = () => {
    const next = !muted
    audio.setMuted(next)
    setMuted(next)
  }
  const share = async () => {
    const target = Math.max(best, score)
    const url = `${location.origin}/play/${entry.meta.id}?reto=${target}&por=${encodeURIComponent(
      store.getProfile().name,
    )}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pixel Pulse', text: `¿Superas mis ${target} en ${entry.meta.name}?`, url })
        return
      }
    } catch {
      /* el usuario canceló el diálogo: caemos al portapapeles */
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin portapapeles disponible */
    }
  }

  const sizes = entry.sizes
  const labels = entry.sizeLabels ?? SIZE_LABELS
  const sizePicker = sizes && (
    <div className="size-picker">
      <span className="size-label">Tablero</span>
      <div className="seg">
        {sizes.map((s) => (
          <button
            key={s}
            className={s === size ? 'seg-btn active' : 'seg-btn'}
            onClick={() => setSize(s)}
          >
            {labels[s]}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="game-host">
      {toasts.length > 0 && (
        <div className="toasts">
          <div key={toasts[0].id} className="toast">
            <span className="toast-icon"><Icon name={toasts[0].icon} size={26} /></span>
            <span className="toast-body">
              <span className="toast-title">¡Logro! {toasts[0].name}</span>
              <span className="toast-desc">{toasts[0].desc}</span>
            </span>
            {toasts.length > 1 && <span className="toast-count">+{toasts.length - 1}</span>}
            <button className="toast-close" onClick={() => setToasts((q) => q.slice(1))} aria-label="Cerrar">
              ×
            </button>
          </div>
        </div>
      )}
      <div className="stage">
        <div className="board">
          <div className={entry.render === '3d' ? 'canvas-wrap is-3d' : 'canvas-wrap'} ref={wrapRef}>
            <canvas ref={canvasRef} />
          </div>

          {loading3d && (
            <div className="overlay">
              <div className="loading-3d" />
              <p className="overlay-hint">Cargando 3D…</p>
            </div>
          )}

          {phase === 'ready' && !loading3d && (
            <div className="overlay">
              <h2 className="overlay-title">{entry.meta.name}</h2>
              {challenge && (
                <p className="challenge-banner">
                  {challenge.by ? `${challenge.by} te reta` : 'Reto'}: supera{' '}
                  <strong>{challenge.score}</strong>
                </p>
              )}
              {sizePicker}
              <button className="btn-primary" onClick={start}>
                ▶ Iniciar
              </button>
              <p className="overlay-hint">{entry.meta.controls}</p>
            </div>
          )}

          {phase === 'over' && (
            <div className="overlay">
              <h2 className="overlay-title" style={won ? { color: '#22c55e' } : undefined}>
                {won ? '¡Ganaste!' : 'Game Over'}
              </h2>
              {newBest && <p className="new-best">¡Nuevo récord!</p>}
              <p className="final-score">
                Puntuación: <strong>{finalScore}</strong>
              </p>
              <button className="btn-primary" onClick={restart}>
                ↻ Jugar de nuevo
              </button>
              {isOnline() && !session && (
                <Link to="/profile" className="login-hint">
                  Inicia sesión para competir en el ranking →
                </Link>
              )}
              {sizePicker}
            </div>
          )}
        </div>

        <aside className="side">
          <div className="hud">
            <span className="hud-label">Score</span>
            <span className="hud-score">{score}</span>
          </div>
          <div className="hud">
            <span className="hud-label">Récord</span>
            <span className="hud-record">{best}</span>
          </div>
          {challenge && (
            <div className="hud">
              <span className="hud-label">Meta del reto</span>
              <span className="hud-goal">{challenge.score}</span>
            </div>
          )}
          <button className="side-help" onClick={() => setShowHelp(true)}>
            <span className="side-help-icon"><Icon name="info" /></span>
            <span>Cómo jugar</span>
          </button>
          <button className="side-help" onClick={toggleMute}>
            <span className="side-help-icon"><Icon name={muted ? 'volume-off' : 'volume'} /></span>
            <span>{muted ? 'Sonido off' : 'Sonido on'}</span>
          </button>
          <Link to={`/leaderboard/${entry.meta.id}`} className="side-help">
            <span className="side-help-icon"><Icon name="trophy" /></span>
            <span>Ranking</span>
          </Link>
          <button className="side-help" onClick={share}>
            <span className="side-help-icon"><Icon name={copied ? 'check' : 'link'} /></span>
            <span>{copied ? 'Link copiado' : 'Retar a alguien'}</span>
          </button>
        </aside>
      </div>

      {showHelp && <HelpModal meta={entry.meta} onClose={() => setShowHelp(false)} />}
    </div>
  )
}
