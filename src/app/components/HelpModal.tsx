import { useEffect } from 'react'
import type { GameMeta } from '../../engine/types'
import { GameIcon, Icon } from './Icon'

const SECTIONS: { icon: string; title: string; key: keyof GameMeta['help'] }[] = [
  { icon: 'scroll', title: 'Reglas', key: 'rules' },
  { icon: 'gamepad', title: 'Cómo jugar', key: 'howTo' },
  { icon: 'trophy', title: 'Cómo se gana', key: 'win' },
  { icon: 'x-circle', title: 'Cómo se pierde', key: 'lose' },
]

export function HelpModal({ meta, onClose }: { meta: GameMeta; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <header className="modal-head">
          <h3>
            <GameIcon id={meta.id} size={22} /> {meta.name}
          </h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.key} className="modal-section">
            <h4>
              <Icon name={s.icon} size={16} /> {s.title}
            </h4>
            <p>{meta.help[s.key]}</p>
          </section>
        ))}
      </div>
    </div>
  )
}
