// La primera pantalla de quien organiza: el mes con sus eventos, o una semana para armar los equipos y compartirla.
import {useState} from "react";
import {Link, useParams, useSearchParams} from "react-router";
import {courseAlerts, isShort, missing, weekCourses} from "./lib/assign";
import {edgeTime, addDays, dayDate, DAYS, mondayOf, today, weekLabel} from "./lib/week";
import {longDay, monthDays, monthLabel, monthOf, moveMonth} from "./lib/month";
import {peopleNeeded} from "./lib/courses";
import {missingText} from "./lib/export";
import type {Access} from "./lib/access";
import {ChapterPicker, useChapter} from "./Chapters";
import {loadPlan} from "./lib/supabase";
import {EventCard, Team, type FullPlan} from "./Event";
import {Share} from "./Share";
import {Arrow} from "./Arrow";
import {link, primary, round, secondary} from "./ui";
import {useData} from "./useData";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const valid = (date: string | null | undefined): date is string => !!date && DATE.test(date) && !Number.isNaN(Date.parse(date)) && addDays(date, 0) === date;

function Views({week, date}: {week: boolean; date: string}) {
  const tab = (on: boolean) => `${link} min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${on ? "bg-ink font-semibold text-bg" : "text-mut hover:text-ink"}`;
  return (
    <nav aria-label="Vista" className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1 lg:max-w-sm">
      <Link to={`/?dia=${date}`} aria-current={week ? undefined : "page"} className={tab(!week)}>Mes</Link>
      <Link to={`/semana/${mondayOf(date)}`} aria-current={week ? "page" : undefined} className={tab(week)}>Semana</Link>
    </nav>);
}

// Solo los eventos de un capítulo; null, todos.
const only = (plan: FullPlan, chapter: string | null) => chapter ? {...plan, courses: plan.courses.filter(c => c.place === chapter)} : plan;

