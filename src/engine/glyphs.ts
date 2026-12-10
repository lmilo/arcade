/**
 * Glifos vectoriales para juegos en canvas (sin emojis ni fuentes de iconos).
 * Todos se dibujan centrados en (0,0) con radio `r`, usando el fillStyle/strokeStyle actual.
 */

function poly(ctx: CanvasRenderingContext2D, pts: [number, number][]) {
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
  ctx.closePath()
  ctx.fill()
}

export function drawHeart(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.moveTo(0, r * 0.9)
  ctx.bezierCurveTo(-r * 1.4, -r * 0.1, -r * 0.7, -r * 1.1, 0, -r * 0.4)
  ctx.bezierCurveTo(r * 0.7, -r * 1.1, r * 1.4, -r * 0.1, 0, r * 0.9)
  ctx.fill()
}

export function drawBomb(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  ctx.arc(0, r * 0.15, r * 0.7, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = Math.max(1.5, r * 0.14)
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    ctx.moveTo(Math.cos(a) * r * 0.8, r * 0.15 + Math.sin(a) * r * 0.8)
    ctx.lineTo(Math.cos(a) * r * 1.0, r * 0.15 + Math.sin(a) * r * 1.0)
  }
  ctx.stroke()
}

export function drawFlag(ctx: CanvasRenderingContext2D, r: number) {
  ctx.lineWidth = Math.max(1.5, r * 0.16)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-r * 0.4, r)
  ctx.lineTo(-r * 0.4, -r)
  ctx.stroke()
  poly(ctx, [
    [-r * 0.4, -r],
    [r * 0.9, -r * 0.4],
    [-r * 0.4, r * 0.2],
  ])
}

/** 12 formas base; las 24 parejas de Memory combinan forma (i % 12) y tono (i). */
const SHAPES: ((ctx: CanvasRenderingContext2D, r: number) => void)[] = [
  (c, r) => {
    c.beginPath()
    c.arc(0, 0, r * 0.85, 0, Math.PI * 2)
    c.fill()
  },
  (c, r) => c.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5),
  (c, r) => poly(c, [[0, -r], [r * 0.95, r * 0.75], [-r * 0.95, r * 0.75]]),
  (c, r) => poly(c, [[0, -r], [r * 0.8, 0], [0, r], [-r * 0.8, 0]]),
  (c, r) => {
    const pts: [number, number][] = []
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rad = i % 2 === 0 ? r : r * 0.42
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad])
    }
    poly(c, pts)
  },
  (c, r) => {
    c.fillRect(-r * 0.3, -r, r * 0.6, r * 2)
    c.fillRect(-r, -r * 0.3, r * 2, r * 0.6)
  },
  (c, r) => drawHeart(c, r * 0.9),
  (c, r) => {
    c.beginPath()
    c.arc(0, 0, r * 0.9, Math.PI * 0.35, Math.PI * 1.65)
    c.arc(r * 0.35, 0, r * 0.7, Math.PI * 1.55, Math.PI * 0.45, true)
    c.closePath()
    c.fill()
  },
  (c, r) => poly(c, [[r * 0.2, -r], [-r * 0.7, r * 0.1], [-r * 0.05, r * 0.1], [-r * 0.25, r], [r * 0.7, -r * 0.2], [r * 0.05, -r * 0.2]]),
  (c, r) => {
    const pts: [number, number][] = []
    for (let i = 0; i < 6; i++) pts.push([Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r])
    poly(c, pts)
  },
  (c, r) => {
    c.lineWidth = r * 0.3
    c.beginPath()
    c.arc(0, 0, r * 0.7, 0, Math.PI * 2)
    c.stroke()
  },
  (c, r) => {
    c.beginPath()
    c.moveTo(0, -r)
    c.bezierCurveTo(r * 1.1, r * 0.2, r * 0.7, r, 0, r)
    c.bezierCurveTo(-r * 0.7, r, -r * 1.1, r * 0.2, 0, -r)
    c.fill()
  },
]

export function drawMemorySymbol(ctx: CanvasRenderingContext2D, index: number, r: number) {
  ctx.save()
  const color = `hsl(${(index * 47) % 360} 85% ${index >= 12 ? 72 : 62}%)`
  ctx.fillStyle = color
  ctx.strokeStyle = color
  SHAPES[index % SHAPES.length](ctx, r)
  ctx.restore()
}
