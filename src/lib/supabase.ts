import {createClient} from "@supabase/supabase-js";
import {z} from "zod";
import {teamRow, teamWeek, type Person} from "./team";
import {chapterName, chapterRow, coordinatorRow, idRow, nameSchema, pendingRequests, people, profileRow, requestRow, type Access, type Person as Member, type Request, type RoleName} from "./access";
import {assignmentRow, guestId, guestName, nameKey, historyFrom, phoneId, weekSlotsRow, withGuests, type Assignment, type Plan, type WeekSlots} from "./assign";
import {courseColumns, courseInput, courseRow, coursesWithNeeds, isLead, needRow, type Course, type CourseInput, type State} from "./courses";
import {memberRoleRow, roleName, roleRow, rolesWithPeople, type Role} from "./roles";
import {mondayOf, savedSlots, today, toSaved} from "./week";

const env = z.object({
  VITE_SUPABASE_URL: z.url(),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  VITE_GOOGLE_CLIENT_ID: z.string().endsWith(".apps.googleusercontent.com"),
}).parse(import.meta.env);

export const googleClientId = env.VITE_GOOGLE_CLIENT_ID;

export const supabase = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY);

export function signInWithGoogleToken(token: string, nonce: string) {
  return supabase.auth.signInWithIdToken({provider: "google", token, nonce});
}

// Por RLS cada consulta devuelve, como mucho, la fila de quien entró.
export async function loadAccess(userId: string): Promise<Access> {
  const [profile, member, organizer, owner] = await Promise.all([
    supabase.from("profiles").select("name").eq("id", userId).maybeSingle(),
    supabase.from("members").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("organizers").select("user_id, chapter").eq("user_id", userId).maybeSingle(),
    supabase.from("owners").select("user_id").eq("user_id", userId).maybeSingle(),
  ]);
  for (const r of [profile, member, organizer, owner]) if (r.error) throw r.error;
  const coordinates = coordinatorRow.nullable().parse(organizer.data);
  return {
    name: profileRow.nullable().parse(profile.data)?.name ?? null,
    member: idRow.nullable().parse(member.data) !== null,
    organizer: coordinates !== null,
    owner: idRow.nullable().parse(owner.data) !== null,
    chapter: coordinates?.chapter ?? null,
  };
}

export async function sendRequest(userId: string, name: string, chapter: string | null) {
  const {error} = await supabase.from("profiles").insert({id: userId, name: nameSchema.parse(name), chapter});
  if (error) throw error;
}

export async function loadChapters(): Promise<string[]> {
  const {data, error} = await supabase.from("chapters").select("name").order("name");
  if (error) throw error;
  return chapterRow.array().parse(data).map(c => c.name);
}

// null si ya existe (23505).
export async function createChapter(name: string): Promise<string | null> {
  const chapter = chapterName.parse(name), {error} = await supabase.from("chapters").insert({name: chapter});
  if (error?.code === "23505") return null;
  if (error) throw error;
  return chapter;
}

// false si tiene personas o eventos (23503).
export async function deleteChapter(name: string): Promise<boolean> {
  const {error} = await supabase.from("chapters").delete().eq("name", name);
  if (error && error.code !== "23503") throw error;
  return !error;
}

// El coordinador recibe solo lo de su capítulo y el administrador, todo (RLS). Lo mismo en todo lo que sigue.
export async function loadRequests(): Promise<Request[]> {
  const [profiles, members] = await Promise.all([
    supabase.from("profiles").select("id, name, chapter"),
    supabase.from("members").select("user_id"),
  ]);
  if (profiles.error) throw profiles.error;
  if (members.error) throw members.error;
  return pendingRequests(requestRow.array().parse(profiles.data), idRow.array().parse(members.data).map(m => m.user_id));
}

export async function acceptRequest(id: string) {
  const {error} = await supabase.from("members").insert({user_id: id});
  if (error) throw error;
}

// Borra el perfil: la persona vuelve a escribir su nombre y puede pedir de nuevo.
export async function rejectRequest(id: string) {
  const {error} = await supabase.from("profiles").delete().eq("id", id);
  if (error) throw error;
}

const weekRow = z.object({slots: savedSlots});

export async function loadWeek(userId: string, monday: string): Promise<number[]> {
  const {data, error} = await supabase.from("availability").select("slots").eq("user_id", userId).eq("week_start", monday).maybeSingle();
  if (error) throw error;
  return weekRow.nullable().parse(data)?.slots ?? [];
}

