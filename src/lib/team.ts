// Disponibilidad de todos los miembros en una semana (solo la ve quien organiza).
import {z} from "zod";
import {SLOTS_PER_DAY} from "./week";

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

export const whoAt = (people: Person[], slot: number) => people.filter(p => p.slots.includes(slot));

// La hora del día donde coincide más gente (la primera si empatan).
export function busiestSlot(people: Person[], day: number): number {
  let best = day * SLOTS_PER_DAY;
  for (let s = best; s < (day + 1) * SLOTS_PER_DAY; s++) if (whoAt(people, s).length > whoAt(people, best).length) best = s;
  return best;
}

// Del gris de las casillas al naranja. Menos de la mitad: tenue con número claro; la mitad o más: intenso con número oscuro.
// Así el número siempre llega a 4.5:1.
export function heat(n: number, total: number): {bg: string; fg: string} {
  if (n === 0 || total === 0) return {bg: "#2c2a28", fg: "#f2efe9"};
  // Del gris al rojo SMP; el texto claro llega a 4.5:1 en toda la escala.
  const f = n / total, t = f < 0.5 ? 0.2 + 0.6 * f : 0.8 + 0.4 * (f - 0.5);
  const mix = [[44, 210], [42, 0], [40, 27]].map(([a, b]) => Math.round(a + (b - a) * t));
  return {bg: `rgb(${mix.join(",")})`, fg: "#f2efe9"};
}
