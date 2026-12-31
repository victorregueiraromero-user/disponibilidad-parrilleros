# Disponibilidad parrilleros

App para que cada persona de los cursos de parrilleros registre qué días y horas tiene disponibles cada semana, y para que quien coordina cada capítulo vea la disponibilidad de su staff.

## Idioma

- La interfaz, los textos del repo, los comentarios del código y las respuestas al usuario van en español.
- Los mensajes de commit van en inglés, en imperativo y cortos ("Add weekly availability grid").

## Stack (el mismo que funcionó en la app del TOEFL)

- Vite + React + TypeScript + Tailwind 4 (`@theme` con la paleta carbón, verde y rojo SMP).
- vitest para las pruebas y zod para validar los datos que entran y salen de Supabase.
- Los permisos de la base se prueban con `@electric-sql/pglite` (Postgres en memoria) sobre las migraciones reales, sin tocar Supabase (`src/lib/courses-db.test.ts`).
- Las versiones de las dependencias se verifican con `npm view <paquete> version` antes de escribirlas. No se adivinan.

## Datos: Supabase (plan Free)

- La app es estática, así que los datos viven en Supabase (Postgres + Auth). El navegador habla con Supabase usando `@supabase/supabase-js`.
- En el frontend solo va la URL del proyecto y la clave pública (anon/publishable). La clave `service_role` (o secret) nunca va en el código del frontend, ni en el repo, ni en los logs.
- La clave pública es visible para cualquiera, así que la seguridad depende de Row Level Security: cada tabla tiene RLS activado y políticas explícitas antes de usarse. Cada persona edita solo su propia disponibilidad.
- Las claves van en `.env.local` (ignorado por git). `.env.example` lista los nombres de las variables sin valores.
- El esquema de la base vive en el repo como migraciones SQL (`supabase/migrations/`), no solo en el panel de Supabase.
- Límites del plan Free a tener en cuenta: 2 proyectos activos, 0,5 GB de base por proyecto, y el proyecto se pausa tras una semana sin actividad (Supabase avisa por correo antes). Si se pausa, se reactiva desde el panel.

## Publicación

- GitHub Pages con GitHub Actions, igual que en el TOEFL: en cada push y PR corren `npm ci`, `npm run typecheck`, `npm test` y `npm run build`; solo en `main`, y si todo pasa, se publica. Si una prueba falla, no se publica nada.
- Las variables públicas de Supabase se pasan al build como variables del repositorio en GitHub (`vars.`), no escritas en el workflow.
- Con HashRouter las rutas funcionan en Pages sin configuración extra.

## Forma de trabajar

- Skills de diseño en `.claude/skills/`, copiadas de aitmpl.com (davila7/claude-code-templates): `senior-frontend` para revisar cada cambio de interfaz (estados, teclado, celular) y `frontend-design` para pantallas nuevas. Si chocan con este archivo, manda este archivo: colores, letra y tono ya están decididos.
- Una rama y un PR por cambio. Nunca se trabaja directo en `main`.
- Commit solo cuando el usuario lo pide.
- El usuario aprueba cada PR en el chat ("acepto el #N") y entonces Claude hace el merge (`gh pr merge N --rebase`; la rama se borra sola). Sin esa aprobación explícita no se hace merge.
- Antes de dar algo por terminado: typecheck limpio, pruebas pasando y la app probada en el navegador (Chrome headless o la extensión), incluyendo un ancho de 320px.

## Calidad mínima de la interfaz

