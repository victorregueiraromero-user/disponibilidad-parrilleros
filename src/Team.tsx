// Quien organiza ve, día por día, la línea de horarios de cada miembro y cuántos coinciden a cada hora.
import {useEffect, useState} from "react";
import {Link, useParams} from "react-router";
import {DAYS, SLOTS_PER_DAY, addDays, dayDate, edgeTime, editableWeeks, mondayOf, slotsToRanges, today, weekLabel} from "./lib/week";
import {busiestSlot, heat, whoAt, type Person} from "./lib/team";
import {loadTeam} from "./lib/supabase";
import {field, quiet, secondary} from "./ui";

const hours = Array.from({length: SLOTS_PER_DAY}, (_, i) => i);
const bar = "grid grid-cols-[repeat(28,minmax(0,1fr))] gap-px";

export function Team() {
  const {monday = ""} = useParams();
  const [current, next] = editableWeeks();
  // Semanas anteriores para consulta, hasta la próxima.
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(monday) && mondayOf(monday) === monday && monday <= next;
  const [people, setPeople] = useState<Person[] | "error">();
  const [day, setDay] = useState(() => monday === current ? (new Date(`${today()}T00:00:00Z`).getUTCDay() + 6) % 7 : 0);
  const [slot, setSlot] = useState<number | null>(null);

  useEffect(() => {
    if (!valid) return;
    let live = true;
    setPeople(undefined);
    loadTeam(monday).then(p => live && setPeople(p), () => live && setPeople("error"));
    return () => { live = false };
  }, [monday, valid]);

  const back = <Link to="/" className={`${quiet} -mr-3`}>‹ Volver</Link>;
  if (!valid) return <div className="grid gap-4 justify-items-start"><p>Esa semana no existe.</p>{back}</div>;

  const nav = (
    <nav className="flex justify-between gap-3">
      <Link to={`/equipo/${addDays(monday, -7)}`} className={`${secondary} inline-flex items-center`}>‹ Anterior</Link>
      {monday < next && <Link to={`/equipo/${addDays(monday, 7)}`} className={`${secondary} inline-flex items-center`}>Siguiente ›</Link>}
    </nav>);
  const header = (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-2xl font-bold">{weekLabel(monday)}</h2>
      {back}
    </div>);

  if (people === undefined) return <div className="grid gap-4">{header}<p className="text-mut">Cargando…</p></div>;
  if (people === "error") return <div className="grid gap-4">{header}<p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p></div>;
  if (!people.length) return <div className="grid gap-4">{header}<p className="text-mut">Todavía no hay miembros.</p>{nav}</div>;

  const list = people;
  const total = list.length;
  const at = slot ?? busiestSlot(list, day);
  const yes = whoAt(list, at), no = list.filter(p => !yes.includes(p));
  const dayStart = day * SLOTS_PER_DAY;

  return (
    <div className="grid gap-4">
      {header}
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((name, d) => (
          <button key={d} type="button" aria-pressed={d === day} aria-label={`${name} ${dayDate(monday, d)}`}
            onClick={() => { setDay(d); setSlot(null); }}
            className={`flex min-h-13 flex-col items-center justify-center rounded-lg leading-tight transition duration-150 active:scale-[.95] ${d === day ? "bg-acc text-bg" : "bg-soft hover:bg-raise"}`}>
            <b className="font-display text-base">{name[0]}</b><span className="text-xs">{dayDate(monday, d).split(" ")[0]}</span>
          </button>))}
      </div>
      <h3 className="font-display text-xl font-semibold">{DAYS[day]} {dayDate(monday, day)}</h3>
      <div className="grid grid-cols-[4rem_minmax(0,1fr)] items-center gap-x-2 gap-y-3">
        <span />
        <div className={`${bar} text-[11px] text-mut`} aria-hidden="true">
          {["8", "11", "14", "17"].map(h => <span key={h} className="col-span-6">{h}</span>)}<span className="col-span-4">20</span>
        </div>
        <b className="text-xs">Coinciden</b>
        <div className={bar}>
          {hours.map(h => {
            const s = dayStart + h, n = whoAt(list, s).length, c = heat(n, total);
            return <button key={h} type="button" aria-label={`${edgeTime(h)}, ${n} de ${total}`} onClick={() => setSlot(s)}
              style={{background: c.bg, color: c.fg}}
              className={`h-8 rounded-sm p-0 text-[10px] font-bold transition-shadow ${s === at ? "ring-2 ring-ink" : ""}`}>{n || ""}</button>;
          })}
        </div>
        {list.map(p => {
          const mine = new Set(p.slots), ranges = slotsToRanges(p.slots).filter(r => r.day === day);
          return [
            <span key={`${p.id}-n`} className="truncate text-sm">{p.name}</span>,
            <div key={`${p.id}-b`} className="grid gap-0.5">
              <div key={day} className={`${bar} h-4`} aria-hidden="true">
                {hours.map(h => mine.has(dayStart + h)
                  ? <span key={h} className="rounded-sm bg-acc" style={{animation: `ignite .3s ease-out ${h * 14}ms backwards`}} />
                  : <span key={h} className="rounded-sm bg-soft" />)}
              </div>
              <span className="text-xs text-mut">{ranges.length ? ranges.map(r => `${edgeTime(r.from)} a ${edgeTime(r.to)}`).join(", ") : "Sin horarios"}</span>
            </div>];
        })}
      </div>
      <label className="grid gap-1">
        <span className="text-sm text-mut">Hora</span>
        <select className={field} value={at - dayStart} onChange={e => setSlot(dayStart + +e.target.value)}>
          {hours.map(h => <option key={h} value={h}>{edgeTime(h)} · {whoAt(list, dayStart + h).length} de {total}</option>)}
        </select>
      </label>
      <div role="status" key={at} className="grid gap-1 rounded-lg bg-soft p-3 text-sm animate-[rise_.2s_ease-out]">
        <b>{DAYS[day].slice(0, 3)} {edgeTime(at - dayStart)} · {yes.length} de {total}</b>
        <span>{yes.length ? `Pueden: ${yes.map(p => p.name).join(", ")}` : "Nadie puede"}</span>
        <span className="text-mut">{no.length ? `No pueden: ${no.map(p => p.name).join(", ")}` : "Pueden todos"}</span>
      </div>
      {nav}
    </div>);
}
