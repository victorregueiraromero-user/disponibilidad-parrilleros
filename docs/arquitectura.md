# Arquitectura

```mermaid
flowchart LR
  P(["<b>Teléfono o computadora</b>"]):::persona
  W["<b>GitHub Pages</b><br/>la página, sin datos"]:::pagina
  G["<b>Google</b><br/>confirma quién es"]:::google
  S[("<b>Supabase</b><br/>sesión, horarios y eventos<br/>RLS decide qué ve cada quien")]:::datos

  P -->|1. descarga la app| W
  P -->|2. entra| G
  P ==>|3. lee y guarda| S

  classDef persona fill:#F2EFE9,stroke:#A9A39B,stroke-width:2px,color:#1C1B1A
  classDef pagina fill:#E9A23B,stroke:#9A6312,stroke-width:2px,color:#1C1B1A
  classDef google fill:#8AB4F8,stroke:#2F5FA8,stroke-width:2px,color:#1C1B1A
  classDef datos fill:#3AA457,stroke:#1E6B35,stroke-width:2px,color:#10130F
```

La app no tiene servidor propio. El teléfono descarga una página estática de GitHub Pages, entra con Google y habla directo con Supabase. Las reglas por fila (RLS) de Postgres, no la app, deciden qué datos regresa cada consulta.

## Cómo viaja un horario

1. **La app llega al teléfono** desde GitHub Pages: solo HTML, CSS y JavaScript. GitHub Actions corre las pruebas y la publica en cada merge a `main`.
2. **La persona toca "Continuar con Google".** Google devuelve un token firmado y Supabase Auth lo cambia por una sesión.
3. **La primera vez pide acceso** con su nombre. Un admin la acepta desde la pestaña Admin.
4. **Marca su semana** en la grilla y la guarda: una fila por persona y semana en `availability`, solo para la semana en curso o las 4 siguientes.
5. **Los admins ven a todos** en Equipo, por mañana (8 a 12), tarde (12 a 16) y noche (16 a 24).

## Quién puede ver y hacer qué

Lo aplica la base de datos en cada consulta, aunque alguien modifique la app en su navegador.

| Acción | Participante | Admin | Dueño |
|---|---|---|---|
| Ver y guardar sus propios horarios | Sí | Sí | Sí |
| Ver los horarios de todos | No | Sí | Sí |
| Ver, crear y asignar eventos | No | Sí | Sí |
| Aceptar o rechazar solicitudes | No | Sí | Sí |
| Nombrar o quitar admins | No | No | Sí |

## Capacidad con 20 personas

| Recurso | Uso estimado | Incluido en el plan gratuito |
|---|---|---|
| Usuarios activos al mes (Supabase) | 20 | 50,000 |
| Filas de horarios al año | 1,040 (20 personas por 52 semanas) | cuentan dentro de los 500 MB |
| Tamaño de los datos al año | menos de 1 MB | 500 MB de base |
| Sitio publicado (GitHub Pages) | menos de 1 MB | 1 GB, y 100 GB al mes de transferencia (límite flexible) |

Hoy cada fila de horarios pesa unos 145 bytes; una semana llena, con los 224 bloques de media hora marcados, ronda los 500. Límites tomados de la documentación de Supabase (Billing, Free Plan) y de GitHub Pages (GitHub Pages limits), en diciembre de 2026.

## Qué vigilar

- **Pausa por inactividad:** Supabase pausa un proyecto gratuito tras 7 días con poca actividad. Con gente cargando cada semana no debería pasar. Si pasa, se reactiva desde el panel, hasta un año después.
- **Un solo dueño:** solo una cuenta puede nombrar admins y administrar Supabase y GitHub.
- **Si crece mucho:** la arquitectura no cambia; se sube de plan en Supabase, lo que además quita la pausa por inactividad.

## Hacia dónde puede crecer

[propuesta-arquitectura.md](propuesta-arquitectura.md): qué cambiar y cuándo, con Cloudflare como opción para publicar. Es una propuesta sin aprobar.

## Video

[demo.mp4](demo.mp4): 46 segundos con los 5 pasos (entrar, pedir acceso, aceptar, cargar horarios y ver el equipo). Está grabado sobre la app con 20 personas de ejemplo y datos simulados.
