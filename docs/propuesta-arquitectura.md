# Propuesta de arquitectura para crecer

Estado: **propuesta, sin aprobar**. Nada de esto está hecho. Cómo funciona la app hoy está en [arquitectura.md](arquitectura.md). Precios en USD, consultados el 29 y 30 de diciembre de 2026.

## En corto

1. **Supabase se queda** como base de datos, inicio de sesión y permisos.
2. **La app sigue siendo estática y sin servidor propio.** Lo que necesite un servidor (avisos, tareas programadas) va en Supabase.
3. **Cloudflare es opcional y solo cambia dónde se publica la página.** Hace falta si el repo pasa a privado sin pagar GitHub Pro, si se quiere una vista previa antes de publicar o si la app se vende.
4. **Lo primero son los respaldos y una base de pruebas**, con o sin Cloudflare. Hoy no existe ninguno de los dos.
5. **Cada mejora se hace cuando se cumple su señal**, no antes.

## Cómo quedaría

**Cuando alguien usa la app**

```mermaid
flowchart LR
  P(["<b>Teléfono o computadora</b>"]):::persona
  W["<b>La página</b><br/>GitHub Pages o Cloudflare"]:::pagina
  G["<b>Google</b><br/>confirma quién es"]:::google
  S[("<b>Supabase</b><br/>sesión, datos y permisos<br/>después, avisos automáticos")]:::datos
  B["<b>Respaldo</b><br/>cifrado, fuera del repo"]:::copia

  P -->|1. descarga la app| W
  P -->|2. entra| G
  P ==>|3. lee y guarda| S
  S -->|copia| B

  classDef persona fill:#F2EFE9,stroke:#A9A39B,stroke-width:2px,color:#1C1B1A
  classDef pagina fill:#E9A23B,stroke:#9A6312,stroke-width:2px,color:#1C1B1A
  classDef google fill:#8AB4F8,stroke:#2F5FA8,stroke-width:2px,color:#1C1B1A
  classDef datos fill:#3AA457,stroke:#1E6B35,stroke-width:2px,color:#10130F
  classDef copia fill:#C9B6F2,stroke:#6A4FB0,stroke-width:2px,color:#1C1B1A
```

**Cuando se publica un cambio**, todo desde GitHub Actions

```mermaid
flowchart LR
  A["<b>1. Pruebas</b><br/>código y permisos"]:::persona
  R["<b>2. Respaldo</b><br/>si hay migración"]:::copia
  M[("<b>3. Migración</b><br/>en Supabase")]:::datos
  G["<b>4. GitHub Pages</b><br/>hoy"]:::pagina
  C["<b>4. Cloudflare</b><br/>opcional"]:::opcional

  A --> R --> M --> G
  M -.-> C

  classDef persona fill:#F2EFE9,stroke:#A9A39B,stroke-width:2px,color:#1C1B1A
  classDef pagina fill:#E9A23B,stroke:#9A6312,stroke-width:2px,color:#1C1B1A
  classDef datos fill:#3AA457,stroke:#1E6B35,stroke-width:2px,color:#10130F
  classDef copia fill:#C9B6F2,stroke:#6A4FB0,stroke-width:2px,color:#1C1B1A
  classDef opcional fill:#FFF3DC,stroke:#9A6312,stroke-width:2px,color:#1C1B1A,stroke-dasharray:6 4
```

Se publica en un solo lugar: GitHub Pages o Cloudflare. Mientras un cambio está en revisión, se prueba contra una base de Supabase aparte, sin datos reales.

Colores: ámbar es la página, azul Google, verde los datos y morado los respaldos. El borde punteado es lo opcional.

### Reglas para no quedar atados

- **El mismo `dist/` sirve en cualquier alojamiento.** La app ya usa rutas relativas (`base: "./"`) y HashRouter, así que mudarse no cambia el código.
- **GitHub Actions prueba y arma; el alojamiento solo recibe archivos.** Cloudflare no necesita acceso al repo.
- **Nada de lógica ni datos en Cloudflare** (Workers con código, D1, KV). Si se usa, solo entrega archivos, y dejarlo cuesta cambiar un paso del workflow.
- **Los permisos viven en Postgres (RLS)** y se prueban con las migraciones reales, como hoy.
- **El esquema cambia solo con migraciones del repo**, nunca a mano en el panel.

## Dónde publicar

