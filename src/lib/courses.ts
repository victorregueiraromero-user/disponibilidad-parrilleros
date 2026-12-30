// Eventos de un día (en la base, courses): cuándo, dónde, en qué estado y cuántas personas de cada puesto necesitan.
import {z} from "zod";
import {DAYS, dayDate, edgeTime, SLOTS_PER_DAY} from "./week";

const edge = z.number().int().min(0).max(SLOTS_PER_DAY);
export const UNIFORMS = ["Negro", "Verde"] as const;
const uniform = z.enum(UNIFORMS).nullable();
export type Uniform = (typeof UNIFORMS)[number];
// Tentativo aparta la fecha; cancelado se conserva, pero ya no cuenta.
export const STATES = ["Tentativo", "Confirmado", "Cancelado"] as const;
const status = z.enum(STATES);
export type State = (typeof STATES)[number];
// Cuántos minutos antes del inicio llega el equipo.
export const ARRIVE = [0, 30, 60, 90, 120] as const;
const arrive = z.number().int().min(0).max(240).multipleOf(30);

export const courseRow = z.object({id: z.uuid(), name: z.string(), place: z.string(), date: z.iso.date(), from_edge: edge, to_edge: edge,
  pax: z.number().int().nullable(), code: z.string().nullable(), uniform, status, arrive_before: arrive,
  contact: z.string().nullable(), contact_phone: z.string().nullable()});
// Las columnas que se piden a la base: las mismas de courseRow.
export const courseColumns = Object.keys(courseRow.shape).join(", ");
export const needRow = z.object({course_id: z.uuid(), role_id: z.uuid(), count: z.number().int().min(1),
  guest: z.string().nullable(), confirmed: z.boolean()});
type Row = z.infer<typeof courseRow>;

// guest: el nombre escrito a mano de quien cubre el puesto sin tener cuenta. confirmed: solo para el Maestro Parrillero.
export type Need = {roleId: string; role: string; count: number; guest: string | null; confirmed: boolean};
export type Course = Row & {needs: Need[]};

// Lo que escribe quien organiza; los mismos límites que la base.
export const courseInput = z.object({
  name: z.string().trim().min(1).max(60),
  place: z.string().trim().min(1).max(80),
  date: z.iso.date(),
  from_edge: edge,
  to_edge: edge,
  pax: z.number().int().min(1).max(9999).nullable(),
  code: z.string().trim().toUpperCase().min(1).max(20).nullable(),
  uniform,
  status,
  arrive_before: arrive,
  contact: z.string().trim().min(1).max(60).nullable(),
  contact_phone: z.string().trim().min(1).max(20).nullable(),
}).refine(c => c.from_edge < c.to_edge);
export type CourseInput = z.infer<typeof courseInput>;

// Por fecha y hora, cada evento con sus puestos por nombre.
export function coursesWithNeeds(courses: Row[], needs: z.infer<typeof needRow>[], roles: {id: string; name: string}[]): Course[] {
  const names = new Map(roles.map(r => [r.id, r.name]));
  return courses.map(c => ({...c, needs: needs.filter(n => n.course_id === c.id)
    .map(n => ({roleId: n.role_id, role: names.get(n.role_id) ?? "", count: n.count, guest: n.guest, confirmed: n.confirmed}))
    .sort((a, b) => a.role.localeCompare(b.role, "es"))}))
    .sort((a, b) => a.date.localeCompare(b.date) || a.from_edge - b.from_edge);
}

export const peopleNeeded = (needs: Need[]) => needs.reduce((n, x) => n + x.count, 0);

// "Sáb 9 ene, 10:00 a 14:00"
export function courseWhen({date, from_edge, to_edge}: Pick<Row, "date" | "from_edge" | "to_edge">): string {
  const day = DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];
  return `${day.slice(0, 3)} ${dayDate(date, 0)}, ${edgeTime(from_edge)} a ${edgeTime(to_edge)}`;
}

// "40 pax, GDLP393, uniforme negro"; vacío si no hay nada cargado.
export const courseDetails = ({pax, code, uniform}: Pick<Row, "pax" | "code" | "uniform">) =>
  [pax && `${pax} pax`, code, uniform && `uniforme ${uniform.toLowerCase()}`].filter(Boolean).join(", ");

// El uniforme casi siempre es por día: un evento nuevo toma el de otro evento de esa fecha.
export const dayUniform = (courses: Pick<Row, "date" | "uniform">[], date: string): Uniform | null =>
  courses.find(c => c.date === date && c.uniform)?.uniform ?? null;

// El Maestro Parrillero (MP) es un puesto como los demás, pero cada evento lleva siempre uno. Se reconoce por el nombre.
export const isLead = (role: string) => /^(maestro parrillero|mp)$/i.test(role.trim().replace(/\s+/g, " "));

// La hora de llegada en bordes de bloque. Puede ser antes de las 8:00 (negativa): edgeTime la entiende.
export const arrival = (c: Pick<Row, "from_edge" | "arrive_before">) => c.from_edge - c.arrive_before / 30;

// Al mover el inicio se conserva la duración, sin pasar de las 24:00.
export const moveStart = (from: number, to: number, start: number) => Math.min(SLOTS_PER_DAY, start + to - from);
