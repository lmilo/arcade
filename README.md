# Pixel Pulse

Arcade web con **23 minijuegos** (20 en Canvas 2D y 3 en 3D con three.js), motor propio,
audio sintetizado, perfil con logros, ranking online y retos por enlace.

**Demo:** https://arcade-xi-sable.vercel.app

![Varios juegos de Pixel Pulse](docs/demo.gif)

<details>
<summary>English summary</summary>

Pixel Pulse is a browser arcade with 23 mini-games (20 on Canvas 2D, 3 on WebGL via three.js).
It runs on a small custom engine (fixed-step loop, input, WebAudio synthesised sound effects,
particles), keeps per-game records and achievements locally, and offers global leaderboards and
share-a-challenge links through Supabase (Postgres + Auth + RLS). All game names, art and sounds
are original: mechanics follow classic genres, nothing is copied from commercial titles.
Stack: Vite, React 19, TypeScript, three.js, Supabase, Vitest, deployed on Vercel.
To add a game, extend `Game` (or `Game3D`) and add one entry to `src/games/registry.ts`.

</details>

## Qué es

Un catálogo de juegos de género clásico (arcade, puzles, estrategia contra IA) con nombres,
arte y sonido propios. Todo el audio se sintetiza con WebAudio y todos los gráficos se dibujan
en código (Canvas, SVG o three.js): no hay sprites, fuentes ni sonidos de terceros.

- Récord local por juego, logros y perfil con avatar.
- Ranking global por juego con inicio de sesión (Supabase Auth).
- Retos por enlace: `/play/:id?reto=N&por=nombre`.
- Interfaz responsive, con control de teclado, ratón y táctil, y tema claro u oscuro.

## Catálogo

| Juego | Tipo | Mecánica |
|---|---|---|
| Snake | 2D | Crece sin morder tu cola; tres tamaños de tablero. |
| Bloques | 2D | Piezas que caen, rotación, reserva y pieza siguiente. |
| 2048 | 2D | Combina fichas; cuadrícula de 4×4, 5×5 o 6×6. |
| Ladrillos | 2D | Rompe ladrillos con poderes, debilidades y bloques duros. |
| Aleteo | 2D | Un solo botón para esquivar tuberías. |
| Invasores | 2D | Oleadas de enemigos que bajan en bloque. |
| Paletas | 2D | Duelo de paletas contra la IA con poderes en el campo. |
| Memory | 2D | Parejas por niveles; el tablero crece. |
| Buscaminas | 2D | Tres dificultades, primera casilla siempre segura. |
| Tic-Tac-Toe | 2D | Tres en raya contra la IA, con racha. |
| Cuatro en Línea | 2D | Cuatro en línea contra la IA, con racha. |
| Secuencia | 2D | Repite secuencias de color cada vez más largas. |
| Topos | 2D | Golpea topos contrarreloj. |
| Meteoros | 2D | Inercia, disparo y pantalla envolvente. |
| Esquiva | 2D | Esquiva la lluvia de bloques. |
| Estelas | 2D | Duelo de estelas en rejilla contra la IA. |
| Saltarín | 2D | Sube saltando entre plataformas. |
| Cruce | 2D | Cruza carriles con tráfico; cada nivel suma carriles. |
| Defensa | 2D | Intercepta misiles con explosiones. |
| Apaga Luces | 2D | Apaga el tablero antes de que acabe el tiempo. |
| Cruce 3D | 3D | Mundo infinito de césped, carreteras y ríos. |
| Tanque 3D | 3D | Duelo de tanques en primera persona. |
| Rail Shooter 3D | 3D | Nave sobre rieles: esquiva asteroides y dispara. |

## Cómo correrlo

Requisitos: Node 22 o superior. El modo online es opcional.

```bash
npm install
cp .env.example .env.local   # Project URL y anon key de Supabase (opcional)
npm run dev                  # http://localhost:5173
```

Sin `.env.local` la app funciona sin conexión: se juega y se guardan récords locales, y el
ranking se desactiva solo. El esquema de la base está en `supabase/schema.sql`.

```bash
npm run lint      # ESLint
npm test          # Vitest: lógica de juegos y registro
npm run build     # tsc + build de producción
```

## Arquitectura del motor

El motor es TypeScript puro, sin depender de React ni de ningún juego. El shell (React) solo
instancia el juego, le inyecta un `emit` y conduce su ciclo de vida.

```
src/
├─ engine/   Game, Game3D, Input, Renderer, GameLoop, Audio, Particles, Camera, Tween, glyphs
├─ games/    un directorio por juego + registry.ts (catálogo)
├─ app/      shell React: inicio, GameHost, perfil, ranking, ayuda, iconos SVG
├─ data/     store local, cliente Supabase, logros, ids heredados
└─ test/     utilidades compartidas por las pruebas
supabase/    schema.sql y migraciones
```

- **`Game`**: clase base de los juegos 2D (`update`, `render`, `reset`). Reporta al shell con
  `emit`: eventos `score`, `state` y `gameover`.
- **`Game3D`**: lo mismo sobre WebGL. Recibe el `<canvas>` y monta un `WebGLRenderer`; sus
  helpers están en `three-helpers.ts`. Se carga con `import()` dinámico, así que three.js
  queda en un chunk aparte y no pesa en los juegos 2D.
- **`Input`**: unifica teclado, puntero y gestos táctiles (swipe y toque corto). Los juegos de
  clic usan `Input.consumeTap()`.
- **`registry.ts`**: catálogo con la metadata (nombre, controles, ayuda) y la factoría de cada
  juego. Un juego nuevo hereda récords, logros, ranking y reto compartible.

## Cómo agregar un juego

1. Crea `src/games/<id>/<Nombre>.ts` con una clase que extienda `Game` (o `Game3D`).
2. Emite `{ type: 'score', value }` al puntuar y `{ type: 'gameover', score }` al terminar.
3. Agrega una entrada en `src/games/registry.ts` con `meta` (`id`, `name`, `tagline`,
   `controls`, `help`) y `create` (2D) o `load` (3D).
4. Dibuja su icono en `GAMES` de `src/app/components/Icon.tsx` y, si quieres logros por
   puntaje, agrégalo a `GAME_TIERS` en `src/data/achievements.ts`.
5. Añade una prueba para su lógica (`<Nombre>.test.ts`).

## Estado

Honesto: es un proyecto personal en evolución.

- Funciona: los 23 juegos, récords locales, logros, ranking y retos con Supabase, y el
  despliegue en Vercel.
- Los avatares son figuras vectoriales; el valor guardado en el perfil sigue siendo el
  identificador original.
- Las pruebas cubren la lógica pura de varios juegos y el registro, no el render ni el 3D.
- `server/` (FastAPI + SQLite) es un backend anterior, deprecado y sin uso: el online es
  Supabase directo.
- Al renombrar juegos cambiaron sus ids: las URL viejas redirigen y el progreso local se
  migra solo. Los récords online requieren aplicar
  `supabase/migrations/rename_game_ids.sql`.

## Stack

Vite, React 19, TypeScript, three.js, Supabase (Postgres, Auth y RLS), Vitest, GitHub Actions
y Vercel.

## Licencia

[MIT](LICENSE)
