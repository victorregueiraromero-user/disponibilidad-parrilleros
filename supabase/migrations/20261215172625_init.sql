-- Esquema inicial. Cada persona ve y edita solo lo suyo; quien organiza ve todo.
-- Acceso: cualquiera entra con enlace por correo y crea su perfil (= solicitud). Quien organiza
-- la acepta (fila en members) o la rechaza (borra el perfil; la persona puede volver a pedir).
-- Solo los miembros aceptados guardan disponibilidad.
-- Bloques: día * 28 + bloque de 30 min (0 = lunes 8:00, 195 = domingo 21:30), igual que src/lib/week.ts.

-- Nombre que ve quien organiza.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60)
);

-- Solicitudes aceptadas. Al borrar el perfil se borra también la aceptación.
create table public.members (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

-- Organizadores. Se agregan desde el panel de Supabase (SQL editor); la app no puede escribir aquí.
create table public.organizers (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- Disponibilidad de una persona en una semana (week_start es el lunes).
create table public.availability (
  user_id uuid not null references auth.users (id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  slots smallint[] not null default '{}'
    -- sin NULL y de una sola dimensión: con un NULL dentro, "all" da NULL y el CHECK lo dejaría pasar
    check (coalesce(array_ndims(slots), 1) = 1 and array_position(slots, null) is null
      and cardinality(slots) <= 196 and 0 <= all (slots) and 195 >= all (slots)),
  primary key (user_id, week_start)
);

create function public.is_organizer() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.organizers where user_id = (select auth.uid())) $$;

create function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members where user_id = (select auth.uid())) $$;

-- Lunes de la semana en curso en Ciudad de México.
create function public.current_week_start() returns date
language sql stable set search_path = ''
as $$ select date_trunc('week', now() at time zone 'America/Mexico_City')::date $$;

revoke all on public.profiles, public.members, public.organizers, public.availability from anon, authenticated;
grant select, insert, update on public.profiles, public.availability to authenticated;
grant delete on public.profiles to authenticated;
grant select, insert, delete on public.members to authenticated;
grant select on public.organizers to authenticated;
revoke execute on function public.is_organizer(), public.is_member(), public.current_week_start() from public, anon;
grant execute on function public.is_organizer(), public.is_member(), public.current_week_start() to authenticated;

alter table public.profiles enable row level security;
alter table public.members enable row level security;
alter table public.organizers enable row level security;
alter table public.availability enable row level security;

create policy "ver mi perfil, o todos si organizo" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_organizer()));
create policy "crear mi perfil" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "editar mi perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "rechazar solicitudes" on public.profiles for delete to authenticated
  using ((select public.is_organizer()));

create policy "saber si me aceptaron, o ver todos si organizo" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_organizer()));
create policy "aceptar solicitudes" on public.members for insert to authenticated
  with check ((select public.is_organizer()));
create policy "quitar miembros" on public.members for delete to authenticated
  using ((select public.is_organizer()));

create policy "saber si organizo" on public.organizers for select to authenticated
  using (user_id = (select auth.uid()));

create policy "ver mi disponibilidad, o toda si organizo" on public.availability for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_organizer()));
-- Solo miembros aceptados, y solo la semana en curso y la próxima.
create policy "cargar mi disponibilidad" on public.availability for insert to authenticated
  with check (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 7);
create policy "editar mi disponibilidad" on public.availability for update to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 7)
  with check (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 7);
