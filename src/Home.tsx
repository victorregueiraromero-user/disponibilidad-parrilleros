// La única tarea de cada quien: tener cargadas esta semana y la próxima; las 3 siguientes son opcionales. No muestra eventos.
import {useCallback, useState} from "react";
import {REQUIRED_WEEKS, editableWeeks, todayLabel, weekLabel} from "./lib/week";
import type {Access} from "./lib/access";
import {loadLoaded} from "./lib/supabase";
import {useData} from "./useData";
import {WeekEditor} from "./Week";

export function Home({access, userId}: {access: Access; userId: string}) {
  const [weeks] = useState(editableWeeks);
  const [loaded, setLoaded] = useData(useCallback(() => loadLoaded(userId, weeks), [userId, weeks]));
  const [picked, setPicked] = useState<string>();
  const first = access.name?.split(" ")[0];
  const known = loaded && loaded !== "error" ? loaded : null;
  // Se abre en la primera que falta y se queda ahí al guardar, hasta que la persona elija otra.
  const [start, setStart] = useState<string>();
  if (known && !start) setStart(weeks.slice(0, REQUIRED_WEEKS).find(w => !known.includes(w)) ?? weeks[0]);
  const monday = picked ?? start;
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="text-mut">{todayLabel()}</p>
        <h2 className="font-display text-5xl font-extrabold leading-none">Hola{first ? `, ${first}` : ""}</h2>
      </div>
      {!access.member ? <p className="text-mut">Para cargar tus horarios tienes que ser miembro: acepta tu solicitud en Admin.</p>
        : loaded === "error" ? <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>
        : !known || !monday ? <p className="text-mut">Cargando…</p> : <>
          <div className="grid grid-cols-6 gap-1 rounded-xl bg-soft p-1 lg:grid-cols-5">
            {weeks.map((w, i) => {
              const on = w === monday, done = known.includes(w), must = i < REQUIRED_WEEKS;
              // Verde: cargada. Rojo: falta y hay que cargarla. Gris: opcional.
              const tone = done ? on ? "text-anchor" : "text-go-hi" : must ? on ? "text-acc" : "text-flame" : on ? "" : "text-mut";
              return <button key={w} type="button" aria-pressed={on} onClick={() => setPicked(w)}
                className={`${must ? "col-span-3" : "col-span-2"} lg:col-span-1 grid min-h-14 content-center rounded-lg leading-tight font-medium transition duration-150 active:scale-[.97] ${on ? "bg-ink font-semibold text-bg" : !done && must ? "ring-2 ring-inset ring-flame text-ink" : "text-ink hover:bg-raise"}`}>
                {must ? i ? "Próxima" : "Esta semana" : <span className="text-sm">{weekLabel(w)}</span>}
                <span className={`text-sm font-semibold ${tone}`}>{done ? "Cargada" : must ? "Falta cargar" : "Opcional"}</span>
              </button>;
            })}
          </div>
          {/* key: al cambiar de semana la grilla empieza de nuevo con lo guardado. */}
          <WeekEditor key={monday} userId={userId} monday={monday} aboveTabs={access.organizer}
            onSaved={any => setLoaded(l => l && l !== "error" ? [...l.filter(w => w !== monday), ...any ? [monday] : []] : l)} />
        </>}
    </div>);
}
