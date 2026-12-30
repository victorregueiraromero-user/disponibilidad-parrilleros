-- El Maestro Parrillero casi nunca tiene cuenta en la app: su nombre se escribe a mano en el puesto del curso.
-- Va en course_needs y no en courses porque esta tabla solo la lee quien organiza; así el nombre no lo ven los demás.
-- Es opcional y los permisos de la tabla ya cubren la columna nueva.
alter table public.course_needs
  add column guest text check (char_length(guest) between 1 and 60);
