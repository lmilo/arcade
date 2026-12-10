import type { ReactNode } from 'react'

/**
 * Iconos vectoriales del arcade (sin emojis). Cuadrícula 24×24, trazo `currentColor`,
 * así heredan el color del texto y respetan el tema claro/oscuro.
 */

type SvgProps = { size?: number; className?: string; title?: string }

function Svg({ size = 20, className, title, children, filled }: SvgProps & { children: ReactNode; filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {children}
    </svg>
  )
}

const UI: Record<string, ReactNode> = {
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 7.5h.01" />
    </>
  ),
  volume: (
    <>
      <path d="M4 9.5v5h4l5 4v-13l-5 4z" />
      <path d="M16.5 9a4 4 0 0 1 0 6" />
      <path d="M19 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  'volume-off': (
    <>
      <path d="M4 9.5v5h4l5 4v-13l-5 4z" />
      <path d="m17 9.5 4 5" />
      <path d="m21 9.5-4 5" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M7 6H4v1a3 3 0 0 0 3 3" />
      <path d="M17 6h3v1a3 3 0 0 1-3 3" />
      <path d="M12 14v4" />
      <path d="M8 20h8" />
    </>
  ),
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  scroll: (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h4" />
    </>
  ),
  gamepad: (
    <>
      <rect x="2.5" y="7" width="19" height="11" rx="5" />
      <path d="M8 10.5v4M6 12.5h4" />
      <path d="M15.5 11.5h.01M18 13.5h.01" />
    </>
  ),
  'x-circle': (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  flame: <path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.5 1 2 2 2-.5-3 0-6 1-8z" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  gem: (
    <>
      <path d="M6 4h12l3 5-9 11L3 9z" />
      <path d="M3 9h18M9 4l-1.5 5L12 20M15 4l1.5 5L12 20" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </>
  ),
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="14" r="5.5" />
      <path d="m8.5 9.5-2-6.5h4l1.5 4M15.5 9.5l2-6.5h-4l-1.5 4" />
    </>
  ),
  bomb: (
    <>
      <circle cx="11" cy="14" r="6" />
      <path d="M15.5 9.5 18 7M18 4v3M17 5.5h3" />
    </>
  ),
  flag: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4.5h11l-2.5 3.5L17 11.5H6z" />
    </>
  ),
}


export function Icon({ name, ...rest }: SvgProps & { name: string }) {
  return <Svg {...rest}>{UI[name] ?? UI.gamepad}</Svg>
}

const GAMES: Record<string, ReactNode> = {
  snake: <path d="M4 19h10a4 4 0 0 0 0-8h-4a4 4 0 0 1 0-8h10" />,
  bloques: <path d="M4 4h16v6h-5v10H9V10H4z" />,
  '2048': (
    <>
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="1.5" />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="1.5" />
      <rect x="13" y="13" width="7.5" height="7.5" rx="1.5" />
    </>
  ),
  ladrillos: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1" />
      <path d="M3 8h18M3 12h18M9 4v4M15 8v4M9 12v4" />
      <path d="M8 20h8" />
    </>
  ),
  aleteo: (
    <>
      <path d="M4 3v7M4 15v6M20 3v4M20 12v9" />
      <circle cx="12" cy="12" r="3" />
      <path d="m15 12 3-1" />
    </>
  ),
  invasores: (
    <>
      <path d="M8 4 9.5 6.5M16 4l-1.5 2.5" />
      <path d="M5 9h14v6h-2v3h-3v-3h-4v3H7v-3H5z" />
      <path d="M9.5 11.5h.01M14.5 11.5h.01" />
    </>
  ),
  paletas: (
    <>
      <path d="M4 7v6M20 11v6" />
      <circle cx="12" cy="12" r="2" />
    </>
  ),
  memory: (
    <>
      <rect x="3" y="5" width="10" height="14" rx="2" />
      <rect x="11" y="5" width="10" height="14" rx="2" />
      <path d="M16 10.5v3" />
    </>
  ),
  mines: (
    <>
      <circle cx="12" cy="13" r="5.5" />
      <path d="M12 4v3M12 19v3M3 13h3M18 13h3M5.8 6.8 8 9M18.2 6.8 16 9M5.8 19.2 8 17M18.2 19.2 16 17" />
    </>
  ),
  tictactoe: (
    <>
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
      <path d="m4.5 4.5 3 3M7.5 4.5l-3 3" />
      <circle cx="12" cy="12" r="1.6" />
    </>
  ),
  cuatroenlinea: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="8" cy="8" r="1.5" />
      <circle cx="16" cy="8" r="1.5" />
      <circle cx="8" cy="16" r="1.5" fill="currentColor" />
      <circle cx="12" cy="16" r="1.5" fill="currentColor" />
      <circle cx="16" cy="16" r="1.5" fill="currentColor" />
    </>
  ),
  secuencia: (
    <>
      <path d="M12 3a9 9 0 0 0-9 9h9z" />
      <path d="M12 3a9 9 0 0 1 9 9h-9z" />
      <path d="M3 12a9 9 0 0 0 9 9v-9z" />
      <path d="M21 12a9 9 0 0 1-9 9v-9z" fill="currentColor" />
    </>
  ),
  whack: (
    <>
      <path d="M5 16a7 7 0 0 1 14 0" />
      <ellipse cx="12" cy="19" rx="9" ry="2" />
      <path d="M10 12h.01M14 12h.01" />
    </>
  ),
  meteoros: <path d="m5 9 4-5 6 1 4 5-1 6-6 4-6-3-2-5z" />,
  dodge: (
    <>
      <rect x="4" y="3" width="5" height="5" rx="1" />
      <rect x="15" y="8" width="5" height="5" rx="1" />
      <path d="M12 21 8 16h8z" />
    </>
  ),
  estelas: (
    <>
      <path d="M3 18h8V8h10" />
      <path d="M17 4l4 4-4 4" />
    </>
  ),
  jumper: (
    <>
      <path d="M5 21h14" />
      <path d="M12 3v11M8 7l4-4 4 4" />
      <path d="M8 17l2 2 2-2 2 2 2-2" />
    </>
  ),
  cruce: (
    <>
      <path d="M3 8h18M3 16h18" />
      <path d="M12 21V10M8.5 13.5 12 10l3.5 3.5" />
    </>
  ),
  cruce3d: (
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </>
  ),
  tank3d: (
    <>
      <rect x="3" y="14" width="18" height="5" rx="2.5" />
      <path d="M7 14v-3h8v3M15 12.5h6" />
    </>
  ),
  rail3d: (
    <>
      <path d="M12 3 19 20l-7-4-7 4z" />
      <path d="M12 8v5" />
    </>
  ),
  defense: (
    <>
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" />
    </>
  ),
  lightsout: (
    <>
      <path d="M9 17h6M10 20.5h4" />
      <path d="M8.5 14.5A6 6 0 1 1 15.5 14.5c-.9.8-1.5 1.6-1.5 2.5h-4c0-.9-.6-1.7-1.5-2.5z" />
    </>
  ),
}

