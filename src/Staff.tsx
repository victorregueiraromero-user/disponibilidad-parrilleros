// Un puesto de un curso: quiénes van, sus avisos y la lista para agregar.
import {useState} from "react";
import {Link} from "react-router";
import {alertsOf, candidates, whyNot, type Plan} from "./lib/assign";
import type {Course, Need} from "./lib/courses";
import {assign, loadAble, loadPlan, unassign} from "./lib/supabase";
import {today} from "./lib/week";
import {onCard} from "./ui";

const FAILED = "No se pudo guardar. Intenta de nuevo.";

export function Staff({plan, course, need, onPlan}: {plan: Plan; course: Course; need: Need; onPlan: (plan: Plan) => void}) {
  // La lista para elegir: undefined cerrada, null cargando.
  const [able, setAble] = useState<Awaited<ReturnType<typeof loadAble>> | null>();
  // La persona que se está agregando o quitando.
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const here = plan.assignments.filter(a => a.course_id === course.id && a.role_id === need.roleId)
    .sort((a, b) => (plan.names[a.user_id] ?? "").localeCompare(plan.names[b.user_id] ?? "", "es"));
  const full = here.length >= need.count;
  const list = able && !full ? candidates(plan, course, able.able, able.weeks) : [];

  async function open() {
    setError("");
    if (able !== undefined) return setAble(undefined);
    setAble(null);
    try {
      const data = await loadAble(need.roleId, course.date);
      // Si la cerraron mientras cargaba, sigue cerrada.
      setAble(a => a === null ? data : a);
    } catch {
      setAble(undefined);
      setError("No se pudo cargar. Intenta de nuevo.");
    }
  }

  // Antes de guardar se vuelve a leer todo, por si otro admin acaba de asignar a la misma persona.
  async function add(userId: string) {
    setBusy(userId);
    setError("");
    try {
      const fresh = await loadPlan();
      const reason = whyNot(fresh, course.id, need.roleId, userId);
      const row = {course_id: course.id, user_id: userId, role_id: need.roleId};
      if (reason) {
        setError(reason);
        onPlan(fresh);
      } else if (await assign(row)) {
        onPlan({...fresh, assignments: [...fresh.assignments, row]});
        if (here.length + 1 >= need.count) setAble(undefined);
      } else {
        setError("El curso cambió. Revísalo de nuevo.");
        onPlan(await loadPlan());
      }
    } catch {
      setError(FAILED);
    }
    setBusy(null);
  }

  async function remove(userId: string) {
    setBusy(userId);
    setError("");
    try {
      await unassign(course.id, userId);
      // Si estaba completo, la lista empieza cerrada.
      if (full) setAble(undefined);
      onPlan({...plan, assignments: plan.assignments.filter(a => a.course_id !== course.id || a.user_id !== userId)});
    } catch {
      setError(FAILED);
    }
    setBusy(null);
  }

  return (
    <li className="grid gap-2 rounded-2xl bg-soft p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="min-w-0 font-display text-2xl font-extrabold leading-tight wrap-anywhere">{need.role}</h3>
        <span className="shrink-0 text-mut">{here.length} de {need.count}</span>
      </div>
      {here.length > 0 && (
        <ul className="divide-y divide-raise">
          {here.map(a => {
            const name = plan.names[a.user_id] ?? "";
            const {alerts, hours} = alertsOf(plan, course, a.user_id, today());
            return (
              <li key={a.user_id} className="flex min-h-14 items-center gap-3 py-2">
                <span className="grid min-w-0 flex-1">
                  <span className="wrap-anywhere">{name}</span>
                  {alerts.length > 0 && <span className="text-sm text-flame">{alerts.join(", ")}</span>}
                  {hours.length > 0 && <span className="text-sm text-mut">Puede {hours.join(", ")}</span>}
                </span>
                <button type="button" className={`${onCard} shrink-0 disabled:opacity-60`} aria-label={`Quitar a ${name}`} disabled={busy !== null} onClick={() => remove(a.user_id)}>
                  {busy === a.user_id ? "Quitando…" : "Quitar"}
                </button>
              </li>);
          })}
        </ul>)}
      {!full && (
        <button type="button" className={onCard} aria-expanded={able !== undefined} aria-label={able === undefined ? `Agregar ${need.role}` : `Cerrar la lista de ${need.role}`} disabled={busy !== null} onClick={open}>
          {able === undefined ? "Agregar" : "Cerrar"}
        </button>)}
      {!full && able === null && <p className="text-mut">Cargando…</p>}
      {!full && able && (list.length === 0
        ? <p className="text-mut">No hay a quién elegir. Marca quién sabe hacerlo en <Link to="/admin" className="underline">Admin</Link>.</p>
        : <ul className="divide-y divide-raise" aria-label={`Elegir ${need.role}`}>
            {list.map(c => (
              <li key={c.id}>
                <button type="button" disabled={busy !== null || !!c.clash} onClick={() => add(c.id)}
                  className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition duration-150 enabled:active:scale-[.98]">
                  <span className="grid min-w-0 flex-1">
                    <span className={`wrap-anywhere ${c.clash ? "text-mut" : ""}`}>{c.name}</span>
                    <span className={`text-sm wrap-anywhere ${c.status === "Puede" && !c.clash ? "text-go-hi" : "text-mut"}`}>
                      {busy === c.id ? "Agregando…" : c.clash ? `Ya va a ${c.clash}` : [c.status, ...c.hours].join(", ")}
                    </span>
                  </span>
                  {c.month > 0 && <span className="shrink-0 text-sm text-mut">{c.month === 1 ? "1 curso ese mes" : `${c.month} cursos ese mes`}</span>}
                </button>
              </li>))}
          </ul>)}
      {error && <p role="alert" className="text-flame">{error}</p>}
    </li>);
}
