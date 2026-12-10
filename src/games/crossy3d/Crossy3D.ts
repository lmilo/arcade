import * as THREE from 'three'
import { Game3D } from '../../engine/Game3D'
import type { Emit } from '../../engine/Game'
import type { Input } from '../../engine/Input'
import type { Dir } from '../../engine/types'
import { audio } from '../../engine/Audio'
import { Ease, lerp } from '../../engine/Tween'
import { addStandardLights, disposeObject, isDark } from '../../engine/three-helpers'

const CELL = 1
const HALF = 4 // columnas jugables: x ∈ [-4, 4]
const LOOKAHEAD = 18 // filas generadas por delante del jugador
const BEHIND = 6 // filas que se conservan por detrás antes de reciclar
const BACK_LIMIT = 3 // no se puede retroceder más allá de maxRow - BACK_LIMIT
const HOP_TIME = 0.13
const HOP_HEIGHT = 0.55
const PLAYER_HALF = 0.31
const CAR_Y = 0.28
const LOG_Y = -0.04

type RowType = 'grass' | 'road' | 'water'

interface Mover {
  mesh: THREE.Mesh
  x: number
  half: number
}

interface Row {
  type: RowType
  group: THREE.Group
  movers: Mover[]
  dir: number
  speed: number
  spanLeft: number
  spanWidth: number
  trees: Set<number>
}

interface Palette {
  sky: number
  grass: number
  grassAlt: number
  road: number
  water: number
  trunk: number
  foliage: number
  log: number
  player: number
  head: number
  carColors: number[]
}

const DARK: Palette = {
  sky: 0x0f1422,
  grass: 0x2f9e57,
  grassAlt: 0x2a8f4f,
  road: 0x242433,
  water: 0x1b69d6,
  trunk: 0x6b4423,
  foliage: 0x1f8a48,
  log: 0x7a4a24,
  player: 0xffe45e,
  head: 0xff9f43,
  carColors: [0xff4d6d, 0x22d3ee, 0x9b5cff, 0xffb020, 0x4ade80, 0xff7849],
}

const LIGHT: Palette = {
  sky: 0xbfe3ff,
  grass: 0x68d391,
  grassAlt: 0x57c884,
  road: 0x55596b,
  water: 0x4aa8ff,
  trunk: 0x8a5a2b,
  foliage: 0x2f9e57,
  log: 0x9a6a34,
  player: 0xffd23f,
  head: 0xff8a3d,
  carColors: [0xef4444, 0x06b6d4, 0x8b5cf6, 0xf59e0b, 0x22c55e, 0xfb7185],
}

function wrapInto(x: number, left: number, width: number): number {
  return ((x - left) % width + width) % width + left
}

/**
 * Cruce 3D (estilo Crossy Road). Saltas casilla a casilla cruzando carreteras (autos)
 * y ríos (troncos): en el río hay que ir sobre un tronco o te ahogas. El score es la
 * distancia (fila máxima alcanzada). Reusa el motor del arcade: emite score/state/gameover.
 */
export class Crossy3D extends Game3D {
  protected camera: THREE.PerspectiveCamera

  private readonly colors: Palette
  private readonly player: THREE.Group
  private readonly shadow: THREE.Mesh
  private readonly rows = new Map<number, Row>()

  private alive = true
  private started = false

  private row = 0
  private maxRow = 0
  private score = 0
  private worldX = 0

  // animación de salto
  private hopping = false
  private hopT = 0
  private hopFrom = { x: 0, z: 0 }
  private hopTo = { x: 0, z: 0 }
  private hopTargetRow = 0

  // posición de dibujo (interpolada)
  private dispX = 0
  private dispY = 0
  private dispZ = 0
  private yaw = 0

  // cámara (seguimiento suave; camY/camBack se reajustan según el aspect)
  private camZ = 0
  private camY = 8.5
  private camBack = 8.2
  private readonly camLook = 2.6

