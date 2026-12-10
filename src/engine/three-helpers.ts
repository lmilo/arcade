import * as THREE from 'three'
import { getTheme } from '../data/theme'

/** ¿La app está en tema oscuro? Las escenas 3D leen esto para fondo/niebla/materiales. */
export function isDark(): boolean {
  return getTheme() === 'dark'
}

/**
 * Libera de verdad la GPU: recorre el árbol disponiendo geometrías, materiales y sus
 * texturas. Imprescindible al destruir un juego 3D porque el navegador limita el número
 * de contextos/recursos WebGL vivos.
 */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>
    mesh.geometry?.dispose()
    const mat = mesh.material
    if (Array.isArray(mat)) mat.forEach(disposeMaterial)
    else if (mat) disposeMaterial(mat)
  })
}

function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material as unknown as Record<string, unknown>)) {
    if (value instanceof THREE.Texture) value.dispose()
  }
  material.dispose()
}

/** Luces estándar (ambiente + direccional con sombra) compartidas por las escenas 3D. */
export function addStandardLights(scene: THREE.Scene, { shadows = false } = {}): THREE.DirectionalLight {
  const ambient = new THREE.AmbientLight(0xffffff, isDark() ? 0.55 : 0.8)
  scene.add(ambient)
  const dir = new THREE.DirectionalLight(0xffffff, isDark() ? 0.9 : 1.1)
  dir.position.set(6, 12, 4)
  if (shadows) {
    dir.castShadow = true
    dir.shadow.mapSize.set(1024, 1024)
    const c = dir.shadow.camera
    c.near = 1
    c.far = 60
    c.left = -20
    c.right = 20
    c.top = 20
    c.bottom = -20
  }
  scene.add(dir)
  return dir
}