| | GitHub Pages, repo público (hoy) | GitHub Pages con GitHub Pro | Cloudflare |
|---|---|---|---|
| Costo al mes | $0 | $4 | $0 |
| Repo privado | No | Sí | Sí |
| Vista previa antes de publicar | No | No | Sí |
| Encabezados de seguridad propios | No | No | Sí (`_headers`) |
| Vender la app como servicio | [No permitido](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | No permitido | Revisar sus condiciones antes de vender |
| Trabajo para cambiar | Ninguno | Pagar el plan | Unas horas, y avisar la dirección nueva |

**Recomendación:** seguir en GitHub Pages mientras el repo sea público. Pasar a Cloudflare antes de volverlo privado, porque con el plan gratuito [GitHub retira el sitio en cuanto el repo se vuelve privado](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility). Si lo único que importa es el repo privado y no se quiere mover nada, GitHub Pro es lo más simple.

**Qué protege el repo privado, y qué no.** Oculta el código, el historial y la documentación. No oculta la app: su JavaScript y la clave pública de Supabase llegan a cada teléfono, con cualquier alojamiento. Los datos los protege RLS. Tampoco borra lo que alguien ya haya copiado.

### Si se elige Cloudflare

Cloudflare tiene dos productos para esto, Pages y Workers. Conviene **Workers con archivos estáticos**: Cloudflare mantiene Pages, pero [recomienda empezar en Workers](https://blog.cloudflare.com/full-stack-development-on-cloudflare-workers/) y ahí pone las mejoras. Los [archivos estáticos no se cobran ni tienen tope de visitas](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

El archivo de configuración sería este (`wrangler.jsonc`). Se probó en local con Wrangler 4.177.0 y la app compilada; falta publicarlo en una cuenta real:

```jsonc
{
  "name": "disponibilidad-parrilleros",
  "compatibility_date": "2026-12-30",
  "preview_urls": true,
  "assets": {"directory": "./dist"}
}
```

**Mudanza sin cortar el servicio**

1. Crear la cuenta de Cloudflare y un token con el permiso "Edit Cloudflare Workers", limitado a esa cuenta. *(Victor)*
2. Guardar `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` como secretos en GitHub, nunca en el repo. *(Victor)*
3. Agregar `wrangler.jsonc` y un paso en Actions que publique `dist/` [con Wrangler](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/). GitHub Pages sigue publicando igual. *(PR)*
4. Agregar la dirección nueva a los orígenes de JavaScript del cliente de Google. *(Victor)*
5. Probar con una cuenta real en la dirección nueva: entrar, cargar una semana, crear un evento y compartir. Todos tendrán que entrar otra vez con Google; sus datos no cambian.
6. Avisar la dirección nueva y dejar en la anterior una página que lleve a la nueva durante unas semanas. *(PR)*
7. Quitar la publicación en GitHub Pages y, al final, volver privado el repo. Desde ese momento la dirección vieja deja de funcionar. *(PR y Victor)*

**Para regresar:** hasta el paso 6, basta con volver a compartir la dirección anterior. Después del paso 7 hay que hacer público el repo o pagar GitHub Pro.

**Dominio propio (opcional).** Con un dominio, la dirección no vuelve a cambiar aunque cambie el alojamiento. Si se va a comprar, conviene hacerlo antes del paso 6, para avisar una sola vez. En Workers, el dominio tiene que usar los servidores de nombres de Cloudflare.

**Vistas previas.** Hay dos detalles que resolver:

- Google [no acepta comodines](https://support.google.com/cloud/answer/15549257?hl=en) en los orígenes, así que el inicio de sesión fallaría en una dirección distinta por PR. Propuesta: una sola vista previa con nombre fijo, `pruebas`, que muestra el último PR.
- Son [públicas por defecto](https://developers.cloudflare.com/workers/previews/) y usarían la base real si no se cambia. Tienen que apuntar siempre a la base de pruebas.

## Ambientes

| | Local | Pruebas | Producción |
|---|---|---|---|
| Página | `npm run dev` | Vista previa `pruebas` (solo con Cloudflare) | GitHub Pages o Cloudflare |
| Base | La de pruebas | Segundo proyecto gratuito de Supabase | El proyecto actual |
| Datos | Inventados | Inventados | Reales |

El plan gratuito de Supabase permite 2 proyectos activos y hoy se usa 1. El de pruebas se va a pausar cuando no se use; se reactiva desde el panel. Los eventos "Prueba:" que hoy están en la base real pasarían ahí.

## Publicar un cambio

Hoy la migración se aplica a mano antes del merge. Propuesta:

1. **En cada PR:** typecheck, pruebas (incluidas las de permisos) y build, como hoy. Si trae migración, se aplica antes a la base de pruebas.
2. **En `main`, en este orden:** pruebas, respaldo si hay migración, `supabase db push` y publicar la página. Si un paso falla, los siguientes no corren.
3. **Cada migración tiene que funcionar con la versión anterior de la app**, porque hay teléfonos que la tienen abierta. Primero se agrega lo nuevo; lo viejo se quita en otro PR posterior.

`supabase db push` usa el nombre del archivo como versión, así que ya no harían falta los commits que renombran migraciones. Antes de activarlo hay que comprobar que el historial de Supabase coincide con `supabase/migrations/`. Requiere el token y la contraseña de la base como secretos de GitHub, disponibles solo en el trabajo de `main`.

**Volver atrás:** la página se regresa revirtiendo el PR. La base no se regresa: se corrige con otra migración, y el respaldo es el último recurso.

## Respaldos

El plan gratuito de Supabase [no incluye respaldos](https://supabase.com/pricing). Si se borra algo por error, hoy no hay cómo recuperarlo.

- **Ahora:** una copia con `supabase db dump` cada semana y antes de cada migración, guardada fuera del repo.
- **Con el repo privado:** la misma copia automática desde Actions, cifrada y en un almacenamiento privado.
- **Cuando la operación dependa de la app:** Supabase Pro, con copias diarias que se guardan 7 días.

La copia lleva correos, nombres y teléfonos. **Nunca va en el repo ni como archivo de Actions mientras el repo sea público** ([advertencia de Supabase](https://supabase.com/docs/guides/deployment/ci/backups)). Un respaldo cuenta como tal cuando se restauró al menos una vez, en una base temporal que después se borra (lleva datos reales, así que no va en la de pruebas).

## Seguridad y privacidad

- **Permisos:** cada tabla nueva entra con RLS, políticas y pruebas para participante, admin, dueño y alguien sin sesión.
- **Claves:** en el frontend, solo las públicas. La clave secreta de Supabase queda en Supabase; los tokens de publicación, en los secretos de GitHub, con el permiso mínimo.
- **Cuentas:** verificación en dos pasos en GitHub, Supabase, Google Cloud y Cloudflare. Hoy todo depende de una sola persona; conviene una segunda con acceso de emergencia.
- **Aviso de privacidad:** `public/privacidad.html` todavía no menciona los teléfonos de los Maestros Parrilleros ni el contacto de la compañía, que ya se guardan. Hay que actualizarlo.
- **Conservación:** falta decidir cuánto tiempo se guardan horarios y teléfonos. Propuesta: 12 meses.
- **Encabezados:** con Cloudflare se puede limitar desde dónde carga código la página (CSP) e impedir que otro sitio la incruste. Hay que probarlo con el botón de Google, que abre una ventana emergente.

## Qué cambia al crecer

| Señal | Qué se hace | Tarea |
|---|---|---|
| Ya, sin esperar | Respaldo semanal, base de pruebas y aviso de privacidad al día | MVP-5, y dos por crear |
| La siguiente migración, con la base de pruebas lista | Migraciones desde Actions | MVP-6 |
| Alguien reporta un error que no podemos reproducir | Registro de errores, sin nombres, teléfonos ni horarios | MVP-7 |
| Repo privado, vista previa o venta | Cloudflare | Por crear |
| Dos admins asignan gente a la vez | Pasar asignar y guardar evento a funciones de Postgres | Por crear |
| Recordar por WhatsApp a mano ya cansa | Avisos automáticos | MVP-8 |
| Se paga por horas trabajadas | Asistencia y horas | MVP-9 |
| Más de 50 personas, o Calendario tarda | Buscador y consultas por fechas | MVP-11 |
| La operación se detiene si la app falla | Supabase Pro | Por crear |
| Segunda sede o primer cliente externo | Separar los datos por organización | MVP-10 y MVP-15 |

### Detalle de los cambios de fondo

**Asignar y guardar en la base.** Hoy el cupo y los choques de horario los revisa la app, y guardar un evento son varias consultas seguidas. Dos admins a la vez podrían poner a la misma persona en dos eventos, y un corte de conexión puede dejar un evento a medias. Una función de Postgres lo hace todo o nada, y revisa el choque en el momento de guardar.

**Avisos.** Una [tarea programada de Supabase](https://supabase.com/docs/guides/functions/schedule-functions) llama a una función que busca a quién avisar y envía el mensaje. El plan gratuito incluye 500,000 llamadas al mes. Hace falta una tabla de avisos enviados, para no repetirlos, y el permiso de cada persona. Falta elegir canal: el correo es el más simple, y WhatsApp automático requiere una cuenta de empresa y cobra por mensaje. "Recordar" se queda como está mientras tanto.

**Más personas y más historia.** Calendario pide todos los eventos y asignaciones desde el inicio, y crece cada mes. El cambio es pedir solo el rango de fechas visible, con un índice por fecha. Con 200 personas la base sigue siendo pequeña: unas 10,400 filas de horarios al año, muy por debajo de los 500 MB.

**Sedes y clientes.** Son el mismo problema: hoy un admin ve todo. Cambia los permisos de todas las tablas, así que conviene diseñarlo una sola vez para los dos casos:

- `organizations` y `sites`, y una columna `org_id` en cada tabla con datos.
- Membresía con rol (participante, admin, dueño) por organización, en lugar de `members`, `organizers` y `owners` globales.
- `is_organizer()` pasa a preguntar por una organización, y las políticas la comparan con la de cada fila.
- Pruebas de que alguien de la organización A no lee ni escribe nada de la B.

Con 1 o 2 clientes es más simple un proyecto de Supabase por cliente. Desde el tercero conviene la base compartida. No vale la pena agregar `org_id` antes de que exista la segunda organización.

## Costos

| Etapa | Alojamiento | Supabase | Total al mes |
|---|---|---|---|
| Hoy | GitHub Pages, $0 | Gratis | $0 |
| Repo privado | Cloudflare, $0 (o GitHub Pro, $4) | Gratis | $0 a $4 |
| La operación depende de la app | Cloudflare, $0 | Pro, desde $25 | desde $25 |
| Venta, un proyecto por cliente | Cloudflare, revisar plan | Pro, $25 más unos $10 por proyecto adicional | desde $35 con 2 clientes |

- **GitHub Actions:** gratis con el repo público. Con el repo privado, [el plan gratuito incluye $12 al mes](https://docs.github.com/en/billing/concepts/product-billing/github-actions), unos 2,000 minutos. Hoy corre unas 180 veces al mes, de medio minuto cada una, así que sobra.
- **Base de pruebas:** el plan de Supabase es por organización, y [se puede tener una gratuita y una de pago](https://supabase.com/docs/guides/platform/billing-on-supabase). La de pruebas puede seguir gratis en la suya.
- **No incluye** dominio propio, impuestos ni mensajes de WhatsApp.

## Lo que no conviene ahora

- **Cambiar de base de datos.** Neon obliga a revisar el inicio de sesión y la conexión; Firebase, a rehacer datos y permisos; Cloudflare D1, a construir un servidor. Supabase es Postgres, así que los datos se pueden llevar a otro lado si un día hace falta.
- **Docker o un servidor propio.** No hay servidor que empaquetar. Docker solo serviría para correr Supabase en la computadora.
- **Netlify.** También sirve, pero su plan gratuito limita las publicaciones al mes.

## Orden propuesto

1. **Proteger lo que hay:** respaldo semanal con una restauración probada, base de pruebas y aviso de privacidad.
2. **Publicar con menos pasos a mano:** migraciones desde Actions.
3. **Opcional, Cloudflare:** publicación en paralelo, vista previa `pruebas`, cambio de dirección y, al final, repo privado.
4. **Según las señales:** el resto de la tabla.

Las etapas 1 y 2 no dependen de la 3. Si urge el repo privado, la 3 se puede hacer primero, pero la vista previa espera a la base de pruebas.

## Decisiones pendientes

| Decisión | Quién | Recomendación |
|---|---|---|
| ¿Cloudflare, GitHub Pro o seguir igual? | Victor | Cloudflare, solo cuando se quiera el repo privado |
| ¿Dominio propio? | Victor | Sí, si se cambia de dirección |
| ¿Cuándo pagar Supabase Pro? | Victor | Cuando perder una semana de datos afecte los eventos |
| ¿Se va a vender a otras empresas? | Victor | Decidirlo antes de hacer sedes (MVP-10) |
| ¿Cuánto tiempo guardar los datos? | Victor | 12 meses |
