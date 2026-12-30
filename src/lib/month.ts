// El mes del calendario. Un mes se escribe "2027-01".
export const monthOf = (date: string) => date.slice(0, 7);

export function moveMonth(month: string, by: number): string {
  const d = new Date(`${month}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}

// Los días del mes, con null por cada hueco antes del primero (la semana empieza en lunes).
export function monthDays(month: string): (string | null)[] {
  const first = new Date(`${month}-01T00:00:00Z`);
  const last = Number(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).toISOString().slice(8, 10));
  return [...Array<null>((first.getUTCDay() + 6) % 7).fill(null), ...Array.from({length: last}, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
}

// "Enero 2027"
export function monthLabel(month: string): string {
  const name = new Intl.DateTimeFormat("es-MX", {month: "long", timeZone: "UTC"}).format(new Date(`${month}-01T00:00:00Z`));
  return `${name[0].toUpperCase()}${name.slice(1)} ${month.slice(0, 4)}`;
}

// "Viernes 8 de enero"
export function longDay(date: string): string {
  const s = new Intl.DateTimeFormat("es-MX", {weekday: "long", day: "numeric", month: "long", timeZone: "UTC"}).format(new Date(`${date}T00:00:00Z`)).replace(",", "");
  return s[0].toUpperCase() + s.slice(1);
}
