// Los puestos de un evento. El Maestro Parrillero casi nunca tiene cuenta y se escribe; los demás se marcan en una lista.
import {useEffect, useState, type FormEvent} from "react";
import {Link} from "react-router";
import {alertsOf, candidates, guestId, guestName, isGuest, knownGuests, nameKey, phoneId, whyNot} from "./lib/assign";
import type {Course, Need} from "./lib/courses";
import {assign, clearGuest, loadAble, loadPlan, setConfirmed, setGuest, unassign} from "./lib/supabase";
import {today} from "./lib/week";
import {Phone, type FullPlan} from "./Event";
import {field, onCard} from "./ui";

type Props = {plan: FullPlan; course: Course; need: Need; onPlan: (plan: FullPlan) => void};
type Able = Awaited<ReturnType<typeof loadAble>>;
const FAILED = "No se pudo guardar. Intenta de nuevo.";

// Agregar y quitar gente de un puesto.
function useAssign({plan, course, need, onPlan}: Props) {
  // La persona que se está agregando o quitando.
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const here = plan.assignments.filter(a => a.course_id === course.id && a.role_id === need.roleId);

  // Antes de guardar se vuelve a leer todo, por si otra persona acaba de asignar a la misma persona.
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
      } else {
        setError("El evento cambió. Revísalo de nuevo.");
        onPlan(await loadPlan());
      }
    } catch {
      setError(FAILED);
    }
    setBusy(null);
  }

  async function run(userId: string, action: () => Promise<FullPlan>) {
    setBusy(userId);
    setError("");
    try {
      onPlan(await action());
    } catch {
      setError(FAILED);
    }
    setBusy(null);
  }
  const without = (userId: string) => plan.assignments.filter(a => a.course_id !== course.id || a.user_id !== userId);
  const remove = (userId: string) => run(userId, async () => {
    await unassign(course.id, userId);
    return {...plan, assignments: without(userId)};
  });
  return {busy, error, setError, here, full: here.length >= need.count, add, run, remove, without};
}

function useAble(roleId: string, {date, place}: Course, on: boolean) {
  const [able, setAble] = useState<Able | "error">();
  useEffect(() => {
    if (!on) return;
    let live = true;
    setAble(undefined);
    loadAble(roleId, date, place).then(a => live && setAble(a), () => live && setAble("error"));
    return () => { live = false };
  }, [roleId, date, place, on]);
  return able;
}

const Title = ({need, count}: {need: Need; count: number}) => (
  <div className="flex items-baseline justify-between gap-3">
    <h3 className="min-w-0 font-display text-xl font-extrabold leading-tight wrap-anywhere">{need.role}</h3>
    <span className={`shrink-0 ${count >= need.count ? "text-go-hi" : "text-mut"}`}>{count} de {need.count}</span>
  </div>);
const box = "grid content-start gap-2 rounded-2xl bg-soft p-4 [li_&]:p-0";
const LoadFailed = () => <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;