const historyRow = z.object({week_start: z.string(), slots: weekRow.shape.slots});

// Semanas anteriores a `monday` de quien entró, la más reciente primero (para copiar y para el horario habitual).
export async function loadHistory(userId: string, monday: string): Promise<{week: string; slots: number[]}[]> {
  const {data, error} = await supabase.from("availability").select("week_start, slots").eq("user_id", userId)
    .lt("week_start", monday).order("week_start", {ascending: false}).limit(12);
  if (error) throw error;
  return historyRow.array().parse(data).map(r => ({week: r.week_start, slots: r.slots}));
}

// De estas semanas, las que ya tienen horarios.
export async function loadLoaded(userId: string, weeks: string[]): Promise<string[]> {
  const {data, error} = await supabase.from("availability").select("week_start, slots").eq("user_id", userId).in("week_start", weeks);
  if (error) throw error;
  return historyRow.array().parse(data).filter(r => r.slots.length).map(r => r.week_start);
}

// La base solo acepta la semana en curso y las 4 siguientes, y solo de miembros aceptados (RLS).
export async function saveWeek(userId: string, monday: string, slots: number[]) {
  const {error} = await supabase.from("availability").upsert({user_id: userId, week_start: monday, slots: slots.map(toSaved)});
  if (error) throw error;
}

// chapter: las personas de ese capítulo; null, todas.
const inChapter = (rows: unknown, chapter: string | null) => requestRow.array().parse(rows).filter(p => !chapter || p.chapter === chapter);

export async function loadTeam(monday: string, chapter: string | null): Promise<Person[]> {
  const [profiles, members, rows] = await Promise.all([
    supabase.from("profiles").select("id, name, chapter"),
    supabase.from("members").select("user_id"),
    supabase.from("availability").select("user_id, slots").eq("week_start", monday),
  ]);
  for (const r of [profiles, members, rows]) if (r.error) throw r.error;
  return teamWeek(inChapter(profiles.data, chapter), idRow.array().parse(members.data).map(m => m.user_id), teamRow.array().parse(rows.data));
}

// Todas las personas con su rol; leadId es el puesto de Maestro Parrillero, si existe. Solo para el administrador.
export async function loadPeople(ownerId: string): Promise<{people: Member[]; leadId: string | null}> {
  const [profiles, members, coordinators, roles, links] = await Promise.all([
    supabase.from("profiles").select("id, name, chapter"),
    supabase.from("members").select("user_id"),
    supabase.from("organizers").select("user_id"),
    supabase.from("roles").select("id, name"),
    supabase.from("member_roles").select("user_id, role_id"),
  ]);
  for (const r of [profiles, members, coordinators, roles, links]) if (r.error) throw r.error;
  const ids = (d: unknown) => idRow.array().parse(d).map(m => m.user_id);
  const leadId = roleRow.array().parse(roles.data).find(r => isLead(r.name))?.id ?? null;
  const leads = memberRoleRow.array().parse(links.data).filter(l => l.role_id === leadId).map(l => l.user_id);
  return {leadId, people: people(requestRow.array().parse(profiles.data), ids(members.data), ids(coordinators.data), leads, ownerId)};
}

// Al nombrar coordinador se conserva el puesto de Maestro Parrillero, por si también va a eventos.
export async function savePerson(person: Member, role: RoleName, chapter: string | null, leadId: string | null) {
  if (chapter !== person.chapter) {
    const {error} = await supabase.from("profiles").update({chapter}).eq("id", person.id);
    if (error) throw error;
  }
  if (role === "Administrador") return;
  const {error} = role === "Coordinador capítulo"
    ? await supabase.from("organizers").upsert({user_id: person.id, chapter})
    : await supabase.from("organizers").delete().eq("user_id", person.id);
  if (error) throw error;
  if (role !== person.role && role !== "Coordinador capítulo" && leadId) await setMemberRole(person.id, leadId, role === "Maestro Parrillero");
}

// Los puestos con quienes saben hacerlos, y todos los miembros para marcarlos. Para coordinadores y el administrador (RLS).
export async function loadRoles(chapter: string | null): Promise<{roles: Role[]; members: {id: string; name: string}[]}> {
  const [profiles, members, roles, links] = await Promise.all([
    supabase.from("profiles").select("id, name, chapter"),
    supabase.from("members").select("user_id"),
    supabase.from("roles").select("id, name"),
    supabase.from("member_roles").select("user_id, role_id"),
  ]);
  for (const r of [profiles, members, roles, links]) if (r.error) throw r.error;
  return {
    roles: rolesWithPeople(roleRow.array().parse(roles.data), memberRoleRow.array().parse(links.data)),
    members: people(inChapter(profiles.data, chapter), idRow.array().parse(members.data).map(m => m.user_id)),
  };
}

