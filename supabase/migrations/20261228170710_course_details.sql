-- Lo que llevaba el Excel de la semana y faltaba en los cursos: pax, código y uniforme. Todo es opcional,
-- así los cursos que ya existen no cambian. Los permisos de la tabla ya cubren las columnas nuevas.
alter table public.courses
  add column pax smallint check (pax between 1 and 9999),
  add column code text check (char_length(code) between 1 and 20),
  add column uniform text check (uniform in ('Negro', 'Verde'));
