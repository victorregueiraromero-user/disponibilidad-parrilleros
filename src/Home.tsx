// Inicio: saludo y, directamente, la grilla de esta semana o la próxima.
import {useState} from "react";
import {editableWeeks, todayLabel} from "./lib/week";
import type {Access} from "./lib/access";
import {WeekEditor} from "./Week";

export function Home({access, userId}: {access: Access; userId: string}) {
  const [current, next] = editableWeeks();
  const [monday, setMonday] = useState(current);
  const first = access.name?.split(" ")[0];
  const weeks = [{monday: current, label: "Esta semana"}, {monday: next, label: "Próxima"}];
  return (
    <div className="grid gap-6">
      <div className="grid gap-1">
        <p className="text-mut">{todayLabel()}</p>
        <h2 className="font-display text-5xl font-extrabold leading-none">Hola{first ? `, ${first}` : ""}</h2>
      </div>
      {access.member ? <>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1">
          {weeks.map(w => (
            <button key={w.monday} type="button" aria-pressed={w.monday === monday} onClick={() => setMonday(w.monday)}
              className={`min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${w.monday === monday ? "bg-acc font-semibold text-white" : "text-mut hover:text-ink"}`}>
              {w.label}
            </button>))}
        </div>
        {/* key: al cambiar de semana la grilla empieza de nuevo con lo guardado. */}
        <WeekEditor key={monday} userId={userId} monday={monday} aboveTabs={access.organizer} />
      </> : <p className="text-mut">Para cargar tus horarios tienes que ser miembro: acepta tu solicitud en Admin.</p>}
    </div>);
}
