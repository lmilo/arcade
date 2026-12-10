import { vi } from 'vitest'

// El audio usa AudioContext (solo existe en el navegador): en Node se reemplaza por un doble mudo.
vi.mock('../engine/Audio', () => ({
  audio: { play: vi.fn(), setMuted: vi.fn(), isMuted: () => true, toggleMute: vi.fn() },
}))
