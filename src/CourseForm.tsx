// Crear o editar un curso: nombre, lugar, fecha, horario, detalles y cuántas personas de cada puesto.
import {useState, type FormEvent} from "react";
import {Link, useNavigate, useParams} from "react-router";
import {useData} from "./Courses";
import {courseInput, dayUniform, isLead, moveStart, UNIFORMS, type Course} from "./lib/courses";
import {loadCourses, saveCourse} from "./lib/supabase";
import {edgeTime, SLOTS_PER_DAY, today} from "./lib/week";
import {field, onCard, primary} from "./ui";

const edges = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);

export function CourseForm() {
  const {id} = useParams();
  const [data] = useData(loadCourses);
  if (data === undefined) return <p className="text-mut">Cargando…</p>;
  if (data === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;
  const course = data.courses.find(c => c.id === id);
  if (id && !course) return <p>Ese curso no existe.</p>;
  if (!data.roles.length) return <p>Primero crea los puestos en <Link to="/admin" className="underline">Admin</Link>.</p>;
  return <Fields key={course?.id} course={course} courses={data.courses} roles={data.roles} />;
}

function Fields({course, courses, roles}: {course?: Course; courses: Course[]; roles: {id: string; name: string}[]}) {
  const navigate = useNavigate();
  // El id se elige aquí: si falla a la mitad y se reintenta, no se crea dos veces.
  const [id] = useState(() => course?.id ?? crypto.randomUUID());
  const [name, setName] = useState(course?.name ?? "");
  const [place, setPlace] = useState(course?.place ?? "");
  const [date, setDate] = useState(course?.date ?? "");
  const [from, setFrom] = useState(course?.from_edge ?? 4);
  const [to, setTo] = useState(course?.to_edge ?? 12);
  const [pax, setPax] = useState(course?.pax?.toString() ?? "");
  const [code, setCode] = useState(course?.code ?? "");
  // undefined: nadie lo ha elegido todavía en un curso nuevo, así que sigue el uniforme del día.
  const [chosen, setChosen] = useState<string | undefined>(course ? course.uniform ?? "" : undefined);
  const uniform = chosen ?? dayUniform(courses, date) ?? "";
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(roles.map(r => [r.id, course?.needs.find(n => n.roleId === r.id)?.count ?? (!course && isLead(r.name) ? 1 : 0)])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = (roleId: string, n: number) => {
    setError("");
    setCounts(c => ({...c, [roleId]: Math.max(0, c[roleId] + n)}));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = courseInput.safeParse({name, place, date, from_edge: from, to_edge: to,
      pax: pax ? Number(pax) : null, code: code.trim() || null, uniform: uniform || null});
    if (!input.success) return setError("Revisa el nombre, el lugar y la fecha.");
    if (!Object.values(counts).some(n => n > 0)) return setError("Agrega al menos una persona.");
    setBusy(true);
    setError("");
    try {
      if (await saveCourse(id, input.data, counts)) return navigate(`/cursos/${id}`, {replace: true});
      setError("No se puede quitar un puesto con gente asignada. Quita primero a esas personas.");
    } catch {
      setError("No se pudo guardar. Intenta de nuevo.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:max-w-3xl lg:grid-cols-2 lg:gap-x-6">
      <h2 className="lg:col-span-2 font-display text-4xl font-extrabold leading-none">{course ? "Editar curso" : "Nuevo curso"}</h2>
      <label className="grid gap-1">Nombre
        <input className={field} value={name} maxLength={60} required autoComplete="off" onChange={e => setName(e.target.value)} />
      </label>
      <label className="grid gap-1">Lugar
        <input className={field} value={place} maxLength={80} required autoComplete="off" onChange={e => setPlace(e.target.value)} />
      </label>
      <label className="grid gap-1">Fecha
        <input type="date" className={`${field} min-w-0 appearance-none`} value={date} min={course ? undefined : today()} max="2099-12-31" required onChange={e => setDate(e.target.value)} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">Inicio
          <select className={field} value={from} onChange={e => { const start = Number(e.target.value); setTo(moveStart(from, to, start)); setFrom(start); }}>
            {edges(0, SLOTS_PER_DAY - 1).map(x => <option key={x} value={x}>{edgeTime(x)}</option>)}
          </select>
        </label>
        <label className="grid gap-1">Fin
          <select className={field} value={to} onChange={e => setTo(Number(e.target.value))}>
            {edges(from + 1, SLOTS_PER_DAY).map(x => <option key={x} value={x}>{edgeTime(x)}</option>)}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">Pax
          <input className={field} value={pax} inputMode="numeric" placeholder="Opcional" autoComplete="off"
            onChange={e => setPax(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 4))} />
        </label>
        <label className="grid gap-1">Código
          <input className={field} value={code} maxLength={20} placeholder="Opcional" autoCapitalize="characters" autoComplete="off" onChange={e => setCode(e.target.value.toUpperCase())} />
        </label>
      </div>
      <label className="grid gap-1">Uniforme
        <select className={field} value={uniform} onChange={e => setChosen(e.target.value)}>
          <option value="">Sin definir</option>
          {UNIFORMS.map(u => <option key={u}>{u}</option>)}
        </select>
      </label>
      <fieldset className="grid gap-1 lg:col-span-2">
        <legend className="mb-1">Personas</legend>
        <ul className="divide-y divide-raise rounded-2xl bg-soft px-4">
          {roles.map(r => (
            <li key={r.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 wrap-anywhere">{r.name}</span>
              <button type="button" className={`${onCard} w-11 px-0 text-xl disabled:opacity-40`} aria-label={`Quitar ${r.name}`} disabled={!counts[r.id]} onClick={() => add(r.id, -1)}>−</button>
              <output aria-label={`Personas de ${r.name}`} className={`w-7 text-center font-display text-2xl font-extrabold ${counts[r.id] ? "" : "text-mut"}`}>{counts[r.id]}</output>
              <button type="button" className={`${onCard} w-11 px-0 text-xl disabled:opacity-40`} disabled={isLead(r.name) && counts[r.id] >= 1} aria-label={`Agregar ${r.name}`} onClick={() => add(r.id, 1)}>+</button>
            </li>))}
        </ul>
      </fieldset>
      {error && <p role="alert" className="text-flame lg:col-span-2">{error}</p>}
      <button className={`${primary} lg:col-span-2 lg:justify-self-start`} disabled={busy}>{busy ? "Guardando…" : course ? "Guardar cambios" : "Crear curso"}</button>
    </form>);
}
