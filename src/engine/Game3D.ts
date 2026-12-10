import * as THREE from 'three'
import type { Emit, Playable } from './Game'
import type { Input } from './Input'
import { disposeObject } from './three-helpers'

/**
 * Base de los juegos 3D (WebGL/Three.js). Hermana de `Game`, no su subclase: aquí no hay
 * `render(ctx: 2D)` ni `width/height` lógicos. Cumple `Playable`, así que el GameHost la
 * conduce con el MISMO loop, input y eventos que los juegos 2D; lo único distinto es el
 * sustrato de dibujo (WebGL en vez del Renderer 2D).
 *
 * El subtipo monta su `scene` y su `camera`; esta base aporta el `WebGLRenderer`, el render
 * por frame, el resize (físico + hook para la cámara) y la liberación de recursos GPU.
 */
export abstract class Game3D implements Playable {
  protected readonly emit: Emit
  protected readonly canvas: HTMLCanvasElement
  protected readonly renderer: THREE.WebGLRenderer
  protected readonly scene = new THREE.Scene()
  protected abstract camera: THREE.Camera

  constructor(emit: Emit, canvas: HTMLCanvasElement) {
    this.emit = emit
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    // Cap del DPR: en pantallas HiDPI el coste de fragment shading se dispara sin beneficio visible.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  }

  init(): void {}
  start(): void {}
  abstract update(dt: number, input: Input): void
  abstract reset(): void

  render(): void {
    this.renderer.render(this.scene, this.camera)
  }

  /**
   * Ajusta el buffer físico al tamaño del contenedor (CSS px). Los subtipos sobreescriben
   * para, además, actualizar el aspect de su cámara (llamando antes a `super.resize`).
   */
  resize(cssW: number, cssH: number): void {
    if (cssW <= 0 || cssH <= 0) return
    this.renderer.setSize(cssW, cssH, true)
  }

  destroy(): void {
    disposeObject(this.scene)
    this.scene.clear()
    this.renderer.dispose()
    // Fuerza la pérdida del contexto: lo libera de inmediato en vez de esperar al GC,
    // evitando agotar el límite (~16) de contextos WebGL al navegar entre juegos.
    this.renderer.forceContextLoss()
  }
}
