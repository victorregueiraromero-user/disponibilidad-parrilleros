// Compartir cómo quedaron los cursos de una semana o de un día, en Excel o PDF.
import {useState} from "react";
import {useParams} from "react-router";
import {useData} from "./Courses";
import {splitCourses} from "./lib/courses";
import {exportTable, type Period} from "./lib/export";
import {deliver, type Format} from "./lib/files";
import {loadPlan} from "./lib/supabase";
import {dayDate, DAYS, mondayOf, today, weekLabel} from "./lib/week";
import type {Plan} from "./lib/assign";
import {field, primary} from "./ui";

export function Export() {
  const [data] = useData(loadPlan);
  if (data === undefined) return <p className="text-mut">Cargando…</p>;
  if (data === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;
  return <Choose plan={data} />;
}

function Choose({plan}: {plan: Plan}) {
  // Desde un curso llega su fecha y empieza en ese día; desde la lista, en la semana del próximo curso.
  const {date: from} = useParams();
  const [period, setPeriod] = useState<Period>(from ? "dia" : "semana");
  const [date, setDate] = useState(from ?? splitCourses(plan.courses, today()).next[0]?.date ?? today());
  const [busy, setBusy] = useState<Format | null>(null);
  const [failed, setFailed] = useState(false);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date));
  const table = valid ? exportTable(plan, period, date) : null;
  const when = !valid ? "" : period === "semana" ? weekLabel(mondayOf(date))
    : `${DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7]} ${dayDate(date, 0)}`;

  async function save(format: Format) {
    setBusy(format);
    setFailed(false);
    try {
      await deliver(table!, format);
    } catch {
      setFailed(true);
    }
    setBusy(null);
  }

  return (
    <div className="grid gap-4 lg:max-w-xl">
      <h2 className="font-display text-4xl font-extrabold leading-none">Exportar</h2>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
        {([["semana", "Semana"], ["dia", "Día"]] as const).map(([p, label]) => (
          <button key={p} type="button" aria-pressed={p === period} onClick={() => setPeriod(p)}
            className={`min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${p === period ? "bg-ink font-semibold text-bg" : "text-mut hover:text-ink"}`}>
            {label}
          </button>))}
      </div>
      <label className="grid gap-1">{period === "semana" ? "Un día de la semana" : "Fecha"}
        <input type="date" className={`${field} min-w-0 appearance-none`} value={date} max="2099-12-31" onChange={e => setDate(e.target.value)} />
      </label>
      {table && <p role="status">{when}, {table.courses === 0 ? "sin cursos" : table.courses === 1 ? "1 curso" : `${table.courses} cursos`}</p>}
      <div className="grid grid-cols-2 gap-3">
        {([["xlsx", "Excel"], ["pdf", "PDF"]] as const).map(([f, label]) => (
          <button key={f} type="button" className={primary} disabled={busy !== null || !table?.courses} onClick={() => save(f)}>
            {busy === f ? "Creando…" : label}
          </button>))}
      </div>
      {failed && <p role="alert" className="text-flame">No se pudo crear el archivo. Intenta de nuevo.</p>}
    </div>);
}
