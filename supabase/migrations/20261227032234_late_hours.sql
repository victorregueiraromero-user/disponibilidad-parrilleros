-- El día pasa a terminar a las 24:00 en lugar de las 22:00.
-- Los bloques de 8:00 a 22:00 conservan su número (día * 28 + bloque, de 0 a 195), así los horarios guardados no cambian.
-- Los cuatro de 22:00 a 24:00 usan números nuevos: 196 + día * 4 + bloque (196 = lunes 22:00, 223 = domingo 23:30).
-- La app hace la conversión al leer y al guardar (fromSaved y toSaved en src/lib/week.ts).
alter table public.availability drop constraint availability_slots_check;
alter table public.availability add constraint availability_slots_check
  check (coalesce(array_ndims(slots), 1) = 1 and array_position(slots, null) is null
    and cardinality(slots) <= 224 and 0 <= all (slots) and 223 >= all (slots));

-- Bordes de un curso: 0 = 8:00, 32 = 24:00.
alter table public.courses drop constraint courses_to_edge_check;
alter table public.courses add constraint courses_to_edge_check check (to_edge <= 32);
