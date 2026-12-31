// Quién puede ir a un curso y qué avisos hay. Se calcula al abrir la app y no se guarda, así no queda desactualizado.
import {z} from "zod";
import {arrival, isLead, peopleNeeded, type Course} from "./courses";
import {bandHours} from "./team";
import {addDays, habitual, mondayOf, savedSlots, SLOTS_PER_DAY} from "./week";

export const assignmentRow = z.object({course_id: z.uuid(), user_id: z.uuid(), role_id: z.uuid()});
export const weekSlotsRow = z.object({user_id: z.uuid(), week_start: z.iso.date(), slots: savedSlots});
export type Assignment = z.infer<typeof assignmentRow>;
export type WeekSlots = z.infer<typeof weekSlotsRow>;

// weeks: los horarios de la semana en curso en adelante; con ellos se sabe quién ya no puede.
// phones: el teléfono de cada maestro sin cuenta, por capítulo y persona (phoneId).
export type Plan = {courses: Course[]; assignments: Assignment[]; weeks: WeekSlots[]; names: Record<string, string>;
  phones: Record<string, string>};

// Un Maestro Parrillero sin cuenta es solo un nombre escrito en el curso. En el plan va como una asignación más, con un
// id hecho del nombre: así cuentan igual los lugares, los choques y los avisos. Mayúsculas, acentos y espacios de más
// no cambian de quién se trata (la ñ sí).
const GUEST = "sin-cuenta:";
export const nameKey = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300\u0301\u0308]/g, "");
export const guestId = (name: string) => GUEST + nameKey(name);
export const phoneId = (place: string, userId: string) => `${place}|${userId}`;
export const isGuest = (userId: string) => userId.startsWith(GUEST);
export const guestName = z.string().transform(s => s.trim().replace(/\s+/g, " ")).pipe(z.string().min(1).max(60));

export function withGuests(plan: Plan): Plan {
  const assignments = [...plan.assignments], names = {...plan.names};
  for (const c of plan.courses) for (const n of c.needs) if (n.guest) {
    assignments.push({course_id: c.id, user_id: guestId(n.guest), role_id: n.roleId});
    names[guestId(n.guest)] = n.guest;
  }
  return {...plan, assignments, names};
}

// Los nombres ya escritos en otros cursos, para no volver a escribirlos: primero quien más ha ido y, a igualdad,
// el más reciente. Quien va a otro curso a esa hora queda al final y no se puede elegir.
export function knownGuests(plan: Plan, course: Course): {id: string; name: string; times: number; clash?: string}[] {
  const dates = new Map<string, string[]>();
  for (const a of plan.assignments) if (isGuest(a.user_id)) {
    const date = plan.courses.find(c => c.id === a.course_id)?.date ?? "";
    dates.set(a.user_id, [...dates.get(a.user_id) ?? [], date].sort());
  }
  return [...dates].map(([id, d]) => ({id, name: plan.names[id] ?? "", times: d.length, last: d.at(-1)!, clash: clashOf(plan, course, id)?.name}))
    .sort((a, b) => Number(!!a.clash) - Number(!!b.clash) || b.times - a.times || b.last.localeCompare(a.last) || a.name.localeCompare(b.name, "es"))
    .map(({last: _, ...g}) => g);
}

// Del que más conviene al que menos; la lista sigue este orden.
export const STATUS = ["Puede", "Suele poder", "Puede un rato", "Suele no poder", "Sin horarios", "No puede"] as const;
export type Status = (typeof STATUS)[number];

// Hay que estar libre desde la hora de llegada. Antes de las 8:00 no se cargan horarios, así que cuenta desde las 8:00.
type When = Pick<Course, "date" | "from_edge" | "to_edge" | "arrive_before">;
const startOf = (c: When) => Math.max(0, arrival(c));
const dayOf = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
const hoursIn = (slots: number[], c: When) => bandHours(slots, dayOf(c.date), {from: startOf(c), to: c.to_edge});

function covers(slots: number[], c: When): boolean {
  const set = new Set(slots), start = dayOf(c.date) * SLOTS_PER_DAY;
  for (let e = startOf(c); e < c.to_edge; e++) if (!set.has(start + e)) return false;
  return true;
}

// Con los horarios de una persona. Si cargó la semana del curso, valen esos; si no, su horario habitual.
// Una semana guardada vacía cuenta como no cargada, igual que en Equipo.
export function personStatus(course: When, weeks: WeekSlots[]): {status: Status; hours: string[]} {
  const monday = mondayOf(course.date);
  const loaded = weeks.find(w => w.week_start === monday)?.slots ?? [];
  if (loaded.length) {
    if (covers(loaded, course)) return {status: "Puede", hours: []};
    const hours = hoursIn(loaded, course);
    return {status: hours.length ? "Puede un rato" : "No puede", hours};
  }
  const history = weeks.filter(w => w.week_start < monday && w.slots.length)
    .sort((a, b) => b.week_start.localeCompare(a.week_start)).map(w => w.slots);
  if (history.length < 2) return {status: "Sin horarios", hours: []};
  return {status: covers(habitual(history), course) ? "Suele poder" : "Suele no poder", hours: []};
}

