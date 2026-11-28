-- ---------------------------------------------------------------------------
-- GABA a 750 mg, la lista de quién atiende y las citas que se repiten
-- ---------------------------------------------------------------------------
--
-- Tres cambios pedidos juntos por la clínica:
--
--   1. GABA se receta de 750 mg, no de 500. Cambia solo el catálogo: las
--      recetas ya hechas se quedan como están (así lo pidió la clínica).
--   2. "Quién la atiende" deja de ser texto libre y sale de una lista que el
--      doctor mantiene en el panel (Doctores): nombres, apellidos, activo.
--   3. Una cita puede repetirse N semanas seguidas, el mismo día y a la misma
--      hora. Las N filas comparten `serie_id` para editarlas o borrarlas
--      juntas.

-- 1. GABA ---------------------------------------------------------------------

update catalogo_indicaciones
   set plantilla       = 'GABA 750 mg antes de dormir',
       plantilla_dosis = '750 mg'
 where id = 'sup-gaba';

-- 2. Quién atiende ------------------------------------------------------------
--
-- No es la tabla `doctores`: esa es de las cuentas que entran al panel. Acá van
-- los profesionales que atienden citas, tengan cuenta o no (una enfermera, un
-- médico invitado).
--
-- La cita guarda el nombre como texto en `citas.profesional`, no una llave a
-- esta tabla: si se borra a alguien de la lista, sus citas siguen diciendo
-- quién las atendió.

create table if not exists profesionales (
  id         uuid primary key default gen_random_uuid(),
  nombres    text not null check (length(trim(nombres)) > 0),
  apellidos  text not null check (length(trim(apellidos)) > 0),
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

comment on table profesionales is
  'Quién puede atender una cita. Lo mantiene el doctor desde el panel.';

alter table profesionales enable row level security;

drop policy if exists profesionales_doctor on profesionales;
create policy profesionales_doctor on profesionales
  for all to authenticated using (es_doctor()) with check (es_doctor());

-- 3. Citas que se repiten -----------------------------------------------------

alter table citas add column if not exists serie_id uuid;

create index if not exists citas_serie_idx on citas (serie_id)
  where serie_id is not null;

comment on column citas.serie_id is
  'Mismo valor en todas las citas que se agendaron juntas, una por semana. Null si es suelta.';
