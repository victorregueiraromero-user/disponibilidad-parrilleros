// Permisos y reglas de los cursos, contra un Postgres en memoria con las migraciones reales de supabase/migrations.
import {readdirSync, readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {afterAll, beforeAll, beforeEach, describe, expect, test} from "vitest";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const OWNER = id(1), ADMIN = id(2), ANA = id(3), BETO = id(4), PENDING = id(5);
const COOK = id(11), HELPER = id(12), UNUSED = id(13);
const BASIC = id(21), SMOKED = id(22);
const TABLES = ["roles", "member_roles", "courses", "course_needs", "assignments", "guest_phones"];
const DENIED = /permission denied/, RLS = /row-level security/;

const db = new PGlite();

beforeAll(async () => {
  // Lo que Supabase ya trae: los roles, auth.users, auth.uid() y permisos abiertos por defecto en public.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  const dir = new URL("../../supabase/migrations/", import.meta.url);
  for (const f of readdirSync(dir).sort()) await db.exec(readFileSync(new URL(f, dir), "utf8"));
  await db.exec(`
    insert into auth.users values ('${OWNER}'), ('${ADMIN}'), ('${ANA}'), ('${BETO}'), ('${PENDING}');
    insert into profiles values ('${OWNER}', 'Dueño'), ('${ADMIN}', 'Admin'), ('${ANA}', 'Ana'), ('${BETO}', 'Beto'), ('${PENDING}', 'Pendiente');
    insert into members values ('${OWNER}'), ('${ADMIN}'), ('${ANA}'), ('${BETO}');
    insert into organizers values ('${OWNER}'), ('${ADMIN}');
    insert into owners values ('${OWNER}');
    insert into roles values ('${COOK}', 'Instructor'), ('${HELPER}', 'Ayudante'), ('${UNUSED}', 'Sin usar');
    insert into member_roles values ('${ANA}', '${COOK}'), ('${BETO}', '${HELPER}');
    insert into courses values ('${BASIC}', 'Parrilla básica', 'Centro', '2027-01-09', 4, 12), ('${SMOKED}', 'Ahumados', 'Norte', '2027-02-07', 2, 14);
    insert into course_needs values ('${BASIC}', '${COOK}', 1), ('${BASIC}', '${HELPER}', 2), ('${SMOKED}', '${HELPER}', 1);
    insert into assignments values ('${BASIC}', '${ANA}', '${COOK}'), ('${SMOKED}', '${BETO}', '${HELPER}');
    insert into guest_phones values ('juan', '33 1234 5678');`);
}, 30_000);
afterAll(() => db.close());

// Cada consulta corre como esa persona (null: sin entrar) y se deshace al final.
async function as(user: string | null, ...queries: string[]) {
  await db.exec("begin");
  try {
    await db.exec(`select set_config('request.jwt.claim.sub', '${user ?? ""}', true); set local role ${user ? "authenticated" : "anon"};`);
    let last;
    for (const q of queries) last = await db.query<Record<string, unknown>>(q);
    return {rows: last!.rows, changed: last!.affectedRows ?? 0};
  } finally {
    await db.exec("rollback");
  }
}

const INSERTS: Record<string, string> = {
  roles: `insert into roles (name) values ('Parrillero')`,
  member_roles: `insert into member_roles values ('${ANA}', '${HELPER}')`,
  courses: `insert into courses (name, place, date, from_edge, to_edge) values ('Cortes', 'Centro', '2027-03-06', 0, 28)`,
  course_needs: `insert into course_needs values ('${SMOKED}', '${COOK}', 1)`,
  assignments: `insert into assignments values ('${BASIC}', '${BETO}', '${HELPER}')`,
  guest_phones: `insert into guest_phones values ('laura', '33')`,
};
const UPDATES = [`update roles set name = name || '!'`, `update courses set to_edge = 28`, `update course_needs set count = 5`, `update guest_phones set phone = '1'`];
const DELETES = [`delete from assignments`, `delete from member_roles`, `delete from courses`];

test("se carga desde la semana en curso hasta 4 por delante, y solo la propia", async () => {
  const save = (who: string, days: number) => as(ANA, `insert into availability (user_id, week_start, slots) values ('${who}', public.current_week_start() + ${days}, '{1}')
    on conflict (user_id, week_start) do update set slots = '{2}'`);
  for (const days of [0, 7, 28]) expect((await save(ANA, days)).changed).toBe(1);
  for (const days of [-7, 35]) await expect(save(ANA, days)).rejects.toThrow(RLS);
  await expect(save(BETO, 28)).rejects.toThrow(RLS);
});

test("las 6 tablas tienen RLS", async () => {
  const {rows} = await db.query<{relname: string}>(
    `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity`);
  expect(rows.map(r => r.relname)).toEqual(expect.arrayContaining(TABLES));
});

describe("sin entrar", () => {
  test.each(TABLES)("no lee ni escribe %s", async t => {
    await expect(as(null, `select * from ${t}`)).rejects.toThrow(DENIED);
    await expect(as(null, INSERTS[t])).rejects.toThrow(DENIED);
    await expect(as(null, `delete from ${t}`)).rejects.toThrow(DENIED);
  });
});

describe("solicitud pendiente", () => {
  test.each(TABLES)("no ve nada en %s ni escribe", async t => {
    expect((await as(PENDING, `select * from ${t}`)).rows).toEqual([]);
    await expect(as(PENDING, INSERTS[t])).rejects.toThrow(RLS);
  });
});

describe("participante", () => {
  test.each(TABLES)("no lee nada de %s, aunque esté asignado", async t => {
    for (const user of [ANA, BETO]) expect((await as(user, `select * from ${t}`)).rows).toEqual([]);
  });
  test.each(TABLES)("no agrega nada en %s", async t => {
    await expect(as(BETO, INSERTS[t])).rejects.toThrow(RLS);
  });
  test.each([...UPDATES, ...DELETES])("no cambia nada: %s", async q => {
    expect((await as(ANA, q)).changed).toBe(0);
  });
});

describe.each([["admin", ADMIN], ["dueño", OWNER]])("%s", (_name, user) => {
  test.each([["roles", 3], ["member_roles", 2], ["courses", 2], ["course_needs", 3], ["assignments", 2], ["guest_phones", 1]])("ve todo %s", async (t, n) => {
    expect((await as(user, `select * from ${t}`)).rows).toHaveLength(n);
  });
  test.each(TABLES)("agrega en %s", async t => {
    expect((await as(user, INSERTS[t])).changed).toBe(1);
  });
  test.each([...UPDATES, ...DELETES])("puede: %s", async q => {
    expect((await as(user, q)).changed).toBeGreaterThan(0);
  });
});

describe("reglas de los datos", () => {
  const course = (from: number, to: number, name = "x") =>
    as(ADMIN, `insert into courses (name, place, date, from_edge, to_edge) values ('${name}', 'x', '2027-01-09', ${from}, ${to})`);

  test("el curso cabe entre 8:00 y 24:00 y empieza antes de terminar", async () => {
    expect((await course(0, 32)).changed).toBe(1);
    for (const [from, to] of [[-1, 4], [20, 33], [8, 8], [9, 8]]) await expect(course(from, to)).rejects.toThrow(/check constraint/);
    await expect(course(0, 4, "")).rejects.toThrow(/check constraint/);
  });
  test("no se repite el nombre de un puesto ni se piden cero personas", async () => {
    await expect(as(ADMIN, `insert into roles (name) values ('Ayudante')`)).rejects.toThrow(/duplicate key/);
    await expect(as(ADMIN, `update course_needs set count = 0`)).rejects.toThrow(/check constraint/);
  });
  test("una persona cubre un solo puesto por curso", async () => {
    await expect(as(ADMIN, `insert into assignments values ('${BASIC}', '${ANA}', '${HELPER}')`)).rejects.toThrow(/duplicate key/);
  });
  test("solo se asigna a miembros y a puestos que el curso pide", async () => {
    await expect(as(ADMIN, `insert into assignments values ('${BASIC}', '${PENDING}', '${HELPER}')`)).rejects.toThrow(/foreign key/);
    await expect(as(ADMIN, `insert into assignments values ('${SMOKED}', '${ANA}', '${COOK}')`)).rejects.toThrow(/foreign key/);
  });
  test("un puesto con gente asignada no se quita del curso; sin gente, sí", async () => {
    await expect(as(ADMIN, `delete from course_needs where course_id = '${BASIC}' and role_id = '${COOK}'`)).rejects.toThrow(/foreign key/);
    expect((await as(ADMIN, `delete from course_needs where course_id = '${BASIC}' and role_id = '${HELPER}'`)).changed).toBe(1);
  });
  test("un puesto usado en un curso no se borra; uno sin usar, sí", async () => {
    await expect(as(ADMIN, `delete from roles where id = '${COOK}'`)).rejects.toThrow(/foreign key/);
    expect((await as(ADMIN, `delete from roles where id = '${UNUSED}'`)).changed).toBe(1);
  });
  test("borrar un curso borra lo que pide y sus asignaciones, y nada de los demás", async () => {
    const left = (t: string) => as(ADMIN, `delete from courses where id = '${BASIC}'`, `select distinct course_id from ${t}`);
    expect((await left("course_needs")).rows).toEqual([{course_id: SMOKED}]);
    expect((await left("assignments")).rows).toEqual([{course_id: SMOKED}]);
  });
  test("quien deja de ser miembro sale de sus cursos", async () => {
    const {rows} = await as(ADMIN, `delete from members where user_id = '${ANA}'`, "select user_id from assignments");
    expect(rows).toEqual([{user_id: BETO}]);
  });
});

describe("pax, código y uniforme", () => {
  const set = (user: string, values: string) => as(user, `update courses set ${values} where id = '${BASIC}'`);

  test("son opcionales y quien organiza los llena o los vacía", async () => {
    expect((await as(ADMIN, "select pax, code, uniform from courses")).rows).toEqual(Array(2).fill({pax: null, code: null, uniform: null}));
    expect((await set(ADMIN, "pax = 40, code = 'GDLP393', uniform = 'Verde'")).changed).toBe(1);
    expect((await set(ADMIN, "pax = null, code = null, uniform = null")).changed).toBe(1);
  });
  test("rechaza valores fuera de los límites", async () => {
    for (const bad of ["pax = 0", "pax = 10000", "code = ''", `code = '${"a".repeat(21)}'`, "uniform = 'Rojo'"])
      await expect(set(ADMIN, bad)).rejects.toThrow(/check constraint/);
  });
  test("quien participa no los cambia", async () => {
    expect((await set(ANA, "uniform = 'Negro'")).changed).toBe(0);
  });
});

describe("estado, llegada y contacto", () => {
  const set = (values: string) => as(ADMIN, `update courses set ${values} where id = '${BASIC}'`);

  test("los eventos que ya existían quedan confirmados y sin llegada aparte", async () => {
    expect((await as(ADMIN, "select status, arrive_before, contact, contact_phone from courses")).rows)
      .toEqual(Array(2).fill({status: "Confirmado", arrive_before: 0, contact: null, contact_phone: null}));
  });
  test("acepta lo que manda la app y rechaza lo demás", async () => {
    expect((await set("status = 'Tentativo', arrive_before = 90, contact = 'Luz', contact_phone = '33'")).changed).toBe(1);
    for (const bad of ["status = 'Otro'", "arrive_before = 45", "arrive_before = 270", "contact = ''", "contact_phone = ''"]) await expect(set(bad)).rejects.toThrow(/check constraint/);
  });
});

describe("nombre escrito a mano en un puesto", () => {
  const set = (user: string, value: string) => as(user, `update course_needs set guest = ${value} where course_id = '${BASIC}' and role_id = '${COOK}'`);

  test("quien organiza lo escribe y lo quita", async () => {
    expect((await set(ADMIN, "'Juan Pérez'")).changed).toBe(1);
    expect((await set(ADMIN, "null")).changed).toBe(1);
  });
  test("rechaza un nombre vacío o de más de 60 letras", async () => {
    for (const bad of ["''", `'${"a".repeat(61)}'`]) await expect(set(ADMIN, bad)).rejects.toThrow(/check constraint/);
  });
  test("quien participa no lo ve ni lo cambia, aunque vaya al curso", async () => {
    expect((await as(ANA, "select guest from course_needs")).rows).toEqual([]);
    expect((await set(ANA, "'Ana'")).changed).toBe(0);
  });
  test("guardar el curso otra vez no lo borra", async () => {
    const {rows} = await as(ADMIN, `update course_needs set guest = 'Juan' where course_id = '${BASIC}' and role_id = '${COOK}'`,
      `insert into course_needs (course_id, role_id, count) values ('${BASIC}', '${COOK}', 1) on conflict (course_id, role_id) do update set count = excluded.count`,
      `select guest from course_needs where course_id = '${BASIC}' and role_id = '${COOK}'`);
    expect(rows).toEqual([{guest: "Juan"}]);
  });
});

describe("horarios hasta las 24:00", () => {
  const save = (slots: string) => as(ANA, `insert into availability (user_id, week_start, slots) values ('${ANA}', public.current_week_start(), '${slots}')`);
  const upTo = (n: number) => `{${Array.from({length: n}, (_, i) => i).join()}}`;

  test("acepta la semana llena, con los números de antes y los nuevos", async () => {
    await expect(save(upTo(196))).resolves.toBeDefined();
    await expect(save(upTo(224))).resolves.toBeDefined();
  });
  test("rechaza números que no existen, vacíos y repetidos de más", async () => {
    for (const bad of ["{224}", "{-1}", "{1,null}", "{{1,2},{3,4}}", `{${Array(225).fill(1).join()}}`]) await expect(save(bad)).rejects.toThrow(/check constraint/);
  });
});
