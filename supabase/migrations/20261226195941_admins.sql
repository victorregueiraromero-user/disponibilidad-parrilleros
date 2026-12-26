-- Admins desde la app. Solo el dueño (tabla owners) nombra o quita admins, y solo entre miembros aceptados.
-- Al dueño no lo puede quitar nadie desde la app. El dueño se marca por SQL; la app no puede escribir en owners.

create table public.owners (
  user_id uuid primary key references public.organizers (user_id) on delete cascade
);

create function public.is_owner() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.owners where user_id = (select auth.uid())) $$;

-- ¿Es dueño este usuario? Para la política de borrado: el dueño solo ve su propia fila de owners.
create function public.is_owner_id(uid uuid) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.owners where user_id = uid) $$;

revoke all on public.owners from anon, authenticated;
grant select on public.owners to authenticated;
grant insert, delete on public.organizers to authenticated;
revoke execute on function public.is_owner(), public.is_owner_id(uuid) from public, anon;
grant execute on function public.is_owner(), public.is_owner_id(uuid) to authenticated;

alter table public.owners enable row level security;

create policy "saber si soy dueño" on public.owners for select to authenticated
  using (user_id = (select auth.uid()));

drop policy "saber si organizo" on public.organizers;
create policy "saber si organizo, o ver todos si soy dueño" on public.organizers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));
create policy "nombrar admins" on public.organizers for insert to authenticated
  with check ((select public.is_owner())
    and exists (select 1 from public.members m where m.user_id = organizers.user_id));
create policy "quitar admins" on public.organizers for delete to authenticated
  using ((select public.is_owner()) and not public.is_owner_id(user_id));
