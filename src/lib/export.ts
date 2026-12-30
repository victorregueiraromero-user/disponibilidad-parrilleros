// El reporte para compartir cómo quedaron los eventos confirmados, por semana o por día. Los mismos datos y colores por
// día que el Excel "Eventos de la semana"; lib/files.ts lo convierte en imagen, PDF o Excel.
import {missing, type Plan} from "./assign";
import {arrival, isLead} from "./courses";
import {addDays, DAYS, edgeTime, mondayOf} from "./week";

export type Period = "semana" | "dia";
export const HEADER_COLOR = "#FBBC04";
const DAY_COLORS = ["#A4C2F4", "#EA9999", "#93C47D", "#C27BA0", "#FFD966", "#EA4335", "#B4A7D6"];

// lead: el Maestro Parrillero, "" si falta y null si el evento no lo pide. missing: cuántos más faltan del equipo.
export type Item = {arrival: string; name: string; code: string; place: string; pax: number | null;
  lead: string | null; possible: boolean; staff: string[]; missing: number; uniform: string};
export type Day = {name: string; date: string; color: string; items: Item[]};
export type Report = {title: string; when: string; file: string; courses: number; pax: number; days: Day[]};

const month = (date: string) => new Intl.DateTimeFormat("es-MX", {month: "long", timeZone: "UTC"}).format(new Date(`${date}T00:00:00Z`));
const day = (date: string) => `${Number(date.slice(8))} ${month(date)}`;

// "4 al 10 de enero de 2027", o "28 de diciembre al 3 de enero de 2027" si cambia el mes.
export function longWeek(monday: string): string {
  const sunday = addDays(monday, 6), n = (d: string) => Number(d.slice(8));
  return `${n(monday)}${month(monday) === month(sunday) ? "" : ` de ${month(monday)}`} al ${n(sunday)} de ${month(sunday)} de ${sunday.slice(0, 4)}`;
}

// El primer nombre, como en el Excel; completo si en el reporte hay otra persona que se llama igual.
function shortNames(names: string[]): (name: string) => string {
  const first = (n: string) => n.split(" ")[0], all = [...new Set(names)];
  return name => all.filter(n => first(n) === first(name)).length > 1 ? name : first(name);
}

export function report(plan: Plan, period: Period, date: string): Report {
  const monday = mondayOf(date), dates = period === "dia" ? [date] : DAYS.map((_, i) => addDays(monday, i));
  const courses = plan.courses.filter(c => c.status === "Confirmado" && dates.includes(c.date))
    .sort((a, b) => a.date.localeCompare(b.date) || arrival(a) - arrival(b));
  const crew = courses.map(c => {
    const lead = c.needs.find(n => isLead(n.role));
    const here = plan.assignments.filter(a => a.course_id === c.id), name = (id: string) => plan.names[id] ?? "";
    const boss = here.find(a => a.role_id === lead?.roleId);
    return {lead, boss: boss && name(boss.user_id), staff: here.filter(a => a.role_id !== lead?.roleId).map(a => name(a.user_id)).sort((a, b) => a.localeCompare(b, "es"))};
  });
  const short = shortNames(crew.flatMap(c => c.staff));
  const item = (i: number): Item => {
    const c = courses[i], {lead, boss, staff} = crew[i];
    return {arrival: edgeTime(arrival(c)), name: c.name, code: c.code ?? "", place: c.place, pax: c.pax, lead: lead ? boss ?? "" : null, possible: !!boss && !lead!.confirmed,
      staff: staff.map(short), missing: missing(plan, {...c, needs: c.needs.filter(n => n !== lead)}), uniform: c.uniform ?? ""};
  };
  return {
    title: period === "dia" ? "Eventos del día" : "Eventos de la semana",
    when: period === "dia" ? `${day(date).replace(" ", " de ")} de ${date.slice(0, 4)}` : longWeek(monday),
    file: period === "dia" ? `eventos-${date}` : `eventos-semana-${monday}`,
    courses: courses.length,
    pax: courses.reduce((n, c) => n + (c.pax ?? 0), 0),
    days: dates.map(d => {
      const at = DAYS.findIndex((_, i) => addDays(mondayOf(d), i) === d);
      return {name: DAYS[at], date: day(d), color: DAY_COLORS[at], items: courses.flatMap((c, i) => c.date === d ? [item(i)] : [])};
    }),
  };
}

export const leadText = (i: Item) => i.lead === null ? "" : i.lead === "" ? "Sin asignar" : i.possible ? `${i.lead} (posible)` : i.lead;
export const missingText = (n: number) => n === 0 ? "" : n === 1 ? "Falta 1" : `Faltan ${n}`;