export function Month({access}: {access: Access}) {
  const [chapter, setChapter] = useChapter(access);
  const [data] = useData(loadPlan);
  const [params] = useSearchParams();
  const asked = params.get("dia"), day = valid(asked) ? asked : today(), month = monthOf(day);
  const goTo = (by: number) => {
    const m = moveMonth(month, by);
    return `/?dia=${m === monthOf(today()) ? today() : `${m}-01`}`;
  };
  const plan = data && data !== "error" ? only(data, chapter) : null;
  const on = (d: string) => plan?.courses.filter(c => c.date === d) ?? [];
  const list = on(day).sort((a, b) => Number(a.status === "Cancelado") - Number(b.status === "Cancelado"));

  return (
    <div className="grid gap-4">
      <ChapterPicker access={access} value={chapter} onPick={setChapter} />
      <Views week={false} date={day} />
      {plan && <Short plan={plan} />}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
        <div className="grid gap-3">
          <nav aria-label="Mes" className="flex items-center gap-2">
            <Link to={goTo(-1)} replace aria-label="Mes anterior" className={round}><Arrow d="M15 6l-6 6 6 6" /></Link>
            <h2 className="flex-1 text-center font-display text-3xl font-extrabold leading-tight">{monthLabel(month)}</h2>
            <Link to={goTo(1)} replace aria-label="Mes siguiente" className={round}><Arrow d="M9 6l6 6-6 6" /></Link>
          </nav>
          <div className="grid grid-cols-7 gap-1">
            {DAYS.map(d => <span key={d} aria-hidden="true" className="text-center font-display font-bold text-mut">{d[0]}</span>)}
            {monthDays(month).map((d, i) => {
              if (!d) return <span key={i} />;
              const events = on(d).filter(c => c.status !== "Cancelado"), alert = !!plan && events.some(c => courseAlerts(plan, c, today()).length);
              const short = !!plan && events.some(c => isShort(plan, c, today()));
              const firm = events.filter(c => c.status === "Confirmado").length, picked = d === day, past = d < today();
              const what = [firm && `${firm} ${firm === 1 ? "confirmado" : "confirmados"}`, events.length - firm && `${events.length - firm} ${events.length - firm === 1 ? "tentativo" : "tentativos"}`, alert && "por revisar", short && "falta personal"].filter(Boolean).join(", ");
              return (
                <Link key={d} to={`/?dia=${d}`} replace aria-current={picked ? "date" : undefined} aria-label={`${longDay(d)}${what ? `, ${what}` : ""}`}
                  className={`relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-lg transition duration-150 active:scale-[.95] lg:min-h-18 ${picked ? "ring-3 ring-ink" : ""} ${
                    firm ? `font-semibold ${past ? "border border-go-lo bg-anchor hover:brightness-125" : "bg-go text-bg hover:bg-go-hi"}` : events.length ? "border-2 border-dashed border-ember bg-ember-lo hover:brightness-125" : `bg-soft hover:bg-raise ${past ? "text-mut" : ""}`}`}>
                  <span className={`leading-none ${d === today() ? "font-bold underline underline-offset-4" : ""}`}>{Number(d.slice(8))}</span>
                  <span className="flex h-2 items-center gap-0.5">
                    {events.slice(0, 3).map(c => <span key={c.id} className={`size-1.5 rounded-full border border-current ${c.status === "Confirmado" ? "bg-current" : ""}`} />)}
                    {events.length > 3 && <span className="text-[10px] leading-none font-bold">+{events.length - 3}</span>}
                  </span>
                  {(alert || short) && <span aria-hidden="true" className={`absolute -top-1 -right-1 grid size-4 place-items-center rounded-full text-[11px] leading-none font-bold ${alert ? "bg-acc text-white" : "bg-ember text-bg ring-2 ring-bg"}`}>!</span>}
                </Link>);
            })}
          </div>
          <p aria-hidden="true" className="flex flex-wrap gap-x-3 gap-y-1 text-xs whitespace-nowrap text-mut">
            <span className="flex items-center gap-1.5"><span className="size-3.5 rounded bg-go" />Confirmado</span>
            <span className="flex items-center gap-1.5"><span className="size-3.5 rounded border-2 border-dashed border-ember bg-ember-lo" />Tentativo</span>
            <span className="flex items-center gap-1.5"><span className="grid size-3.5 place-items-center rounded-full bg-ember text-[10px] leading-none font-bold text-bg">!</span>Falta personal</span>
          </p>
        </div>
        <section aria-labelledby="dia" className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 id="dia" className="font-display text-2xl font-bold leading-tight">{longDay(day)}</h3>
            <Link to={`/eventos/nuevo?fecha=${day}`} className={`${primary} ${link} shrink-0`}>Nuevo<span className="sr-only">&nbsp;evento</span></Link>
          </div>
          {data === undefined && <p className="text-mut">Cargando…</p>}
          {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
          {plan && (list.length ? <ul className="grid gap-3">{list.map(c => <EventCard key={c.id} plan={plan} course={c} />)}</ul> : <p className="text-mut">Sin eventos.</p>)}
          {plan && list.some(c => c.status === "Confirmado") && <Share key={day} plan={plan} period="dia" date={day} />}
          {plan && weekCourses(plan, mondayOf(day)).length > 0 && <Share key={mondayOf(day)} plan={plan} period="semana" date={mondayOf(day)} />}
        </section>
      </div>
    </div>);
}

// Los eventos confirmados que no se pueden cerrar todavía, del más próximo al más lejano.
function Short({plan}: {plan: FullPlan}) {
  const events = plan.courses.filter(c => isShort(plan, c, today())).sort((a, b) => a.date.localeCompare(b.date) || a.from_edge - b.from_edge);
  if (!events.length) return null;
  return (
    <details className="group rounded-xl border border-ember bg-ember-lo">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-2 font-semibold [&::-webkit-details-marker]:hidden">
        <span className="flex-1">Falta personal en {events.length} {events.length === 1 ? "evento" : "eventos"}</span>
        <span className="shrink-0 text-ember transition duration-150 group-open:rotate-180"><Arrow d="M6 9l6 6 6-6" /></span>
      </summary>
      <ul className="grid px-4 pb-2">
        {events.map(c => <li key={c.id} className="border-t border-ember/30">
          <Link to={`/eventos/${c.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2">
            <span className="grid min-w-0"><span className="font-semibold wrap-anywhere">{c.name}</span><span className="text-sm">{longDay(c.date)}</span></span>
            <span className="shrink-0 text-sm font-semibold text-ember">{missingText(missing(plan, c))}</span>
          </Link>
        </li>)}
      </ul>
    </details>);
}

export function Week({access}: {access: Access}) {
  const [chapter, setChapter] = useChapter(access);
  const {monday: asked} = useParams();
  const [data, setData] = useData(loadPlan);
  const monday = mondayOf(valid(asked) ? asked : today());
  const to = (by: number) => `/semana/${addDays(monday, by)}`;
  return (
    <div className="grid gap-4">
      <ChapterPicker access={access} value={chapter} onPick={setChapter} />
      <Views week date={monday === mondayOf(today()) ? today() : monday} />
      <nav aria-label="Semana" className="flex items-center gap-2">
        <Link to={to(-7)} replace aria-label="Semana anterior" className={round}><Arrow d="M15 6l-6 6 6 6" /></Link>
        <h2 className="flex-1 text-center font-display text-3xl font-extrabold leading-tight">{weekLabel(monday)}</h2>
        <Link to={to(7)} replace aria-label="Semana siguiente" className={round}><Arrow d="M9 6l6 6-6 6" /></Link>
      </nav>
      {data === undefined && <p className="text-mut">Cargando…</p>}
      {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {data && data !== "error" && <WeekList key={monday} all={data} plan={only(data, chapter)} monday={monday} onPlan={setData} />}
    </div>);
}

// all: el plan con todos los capítulos, para no perder los demás al asignar.
function WeekList({all, plan, monday, onPlan}: {all: FullPlan; plan: FullPlan; monday: string; onPlan: (plan: FullPlan) => void}) {
  const [open, setOpen] = useState<string | null>(null);
  const events = weekCourses(plan, monday), done = events.filter(c => !missing(plan, c)).length;
  const places = new Set(events.map(c => c.place)).size;
  const tentative = plan.courses.filter(c => c.status === "Tentativo" && mondayOf(c.date) === monday).length;
  const later = tentative > 0 && <p className="text-sm text-mut">{tentative === 1 ? "Hay 1 tentativo que no aparece aquí." : `Hay ${tentative} tentativos que no aparecen aquí.`}</p>;
  if (!events.length) return <div className="grid gap-3">
    <p className="text-mut">Sin eventos confirmados.</p>{later}
    <Link to={`/eventos/nuevo?fecha=${monday < today() ? today() : monday}`} className={`${secondary} ${link}`}>Nuevo evento</Link>
  </div>;
  return (<>
    <p role="status" className="text-sm text-mut">{done} de {events.length} completos</p>
    <ul className="grid gap-3 lg:grid-cols-2 lg:items-start">
      {events.map(c => {
        const total = peopleNeeded(c.needs), left = missing(plan, c), alerts = courseAlerts(plan, c, today()), isOpen = open === c.id;
        const day = DAYS.findIndex((_, i) => addDays(monday, i) === c.date);
        return (
          <li key={c.id} className="rounded-2xl bg-soft">
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)} className="flex min-h-16 w-full items-center gap-3 rounded-2xl p-4 text-left">
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="font-display text-2xl font-extrabold leading-tight wrap-anywhere">{c.name}</span>
                <span className="text-sm">{DAYS[day].slice(0, 3)} {dayDate(monday, day)}, {edgeTime(c.from_edge)} a {edgeTime(c.to_edge)}</span>
                {places > 1 && <span className="text-sm text-mut wrap-anywhere">{c.place}</span>}
                {alerts.length > 0 && <span className="text-sm font-semibold text-flame">{alerts.join(", ")}</span>}
              </span>
              <b className={`shrink-0 ${!left ? "text-go-hi" : isShort(plan, c, today()) ? "text-ember" : ""}`}>{left ? `${total - left} de ${total}` : "Completo"}</b>
              <span className={`shrink-0 text-mut transition duration-150 ${isOpen ? "rotate-180" : ""}`}><Arrow d="M6 9l6 6 6-6" /></span>
            </button>
            {isOpen && (
              <div className="grid gap-3 px-4 pb-4 animate-[rise_.2s_ease-out]">
                <Team plan={all} course={c} onPlan={onPlan} />
                <Link to={`/eventos/${c.id}`} state={{from: "semana"}} className={`${link} min-h-11 text-mut underline underline-offset-4`}>Ver evento</Link>
              </div>)}
          </li>);
      })}
    </ul>
    {later}
    <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] border-t border-line bg-bg py-3 lg:static lg:max-w-sm lg:border-t-0">
      <Share main plan={plan} period="semana" date={monday} />
    </div>
  </>);
}
