// Semana de lunes a domingo, en bloques de 30 minutos de 8:00 a 22:00.
// Cada bloque se guarda como un número: día * 28 + bloque (0 = lunes 8:00, 195 = domingo 21:30).
// La migración de supabase/migrations usa la misma codificación y la misma zona horaria.

export const TIME_ZONE = "America/Mexico_City";
export const SLOTS_PER_DAY = 28;

// from y to son bordes de bloque: 0 = 8:00, 28 = 22:00. to no se incluye.
export type Range = {day: number; from: number; to: number};

export function rangeToSlots({day, from, to}: Range): number[] {
  return Array.from({length: to - from}, (_, i) => day * SLOTS_PER_DAY + from + i);
}

// Junta los bloques seguidos de un mismo día en rangos.
export function slotsToRanges(slots: number[]): Range[] {
  const ranges: Range[] = [];
  for (const s of [...new Set(slots)].sort((a, b) => a - b)) {
    const day = Math.floor(s / SLOTS_PER_DAY), at = s % SLOTS_PER_DAY;
    const last = ranges.at(-1);
    if (last && last.day === day && last.to === at) last.to++;
    else ranges.push({day, from: at, to: at + 1});
  }
  return ranges;
}

// Fecha de hoy (AAAA-MM-DD) en la zona horaria de los cursos.
export function today(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit"}).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(date: string): string {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return addDays(date, -((dow + 6) % 7));
}

// Semanas que se pueden editar: la actual y la próxima (sus lunes).
export function editableWeeks(now = new Date()): [string, string] {
  const monday = mondayOf(today(now));
  return [monday, addDays(monday, 7)];
}

// "7 al 13 dic", o "28 dic al 3 ene" si cambia el mes.
export function weekLabel(monday: string): string {
  const fmt = (date: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("es-MX", {...opts, timeZone: "UTC"}).format(new Date(`${date}T00:00:00Z`));
  const sunday = addDays(monday, 6);
  const sameMonth = monday.slice(5, 7) === sunday.slice(5, 7);
  const start = sameMonth ? fmt(monday, {day: "numeric"}) : fmt(monday, {day: "numeric", month: "short"});
  return `${start} al ${fmt(sunday, {day: "numeric", month: "short"})}`;
}

export const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

// Borde de bloque a hora: 0 = "8:00", 17 = "16:30", 28 = "22:00".
export function edgeTime(edge: number): string {
  const minutes = 8 * 60 + edge * 30;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`;
}

// "14 dic": la fecha de un día de la semana.
export function dayDate(monday: string, day: number): string {
  return new Intl.DateTimeFormat("es-MX", {day: "numeric", month: "short", timeZone: "UTC"})
    .format(new Date(`${addDays(monday, day)}T00:00:00Z`));
}

// Llena o vacía los bloques de a a b (incluidos, del mismo día): se llenan si a estaba vacío.
export function toggleRange(slots: number[], a: number, b: number): number[] {
  const fill = !slots.includes(a);
  const set = new Set(slots);
  for (let s = Math.min(a, b); s <= Math.max(a, b); s++) fill ? set.add(s) : set.delete(s);
  return [...set].sort((x, y) => x - y);
}

// "Jueves 17 de diciembre", en la zona horaria de los cursos.
export function todayLabel(now = new Date()): string {
  const s = new Intl.DateTimeFormat("es-MX", {weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE}).format(now).replace(",", "");
  return s[0].toUpperCase() + s.slice(1);
}

// Horario habitual, sin IA: promedio de las últimas semanas con horarios, la más reciente primero.
// Cada semana pesa `decay` veces la siguiente más nueva (1, 0.6, 0.36…); un bloque se sugiere si junta al menos
// `threshold` del peso total. Las semanas vacías no cuentan: no cargar no es lo mismo que no poder.
// Hacen falta al menos dos semanas para hablar de costumbre.
export function habitual(history: number[][], decay = 0.6, threshold = 0.5): number[] {
  const weeks = history.filter(w => w.length).slice(0, 8);
  if (weeks.length < 2) return [];
  const score = new Map<number, number>();
  let total = 0;
  weeks.forEach((w, i) => {
    const weight = decay ** i;
    total += weight;
    for (const s of new Set(w)) score.set(s, (score.get(s) ?? 0) + weight);
  });
  return [...score].filter(([, v]) => v / total >= threshold).map(([s]) => s).sort((a, b) => a - b);
}
