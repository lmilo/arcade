import * as THREE from 'three'
import { Game3D } from '../../engine/Game3D'
import type { Emit } from '../../engine/Game'
import type { Input } from '../../engine/Input'
import { audio } from '../../engine/Audio'
import { addStandardLights, disposeObject, isDark } from '../../engine/three-helpers'

const ARENA = 26 // semilado de la arena
const EYE = 0.85
const ROT_SPEED = 1.9
const MOVE_SPEED = 7
const PLAYER_R = 0.7
const ENEMY_R = 0.8
const BULLET_R = 0.18
const BULLET_SPEED = 28
const ENEMY_BULLET_SPEED = 14
const PLAYER_COOLDOWN = 0.34
const STANDOFF = 6.5 // distancia a la que el enemigo deja de acercarse y dispara
const LIVES = 3

interface Bullet {
  mesh: THREE.Mesh
  x: number
  z: number
  vx: number
  vz: number
  life: number
  fromPlayer: boolean
}

interface Enemy {
  group: THREE.Group
  x: number
  z: number
  fireTimer: number
}

interface Obstacle {
  x: number
  z: number
  r: number
}

interface Palette {
  sky: number
  gridA: number
  gridB: number
  ground: number
  player: number
  enemy: number
  enemyDark: number
  playerBullet: number
  enemyBullet: number
  obstacle: number
}

const DARK: Palette = {
  sky: 0x05070d,
  gridA: 0x18d0a0,
  gridB: 0x0c5e4b,
  ground: 0x08111a,
  player: 0x22d3ee,
  enemy: 0xff4d6d,
  enemyDark: 0xb5263f,
  playerBullet: 0x9af7ff,
  enemyBullet: 0xffb020,
  obstacle: 0x7c3aed,
}

const LIGHT: Palette = {
  sky: 0x9db4d4,
  gridA: 0x0d7a63,
  gridB: 0x86c4b4,
  ground: 0xcfdbe8,
  player: 0x0891b2,
  enemy: 0xe11d48,
  enemyDark: 0x9f1239,
  playerBullet: 0x0e7490,
  enemyBullet: 0xb45309,
  obstacle: 0x6d28d9,
}

/**
 * Tanque 3D (estilo Battlezone). Arena en primera persona con rejilla neón: giras, avanzas
 * y disparas a los tanques enemigos que se acercan. Reusa el motor del arcade (score/state/
 * gameover); las vidas se muestran como pips fijados a la cámara (HUD 3D).
 */
export class Tank3D extends Game3D {
  protected camera: THREE.PerspectiveCamera

  private readonly colors: Palette
  private readonly hud: THREE.Group
  private readonly pips: THREE.Mesh[] = []
  private readonly enemies: Enemy[] = []
  private readonly bullets: Bullet[] = []
  private readonly obstacles: Obstacle[] = []
  private readonly obstacleMeshes: THREE.Mesh[] = []

  private px = 0
  private pz = 0
  private yaw = 0
  private lives = LIVES
  private score = 0
  private alive = true
  private started = false

  private cooldown = 0
  private spawnTimer = 1.5
  private invuln = 0
  private shake = 0

  constructor(emit: Emit, canvas: HTMLCanvasElement) {
    super(emit, canvas)
    this.colors = isDark() ? DARK : LIGHT
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 220)
    this.scene.background = new THREE.Color(this.colors.sky)
    this.scene.fog = new THREE.Fog(this.colors.sky, 12, ARENA * 1.7)
    addStandardLights(this.scene)

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
      new THREE.MeshStandardMaterial({ color: this.colors.ground, roughness: 1 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.01
    this.scene.add(ground)

    const grid = new THREE.GridHelper(ARENA * 2, ARENA * 2, this.colors.gridA, this.colors.gridB)
    this.scene.add(grid)

    this.buildObstacles()

    // HUD fijado a la cámara: pips de vida + retícula central.
    this.hud = new THREE.Group()
    const pipGeo = new THREE.BoxGeometry(0.04, 0.04, 0.01)
    for (let i = 0; i < LIVES; i++) {
      const pip = new THREE.Mesh(pipGeo, new THREE.MeshBasicMaterial({ color: this.colors.player }))
      pip.position.set(-0.46 + i * 0.07, -0.3, -1)
      this.hud.add(pip)
      this.pips.push(pip)
    }
    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.006, 0.011, 18),
      new THREE.MeshBasicMaterial({ color: this.colors.player, transparent: true, opacity: 0.7 }),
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
    for (const e of this.enemies) {
      this.scene.remove(e.group)
      disposeObject(e.group)
    }
    this.enemies.length = 0
    for (const b of this.bullets) {
      this.scene.remove(b.mesh)
      disposeObject(b.mesh)
    }
    this.bullets.length = 0

    this.px = 0
    this.pz = 0
    this.yaw = 0
    this.lives = LIVES
    this.score = 0
    this.alive = true
    this.started = false
    this.cooldown = 0
    this.spawnTimer = 1.5
    this.invuln = 0
    this.shake = 0
    this.refreshPips()

    this.updateCamera()
    this.emit({ type: 'score', value: 0 })
    this.emit({ type: 'state', state: 'ready' })
  }