// Otro curso de la persona a la misma hora. Si uno termina cuando empieza el otro, no chocan.
export function clashOf(plan: Pick<Plan, "courses" | "assignments">, course: When & Pick<Course, "id" | "status">, userId: string): Course | undefined {
  if (course.status === "Cancelado") return;
  const mine = new Set(plan.assignments.filter(a => a.user_id === userId).map(a => a.course_id));
  return plan.courses.find(c => c.id !== course.id && mine.has(c.id) && c.status !== "Cancelado" && c.date === course.date
    && arrival(c) < course.to_edge && arrival(course) < c.to_edge);
}

export type Candidate = {id: string; name: string; status: Status; hours: string[]; clash?: string; month: number};

// Quienes saben hacer el puesto y no van ya a este curso: primero quien puede, luego quien tiene menos cursos ese mes.
// Quien va a otro curso a esa hora queda al final y no se puede elegir.
export function candidates(plan: Plan, course: Course, able: string[], weeks: WeekSlots[]): Candidate[] {
  const here = new Set(plan.assignments.filter(a => a.course_id === course.id).map(a => a.user_id));
  const month = new Set(plan.courses.filter(c => c.status !== "Cancelado" && c.date.slice(0, 7) === course.date.slice(0, 7)).map(c => c.id));
  return able.filter(id => !here.has(id)).map(id => ({
    id, name: plan.names[id] ?? "",
    ...personStatus(course, weeks.filter(w => w.user_id === id)),
    clash: clashOf(plan, course, id)?.name,
    month: plan.assignments.filter(a => a.user_id === id && month.has(a.course_id)).length,
  })).sort((a, b) => Number(!!a.clash) - Number(!!b.clash) || STATUS.indexOf(a.status) - STATUS.indexOf(b.status)
    || a.month - b.month || a.name.localeCompare(b.name, "es"));
}

// Se revisa con datos recién leídos, justo antes de guardar. null si se puede.
export function whyNot(plan: Plan, courseId: string, roleId: string, userId: string): string | null {
  const course = plan.courses.find(c => c.id === courseId);
  const need = course?.needs.find(n => n.roleId === roleId);
  if (!course || !need) return "El evento cambió. Revísalo de nuevo.";
  const here = plan.assignments.filter(a => a.course_id === courseId);
  if (here.some(a => a.user_id === userId)) return "Esa persona ya va a este evento.";
  if (here.filter(a => a.role_id === roleId).length >= need.count) return "Ese puesto ya está completo.";
  const clash = clashOf(plan, course, userId);
  return clash ? `Ya va a ${clash.name} a esa hora.` : null;
}

export type Alert = "Ya no puede" | "Choque";

// Avisos de una persona asignada; hours: el rato que sí puede. Los eventos que ya pasaron o se cancelaron no avisan.
export function alertsOf(plan: Plan, course: Course, userId: string, today: string): {alerts: Alert[]; hours: string[]} {
  if (course.date < today || course.status === "Cancelado") return {alerts: [], hours: []};
  const alerts: Alert[] = [];
  const {status, hours} = personStatus(course, plan.weeks.filter(w => w.user_id === userId && w.week_start === mondayOf(course.date)));
  if (status === "Puede un rato" || status === "No puede") alerts.push("Ya no puede");
  if (clashOf(plan, course, userId)) alerts.push("Choque");
  return {alerts, hours};
}

export const courseAlerts = (plan: Plan, course: Course, today: string): Alert[] =>
  [...new Set(plan.assignments.filter(a => a.course_id === course.id).flatMap(a => alertsOf(plan, course, a.user_id, today).alerts))].sort().reverse();

// Un evento confirmado que no ha pasado y todavía no tiene a todo su personal.
export const isShort = (plan: Plan, course: Course, today: string) =>
  course.status === "Confirmado" && course.date >= today && missing(plan, course) > 0;

// Los próximos cursos con algún aviso o sin su personal completo: el contador de la pestaña.
export const coursesToReview = (plan: Plan, today: string) =>
  plan.courses.filter(c => isShort(plan, c, today) || courseAlerts(plan, c, today).length).length;

// Lugares sin cubrir. Se suma por puesto: que sobre gente en uno no tapa lo que falta en otro.
export const missing = (plan: Plan, course: Course) => peopleNeeded(course.needs.map(n => ({...n,
  count: Math.max(0, n.count - plan.assignments.filter(a => a.course_id === course.id && a.role_id === n.roleId).length)})));

// El nombre del Maestro Parrillero asignado, si ya hay.
export function leadName(plan: Plan, course: Course): string | undefined {
  const lead = course.needs.find(n => isLead(n.role));
  const a = lead && plan.assignments.find(a => a.course_id === course.id && a.role_id === lead.roleId);
  return a && plan.names[a.user_id];
}

// Primer lunes que hace falta leer para el horario habitual (12 semanas, como en Inicio).
export const historyFrom = (date: string, today: string) => addDays(mondayOf(date < today ? date : today), -84);

// Los eventos confirmados de una semana, por fecha y hora: los que hay que cubrir y los que van en el reporte.
export const weekCourses = (plan: Plan, monday: string) =>
  plan.courses.filter(c => c.status === "Confirmado" && mondayOf(c.date) === monday);
