// Inicio: saludo, cada semana con lo que ya se cargó y, para quien organiza, cómo va el equipo.
import {useEffect, useState} from "react";
import {Link} from "react-router";
import {DAYS, editableWeeks, todayIndex, todayLabel, weekLabel, weekSummary} from "./lib/week";
import type {Access} from "./lib/access";
import {loadRequests, loadTeam, loadWeek} from "./lib/supabase";
import {onCard, primary} from "./ui";

// undefined mientras carga; "error" si falló (los enlaces siguen funcionando).
function useData<T>(load: () => Promise<T>, enabled: boolean) {
  const [data, setData] = useState<T | "error">();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    load().then(d => live && setData(d), () => live && setData("error"));
    return () => { live = false };
  }, [enabled]);
  return data;
}

function WeekCard({title, monday, slots, isCurrent}: {title: string; monday: string; slots: number[] | "error" | undefined; isCurrent: boolean}) {
  const summary = Array.isArray(slots) ? weekSummary(slots) : null;
  const status = slots === undefined ? "Cargando…" : slots === "error" ? "No se pudo cargar." : summary!.text ?? "Todavía no cargas horarios.";
  const now = isCurrent ? todayIndex() : -1;
  return (
    <section className="grid gap-4 rounded-2xl bg-soft p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-bold">{title}</h3>
        <span className="text-sm text-mut">{weekLabel(monday)}</span>
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {DAYS.map((name, d) => {
          const on = summary?.days[d] ?? false;
          return (
            <li key={d} className="grid justify-items-center gap-1">
              <span aria-hidden="true" className={`font-display text-sm font-semibold ${d === now ? "font-extrabold text-acc" : "text-mut"}`}>{name[0]}</span>
              <span aria-hidden="true" className={`h-8 w-full rounded-md ${on ? "bg-acc" : "bg-bg"}`}
                style={on ? {animation: `ignite .35s ease-out ${d * 60}ms backwards`} : undefined} />
              <span className="sr-only">{name}{d === now ? ", hoy" : ""}: {on ? "con horario" : "sin horario"}</span>
            </li>);
        })}
      </ol>
      <p className={summary?.text ? "" : "text-mut"}>{status}</p>
      <Link to={`/semana/${monday}`} className={`${isCurrent ? primary : onCard} inline-flex items-center justify-center`}>
        {summary?.text ? "Editar horarios" : "Cargar horarios"}
      </Link>
    </section>);
}

const row = "group flex min-h-16 items-center gap-3 rounded-2xl bg-soft px-4 py-3 transition duration-150 hover:bg-raise active:scale-[.99]";
const chevron = <span aria-hidden="true" className="text-xl text-acc transition group-hover:translate-x-0.5">›</span>;

export function TeamLinks({current, owner}: {current: string; owner: boolean}) {
  const team = useData(() => loadTeam(current), true);
  const requests = useData(loadRequests, true);
  const loaded = Array.isArray(team) ? team.filter(p => p.slots.length).length : 0;
  const teamText = team === undefined ? "Cargando…" : team === "error" ? "No se pudo cargar." : team.length
    ? `${loaded} de ${team.length} ya cargaron esta semana` : "Todavía no hay miembros";
  const pending = Array.isArray(requests) ? requests.length : 0;
  const requestText = requests === undefined ? "Cargando…" : requests === "error" ? "No se pudo cargar." : pending
    ? `${pending} por revisar` : "Sin pendientes";
  return (
    <section className="grid gap-3">
      <h2 className="font-display text-2xl font-bold">Equipo</h2>
      <Link to={`/equipo/${current}`} className={row}>
        <span className="grid flex-1"><span className="font-medium">Ver disponibilidad</span><span className="text-sm text-mut">{teamText}</span></span>
        {chevron}
      </Link>
      <Link to="/solicitudes" className={row}>
        <span className="grid flex-1"><span className="font-medium">Solicitudes</span><span className="text-sm text-mut">{requestText}</span></span>
        {pending > 0 && <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-acc text-sm font-bold text-bg">{pending}</span>}
        {chevron}
      </Link>
      {owner && (
        <Link to="/personas" className={row}>
          <span className="grid flex-1"><span className="font-medium">Personas</span><span className="text-sm text-mut">Elige quién es admin</span></span>
          {chevron}
        </Link>)}
    </section>);
}

export function Home({access, userId}: {access: Access; userId: string}) {
  const [current, next] = editableWeeks();
  const thisWeek = useData(() => loadWeek(userId, current), access.member);
  const nextWeek = useData(() => loadWeek(userId, next), access.member);
  const first = access.name?.split(" ")[0];
  return (
    <div className="grid gap-8">
      <div className="grid gap-1">
        <p className="text-mut">{todayLabel()}</p>
        <h2 className="font-display text-5xl font-extrabold leading-none">Hola{first ? `, ${first}` : ""}</h2>
      </div>
      {/* Quien organiza ve primero al equipo: es su tarea principal. */}
      {access.organizer && <TeamLinks current={current} owner={access.owner} />}
      {access.member && (
        <section className="grid gap-3">
          {access.organizer && <h2 className="font-display text-2xl font-bold">Tus horarios</h2>}
          <WeekCard title="Esta semana" monday={current} slots={thisWeek} isCurrent />
          <WeekCard title="Próxima semana" monday={next} slots={nextWeek} isCurrent={false} />
        </section>)}
    </div>);
}
