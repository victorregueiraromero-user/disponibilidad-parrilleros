-- Eventos: tentativos, confirmados o cancelados, con el contacto de la compañía y cuánto antes llega el equipo.
-- Los que ya existen quedan confirmados y con la llegada a la hora de inicio, como hasta ahora.
alter table public.courses
  add column status text not null default 'Confirmado' check (status in ('Tentativo', 'Confirmado', 'Cancelado')),
  add column arrive_before smallint not null default 0 check (arrive_before between 0 and 240 and arrive_before % 30 = 0), -- minutos
  add column contact text check (char_length(contact) between 1 and 60),
  add column contact_phone text check (char_length(contact_phone) between 1 and 20);

-- El Maestro Parrillero de un evento es posible hasta que se confirma.
alter table public.course_needs add column confirmed boolean not null default false;

-- Teléfono de los maestros sin cuenta, una sola vez por persona. key es el nombre sin acentos ni mayúsculas (nameKey en src/lib/assign.ts).
create table public.guest_phones (
  key text primary key check (char_length(key) between 1 and 120),
  phone text not null check (char_length(phone) between 1 and 20)
);
revoke all on public.guest_phones from anon, authenticated;
grant select, insert, update, delete on public.guest_phones to authenticated;
alter table public.guest_phones enable row level security;
create policy "administrar teléfonos de maestros" on public.guest_phones for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));

-- El parrillero solo carga su disponibilidad: ya no lee eventos, asignaciones ni puestos. Así tampoco puede leer
-- el contacto de la compañía, que está en la misma tabla.
drop policy "ver los cursos a los que voy" on public.courses;
drop policy "ver mis asignaciones" on public.assignments;
drop policy "ver los puestos que sé hacer" on public.member_roles;
drop policy "ver los puestos si soy miembro" on public.roles;
