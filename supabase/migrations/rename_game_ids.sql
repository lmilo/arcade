-- Renombra los game_id de scores a los nombres propios (ver src/data/legacyIds.ts).
-- NO ejecutar a mano en producción: aplicar con el paso de deploy/migración revisado.
-- Seguro de repetir: tras la primera pasada no quedan ids viejos.
-- Si un usuario ya tiene marca en el id nuevo, se conserva la mayor.
begin;

with map(old_id, new_id) as (
  values
    ('tetris', 'bloques'),
    ('breakout', 'ladrillos'),
    ('flappy', 'aleteo'),
    ('invaders', 'invasores'),
    ('pong', 'paletas'),
    ('simon', 'secuencia'),
    ('asteroids', 'meteoros'),
    ('tron', 'estelas'),
    ('connect4', 'cuatroenlinea'),
    ('frogger', 'cruce'),
    ('crossy3d', 'cruce3d')
),
moved as (
  delete from public.scores s
  using map m
  where s.game_id = m.old_id
  returning s.user_id, m.new_id as game_id, s.score, s.updated_at
)
insert into public.scores (user_id, game_id, score, updated_at)
select user_id, game_id, score, updated_at from moved
on conflict (user_id, game_id) do update
  set score = greatest(public.scores.score, excluded.score),
      updated_at = greatest(public.scores.updated_at, excluded.updated_at);

commit;
