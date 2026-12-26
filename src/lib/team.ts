// Disponibilidad de todos los miembros en una semana (solo la ve quien organiza).
import {z} from "zod";
import {edgeTime, slotsToRanges} from "./week";

export const teamRow = z.object({user_id: z.uuid(), slots: z.array(z.number().int().min(0).max(195))});
export type Person = {id: string; name: string; slots: number[]};

// Solo miembros aceptados, por nombre; quien no cargó nada queda con slots vacíos.
export function teamWeek(profiles: {id: string; name: string}[], memberIds: string[], rows: z.infer<typeof teamRow>[]): Person[] {
  const members = new Set(memberIds);
  const slots = new Map(rows.map(r => [r.user_id, r.slots]));
  return profiles.filter(p => members.has(p.id))
    .map(p => ({id: p.id, name: p.name, slots: slots.get(p.id) ?? []}))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// Franjas para revisar quién puede. Bordes de bloque: 0 = 8:00, 8 = 12:00, 16 = 16:00, 28 = 22:00.
export const BANDS = [
  {name: "Mañana", from: 0, to: 8},
  {name: "Tarde", from: 8, to: 16},
  {name: "Noche", from: 16, to: 28},
] as const;
export type Band = (typeof BANDS)[number];

// Las horas de una persona dentro de la franja de un día ("17:00 a 22:00"); vacío si no puede.
export function bandHours(slots: number[], day: number, band: Band): string[] {
  return slotsToRanges(slots).filter(r => r.day === day)
    .map(r => ({from: Math.max(r.from, band.from), to: Math.min(r.to, band.to)}))
    .filter(r => r.from < r.to).map(r => `${edgeTime(r.from)} a ${edgeTime(r.to)}`);
}

// Quiénes pueden en la franja, aunque sea un rato, con sus horas.
export const bandWho = (people: Person[], day: number, band: Band) =>
  people.map(p => ({person: p, hours: bandHours(p.slots, day, band)})).filter(x => x.hours.length);

// Del gris de las casillas al rojo SMP; el número claro llega a 4.5:1 en toda la escala.
export function heat(n: number, total: number): {bg: string; fg: string} {
  if (n === 0 || total === 0) return {bg: "#2c2a28", fg: "#f2efe9"};
  const f = n / total, t = f < 0.5 ? 0.2 + 0.6 * f : 0.8 + 0.4 * (f - 0.5);
  const mix = [[44, 210], [42, 0], [40, 27]].map(([a, b]) => Math.round(a + (b - a) * t));
  return {bg: `rgb(${mix.join(",")})`, fg: "#f2efe9"};
}