export function GameIcon({ id, ...rest }: SvgProps & { id: string }) {
  return <Svg {...rest}>{GAMES[id] ?? UI.gamepad}</Svg>
}

/**
 * Avatares: el valor guardado (cadena opaca, ya existente en el perfil y en Supabase) se
 * pinta como un disco de color con una figura geométrica. No se muestra nunca como texto.
 */
const AVATAR_SET: Record<string, { bg: string; shape: ReactNode }> = {
  '🦊': { bg: '#f97316', shape: <path d="M12 6 18 17H6z" /> },
  '🐼': { bg: '#64748b', shape: <circle cx="12" cy="12" r="5" /> },
  '🐸': { bg: '#22c55e', shape: <rect x="7" y="7" width="10" height="10" rx="2" /> },
  '🐵': { bg: '#b45309', shape: <path d="M12 6.5 17.5 12 12 17.5 6.5 12z" /> },
  '🐙': { bg: '#a855f7', shape: <path d="m12 6 1.8 4 4.2.4-3.2 2.8 1 4.1L12 15l-3.8 2.3 1-4.1L6 10.4l4.2-.4z" /> },
  '🦄': { bg: '#ec4899', shape: <path d="M12 6.5c2.5-2.5 6 0 4 3-1.2 1.8-4 4-4 6.5 0-2.500-2.8-4.700-4-6.500-2-3 1.500-5.500 4-3z" /> },
  '🐲': { bg: '#14b8a6', shape: <path d="M12 6.5 16.8 9.2v5.600L12 17.500 7.200 14.800V9.200z" /> },
  '👾': { bg: '#6366f1', shape: <path d="M7 8h10v6h-2v2.500h-2.500V14h-1v2.500H9V14H7z" /> },
  '🤖': { bg: '#0ea5e9', shape: <path d="M6.500 8h11v8h-11zM9.500 11h.01M14.500 11h.01" /> },
  '🐯': { bg: '#eab308', shape: <path d="M7 7h10M7 12h10M7 17h10" /> },
  '🦁': { bg: '#ef4444', shape: <path d="M12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 0 0 0-11zm0 3a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z" /> },
  '🐧': { bg: '#334155', shape: <path d="M12 6c3 0 4.500 3.500 4.500 6.500S15 18 12 18s-4.500-2.500-4.500-5.500S9 6 12 6z" /> },
}

export function Avatar({ value, size = 32, className }: { value: string; size?: number; className?: string }) {
  const a = AVATAR_SET[value] ?? { bg: '#7c3aed', shape: <path d="M8 12h8M12 8v8" /> }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
      style={{ borderRadius: '50%', flex: 'none' }}
    >
      <circle cx="12" cy="12" r="12" fill={a.bg} />
      <g fill="#fff" stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" strokeLinecap="round" fillOpacity={0.92}>
        {a.shape}
      </g>
    </svg>
  )
}
