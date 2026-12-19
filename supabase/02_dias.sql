-- =====================================================================
-- Tracker de Entrenamiento - Cambio 02: sesiones por nombre y tabla de días
-- Pégalo completo en Supabase > SQL Editor > New query > Run.
-- Se puede correr las veces que quieras: no borra ningún dato.
--
-- Qué hace:
--   1) sessions.dia acepta los nombres nuevos (torso_a, piernas_a,
--      torso_b, piernas_b) y TAMBIÉN los viejos (miercoles, jueves,
--      sabado, domingo), por si un celular con la versión vieja guarda.
--   2) Cambia las filas viejas al nombre nuevo.
--   3) Crea la tabla "ajustes" donde se guardan los días de cada sesión.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Nombres permitidos en sessions.dia (viejos y nuevos)
--    Se quita la regla anterior y se pone la nueva. Los datos no se tocan.
-- ---------------------------------------------------------------------
alter table public.sessions drop constraint if exists sessions_dia_check;
alter table public.sessions add constraint sessions_dia_check
  check (dia in ('torso_a', 'piernas_a', 'torso_b', 'piernas_b',
                 'miercoles', 'jueves', 'sabado', 'domingo'));

-- ---------------------------------------------------------------------
-- 2) Pasar las sesiones viejas al nombre nuevo
--    miercoles -> torso_a, jueves -> piernas_a,
--    sabado -> torso_b, domingo -> piernas_b
--    (si ya no hay viejas, no cambia nada)
-- ---------------------------------------------------------------------
update public.sessions
set dia = case dia
            when 'miercoles' then 'torso_a'
            when 'jueves'    then 'piernas_a'
            when 'sabado'    then 'torso_b'
            when 'domingo'   then 'piernas_b'
          end
where dia in ('miercoles', 'jueves', 'sabado', 'domingo');

-- ---------------------------------------------------------------------
-- 3) Tabla ajustes: una fila por ajuste
--    clave = 'dias', valor = {"torso_a":1,"piernas_a":2,"torso_b":4,"piernas_b":5}
--    (0 = domingo, 1 = lunes ... 6 = sábado)
-- ---------------------------------------------------------------------
create table if not exists public.ajustes (
  clave  text primary key,
  valor  jsonb not null
);

-- Días iniciales. Si ya existe la fila (porque ya elegiste tus días), NO la cambia.
insert into public.ajustes (clave, valor)
values ('dias', '{"torso_a": 1, "piernas_a": 2, "torso_b": 4, "piernas_b": 5}')
on conflict (clave) do nothing;

-- ---------------------------------------------------------------------
-- 4) Permisos: la página (rol "anon") puede leer, crear y editar. No borrar.
-- ---------------------------------------------------------------------
revoke all on public.ajustes from anon, authenticated;
grant select, insert, update on public.ajustes to anon;
grant all on public.ajustes to service_role;

alter table public.ajustes enable row level security;

drop policy if exists "pagina lee ajustes"   on public.ajustes;
drop policy if exists "pagina crea ajustes"  on public.ajustes;
drop policy if exists "pagina edita ajustes" on public.ajustes;

create policy "pagina lee ajustes"   on public.ajustes for select to anon using (true);
create policy "pagina crea ajustes"  on public.ajustes for insert to anon with check (true);
create policy "pagina edita ajustes" on public.ajustes for update to anon using (true) with check (true);

-- ---------------------------------------------------------------------
-- 5) Revisión: debe salir solo con nombres nuevos y tus días.
-- ---------------------------------------------------------------------
select dia, count(*) as sesiones from public.sessions group by dia order by dia;