// null si ya existe, por ejemplo porque alguien más lo acaba de crear (23505, nombre repetido).
export async function createRole(name: string): Promise<Role | null> {
  const {data, error} = await supabase.from("roles").insert({name: roleName.parse(name)}).select("id, name").single();
  if (error?.code === "23505") return null;
  if (error) throw error;
  return {...roleRow.parse(data), people: []};
}

// false si un curso lo usa: la base no lo deja borrar (23503, llave foránea).
export async function deleteRole(id: string): Promise<boolean> {
  const {error} = await supabase.from("roles").delete().eq("id", id);
  if (error && error.code !== "23503") throw error;
  return !error;
}

// Marcar dos veces no falla, por si alguien más lo hizo antes.
export async function setMemberRole(userId: string, roleId: string, on: boolean) {
  const {error} = on
    ? await supabase.from("member_roles").upsert({user_id: userId, role_id: roleId}, {ignoreDuplicates: true})
    : await supabase.from("member_roles").delete().eq("user_id", userId).eq("role_id", roleId);
  if (error) throw error;
}

// Supabase devuelve como mucho 1000 filas por consulta, sin avisar que hay más: se pide por partes hasta el final.
async function readAll(page: (from: number, to: number) => PromiseLike<{data: unknown[] | null; error: unknown}>): Promise<unknown[]> {
  const rows: unknown[] = [];
  for (;;) {
    const {data, error} = await page(rows.length, rows.length + 999);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

// Todos los cursos con lo que pide cada uno, y los puestos que existen. Para coordinadores y el administrador (RLS).
async function loadCourses(): Promise<{courses: Course[]; roles: {id: string; name: string}[]}> {
  const [courses, needs, roles] = await Promise.all([
    readAll((a, b) => supabase.from("courses").select(courseColumns).order("id").range(a, b)),
    readAll((a, b) => supabase.from("course_needs").select("course_id, role_id, count, guest, confirmed").order("course_id").order("role_id").range(a, b)),
    supabase.from("roles").select("id, name").order("name"),
  ]);
  if (roles.error) throw roles.error;
  const list = roleRow.array().parse(roles.data);
  return {roles: list, courses: coursesWithNeeds(courseRow.array().parse(courses), needRow.array().parse(needs), list)};
}

// Crea o cambia un curso; counts es cuántas personas por puesto (0: no lo pide). Se puede reintentar con el mismo id.
// lead es el Maestro Parrillero: sin guest no se toca quién va, porque lo cubre alguien con cuenta.
// Primero quita los puestos que ya no pide: si alguno tiene gente asignada la base no deja (23503), y devuelve
// false sin haber cambiado nada.
export async function saveCourse(id: string, input: CourseInput, counts: Record<string, number>,
  lead?: {roleId: string; confirmed: boolean; guest?: string | null; phone?: string}): Promise<boolean> {
  const row = {id, ...courseInput.parse(input)};
  const removed = Object.keys(counts).filter(r => !counts[r]);
  const needs = Object.keys(counts).filter(r => counts[r]).map(r => ({course_id: id, role_id: r, count: counts[r]}));
  if (removed.length) {
    // Un nombre escrito a mano también es gente asignada, pero la base no lo cuida: se revisa antes.
    const taken = await supabase.from("course_needs").select("role_id").eq("course_id", id).in("role_id", removed).not("guest", "is", null);
    if (taken.error) throw taken.error;
    if (taken.data.length) return false;
    const {error} = await supabase.from("course_needs").delete().eq("course_id", id).in("role_id", removed);
    if (error?.code === "23503") return false;
    if (error) throw error;
  }
  const course = await supabase.from("courses").upsert(row);
  if (course.error) throw course.error;
  const {error} = await supabase.from("course_needs").upsert(needs);
  if (error) throw error;
  if (lead) {
    const guest = lead.guest ? guestName.parse(lead.guest) : lead.guest;
    const saved = await supabase.from("course_needs").update({confirmed: lead.confirmed, ...guest === undefined ? {} : {guest}})
      .eq("course_id", id).eq("role_id", lead.roleId);
    if (saved.error) throw saved.error;
    if (guest) await savePhone(row.place, guest, lead.phone ?? "");
  }
  return true;
}

const phoneRow = z.object({key: z.string(), phone: z.string(), chapter: z.string()});

async function savePhone(chapter: string, guest: string, phone: string) {
  const key = nameKey(guest), number = phone.trim();
  const {error} = number
    ? await supabase.from("guest_phones").upsert({chapter, key, phone: number})
    : await supabase.from("guest_phones").delete().eq("chapter", chapter).eq("key", key);
  if (error) throw error;
}

export async function setState(id: string, status: State) {
  const {error} = await supabase.from("courses").update({status}).eq("id", id);
  if (error) throw error;
}

export async function setConfirmed(courseId: string, roleId: string, confirmed: boolean) {
  const {error} = await supabase.from("course_needs").update({confirmed}).eq("course_id", courseId).eq("role_id", roleId);
  if (error) throw error;
}

// Borra también lo que pide y sus asignaciones.
export async function deleteCourse(id: string) {
  const {error} = await supabase.from("courses").delete().eq("id", id);
  if (error) throw error;
}

const loadSlots = async (from: string, to: string, ids?: string[]): Promise<WeekSlots[]> => weekSlotsRow.array().parse(await readAll((a, b) => {
  const rows = supabase.from("availability").select("user_id, week_start, slots").gte("week_start", from).lte("week_start", to);
  return (ids ? rows.in("user_id", ids) : rows).order("user_id").order("week_start").range(a, b);
}));

// Los cursos con quién va a cada uno y lo necesario para los avisos. Para coordinadores y el administrador (RLS).
export async function loadPlan(): Promise<Plan & {roles: {id: string; name: string}[]}> {
  const [{courses, roles}, assignments, weeks, profiles, phones] = await Promise.all([
    loadCourses(),
    readAll((a, b) => supabase.from("assignments").select("course_id, user_id, role_id").order("course_id").order("user_id").range(a, b)),
    loadSlots(mondayOf(today()), "9999-12-31"),
    supabase.from("profiles").select("id, name, chapter"),
    readAll((a, b) => supabase.from("guest_phones").select("key, phone, chapter").order("chapter").order("key").range(a, b)),
  ]);
  if (profiles.error) throw profiles.error;
  const plan = withGuests({courses, assignments: assignmentRow.array().parse(assignments), weeks,
    names: Object.fromEntries(requestRow.array().parse(profiles.data).map(p => [p.id, p.name])),
    phones: Object.fromEntries(phoneRow.array().parse(phones).map(p => [phoneId(p.chapter, guestId(p.key)), p.phone]))});
  return {...plan, roles};
}

// Quienes saben hacer un puesto en ese capítulo, con los horarios que hacen falta para saber si pueden en esa fecha.
export async function loadAble(roleId: string, date: string, chapter: string): Promise<{able: string[]; weeks: WeekSlots[]}> {
  const [links, profiles] = await Promise.all([
    supabase.from("member_roles").select("user_id").eq("role_id", roleId),
    supabase.from("profiles").select("id, name, chapter").eq("chapter", chapter),
  ]);
  for (const r of [links, profiles]) if (r.error) throw r.error;
  const here = new Set(inChapter(profiles.data, chapter).map(p => p.id));
  const able = idRow.array().parse(links.data).map(m => m.user_id).filter(id => here.has(id));
  return {able, weeks: able.length ? await loadSlots(historyFrom(date, today()), mondayOf(date), able) : []};
}

// false si ya va a este curso (23505), o si el puesto, el curso o la persona ya no están (23503).
export async function assign(row: Assignment): Promise<boolean> {
  const {error} = await supabase.from("assignments").insert(row);
  if (error && error.code !== "23505" && error.code !== "23503") throw error;
  return !error;
}

export async function unassign(courseId: string, userId: string) {
  const {error} = await supabase.from("assignments").delete().eq("course_id", courseId).eq("user_id", userId);
  if (error) throw error;
}

// Escribe quién cubre un puesto sin tener cuenta. false si el puesto ya no está o si alguien más acaba de escribir un nombre.
export async function setGuest(courseId: string, roleId: string, name: string): Promise<boolean> {
  const {data, error} = await supabase.from("course_needs").update({guest: guestName.parse(name)})
    .eq("course_id", courseId).eq("role_id", roleId).is("guest", null).select("role_id");
  if (error) throw error;
  return data.length > 0;
}

export async function clearGuest(courseId: string, roleId: string) {
  const {error} = await supabase.from("course_needs").update({guest: null, confirmed: false}).eq("course_id", courseId).eq("role_id", roleId);
  if (error) throw error;
}