- Pensada primero para celular: la mayoría la va a usar desde el teléfono. También se usa en computadora: desde 1024px de ancho (`lg:` de Tailwind) el contenido llega a 1024px, las tarjetas van en columnas y en el horario el resumen y Guardar quedan al lado de la grilla. Cada cambio se prueba a 320px y a 1280px.
- Se usa con teclado, con foco visible, etiquetas en cada campo y botones de al menos 44px de alto. Excepción: las casillas de la grilla semanal miden 26px de alto (y más de 24px de ancho a 320px) para que la semana quepa en pantalla.
- Siempre en modo oscuro, sin seguir el modo del sistema. Contraste suficiente (WCAG AA). Cada color tiene un significado: verde chimichurri (`go`, #3AA457) para la disponibilidad (casillas, conteos), los eventos confirmados y el botón principal; crema (`ink`) para lo elegido (día, semana, vista) y la pestaña activa; ámbar brasa (`ember`, #E9A23B) para lo pendiente: eventos tentativos y personal que falta; rojo SMP (`acc`, #D2001B, el de soyparrillero.mx) solo para el logo, el contador de pendientes, el "!" del calendario y el botón "Borrar evento" (`danger` en `src/ui.ts`), y su rojo claro (`flame`) para los errores, los avisos de eventos ("Ya no puede", "Choque") y la semana que falta cargar. El rojo se lee como alerta, por eso no marca disponibilidad.
- Textos simples, en el idioma de quien la usa: "Guardar disponibilidad", no "Submit".

- Títulos con Big Shoulders Display (letra de rótulo, `font-display`); el texto normal con la letra del sistema.
- Movimiento solo como respuesta a lo que toca la persona (la grilla se enciende como brasa desde la hora de inicio, el guardado confirma, las filas salen). Nada se mueve solo, salvo el inicio marcado que late mientras espera. Con "reducir movimiento" todo queda quieto (`styles.css`).
- Botones: el principal verde con texto oscuro; los secundarios rellenos en gris cálido; Salir discreto (`quiet` en `src/ui.ts`) y solo en Inicio.
- Navegación: nada se repite entre pestañas. Coordinadores y administrador tienen una barra fija abajo, o una columna a la izquierda en computadora (`src/Tabs.tsx`), sin botones de Volver, salvo en un evento y su formulario, que regresan al calendario (`src/Back.tsx`): Calendario (los eventos, por mes o por semana), Equipo (la disponibilidad de todos), Mi horario (la suya) y Ajustes (solicitudes, puestos y, solo para el administrador, personas con su rol y capítulos). Ajustes lleva el contador de solicitudes y Calendario el de eventos próximos con avisos. El staff solo ve su horario, sin barra.
- Poco texto en pantalla: se usa desde el celular, así que cada vista muestra lo justo. Etiquetas cortas y sin párrafos de explicación.

## Decisiones

- Acceso: botón oficial "Continuar con Google" (Google Identity Services, ventana emergente) y `signInWithIdToken` de Supabase, con nonce. Los participantes no son miembros del equipo de Supabase, solo usuarios de la app, y no hace falta SMTP. El cliente OAuth vive en Google Cloud Console (orígenes de JavaScript: la URL de Pages, `http://localhost` y `http://localhost:5173`), su Client ID va en `VITE_GOOGLE_CLIENT_ID` y el secret solo en el panel de Supabase. La pantalla de consentimiento debe estar publicada (no en "Testing") para que entre cualquier cuenta de Google. El botón de Google mide 40px de alto y no se puede cambiar.
- Solicitudes: la primera vez que alguien entra escribe su nombre, elige su capítulo (si hay más de uno) y queda pendiente. El coordinador de ese capítulo o el administrador la acepta o la rechaza desde la app. Al rechazarla se borra y la persona puede volver a pedir. Solo quien fue aceptado guarda disponibilidad.
- Roles: **administrador** (tabla `owners`, se marca solo por SQL), **coordinador capítulo** (tabla `organizers`, con su `chapter`), **Maestro Parrillero** y **staff**. El coordinador ve y cambia solo lo de su capítulo; el administrador, todo, y en Calendario y Equipo elige qué capítulo ver. Un Maestro Parrillero con cuenta es staff con ese puesto. El administrador da los roles en Ajustes, Personas, y solo a miembros aceptados; a él nadie lo puede quitar desde la app y nadie puede marcarse solo ni cambiarse de capítulo (RLS). Todo se prueba en `src/lib/courses-db.test.ts`.
- Capítulo es el lugar (tabla `chapters`, por nombre): lo llevan los eventos (`courses.place`), las personas (`profiles.chapter`) y los coordinadores. Los crea el administrador; uno con personas o eventos no se borra. Si hay uno solo, no se pregunta.
- Equipo: El coordinador lee la disponibilidad de su capítulo y el administrador la de todos (RLS). "Recordar" abre WhatsApp con el mensaje para quienes no han cargado. Ahí elige la semana con flechas (las anteriores, para consulta, hasta 4 por delante) y ve quiénes ya cargaron. Ve la disponibilidad por franja (`BANDS` en `src/lib/team.ts`): mañana de 8:00 a 12:00, tarde de 12:00 a 16:00 y noche de 16:00 a 24:00. Alguien cuenta en una franja aunque pueda solo un rato, por eso se muestran sus horas. Dos vistas a elegir: "Día por día" (una tarjeta por franja con quiénes pueden y sus horas) y "Toda la semana" (tabla de días por franjas con cuántos pueden; al tocar una casilla se ven los nombres).
- Puestos (Staff, Maestro Parrillero…): son los mismos en todos los capítulos. El administrador los crea en Ajustes; el coordinador marca quién de su staff sabe hacer cada uno. Un puesto que usa un evento no se puede borrar.
- Staff (nunca "parrilleros" para las personas): su única tarea es tener cargadas esta semana y la próxima; las 3 siguientes son opcionales. En Inicio, cada semana dice "Cargada" (verde), "Falta cargar" (rojo claro) u "Opcional" (gris). No ve eventos ni asignaciones (tampoco por RLS); se entera de a dónde va por el reporte que comparte el coordinador. Al entrar se abre la primera semana que le falta.
- Eventos (en la base y en el código, `courses`; en pantalla siempre "evento"): de un solo día, con nombre, capítulo, fecha, horario y cuántas personas de cada puesto. Los crea, edita, duplica, cancela y borra el coordinador de su capítulo o el administrador. Pueden ser tentativos (apartan la fecha), confirmados o cancelados (se conservan, pero no chocan ni cuentan). Solo los confirmados salen en la semana y en el reporte. No se puede quitar un puesto que ya tiene gente asignada. Pax, código, uniforme (Negro o Verde) y contacto de la compañía son opcionales; un evento nuevo toma el uniforme de otro de ese día y el capítulo que se está viendo o el del más reciente. Con staff asignado no se cambia de capítulo.
- Llegada (`arrive_before`, minutos antes del inicio): 1 hora en un evento nuevo, editable. Para "Puede" y para los choques cuenta desde la llegada.
- Calendario (`src/Calendar.tsx`): en el mes, los días con algún evento confirmado van en verde relleno (apagado si ya pasaron), los que solo tienen tentativos en ámbar (`ember`) con borde punteado, un "!" rojo si hay avisos y uno ámbar si falta personal. Arriba, "Falta personal en N eventos" abre la lista de los confirmados próximos sin su personal completo (`isShort` en `src/lib/assign.ts`). Lleva un punto por evento (lleno confirmado, hueco tentativo) y el día elegido, un borde crema. En la semana se arman los equipos sin salir de la pantalla.
- Maestro Parrillero (MP): es un puesto normal que se crea en Ajustes y se reconoce por el nombre (`isLead` en `src/lib/courses.ts`). Cada evento lleva siempre uno, posible o confirmado (`course_needs.confirmed`). Casi nunca tiene cuenta en la app, así que se escribe su nombre (`course_needs.guest`) al crear el evento o después; su teléfono se guarda una vez por persona y capítulo (`guest_phones`). Los nombres ya escritos se sugieren, primero quien más ha ido (`knownGuests` en `src/lib/assign.ts`), y no pueden quedar en dos eventos a la misma hora.
- Asignar personas (`src/lib/assign.ts`): el coordinador elige, sin confirmación de la persona, entre quienes saben hacer el puesto en ese capítulo. Se marcan en una lista que va de "Puede" a "No puede"; a igualdad, primero quien tiene menos eventos ese mes. Si la persona no cargó la semana del evento, se usa su horario habitual ("Suele poder"). Nadie puede quedar en dos eventos a la misma hora al asignar.
- Compartir (`src/Share.tsx`): la semana o un día (los dos desde el mes, según el día elegido), como imagen vertical para WhatsApp (canvas, `src/lib/image.ts`), PDF (`jspdf` y `jspdf-autotable`) o Excel (`write-excel-file`), con los datos y colores del Excel "Eventos de la semana" (`src/lib/export.ts`). Marca en rojo lo que falta y usa el primer nombre, o el completo si dos se llaman igual. Capítulo es el lugar. Nunca lleva el contacto de la compañía. En celular abre el menú de compartir; en computadora descarga. Las librerías se cargan solo al compartir.
- Avisos de eventos: "Faltan N", "Ya no puede" (cargó esa semana y no cubre todo el evento) y "Choque" (dos eventos a la misma hora, por ejemplo tras cambiar un horario). Se calculan al abrir y no se guardan. "Falta personal" suma al contador en los confirmados que no han pasado; no impide confirmar. El MP posible cuenta como cubierto.
- Tiempo: bloques de 30 minutos, de 8:00 a 24:00, de lunes a domingo. La base conserva los números de cuando el día terminaba a las 22:00 y guarda aparte los de 22:00 a 24:00; se convierten solo al leer y guardar (`savedSlots` y `toSaved` en `src/lib/week.ts`). Se cargan en una grilla semanal tocando la hora de inicio y luego la final del mismo día: el rango se llena, o se vacía si el inicio ya estaba marcado.
- Horario habitual, sin IA (`habitual` en `src/lib/week.ts`): de las últimas 8 semanas con horarios, la más reciente pesa 1 y cada anterior 0.6 veces la siguiente; se sugiere cada bloque que junte al menos la mitad del peso. Hacen falta 2 semanas con horarios; las vacías no cuentan. En Inicio se usa con "Usar" o se copia la semana anterior, y luego se ajusta y se guarda. Lo marcado sin guardar no se pierde al cambiar de semana o de pestaña (`drafts` en `src/Week.tsx`), dice "Cambios sin guardar" y el navegador avisa antes de cerrar.
- Semanas: cada semana empieza vacía. Se puede cargar la semana en curso y las 4 siguientes; las anteriores quedan solo para consulta.
