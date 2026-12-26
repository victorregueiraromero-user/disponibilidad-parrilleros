// Clases compartidas. Todo control mide al menos 44px de alto (min-h-11); texto de 16px para que iOS no haga zoom.
const press = "transition duration-150 active:scale-[.97] disabled:active:scale-100";
export const field = "min-h-11 w-full rounded-lg border border-edge bg-soft px-3 text-base";
export const primary = `${press} min-h-11 rounded-lg bg-acc px-4 font-semibold text-white shadow-[0_8px_20px_-12px_var(--color-acc)] hover:bg-acc-hi active:bg-acc-lo disabled:opacity-60 disabled:hover:bg-acc`;
export const secondary = `${press} min-h-11 rounded-lg bg-soft px-4 font-medium hover:bg-raise`;
// Secundario dentro de una tarjeta gris, para que no se pierda en ella.
export const onCard = `${press} min-h-11 rounded-lg bg-raise px-4 font-medium hover:bg-[#46413d]`;
// Volver y Salir: no compiten con la acción principal de la pantalla.
export const quiet = `${press} inline-flex min-h-11 items-center rounded-lg px-3 text-mut hover:bg-soft hover:text-ink`;
