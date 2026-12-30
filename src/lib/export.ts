// La tabla para compartir cómo quedaron los cursos, por semana o por día, con el mismo formato que el Excel
// "Eventos de la semana": las mismas columnas y un color por día.
import {leadName, type Plan} from "./assign";
import {isLead} from "./courses";
import {addDays, DAYS, edgeTime, mondayOf} from "./week";

export type Period = "semana" | "dia";
export const COLUMNS = ["DÍA", "FECHA", "CAPÍTULO", "STAFF", "PAX", "LLEGADA", "MP", "CÓDIGO", "EVENTO", "UNIFORME"] as const;
export const HEADER_COLOR = "#FBBC04";
const DAY_COLORS = ["#A4C2F4", "#EA9999", "#93C47D", "#C27BA0", "#FFD966", "#EA4335", "#B4A7D6"];

export type Table = {title: string; file: string; courses: number; rows: {color: string; cells: (string | number)[]}[]};

// "15 Diciembre"
function longDate(date: string): string {
  const month = new Intl.DateTimeFormat("es-MX", {month: "long", timeZone: "UTC"}).format(new Date(`${date}T00:00:00Z`));
  return `${Number(date.slice(8))} ${month[0].toUpperCase()}${month.slice(1)}`;
}

// El día elegido, o los siete de su semana. Un día sin cursos lleva su fila vacía, como en el Excel.
export function exportTable(plan: Plan, period: Period, date: string): Table {
  const monday = mondayOf(date);
  const dates = period === "dia" ? [date] : DAYS.map((_, i) => addDays(monday, i));
  let count = 0;
  const rows = dates.flatMap(d => {
    const day = DAYS.findIndex((_, i) => addDays(mondayOf(d), i) === d), color = DAY_COLORS[day];
    const first = [DAYS[day].toUpperCase(), longDate(d)];
    const courses = plan.courses.filter(c => c.date === d).sort((a, b) => a.from_edge - b.from_edge);
    count += courses.length;
    if (!courses.length) return [{color, cells: [...first, ...COLUMNS.slice(2).map(() => "")]}];
    return courses.map(c => {
      const leads = new Set(c.needs.filter(n => isLead(n.role)).map(n => n.roleId));
      const staff = plan.assignments.filter(a => a.course_id === c.id && !leads.has(a.role_id))
        .map(a => plan.names[a.user_id] ?? "").sort((a, b) => a.localeCompare(b, "es"));
      return {color, cells: [...first, c.place, staff.join(", "), c.pax ?? "", edgeTime(c.from_edge), leadName(plan, c) ?? "",
        c.code ?? "", c.name, c.uniform?.toUpperCase() ?? ""]};
    });
  });
  return {rows, courses: count, title: period === "dia" ? "EVENTOS DEL DÍA" : "EVENTOS DE LA SEMANA",
    file: period === "dia" ? `eventos-${date}` : `eventos-semana-${monday}`};
}
