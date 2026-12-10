import * as THREE from 'three'
import { Game3D } from '../../engine/Game3D'
import type { Emit } from '../../engine/Game'
import type { Input } from '../../engine/Input'
import { audio } from '../../engine/Audio'
import { lerp } from '../../engine/Tween'
import { addStandardLights, disposeObject, isDark } from '../../engine/three-helpers'

const BOUND_X = 5
const BOUND_Y = 3
const SHIP_Z = 0
const SPAWN_Z = -130
const DESPAWN_Z = 12
const SHIP_R = 0.7
const ENEMY_R = 0.85
const AST_R = 1.5
const LASER_R = 0.25
const LASER_SPEED = 95
const MOVE_SPEED = 10
const FIRE_COOLDOWN = 0.17
const SHIELD = 3
const STAR_COUNT = 420

interface Mover {
  mesh: THREE.Mesh
  x: number
  y: number
  z: number
  spin: number
  checked: boolean
  kind: 'enemy' | 'asteroid'
}

interface Laser {
  mesh: THREE.Mesh
  z: number
}

interface Palette {
  sky: number
  ship: number
  enemy: number
  asteroid: number
  laser: number
  star: number
  accent: number
}

const DARK: Palette = {
  sky: 0x060912,
  ship: 0x22d3ee,
  enemy: 0xff4d6d,
  asteroid: 0x8b94a6,
  laser: 0x9af7ff,
  star: 0xafc7ff,
  accent: 0x9b5cff,
}

const LIGHT: Palette = {
  sky: 0x8fb6e6,
  ship: 0x0e7490,
  enemy: 0xe11d48,
  asteroid: 0x6b7280,
  laser: 0x0891b2,
  star: 0xffffff,
  accent: 0x6d28d9,
}

/**
 * Rail shooter 3D (estilo Star Fox). La nave vuela hacia el fondo sobre un riel; tú la mueves
 * en el plano y disparas. Enemigos y asteroides se acercan: dispara a los enemigos para sumar
 * y esquiva los asteroides. Reusa el motor del arcade (score/state/gameover); el escudo se
 * muestra como pips fijados a la cámara.
 */
export class RailShooter3D extends Game3D {
  protected camera: THREE.PerspectiveCamera

  private readonly colors: Palette
  private readonly hud: THREE.Group
  private readonly pips: THREE.Mesh[] = []
  private readonly ship: THREE.Group
  private readonly movers: Mover[] = []
  private readonly lasers: Laser[] = []
  private readonly stars: THREE.Points
  private readonly starPos: Float32Array

  private sx = 0
  private sy = 0
  private prevSx = 0
  private bank = 0

  private shield = SHIELD
  private points = 0
  private score = 0
  private alive = true
  private started = false

  private time = 0
  private speed = 22
  private cooldown = 0
  private spawnTimer = 0.8
  private invuln = 0

  constructor(emit: Emit, canvas: HTMLCanvasElement) {
    super(emit, canvas)
    this.colors = isDark() ? DARK : LIGHT
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 240)
    this.scene.background = new THREE.Color(this.colors.sky)
    this.scene.fog = new THREE.Fog(this.colors.sky, 40, 135)
    addStandardLights(this.scene)

