// Clases compartidas. Todo control mide al menos 44px de alto (min-h-11); texto de 16px para que iOS no haga zoom.
const press = "transition duration-150 active:scale-[.97] disabled:active:scale-100";
export const field = "min-h-11 w-full rounded-lg border border-edge bg-soft px-3 text-base";
export const primary = `${press} min-h-11 rounded-lg bg-go px-4 font-semibold text-bg shadow-[0_8px_20px_-12px_var(--color-go)] hover:bg-go-hi active:bg-go-lo disabled:opacity-60 disabled:hover:bg-go`;
export const secondary = `${press} min-h-11 rounded-lg bg-soft px-4 font-medium hover:bg-raise`;
// Secundario dentro de una tarjeta gris, para que no se pierda en ella.
export const onCard = `${press} min-h-11 rounded-lg bg-raise px-4 font-medium hover:bg-[#46413d]`;
// Borrar algo que no se puede recuperar.
export const danger = `${press} min-h-11 rounded-lg bg-acc px-4 font-semibold text-white hover:bg-[#b80018] disabled:opacity-60`;
// Un enlace con forma de botón.
export const link = "inline-flex items-center justify-center text-center";
// Flechas de semana y mes.
export const round = "grid size-11 shrink-0 place-items-center rounded-full bg-soft transition duration-150 hover:bg-raise active:scale-[.95]";
// Pantallas de una sola columna: en computadora no se estiran.
export const narrow = "lg:mx-auto lg:w-full lg:max-w-xl";
// Volver y Salir: no compiten con la acción principal de la pantalla.
export const quiet = `${press} inline-flex min-h-11 items-center rounded-lg px-3 text-mut hover:bg-soft hover:text-ink`;