// Todos los que saben hacer el puesto, de "Puede" a "No puede". Se marcan varios seguidos y nadie cambia de lugar al marcarlo.
export function Crew(props: Props) {
  const {plan, course, need} = props, {busy, error, here, full, add, remove} = useAssign(props);
  const able = useAble(need.roleId, course, true);
  const chosen = new Set(here.map(a => a.user_id));
  const list = able && able !== "error" ? candidates({...plan, assignments: plan.assignments.filter(a => !here.includes(a))}, course,
    [...new Set([...able.able, ...chosen])], [...able.weeks, ...plan.weeks.filter(w => chosen.has(w.user_id) && !able.able.includes(w.user_id))]) : [];
  return (
    <li className={box}>
      <Title need={need} count={here.length} />
      {able === undefined && <p className="text-mut">Cargando…</p>}
      {able === "error" && <LoadFailed />}
      {able && able !== "error" && list.length === 0 && <p className="text-mut">No hay a quién elegir. Marca quién sabe hacerlo en <Link to="/ajustes" className="underline">Ajustes</Link>.</p>}
      {list.length > 0 && <ul className="divide-y divide-raise" aria-label={`Elegir ${need.role}`}>
        {list.map(c => {
          const on = chosen.has(c.id), off = !on && (full || !!c.clash), {alerts} = on ? alertsOf(plan, course, c.id, today()) : {alerts: []};
          return (
            <li key={c.id}>
              <button type="button" role="checkbox" aria-checked={on} disabled={busy !== null || off} onClick={() => on ? remove(c.id) : add(c.id)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left transition duration-150 enabled:active:scale-[.98]">
                <span className="grid min-w-0 flex-1">
                  <span className={`wrap-anywhere ${off ? "text-mut" : ""}`}>{c.name}</span>
                  <span className={`text-sm wrap-anywhere ${alerts.length ? "text-flame" : c.status === "Puede" && !c.clash ? "text-go-hi" : "text-mut"}`}>
                    {busy === c.id ? "Guardando…" : [...alerts.length ? [...alerts, ...c.hours] : c.clash ? [`Ya va a ${c.clash}`] : [c.status, ...c.hours],
                      ...c.month ? [c.month === 1 ? "1 evento más ese mes" : `${c.month} eventos más ese mes`] : []].join(", ")}
                  </span>
                </span>
                <span aria-hidden="true" className={`grid size-6 shrink-0 place-items-center rounded-md border-2 ${on ? "border-go bg-go text-bg" : "border-edge"} ${off ? "opacity-40" : ""}`}>
                  {on && <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>}
                </span>
              </button>
            </li>);
        })}
      </ul>}
      {error && <p role="alert" className="text-flame">{error}</p>}
    </li>);
}

// El Maestro Parrillero: se escribe su nombre o se elige de los que ya fueron, y se confirma aparte.
export function Lead(props: Props) {
  const {plan, course, need} = props, {busy, error, setError, here, full, add, run, remove, without} = useAssign(props);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const able = useAble(need.roleId, course, open);
  const found = <T extends {name: string}>(people: T[]) => people.filter(p => nameKey(p.name).includes(nameKey(typed)));
  const guests = found(knownGuests(plan, course)).slice(0, 5);
  const list = able && able !== "error" ? found(candidates(plan, course, able.able, able.weeks)) : [];
  // Cambia este puesto en el plan ya cargado.
  const withNeed = (change: Partial<Need>) => plan.courses.map(c => c.id === course.id ? {...c, needs: c.needs.map(n => n.roleId === need.roleId ? {...n, ...change} : n)} : c);

  function addTyped(e: FormEvent) {
    e.preventDefault();
    const name = guestName.safeParse(typed);
    if (!name.success) return setError("Escribe el nombre.");
    add(guestId(name.data), name.data);
  }
  const removeLead = (id: string) => isGuest(id) ? run(id, async () => {
    await clearGuest(course.id, need.roleId);
    return {...plan, courses: withNeed({guest: null, confirmed: false}), assignments: without(id)};
  }) : remove(id);
  const confirm = (id: string) => run(id, async () => {
    await setConfirmed(course.id, need.roleId, !need.confirmed);
    return {...plan, courses: withNeed({confirmed: !need.confirmed})};
  });

  return (
    <li className={box}>
      <Title need={need} count={here.length} />
      {here.map(a => {
        const name = plan.names[a.user_id] ?? "", {alerts} = alertsOf(plan, course, a.user_id, today()), phone = plan.phones[phoneId(course.place, a.user_id)];
        return (
          <div key={a.user_id} className="grid gap-2">
            <span className="flex flex-wrap items-center justify-between gap-x-3">
              <span className="grid min-w-0"><span className="wrap-anywhere">{name}</span>{alerts.length > 0 && <span className="text-sm text-flame">{alerts.join(", ")}</span>}</span>
              {phone && <Phone number={phone} />}
            </span>
            <span className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={need.confirmed} className={onCard} disabled={busy !== null} onClick={() => confirm(a.user_id)}>{need.confirmed ? "Confirmado" : "Confirmar"}</button>
              <button type="button" className={onCard} aria-label={`Quitar a ${name}`} disabled={busy !== null} onClick={() => removeLead(a.user_id)}>Quitar</button>
            </span>
          </div>);
      })}
      {!full && <button type="button" className={onCard} aria-expanded={open} disabled={busy !== null} onClick={() => { setOpen(!open); setTyped(""); setError(""); }}>{open ? "Cerrar" : "Agregar"}</button>}
      {!full && open && <>
        <form onSubmit={addTyped} className="grid gap-1">
          <label htmlFor={`nombre-${course.id}`}>Nombre</label>
          <div className="flex gap-2">
            <input id={`nombre-${course.id}`} className={`${field} min-w-0`} value={typed} maxLength={60} autoComplete="off" autoCapitalize="words"
              onChange={e => { setTyped(e.target.value); setError(""); }} />
            <button className={`${onCard} shrink-0`} disabled={busy !== null}>Guardar</button>
          </div>
        </form>
        {able === "error" && <LoadFailed />}
        {guests.length + list.length > 0 && <ul className="divide-y divide-raise" aria-label={`Elegir ${need.role}`}>
          {[...guests.map(g => ({...g, info: g.times === 1 ? "1 evento" : `${g.times} eventos`, guest: g.name})),
            ...list.map(c => ({...c, info: [c.status, ...c.hours].join(", "), guest: undefined}))].map(p => (
            <li key={p.id}>
              <button type="button" disabled={busy !== null || !!p.clash} onClick={() => add(p.id, p.guest)}
                className={`grid min-h-14 w-full content-center py-2 text-left transition duration-150 enabled:active:scale-[.98] ${p.clash ? "text-mut" : ""}`}>
                <span className="wrap-anywhere">{p.name}</span>
                <span className="text-sm text-mut wrap-anywhere">{busy === p.id ? "Guardando…" : p.clash ? `Ya va a ${p.clash}` : p.info}</span>
              </button>
            </li>))}
        </ul>}
      </>}
      {error && <p role="alert" className="text-flame">{error}</p>}
    </li>);
}
