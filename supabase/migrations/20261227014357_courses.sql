-- Cursos de un día: qué puestos hay que cubrir y quién va. Quien organiza lee y escribe todo;
-- cada persona ve solo los cursos a los que está asignada, su asignación y los puestos que sabe hacer.
-- El cupo y los choques de horario los controla la app, no la base.

-- Puestos: instructor, ayudante…
create table public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 1 and 40)
);

-- Qué puestos sabe hacer cada miembro.
create table public.member_roles (
  user_id uuid not null references public.members (user_id) on delete cascade,
  role_id uuid not null references public.roles (id) on delete cascade,
  primary key (user_id, role_id)
);

-- from_edge y to_edge son bordes de bloque de 30 min, igual que en src/lib/week.ts: 0 = 8:00, 28 = 22:00.
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  place text not null check (char_length(place) between 1 and 80),
  date date not null,
  from_edge smallint not null check (from_edge >= 0),
  to_edge smallint not null check (to_edge <= 28),
  check (from_edge < to_edge)
);

-- Cuántas personas de cada puesto necesita un curso. Un puesto usado en un curso no se puede borrar.
create table public.course_needs (
  course_id uuid not null references public.courses (id) on delete cascade,
  role_id uuid not null references public.roles (id),
  count smallint not null check (count >= 1),
  primary key (course_id, role_id)
);

-- Quién va a cada curso, con un solo puesto por persona. El puesto tiene que ser uno de los que pide el curso,
-- y no se puede quitar del curso mientras tenga gente asignada.
create table public.assignments (
  course_id uuid not null references public.courses (id) on delete cascade,
  user_id uuid not null references public.members (user_id) on delete cascade,
  role_id uuid not null,
  primary key (course_id, user_id),
  foreign key (course_id, role_id) references public.course_needs (course_id, role_id)
);

revoke all on public.roles, public.member_roles, public.courses, public.course_needs, public.assignments from anon, authenticated;
grant select, insert, update, delete on public.roles, public.courses, public.course_needs to authenticated;
grant select, insert, delete on public.member_roles, public.assignments to authenticated;

alter table public.roles enable row level security;
alter table public.member_roles enable row level security;
alter table public.courses enable row level security;
alter table public.course_needs enable row level security;
alter table public.assignments enable row level security;

create policy "administrar puestos" on public.roles for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));
create policy "administrar quién sabe cada puesto" on public.member_roles for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));
create policy "administrar cursos" on public.courses for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));
create policy "administrar lo que pide cada curso" on public.course_needs for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));
create policy "administrar asignaciones" on public.assignments for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));

create policy "ver los puestos si soy miembro" on public.roles for select to authenticated
  using ((select public.is_member()));
create policy "ver los puestos que sé hacer" on public.member_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "ver mis asignaciones" on public.assignments for select to authenticated
  using (user_id = (select auth.uid()));
create policy "ver los cursos a los que voy" on public.courses for select to authenticated
  using (exists (select 1 from public.assignments a where a.course_id = courses.id and a.user_id = (select auth.uid())));