  update(dt: number, input: Input): void {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.5)

    if (!this.alive) {
      if (input.consumeAction()) {
        this.reset()
        this.start()
      }
      this.updateCamera()
      return
    }
    if (!this.started) {
      if (input.consumeAction()) this.start()
      this.updateCamera()
      return
    }

    if (this.invuln > 0) this.invuln -= dt
    if (this.cooldown > 0) this.cooldown -= dt

    this.handleInput(dt, input)
    this.updateBullets(dt)
    this.updateEnemies(dt)
    this.updateSpawning(dt)
    this.updateCamera()
  }

  resize(w: number, h: number): void {
    super.resize(w, h)
    if (w <= 0 || h <= 0) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }

  // —— construcción ——

  private buildObstacles(): void {
    const geo = new THREE.ConeGeometry(1.1, 1.8, 4)
    const mat = new THREE.MeshStandardMaterial({ color: this.colors.obstacle, roughness: 0.6, flatShading: true })
    const spots = [
      [8, 6],
      [-10, 9],
      [12, -8],
      [-7, -11],
      [0, 14],
      [-15, -3],
      [16, 4],
    ]
    for (const [x, z] of spots) {
      const m = new THREE.Mesh(geo, mat)
      m.position.set(x, 0.9, z)
      m.rotation.y = Math.PI / 4
      this.scene.add(m)
      this.obstacleMeshes.push(m)
      this.obstacles.push({ x, z, r: 1.2 })
    }
  }

  private makeEnemy(x: number, z: number): Enemy {
    const group = new THREE.Group()
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 0.7, 1.6),
      new THREE.MeshStandardMaterial({ color: this.colors.enemy, roughness: 0.5, flatShading: true }),
    )
    body.position.y = 0.5
    const turret = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.5, 0.8),
      new THREE.MeshStandardMaterial({ color: this.colors.enemyDark, roughness: 0.5 }),
    )
    turret.position.y = 1.0
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 1.1, 8),
      new THREE.MeshStandardMaterial({ color: this.colors.enemyDark, roughness: 0.5 }),
    )
    barrel.rotation.x = Math.PI / 2
    barrel.position.set(0, 1.0, 0.9)
    group.add(body, turret, barrel)
    group.position.set(x, 0, z)
    this.scene.add(group)
    return { group, x, z, fireTimer: 1.5 + Math.random() * 1.5 }
  }

  // —— simulación ——

  private forward(): { x: number; z: number } {
    return { x: Math.sin(this.yaw), z: Math.cos(this.yaw) }
  }

  private blockedByObstacle(x: number, z: number, r: number): boolean {
    for (const o of this.obstacles) {
      const dx = x - o.x
      const dz = z - o.z
      if (dx * dx + dz * dz < (o.r + r) * (o.r + r)) return true
    }
    return false
  }

  private handleInput(dt: number, input: Input): void {
    let turn = 0
    let move = 0
    if (input.isDown('ArrowLeft') || input.isDown('KeyA')) turn += 1
    if (input.isDown('ArrowRight') || input.isDown('KeyD')) turn -= 1
    if (input.isDown('ArrowUp') || input.isDown('KeyW')) move += 1
    if (input.isDown('ArrowDown') || input.isDown('KeyS')) move -= 1

    // Dirección táctil/ratón: zonas a izquierda/derecha giran, mitad superior avanza.
    const p = input.pointerXY()
    if (p) {
      if (p.x < 0.4) turn += 1
      else if (p.x > 0.6) turn -= 1
      if (p.y < 0.55) move += 1
    }

    this.yaw += turn * ROT_SPEED * dt

    if (move !== 0) {
      const f = this.forward()
      const nx = THREE.MathUtils.clamp(this.px + f.x * move * MOVE_SPEED * dt, -(ARENA - 1), ARENA - 1)
      const nz = THREE.MathUtils.clamp(this.pz + f.z * move * MOVE_SPEED * dt, -(ARENA - 1), ARENA - 1)
      if (!this.blockedByObstacle(nx, nz, PLAYER_R)) {
        this.px = nx
        this.pz = nz
      }
    }

    if (this.cooldown <= 0 && (input.isDown('Space') || input.consumeAction())) {
      this.fire()
    }
  }

  private fire(): void {
    this.cooldown = PLAYER_COOLDOWN
    const f = this.forward()
    this.spawnBullet(this.px + f.x, this.pz + f.z, f.x * BULLET_SPEED, f.z * BULLET_SPEED, true)
    this.shake = Math.min(1, this.shake + 0.18)
    audio.play('launch')
  }

  private spawnBullet(x: number, z: number, vx: number, vz: number, fromPlayer: boolean): void {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(BULLET_R, 8, 8),
      new THREE.MeshBasicMaterial({ color: fromPlayer ? this.colors.playerBullet : this.colors.enemyBullet }),
    )
    mesh.position.set(x, 0.55, z)
    this.scene.add(mesh)
    this.bullets.push({ mesh, x, z, vx, vz, life: 2.2, fromPlayer })
  }

  private removeBullet(i: number): void {
    const b = this.bullets[i]
    this.scene.remove(b.mesh)
    disposeObject(b.mesh)
    this.bullets.splice(i, 1)
  }

  private removeEnemy(i: number): void {
    const e = this.enemies[i]
    this.scene.remove(e.group)
    disposeObject(e.group)
    this.enemies.splice(i, 1)
  }

  private updateBullets(dt: number): void {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i]
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.life -= dt
      b.mesh.position.set(b.x, 0.55, b.z)

      if (b.life <= 0 || Math.abs(b.x) > ARENA + 2 || Math.abs(b.z) > ARENA + 2) {
        this.removeBullet(i)
        continue
      }
      if (this.blockedByObstacle(b.x, b.z, BULLET_R)) {
        this.removeBullet(i)
        continue
      }

      if (b.fromPlayer) {
        let hit = false
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j]
          if (dist2(b.x, b.z, e.x, e.z) < (ENEMY_R + BULLET_R) * (ENEMY_R + BULLET_R)) {
            this.removeEnemy(j)
            this.score += 1
            this.emit({ type: 'score', value: this.score })
            audio.play('brick')
            hit = true
            break
          }
        }
        if (hit) this.removeBullet(i)
      } else if (this.invuln <= 0 && dist2(b.x, b.z, this.px, this.pz) < (PLAYER_R + BULLET_R) * (PLAYER_R + BULLET_R)) {
        this.removeBullet(i)
        this.hitPlayer()
      }
    }
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i]
      const dx = this.px - e.x
      const dz = this.pz - e.z
      const d = Math.hypot(dx, dz) || 1
      e.group.rotation.y = Math.atan2(dx, dz)

      if (d > STANDOFF) {
        const sp = (2.4 + Math.min(this.score, 30) * 0.04) * dt
        e.x += (dx / d) * sp
        e.z += (dz / d) * sp
        e.group.position.set(e.x, 0, e.z)
      }

      if (this.invuln <= 0 && d < PLAYER_R + ENEMY_R) {
        this.removeEnemy(i)
        this.hitPlayer()
        continue
      }

      e.fireTimer -= dt
      if (e.fireTimer <= 0 && d < ARENA * 1.4) {
        e.fireTimer = 1.8 + Math.random() * 1.8
        this.spawnBullet(e.x + (dx / d), e.z + (dz / d), (dx / d) * ENEMY_BULLET_SPEED, (dz / d) * ENEMY_BULLET_SPEED, false)
      }
    }
  }

  private updateSpawning(dt: number): void {
    this.spawnTimer -= dt
    const maxAlive = Math.min(5, 2 + Math.floor(this.score / 5))
    if (this.spawnTimer <= 0 && this.enemies.length < maxAlive) {
      const ang = Math.random() * Math.PI * 2
      const dist = 16 + Math.random() * 7
      const x = THREE.MathUtils.clamp(this.px + Math.cos(ang) * dist, -(ARENA - 1), ARENA - 1)
      const z = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * dist, -(ARENA - 1), ARENA - 1)
      this.enemies.push(this.makeEnemy(x, z))
      this.spawnTimer = Math.max(1.1, 3.2 - this.score * 0.05)
    }
  }

  private hitPlayer(): void {
    this.lives -= 1
    this.invuln = 1.2
    this.shake = 1
    this.refreshPips()
    audio.play('die')
    if (this.lives <= 0) {
      this.alive = false
      this.emit({ type: 'gameover', score: this.score })
      this.emit({ type: 'state', state: 'over' })
    }
  }

  private refreshPips(): void {
    for (let i = 0; i < this.pips.length; i++) this.pips[i].visible = i < this.lives
  }

  private updateCamera(): void {
    const f = this.forward()
    let ox = 0
    let oy = 0
    if (this.shake > 0) {
      ox = (Math.random() - 0.5) * this.shake * 0.25
      oy = (Math.random() - 0.5) * this.shake * 0.25
    }
    this.camera.position.set(this.px + ox, EYE + oy, this.pz)
    this.camera.lookAt(this.px + f.x, EYE + oy, this.pz + f.z)
  }
}

function dist2(ax: number, az: number, bx: number, bz: number): number {
  const dx = ax - bx
  const dz = az - bz
  return dx * dx + dz * dz
}
