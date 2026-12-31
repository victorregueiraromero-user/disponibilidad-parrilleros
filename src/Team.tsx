// Quien organiza ve quiénes pueden por la mañana, la tarde y la noche: día por día, o toda la semana en una tabla.
import {useEffect, useState} from "react";
import {Link, useParams} from "react-router";
import {DAYS, addDays, dayDate, edgeTime, editableWeeks, mondayOf, today, weekLabel} from "./lib/week";
import {BANDS, bandWho, heat, type Band, type Person} from "./lib/team";
import {loadTeam} from "./lib/supabase";
import type {Access} from "./lib/access";
import {ChapterPicker, useChapter} from "./Chapters";
import {Arrow} from "./Arrow";
import {link, onCard, round} from "./ui";

const first = (name: string) => name.split(" ")[0];
const names = (xs: string[]) => xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs.at(-1)}` : xs.join("");
// El mensaje de WhatsApp para quienes no han cargado; se elige a quién mandarlo ahí mismo.
const reminder = (monday: string, who: string[]) =>
  `Falta cargar su disponibilidad del ${weekLabel(monday)}: ${names(who)}. Entren aquí: ${location.origin}${location.pathname}`;
const span = (b: Band) => `${edgeTime(b.from)} a ${edgeTime(b.to)}`;

// Quiénes pueden en una franja, con sus horas, y quiénes no.
function Who({people, day, band}: {people: Person[]; day: number; band: Band}) {
  const who = bandWho(people, day, band), no = people.filter(p => !who.some(x => x.person.id === p.id));
  return <>
    {who.length > 0 && <ul className="grid">
      {who.map(x => <li key={x.person.id} className="flex justify-between gap-3 border-t border-raise py-2">
        <span className="min-w-0 truncate font-semibold">{x.person.name}</span>
        <span className="shrink-0 text-right">{x.hours.join(", ")}</span>
      </li>)}
    </ul>}
    <p className="text-sm text-mut">{!who.length ? "Nadie puede." : no.length ? `No pueden: ${names(no.map(p => first(p.name)))}.` : "Pueden todos."}</p>
  </>;
}

export function Team({access}: {access: Access}) {
  const [chapter, setChapter] = useChapter(access);
  const weeks = editableWeeks(), [current, next] = weeks, last = weeks.at(-1)!;
  // /equipo es la semana en curso; /equipo/:monday, otra para consulta.
  const {monday = current} = useParams();
  // Semanas anteriores para consulta, hasta la última que se puede cargar.
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(monday) && mondayOf(monday) === monday && monday <= last;
  const [people, setPeople] = useState<Person[] | "error">();
  const [view, setView] = useState<"dia" | "semana">("dia");
  const [day, setDay] = useState(() => monday === current ? (new Date(`${today()}T00:00:00Z`).getUTCDay() + 6) % 7 : 0);
  const [band, setBand] = useState<number | null>(null);

  useEffect(() => {
    if (!valid) return;
    let live = true;
    setPeople(undefined);
    loadTeam(monday, chapter).then(p => live && setPeople(p), () => live && setPeople("error"));
    return () => { live = false };
  }, [monday, valid, chapter]);

  if (!valid) return <p>Esa semana no existe.</p>;

  const tag = monday === current ? "Esta semana" : monday === next ? "Próxima semana" : monday === addDays(current, -7) ? "Semana pasada" : "";
  const header = <>
    <ChapterPicker access={access} value={chapter} onPick={setChapter} />
    <nav aria-label="Semana" className="flex items-center gap-2">
      <Link to={`/equipo/${addDays(monday, -7)}`} aria-label="Semana anterior" className={round}><Arrow d="M15 6l-6 6 6 6" /></Link>
      <div className="flex flex-1 flex-col items-center">
        <h2 className="font-display text-3xl font-extrabold leading-tight">{weekLabel(monday)}</h2>
        {tag && <span className="text-sm text-mut">{tag}</span>}
      </div>
      {monday < last
        ? <Link to={`/equipo/${addDays(monday, 7)}`} aria-label="Semana siguiente" className={round}><Arrow d="M9 6l6 6-6 6" /></Link>
        : <span className="size-11 shrink-0" />}
    </nav>
  </>;

  if (people === undefined) return <div className="grid gap-4">{header}<p className="text-mut">Cargando…</p></div>;
  if (people === "error") return <div className="grid gap-4">{header}<p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p></div>;
  if (!people.length) return <div className="grid gap-4">{header}<p className="text-mut">Todavía no hay staff.</p></div>;

  const total = people.length;
  const missing = people.filter(p => !p.slots.length).map(p => first(p.name));
  const count = (d: number, b: Band) => bandWho(people, d, b).length;
  // En la tabla, la franja elegida; si no se eligió, la del día con más gente.
  const picked = band ?? BANDS.reduce((best, b, i) => count(day, b) > count(day, BANDS[best]) ? i : best, 0);

  return (
    <div className="grid gap-4">
      {header}
      <div className="flex items-center gap-3 rounded-xl bg-soft px-3 py-2.5 text-sm">
        <p className="min-w-0 flex-1">{total - missing.length} de {total} ya cargaron{missing.length ? <span className="text-mut">. Faltan {names(missing)}.</span> : "."}</p>
        {missing.length > 0 && monday >= current && (
          <a href={`https://wa.me/?text=${encodeURIComponent(reminder(monday, missing))}`} target="_blank" rel="noreferrer" className={`${onCard} ${link} shrink-0`}>Recordar</a>)}
      </div>
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1 lg:max-w-sm">
        {([["dia", "Día por día"], ["semana", "Toda la semana"]] as const).map(([v, label]) => (
          <button key={v} type="button" aria-pressed={v === view} onClick={() => setView(v)}
            className={`min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${v === view ? "bg-ink font-semibold text-bg" : "text-mut hover:text-ink"}`}>
            {label}
          </button>))}
      </div>

      {view === "dia" ? <>
        <div className="grid grid-cols-7 gap-1">
          {DAYS.map((name, d) => (
            <button key={d} type="button" aria-pressed={d === day} aria-label={`${name} ${dayDate(monday, d)}`}
              onClick={() => { setDay(d); setBand(null); }}
              className={`flex min-h-13 flex-col items-center justify-center rounded-lg leading-tight transition duration-150 active:scale-[.95] ${d === day ? "bg-ink text-bg" : "bg-soft hover:bg-raise"}`}>
              <b className="font-display text-base">{name[0]}</b><span className="text-xs">{dayDate(monday, d).split(" ")[0]}</span>
            </button>))}
        </div>
        <div key={day} className="grid gap-3 lg:grid-cols-3 lg:items-start">
          {BANDS.map((b, i) => {
            const n = count(day, b);
            return (
              <section key={b.name} aria-label={`${DAYS[day]}, ${b.name.toLowerCase()}`} className="grid gap-2 rounded-2xl bg-soft p-4 animate-[rise_.25s_ease-out_backwards]" style={{animationDelay: `${i * 60}ms`}}>
                <div className="flex items-center justify-between gap-3">
                  <div className="grid">
                    <h3 className="font-display text-2xl font-extrabold leading-none">{b.name}</h3>
                    <span className="text-sm text-mut">{span(b)}</span>
                  </div>
                  <b className={`font-display text-2xl font-extrabold ${n ? "text-go" : "text-mut"}`}>{n} de {total}</b>
                </div>
                <Who people={people} day={day} band={b} />
              </section>);
          })}
        </div>
      </> : <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-6">
        <div className="grid grid-cols-[3.25rem_repeat(3,minmax(0,1fr))] items-center gap-1">
          <span />
          {BANDS.map(b => <span key={b.name} className="grid justify-items-center pb-1 leading-tight">
            <b className="font-display text-lg font-extrabold">{b.name}</b><span className="text-[11px] text-mut">{span(b)}</span>
          </span>)}
          {DAYS.map((name, d) => [
            <span key={`${d}-n`} className="grid leading-tight"><b className="text-sm">{name.slice(0, 3)}</b><span className="text-xs text-mut">{dayDate(monday, d).split(" ")[0]}</span></span>,
            ...BANDS.map((b, i) => {
              const n = count(d, b), c = heat(n, total), on = d === day && i === picked;
              return <button key={`${d}-${b.name}`} type="button" aria-pressed={on} aria-label={`${name} por la ${b.name.toLowerCase()}, ${n} de ${total}`}
                onClick={() => { setDay(d); setBand(i); }} style={{background: n ? c.bg : "#232120", color: c.fg}}
                className={`min-h-11 rounded-lg font-display text-xl font-extrabold transition-shadow ${on ? "ring-2 ring-ink" : ""}`}>{n}</button>;
            })])}
        </div>
        <section role="status" key={`${day}-${picked}`} className="grid gap-1 rounded-2xl bg-soft p-4 animate-[rise_.2s_ease-out]">
          <div className="flex items-baseline justify-between gap-3">
            <b>{DAYS[day]}, {BANDS[picked].name.toLowerCase()}</b>
            <b className="font-display text-2xl font-extrabold text-go">{count(day, BANDS[picked])} de {total}</b>
          </div>
          <Who people={people} day={day} band={BANDS[picked]} />
        </section>
      </div>}
    </div>);
}
