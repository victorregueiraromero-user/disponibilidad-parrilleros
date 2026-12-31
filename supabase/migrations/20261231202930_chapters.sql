-- Capítulos (lugares) y tres niveles: el administrador (owners) ve y cambia todo; el coordinador de capítulo (organizers,
-- con su capítulo) solo lo de su capítulo; el staff solo sus horarios. Ser Maestro Parrillero sigue siendo un puesto.
-- El capítulo se guarda por su nombre: courses.place ya lo era, y así solo pasa a ser uno de la lista.

create table public.chapters (
  name text primary key check (char_length(name) between 1 and 60)
);
insert into public.chapters select distinct place from public.courses;

alter table public.courses add constraint courses_place_fkey foreign key (place) references public.chapters (name) on update cascade;
-- El capítulo que cada quien elige al pedir acceso. Sin capítulo, solo lo ve el administrador.
alter table public.profiles add column chapter text references public.chapters (name) on update cascade;
-- El capítulo que coordina. Sin capítulo no ve nada, salvo que sea el administrador.
alter table public.organizers add column chapter text references public.chapters (name) on update cascade;
-- Si hoy hay un solo capítulo, todos son de ese.
update public.profiles set chapter = (select min(name) from public.chapters) where (select count(*) from public.chapters) = 1;

-- Las personas dejan de llamarse parrilleros, también en el puesto.
update public.roles set name = 'Staff' where lower(trim(name)) = 'parrillero'
  and not exists (select 1 from public.roles where lower(trim(name)) = 'staff');

-- El teléfono de un maestro sin cuenta es de cada capítulo.
alter table public.guest_phones add column chapter text references public.chapters (name) on update cascade;
alter table public.guest_phones drop constraint guest_phones_pkey;
insert into public.guest_phones (key, phone, chapter) select g.key, g.phone, c.name from public.guest_phones g cross join public.chapters c;
delete from public.guest_phones where chapter is null;
alter table public.guest_phones add primary key (chapter, key);

-- El capítulo que coordina quien entró; null si no coordina ninguno.
create function public.my_chapter() returns text
language sql stable security definer set search_path = ''
as $$ select chapter from public.organizers where user_id = (select auth.uid()) $$;

-- ¿Esta persona es de mi capítulo, o soy el administrador?
create function public.manages_person(uid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select public.is_owner() or exists (select 1 from public.profiles where id = uid and chapter = public.my_chapter()) $$;

revoke all on public.chapters from anon, authenticated;
grant select, insert, delete on public.chapters to authenticated;
grant update on public.organizers to authenticated;
revoke execute on function public.my_chapter(), public.manages_person(uuid) from public, anon;
grant execute on function public.my_chapter(), public.manages_person(uuid) to authenticated;

-- Los nombres los lee cualquiera que entró, para elegir el suyo al pedir acceso.
alter table public.chapters enable row level security;
create policy "ver los capítulos" on public.chapters for select to authenticated using (true);
create policy "crear capítulos" on public.chapters for insert to authenticated with check ((select public.is_owner()));
create policy "borrar capítulos" on public.chapters for delete to authenticated using ((select public.is_owner()));

-- Personas. El nombre también se ve si está en un evento de mi capítulo, aunque después haya cambiado de capítulo.
drop policy "ver mi perfil, o todos si organizo" on public.profiles;
create policy "ver mi perfil, los de mi capítulo o todos" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_owner()) or chapter = (select public.my_chapter())
    or exists (select 1 from public.assignments a where a.user_id = profiles.id));
-- Nadie se cambia solo de capítulo.
drop policy "editar mi perfil" on public.profiles;
create policy "editar perfiles" on public.profiles for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
alter policy "rechazar solicitudes" on public.profiles
  using (public.manages_person(id) and not public.is_owner_id(id));

drop policy "saber si me aceptaron, o ver todos si organizo" on public.members;
create policy "saber si me aceptaron, o ver los perfiles que veo" on public.members for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = members.user_id));
alter policy "aceptar solicitudes" on public.members with check (public.manages_person(user_id));
alter policy "quitar miembros" on public.members using (public.manages_person(user_id) and not public.is_owner_id(user_id));

drop policy "ver mi disponibilidad, o toda si organizo" on public.availability;
create policy "ver mi disponibilidad, la de mi capítulo o toda" on public.availability for select to authenticated
  using (user_id = (select auth.uid()) or public.manages_person(user_id));

-- Coordinadores: los nombra el administrador, siempre con su capítulo.
drop policy "nombrar admins" on public.organizers;
drop policy "quitar admins" on public.organizers;
create policy "nombrar coordinadores" on public.organizers for insert to authenticated
  with check ((select public.is_owner()) and chapter is not null
    and exists (select 1 from public.members m where m.user_id = organizers.user_id));
create policy "cambiar el capítulo que coordina" on public.organizers for update to authenticated
  using ((select public.is_owner()) and not public.is_owner_id(user_id)) with check ((select public.is_owner()) and chapter is not null);
create policy "quitar coordinadores" on public.organizers for delete to authenticated
  using ((select public.is_owner()) and not public.is_owner_id(user_id));

-- Los puestos son los mismos para todos los capítulos: los cambia el administrador.
drop policy "administrar puestos" on public.roles;
create policy "ver los puestos" on public.roles for select to authenticated using ((select public.is_organizer()));
create policy "administrar puestos" on public.roles for all to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));
alter policy "administrar quién sabe cada puesto" on public.member_roles
  using (public.manages_person(user_id)) with check (public.manages_person(user_id));

-- Eventos de mi capítulo. Lo demás sigue al evento: quien no lo ve tampoco ve ni cambia su equipo.
alter policy "administrar cursos" on public.courses
  using ((select public.is_owner()) or place = (select public.my_chapter()))
  with check ((select public.is_owner()) or place = (select public.my_chapter()));
alter policy "administrar lo que pide cada curso" on public.course_needs
  using (exists (select 1 from public.courses c where c.id = course_id))
  with check (exists (select 1 from public.courses c where c.id = course_id));
alter policy "administrar asignaciones" on public.assignments
  using (exists (select 1 from public.courses c where c.id = course_id))
  with check (exists (select 1 from public.courses c where c.id = course_id) and public.manages_person(user_id));
alter policy "administrar teléfonos de maestros" on public.guest_phones
  using ((select public.is_owner()) or chapter = (select public.my_chapter()))
  with check ((select public.is_owner()) or chapter = (select public.my_chapter()));
