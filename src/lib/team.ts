// Disponibilidad de todos los miembros en una semana (solo la ve quien organiza).
import {z} from "zod";
import {edgeTime, savedSlots, SLOTS_PER_DAY, slotsToRanges} from "./week";

export const teamRow = z.object({user_id: z.uuid(), slots: savedSlots});
export type Person = {id: string; name: string; slots: number[]};

// Solo miembros aceptados, por nombre; quien no cargó nada queda con slots vacíos.
export function teamWeek(profiles: {id: string; name: string}[], memberIds: string[], rows: z.infer<typeof teamRow>[]): Person[] {
  const members = new Set(memberIds);
  const slots = new Map(rows.map(r => [r.user_id, r.slots]));
  return profiles.filter(p => members.has(p.id))
    .map(p => ({id: p.id, name: p.name, slots: slots.get(p.id) ?? []}))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

// Franjas para revisar quién puede. Bordes de bloque: 0 = 8:00, 8 = 12:00, 16 = 16:00, 32 = 24:00.
export const BANDS = [
  {name: "Mañana", from: 0, to: 8},
  {name: "Tarde", from: 8, to: 16},
  {name: "Noche", from: 16, to: SLOTS_PER_DAY},
] as const;
export type Band = {name: string; from: number; to: number};

// Las horas de una persona dentro de la franja de un día ("17:00 a 24:00"); vacío si no puede.
export function bandHours(slots: number[], day: number, band: Pick<Band, "from" | "to">): string[] {
  return slotsToRanges(slots).filter(r => r.day === day)
    .map(r => ({from: Math.max(r.from, band.from), to: Math.min(r.to, band.to)}))
    .filter(r => r.from < r.to).map(r => `${edgeTime(r.from)} a ${edgeTime(r.to)}`);
}

// Quiénes pueden en la franja, aunque sea un rato, con sus horas.
export const bandWho = (people: Person[], day: number, band: Band) =>
  people.map(p => ({person: p, hours: bandHours(p.slots, day, band)})).filter(x => x.hours.length);

// Del gris de las casillas al verde. Menos de la mitad: tenue con número claro; la mitad o más: intenso con número oscuro.
// Así el número siempre llega a 4.5:1.
export function heat(n: number, total: number): {bg: string; fg: string} {
  if (n === 0 || total === 0) return {bg: "#2c2a28", fg: "#f2efe9"};
  const f = n / total, low = f < 0.5, t = low ? 0.2 + 0.8 * f : 0.9 + 0.2 * (f - 0.5);
  const mix = [[44, 58], [42, 164], [40, 87]].map(([a, b]) => Math.round(a + (b - a) * t));
  return {bg: `rgb(${mix.join(",")})`, fg: low ? "#f2efe9" : "#1c1b1a"};
}