  constructor(emit: Emit, canvas: HTMLCanvasElement) {
    super(emit, canvas)
    this.colors = isDark() ? DARK : LIGHT
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 200)
    this.scene.background = new THREE.Color(this.colors.sky)
    this.scene.fog = new THREE.Fog(this.colors.sky, 16, 32)
    addStandardLights(this.scene)
    this.player = this.makePlayer()
    this.scene.add(this.player)
    this.shadow = this.makeShadow()
    this.scene.add(this.shadow)
    this.reset()
  }

  start(): void {
    if (this.started || !this.alive) return
    this.started = true
    audio.play('start')
    this.emit({ type: 'state', state: 'playing' })
  }

  reset(): void {
    for (const row of this.rows.values()) {
      this.scene.remove(row.group)
      disposeObject(row.group)
    }
    this.rows.clear()

    this.alive = true
    this.started = false
    this.row = 0
    this.maxRow = 0
    this.score = 0
    this.worldX = 0
    this.hopping = false
    this.hopT = 0
    this.yaw = 0
    this.dispX = 0
    this.dispY = 0
    this.dispZ = 0
    this.camZ = 0

    this.ensureRows()
    this.updatePlayerTransform()
    this.camera.position.set(0, this.camY, this.camZ - this.camBack)
    this.camera.lookAt(0, 0.6, this.camZ + this.camLook)

    this.emit({ type: 'score', value: 0 })
    this.emit({ type: 'state', state: 'ready' })
  }

  update(dt: number, input: Input): void {
    if (!this.alive) {
      if (input.consumeAction()) {
        this.reset()
        this.start()
      }
      this.updateCamera(dt)
      return
    }
    if (!this.started) {
      if (input.consumeAction()) this.start()
      this.updateCamera(dt)
      return
    }

    this.tryHop(input)

    if (this.hopping) {
      this.hopT += dt / HOP_TIME
      if (this.hopT >= 1) {
        this.hopT = 1
        this.finalizeHop()
      }
    }

    for (const row of this.rows.values()) this.moveRow(row, dt)

    if (!this.hopping) this.resolveStanding(dt)

    this.ensureRows()
    this.updatePlayerTransform()
    this.updateCamera(dt)
  }

  resize(w: number, h: number): void {
    super.resize(w, h)
    if (w <= 0 || h <= 0) return
    this.camera.aspect = w / h
    // En vertical (móvil) la cámara se aleja para que quepan las columnas a lo ancho.
    const zoom = Math.min(2.0, Math.max(1, 0.95 / this.camera.aspect))
    this.camY = 8.5 * zoom
    this.camBack = 8.2 * zoom
    this.camera.updateProjectionMatrix()
  }

  // —— construcción de actores persistentes ——

  private makePlayer(): THREE.Group {
    const g = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.55, 0.62),
      new THREE.MeshStandardMaterial({ color: this.colors.player, roughness: 0.6 }),
    )
    body.position.y = 0.28
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.4, 0.44),
      new THREE.MeshStandardMaterial({ color: this.colors.head, roughness: 0.6 }),
    )
    head.position.set(0, 0.7, 0.06)
    g.add(body, head)
    return g
  }

  private makeShadow(): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
    )
    m.rotation.x = -Math.PI / 2
    m.position.y = 0.02
    return m
  }

  // —— generación procedural de filas ——

  private ensureRows(): void {
    const minR = Math.max(0, this.row - BEHIND)
    const maxR = this.row + LOOKAHEAD
    for (let r = minR; r <= maxR; r++) {
      if (!this.rows.has(r)) this.genRow(r)
    }
    const toDelete: number[] = []
    for (const [r] of this.rows) {
      if (r < this.row - BEHIND) toDelete.push(r)
    }
    for (const r of toDelete) {
      const row = this.rows.get(r)!
      this.scene.remove(row.group)
      disposeObject(row.group)
      this.rows.delete(r)
    }
  }

  private genRow(r: number): void {
    const group = new THREE.Group()
    group.position.z = r * CELL

    let type: RowType
    if (r <= 3) {
      type = 'grass'
    } else {
      const prev = this.rows.get(r - 1)?.type
      const prev2 = this.rows.get(r - 2)?.type
      const roll = Math.random()
      if (prev === 'water' && prev2 === 'water') type = roll < 0.6 ? 'road' : 'grass'
      else type = roll < 0.45 ? 'road' : roll < 0.75 ? 'grass' : 'water'
    }

    const row: Row = { type, group, movers: [], dir: 1, speed: 0, spanLeft: 0, spanWidth: 0, trees: new Set() }

    if (type === 'grass') this.buildGrass(r, row)
    else if (type === 'road') this.buildLane(r, row, false)
    else this.buildLane(r, row, true)

    this.scene.add(group)
    this.rows.set(r, row)
  }

  private buildGrass(r: number, row: Row): void {
    const color = r % 2 === 0 ? this.colors.grass : this.colors.grassAlt
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(2 * HALF + 1, 0.4, CELL),
      new THREE.MeshStandardMaterial({ color, roughness: 0.95 }),
    )
    ground.position.y = -0.2
    row.group.add(ground)

    if (r <= 3) return

    const count = Math.random() < 0.72 ? 1 + Math.floor(Math.random() * 3) : 0
    if (count === 0) return

    const cols: number[] = []
    for (let c = -HALF; c <= HALF; c++) cols.push(c)
    cols.sort(() => Math.random() - 0.5)

    const trunkGeo = new THREE.BoxGeometry(0.26, 0.5, 0.26)
    const trunkMat = new THREE.MeshStandardMaterial({ color: this.colors.trunk, roughness: 0.9 })
    const foliageGeo = new THREE.BoxGeometry(0.78, 0.86, 0.78)
    const foliageMat = new THREE.MeshStandardMaterial({ color: this.colors.foliage, roughness: 0.85 })

    for (let i = 0; i < count; i++) {
      const c = cols[i]
      row.trees.add(c)
      const tree = new THREE.Group()
      const trunk = new THREE.Mesh(trunkGeo, trunkMat)
      trunk.position.y = 0.05
      const foliage = new THREE.Mesh(foliageGeo, foliageMat)
      foliage.position.y = 0.78
      tree.add(trunk, foliage)
      tree.position.x = c * CELL
      row.group.add(tree)
    }
  }

  private buildLane(r: number, row: Row, isWater: boolean): void {
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(2 * HALF + 1, isWater ? 0.25 : 0.4, CELL),
      new THREE.MeshStandardMaterial({ color: isWater ? this.colors.water : this.colors.road, roughness: isWater ? 0.4 : 0.95 }),
    )
    ground.position.y = isWater ? -0.32 : -0.2
    row.group.add(ground)

    row.dir = Math.random() < 0.5 ? -1 : 1
    const ramp = Math.min(r, 40)
    const base = isWater ? 1.1 + ramp * 0.02 : 2.2 + ramp * 0.05
    row.speed = THREE.MathUtils.clamp(base * (0.85 + Math.random() * 0.4), 0.8, isWater ? 3.0 : 5.5)

    row.spanLeft = -(HALF + 2)
    row.spanWidth = 2 * (HALF + 2)
    const gap = isWater ? 3.0 + Math.random() * 1.6 : 3.2 + Math.random() * 1.8
    const count = Math.max(2, Math.floor(row.spanWidth / gap))
    const step = row.spanWidth / count
    const phase = Math.random() * step

    if (isWater) {
      const len = Math.random() < 0.5 ? 1.9 : 2.8
      const geo = new THREE.BoxGeometry(len, 0.3, 0.92)
      const mat = new THREE.MeshStandardMaterial({ color: this.colors.log, roughness: 0.9 })
      for (let i = 0; i < count; i++) {
        const x = wrapInto(row.spanLeft + i * step + phase, row.spanLeft, row.spanWidth)
        const mesh = new THREE.Mesh(geo, mat)
        mesh.position.set(x, LOG_Y, 0)
        row.group.add(mesh)
        row.movers.push({ mesh, x, half: len / 2 })
      }
    } else {
      const color = this.colors.carColors[Math.floor(Math.random() * this.colors.carColors.length)]
      const geo = new THREE.BoxGeometry(1.3, 0.55, 0.85)
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1 })
      for (let i = 0; i < count; i++) {
        const x = wrapInto(row.spanLeft + i * step + phase, row.spanLeft, row.spanWidth)
        const mesh = new THREE.Mesh(geo, mat)
        mesh.position.set(x, CAR_Y, 0)
        mesh.rotation.y = row.dir > 0 ? 0 : Math.PI
        row.group.add(mesh)
        row.movers.push({ mesh, x, half: 0.65 })
      }
    }
  }

  // —— simulación ——

  private onWater(): boolean {
    return this.rows.get(this.row)?.type === 'water'
  }

  private bottomRow(): number {
    return this.maxRow - BACK_LIMIT
  }

  private tryHop(input: Input): void {
    if (this.hopping) return
    const dir: Dir | null = input.nextDir()
    if (!dir) return

    let targetRow = this.row
    let targetX = this.worldX
    if (dir === 'up') targetRow = this.row + 1
    else if (dir === 'down') targetRow = this.row - 1
    else {
      const base = this.onWater() ? Math.round(this.worldX) : this.worldX
      targetX = base + (dir === 'right' ? 1 : -1)
    }

    if (targetRow < 0 || targetRow < this.bottomRow()) return
    targetX = THREE.MathUtils.clamp(targetX, -HALF, HALF)

    const dest = this.rows.get(targetRow)
    if (dest && dest.type === 'grass' && dest.trees.has(Math.round(targetX))) return
    if (targetRow === this.row && Math.abs(targetX - this.worldX) < 0.001) return

    this.yaw = dir === 'up' ? 0 : dir === 'down' ? Math.PI : dir === 'left' ? Math.PI / 2 : -Math.PI / 2
    this.hopFrom = { x: this.dispX, z: this.dispZ }
    this.hopTo = { x: targetX, z: targetRow * CELL }
    this.hopTargetRow = targetRow
    this.hopT = 0
    this.hopping = true
    audio.play('move')
  }

  private finalizeHop(): void {
    this.hopping = false
    this.row = this.hopTargetRow
    const landed = this.rows.get(this.row)
    if (landed && landed.type === 'water') {
      this.worldX = this.hopTo.x
    } else {
      this.worldX = THREE.MathUtils.clamp(Math.round(this.hopTo.x), -HALF, HALF)
    }
    this.dispX = this.worldX
    this.dispZ = this.row * CELL

    if (this.row > this.maxRow) {
      this.maxRow = this.row
      this.score = this.maxRow
      this.emit({ type: 'score', value: this.score })
    }
  }

  private moveRow(row: Row, dt: number): void {
    if (row.movers.length === 0) return
    const delta = row.dir * row.speed * dt
    for (const m of row.movers) {
      m.x = wrapInto(m.x + delta, row.spanLeft, row.spanWidth)
      m.mesh.position.x = m.x
    }
  }

  private resolveStanding(dt: number): void {
    const row = this.rows.get(this.row)
    if (!row) return
    if (row.type === 'road') {
      for (const m of row.movers) {
        if (Math.abs(m.x - this.worldX) < m.half + PLAYER_HALF) {
          this.die()
          return
        }
      }
    } else if (row.type === 'water') {
      const log = row.movers.find((m) => Math.abs(m.x - this.worldX) <= m.half)
      if (!log) {
        this.die()
        return
      }
      this.worldX += row.dir * row.speed * dt
      if (Math.abs(this.worldX) > HALF + 1.4) this.die()
    }
  }

  private die(): void {
    if (!this.alive) return
    this.alive = false
    audio.play('die')
    this.emit({ type: 'gameover', score: this.score })
    this.emit({ type: 'state', state: 'over' })
  }

  private updatePlayerTransform(): void {
    if (this.hopping) {
      const e = Ease.outQuad(this.hopT)
      this.dispX = lerp(this.hopFrom.x, this.hopTo.x, e)
      this.dispZ = lerp(this.hopFrom.z, this.hopTo.z, e)
      this.dispY = HOP_HEIGHT * Math.sin(Math.PI * this.hopT)
    } else {
      this.dispX = this.worldX
      this.dispZ = this.row * CELL
      this.dispY = 0
    }

    const arc = this.hopping ? Math.sin(Math.PI * this.hopT) : 0
    this.player.position.set(this.dispX, this.dispY, this.dispZ)
    this.player.scale.set(1 - 0.12 * arc, 1 + 0.18 * arc, 1 - 0.12 * arc)
    this.player.rotation.y = this.yaw

    this.shadow.position.set(this.dispX, 0.02, this.dispZ)
    const s = Math.max(0.3, 1 - 0.5 * this.dispY)
    this.shadow.scale.setScalar(s)
  }

  private updateCamera(dt: number): void {
    this.camZ = lerp(this.camZ, this.dispZ, Math.min(1, dt * 5))
    this.camera.position.set(0, this.camY, this.camZ - this.camBack)
    this.camera.lookAt(0, 0.6, this.camZ + this.camLook)
  }
}
