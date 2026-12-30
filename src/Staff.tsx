// Un puesto de un curso: quiénes van, sus avisos y la lista para agregar.
import {useState, type FormEvent} from "react";
import {Link} from "react-router";
import {alertsOf, candidates, guestId, guestName, isGuest, knownGuests, nameKey, whyNot, type Plan} from "./lib/assign";
import {isLead, type Course, type Need} from "./lib/courses";
import {assign, clearGuest, loadAble, loadPlan, setGuest, unassign} from "./lib/supabase";
import {today} from "./lib/week";
import {field, onCard} from "./ui";

const FAILED = "No se pudo guardar. Intenta de nuevo.";

export function Staff({plan, course, need, onPlan}: {plan: Plan; course: Course; need: Need; onPlan: (plan: Plan) => void}) {
  // La lista para elegir: undefined cerrada, null cargando.
  const [able, setAble] = useState<Awaited<ReturnType<typeof loadAble>> | null>();
  // La persona que se está agregando o quitando.
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  // El Maestro Parrillero casi nunca tiene cuenta: también se puede escribir su nombre. Lo escrito filtra la lista.
  const lead = isLead(need.role);
  const [typed, setTyped] = useState("");
  const here = plan.assignments.filter(a => a.course_id === course.id && a.role_id === need.roleId)
    .sort((a, b) => (plan.names[a.user_id] ?? "").localeCompare(plan.names[b.user_id] ?? "", "es"));
  const full = here.length >= need.count;
  const found = <T extends {name: string}>(people: T[]) => lead ? people.filter(p => nameKey(p.name).includes(nameKey(typed))) : people;
  const list = able && !full ? found(candidates(plan, course, able.able, able.weeks)) : [];
  const guests = able && !full && lead ? found(knownGuests(plan, course)).slice(0, 5) : [];

  async function open() {
    setError("");
    setTyped("");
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

  function addTyped(e: FormEvent) {
    e.preventDefault();
    const name = guestName.safeParse(typed);
    if (!name.success) return setError("Escribe el nombre.");
    add(guestId(name.data), name.data);
  }

  // Antes de guardar se vuelve a leer todo, por si otro admin acaba de asignar a la misma persona.
  async function add(userId: string, guest?: string) {
    setBusy(userId);
    setError("");
    try {
      const fresh = await loadPlan();
      const reason = whyNot(fresh, course.id, need.roleId, userId);
      const row = {course_id: course.id, user_id: userId, role_id: need.roleId};
      if (reason) {
        setError(reason);
        onPlan(fresh);
        return setBusy(null);
      }
      // Si ese nombre ya se usó, se guarda escrito igual que antes.
      const name = guest && (fresh.names[userId] ?? guest);
      if (name ? await setGuest(course.id, need.roleId, name) : await assign(row)) {
        onPlan({...fresh, assignments: [...fresh.assignments, row], names: name ? {...fresh.names, [userId]: name} : fresh.names});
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
      await (isGuest(userId) ? clearGuest(course.id, need.roleId) : unassign(course.id, userId));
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
      {!full && lead && able !== undefined && (
        <form onSubmit={addTyped} className="grid gap-1">
          <label htmlFor={`nombre-${need.roleId}`}>Nombre</label>
          <div className="flex gap-2">
            <input id={`nombre-${need.roleId}`} className={`${field} min-w-0`} value={typed} maxLength={60} autoComplete="off" autoCapitalize="words"
              onChange={e => { setTyped(e.target.value); setError(""); }} />
            <button className={`${onCard} shrink-0 disabled:opacity-60`} disabled={busy !== null || !able}>Guardar</button>
          </div>
        </form>)}
      {!full && able === null && <p className="text-mut">Cargando…</p>}
      {!full && able && (list.length + guests.length === 0
        ? !lead && <p className="text-mut">No hay a quién elegir. Marca quién sabe hacerlo en <Link to="/admin" className="underline">Admin</Link>.</p>
        : <ul className="divide-y divide-raise" aria-label={`Elegir ${need.role}`}>
            {guests.map(g => (
              <li key={g.id}>
                <button type="button" disabled={busy !== null || !!g.clash} onClick={() => add(g.id, g.name)}
                  className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition duration-150 enabled:active:scale-[.98]">
                  <span className="grid min-w-0 flex-1">
                    <span className={`wrap-anywhere ${g.clash ? "text-mut" : ""}`}>{g.name}</span>
                    <span className="text-sm wrap-anywhere text-mut">{busy === g.id ? "Agregando…" : g.clash ? `Ya va a ${g.clash}` : "Sin cuenta"}</span>
                  </span>
                  <span className="shrink-0 text-sm text-mut">{g.times === 1 ? "1 curso" : `${g.times} cursos`}</span>
                </button>
              </li>))}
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