    // Campo de estrellas que se desplaza hacia la cámara (sensación de velocidad).
    this.starPos = new Float32Array(STAR_COUNT * 3)
    for (let i = 0; i < STAR_COUNT; i++) this.seedStar(i, true)
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(this.starPos, 3))
    this.stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: this.colors.star, size: 0.5, sizeAttenuation: true }),
    )
    this.scene.add(this.stars)

    this.ship = this.makeShip()
    this.scene.add(this.ship)

    this.hud = new THREE.Group()
    const pipGeo = new THREE.BoxGeometry(0.04, 0.04, 0.01)
    for (let i = 0; i < SHIELD; i++) {
      const pip = new THREE.Mesh(pipGeo, new THREE.MeshBasicMaterial({ color: this.colors.ship }))
      pip.position.set(-0.46 + i * 0.07, -0.3, -1)
      this.hud.add(pip)
      this.pips.push(pip)
    }
    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.006, 0.011, 18),
      new THREE.MeshBasicMaterial({ color: this.colors.accent, transparent: true, opacity: 0.7 }),
    )
    reticle.position.set(0, 0, -1)
    this.hud.add(reticle)
    this.camera.add(this.hud)
    this.scene.add(this.camera)

    this.reset()
  }

  start(): void {
    if (this.started || !this.alive) return
    this.started = true
    audio.play('start')
    this.emit({ type: 'state', state: 'playing' })
  }

  reset(): void {
    for (const m of this.movers) {
      this.scene.remove(m.mesh)
      disposeObject(m.mesh)
    }
    this.movers.length = 0
    for (const l of this.lasers) {
      this.scene.remove(l.mesh)
      disposeObject(l.mesh)
    }
    this.lasers.length = 0

    this.sx = 0
    this.sy = 0
    this.prevSx = 0
    this.bank = 0
    this.shield = SHIELD
    this.points = 0
    this.score = 0
    this.alive = true
    this.started = false
    this.time = 0
    this.speed = 22
    this.cooldown = 0
    this.spawnTimer = 0.8
    this.invuln = 0
    this.refreshPips()
    this.updateShip()
    this.updateCamera()

    this.emit({ type: 'score', value: 0 })
    this.emit({ type: 'state', state: 'ready' })
  }

  update(dt: number, input: Input): void {
    if (!this.alive) {
      if (input.consumeAction()) {
        this.reset()
        this.start()
      }
      this.scrollStars(dt * 0.4)
      this.updateCamera()
      return
    }
    if (!this.started) {
      if (input.consumeAction()) this.start()
      this.scrollStars(dt * 0.4)
      this.updateCamera()
      return
    }

    this.time += dt
    this.speed = Math.min(46, 22 + this.time * 0.6)
    if (this.invuln > 0) this.invuln -= dt
    if (this.cooldown > 0) this.cooldown -= dt

    this.handleInput(dt, input)
    this.scrollStars(dt)
    this.updateLasers(dt)
    this.updateMovers(dt)
    this.updateSpawning(dt)

    this.points += dt * 2
    const s = Math.floor(this.points)
    if (s !== this.score) {
      this.score = s
      this.emit({ type: 'score', value: this.score })
    }

    this.updateShip()
    this.updateCamera()
  }

  protected onResize(w: number, h: number): void {
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  // —— construcción ——

  private makeShip(): THREE.Group {
    const g = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.ConeGeometry(0.4, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: this.colors.ship, roughness: 0.4, metalness: 0.2, flatShading: true }),
    )
    body.rotation.x = -Math.PI / 2 // la punta mira hacia -Z (hacia el fondo)
    const wingGeo = new THREE.BoxGeometry(1.6, 0.08, 0.5)
    const wingMat = new THREE.MeshStandardMaterial({ color: this.colors.accent, roughness: 0.5 })
    const wing = new THREE.Mesh(wingGeo, wingMat)
    wing.position.z = 0.25
    g.add(body, wing)
    return g
  }

  private seedStar(i: number, anywhere: boolean): void {
    this.starPos[i * 3] = (Math.random() - 0.5) * 90
    this.starPos[i * 3 + 1] = (Math.random() - 0.5) * 55
    this.starPos[i * 3 + 2] = anywhere ? SPAWN_Z + Math.random() * (DESPAWN_Z - SPAWN_Z) : SPAWN_Z
  }

  // —— simulación ——

  private handleInput(dt: number, input: Input): void {
    const p = input.pointerXY()
    if (p) {
      this.sx = (p.x * 2 - 1) * BOUND_X
      this.sy = (1 - p.y * 2) * BOUND_Y
    } else {
      if (input.isDown('ArrowLeft') || input.isDown('KeyA')) this.sx -= MOVE_SPEED * dt
      if (input.isDown('ArrowRight') || input.isDown('KeyD')) this.sx += MOVE_SPEED * dt
      if (input.isDown('ArrowUp') || input.isDown('KeyW')) this.sy += MOVE_SPEED * dt
      if (input.isDown('ArrowDown') || input.isDown('KeyS')) this.sy -= MOVE_SPEED * dt
    }
    this.sx = THREE.MathUtils.clamp(this.sx, -BOUND_X, BOUND_X)
    this.sy = THREE.MathUtils.clamp(this.sy, -BOUND_Y, BOUND_Y)

    if (this.cooldown <= 0 && (input.isDown('Space') || input.consumeAction())) {
      this.fire()
    }
  }

  private fire(): void {
    this.cooldown = FIRE_COOLDOWN
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 1.4, 6),
      new THREE.MeshBasicMaterial({ color: this.colors.laser }),
    )
    mesh.rotation.x = Math.PI / 2
    mesh.position.set(this.sx, this.sy, SHIP_Z - 1)
    this.scene.add(mesh)
    this.lasers.push({ mesh, z: SHIP_Z - 1 })
    audio.play('bounce')
  }

  private spawnMover(): void {
    const kind: Mover['kind'] = Math.random() < 0.68 ? 'enemy' : 'asteroid'
    const x = (Math.random() - 0.5) * 2 * (BOUND_X + 1)
    const y = (Math.random() - 0.5) * 2 * (BOUND_Y + 0.6)
    let mesh: THREE.Mesh
    if (kind === 'enemy') {
      mesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.7, 1.5, 7),
        new THREE.MeshStandardMaterial({ color: this.colors.enemy, roughness: 0.45, flatShading: true }),
      )
      mesh.rotation.x = Math.PI / 2 // mira hacia la nave (+Z)
    } else {
      mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(AST_R, 0),
        new THREE.MeshStandardMaterial({ color: this.colors.asteroid, roughness: 0.95, flatShading: true }),
      )
    }
    mesh.position.set(x, y, SPAWN_Z)
    this.scene.add(mesh)
    this.movers.push({ mesh, x, y, z: SPAWN_Z, spin: (Math.random() - 0.5) * 2, checked: false, kind })
  }

  private removeMover(i: number): void {
    const m = this.movers[i]
    this.scene.remove(m.mesh)
    disposeObject(m.mesh)
    this.movers.splice(i, 1)
  }

  private removeLaser(i: number): void {
    const l = this.lasers[i]
    this.scene.remove(l.mesh)
    disposeObject(l.mesh)
    this.lasers.splice(i, 1)
  }

  private updateLasers(dt: number): void {
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      const l = this.lasers[i]
      l.z -= LASER_SPEED * dt
      l.mesh.position.z = l.z
      if (l.z < SPAWN_Z) {
        this.removeLaser(i)
        continue
      }
      let consumed = false
      for (let j = this.movers.length - 1; j >= 0; j--) {
        const m = this.movers[j]
        if (Math.abs(m.z - l.z) > 1.6) continue
        const dx = m.x - l.mesh.position.x
        const dy = m.y - l.mesh.position.y
        const r = (m.kind === 'enemy' ? ENEMY_R : AST_R) + LASER_R
        if (dx * dx + dy * dy < r * r) {
          if (m.kind === 'enemy') {
            this.removeMover(j)
            this.points += 6
            this.emit({ type: 'score', value: Math.floor(this.points) })
            audio.play('brick')
          }
          // los asteroides bloquean el láser pero no se destruyen
          consumed = true
          break
        }
      }
      if (consumed) this.removeLaser(i)
    }
  }

  private updateMovers(dt: number): void {
    for (let i = this.movers.length - 1; i >= 0; i--) {
      const m = this.movers[i]
      m.z += this.speed * dt
      m.mesh.position.z = m.z
      if (m.kind === 'asteroid') m.mesh.rotation.y += m.spin * dt

      // Comprobación de impacto al cruzar el plano de la nave (una sola vez).
      if (!m.checked && m.z >= SHIP_Z) {
        m.checked = true
        if (this.invuln <= 0) {
          const dx = m.x - this.sx
          const dy = m.y - this.sy
          const r = (m.kind === 'enemy' ? ENEMY_R : AST_R) + SHIP_R
          if (dx * dx + dy * dy < r * r) this.hitShip()
        }
      }

      if (m.z > DESPAWN_Z) this.removeMover(i)
    }
  }

  private updateSpawning(dt: number): void {
    this.spawnTimer -= dt
    if (this.spawnTimer <= 0) {
      this.spawnMover()
      this.spawnTimer = Math.max(0.35, 1.1 - this.time * 0.02)
    }
  }

  private hitShip(): void {
    this.shield -= 1
    this.invuln = 1.1
    this.refreshPips()
    if (this.shield <= 0) {
      this.alive = false
      audio.play('die')
      this.emit({ type: 'gameover', score: this.score })
      this.emit({ type: 'state', state: 'over' })
    } else {
      audio.play('lock')
    }
  }

  private refreshPips(): void {
    for (let i = 0; i < this.pips.length; i++) this.pips[i].visible = i < this.shield
  }

  private scrollStars(distance: number): void {
    const dz = this.speed * distance
    for (let i = 0; i < STAR_COUNT; i++) {
      const z = this.starPos[i * 3 + 2] + dz
      if (z > DESPAWN_Z) this.seedStar(i, false) // reaparece al fondo con nueva posición
      else this.starPos[i * 3 + 2] = z
    }
    ;(this.stars.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
  }

  private updateShip(): void {
    const targetBank = THREE.MathUtils.clamp((this.sx - this.prevSx) * 6, -0.5, 0.5)
    this.bank = lerp(this.bank, targetBank, 0.2)
    this.prevSx = this.sx
    this.ship.position.set(this.sx, this.sy, SHIP_Z)
    this.ship.rotation.z = -this.bank
    this.ship.rotation.y = this.bank * 0.5
  }

  private updateCamera(): void {
    this.camera.position.set(this.sx * 0.3, 1.1 + this.sy * 0.25, 8)
    this.camera.lookAt(this.sx * 0.5, 0.4 + this.sy * 0.4, -30)
  }
}
