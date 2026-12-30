// Inicio: saludo, los próximos cursos de la persona si tiene, y la grilla de esta semana o la próxima.
import {useCallback, useState} from "react";
import {editableWeeks, todayLabel} from "./lib/week";
import type {Access} from "./lib/access";
import {useData} from "./Courses";
import {loadMyCourses} from "./lib/supabase";
import {MyCourses} from "./MyCourses";
import {WeekEditor} from "./Week";

export function Home({access, userId}: {access: Access; userId: string}) {
  const [current, next] = editableWeeks();
  const [monday, setMonday] = useState(current);
  const [courses] = useData(useCallback(() => loadMyCourses(userId), [userId]));
  const first = access.name?.split(" ")[0];
  const weeks = [{monday: current, label: "Esta semana"}, {monday: next, label: "Próxima"}];
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="text-mut">{todayLabel()}</p>
        <h2 className="font-display text-5xl font-extrabold leading-none">Hola{first ? `, ${first}` : ""}</h2>
      </div>
      {courses === "error" && <p role="alert" className="text-flame">No se pudieron cargar tus cursos. Recarga la página.</p>}
      {/* La grilla espera a los cursos: si aparecieran después, la empujarían justo cuando alguien la está tocando. */}
      {access.member && courses === undefined ? <p className="text-mut">Cargando…</p> : access.member ? <>
        {courses && courses !== "error" && <MyCourses courses={courses} />}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1 lg:max-w-sm">
          {weeks.map(w => (
            <button key={w.monday} type="button" aria-pressed={w.monday === monday} onClick={() => setMonday(w.monday)}
              className={`min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${w.monday === monday ? "bg-ink font-semibold text-bg" : "text-mut hover:text-ink"}`}>
              {w.label}
            </button>))}
        </div>
        {/* key: al cambiar de semana la grilla empieza de nuevo con lo guardado. */}
        <WeekEditor key={monday} userId={userId} monday={monday} aboveTabs={access.organizer} />
      </> : <p className="text-mut">Para cargar tus horarios tienes que ser miembro: acepta tu solicitud en Admin.</p>}
    </div>);
}
