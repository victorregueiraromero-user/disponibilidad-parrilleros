-- Cada quien puede cargar desde la semana en curso hasta 4 semanas por delante (antes, solo la próxima).
alter policy "cargar mi disponibilidad" on public.availability
  with check (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 28);
alter policy "editar mi disponibilidad" on public.availability
  using (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 28)
  with check (user_id = (select auth.uid()) and (select public.is_member())
    and week_start between (select public.current_week_start()) and (select public.current_week_start()) + 28);
