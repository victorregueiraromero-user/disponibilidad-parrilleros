// Crear, editar o duplicar un evento: estado, datos, contacto, Maestro Parrillero y cuántas personas de cada puesto.
import {useState, type FormEvent} from "react";
import {Link, useNavigate, useParams, useSearchParams} from "react-router";
import type {FullPlan} from "./Event";
import type {Access} from "./lib/access";
import {Back} from "./Back";
import {clashOf, guestId, guestName, isGuest, knownGuests, phoneId} from "./lib/assign";
import {ARRIVE, courseInput, dayUniform, isLead, moveStart, STATES, UNIFORMS, type Course, type State} from "./lib/courses";
import {loadChapters, loadPlan, saveCourse} from "./lib/supabase";
import {edgeTime, SLOTS_PER_DAY, today} from "./lib/week";
import {field, link, onCard, primary, secondary} from "./ui";
import {useChapter} from "./Chapters";
import {useData} from "./useData";

const edges = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);
const before = (m: number) => m === 0 ? "al inicio" : m < 60 ? `${m} min antes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""} antes`;
const phoneOnly = (s: string) => s.replace(/[^\d+() -]/g, "").slice(0, 20);

const load = async () => { const [plan, chapters] = await Promise.all([loadPlan(), loadChapters()]); return {...plan, chapters}; };

export function CourseForm({access}: {access: Access}) {
  const [viewing] = useChapter(access);
  const {id} = useParams();
  const [params] = useSearchParams();
  const [data] = useData(load);
  if (data === undefined) return <p className="text-mut">Cargando…</p>;
  if (data === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;
  const course = data.courses.find(c => c.id === id);
  if (id && !course) return <p>Ese evento no existe.</p>;
  // El coordinador solo crea en su capítulo.
  const chapters = access.owner ? data.chapters : data.chapters.filter(c => c === access.chapter);
  const needed = !data.roles.length ? "los puestos" : !chapters.length ? "un capítulo" : "";
  if (needed) return access.owner ? <p>Primero crea {needed} en <Link to="/ajustes" className="underline">Ajustes</Link>.</p> : <p>Pide al administrador que cree {needed}.</p>;
  const day = params.get("fecha") ?? "", state = STATES.find(s => s === params.get("estado"));
  return <Fields key={course?.id} plan={data} chapters={chapters} viewing={viewing} course={course} copy={data.courses.find(c => c.id === params.get("de"))}
    back={id ? `/eventos/${id}` : params.get("de") ? `/eventos/${params.get("de")}` : `/?dia=${day}`} day={/^\d{4}-\d{2}-\d{2}$/.test(day) && day >= today() ? day : ""} state={state} />;
}

// copy: el evento que se duplica; se copia todo menos la fecha, el código y lo ya confirmado.
function Fields({plan, chapters, viewing, course, copy, day, back, state}: {chapters: string[]; viewing: string | null; back: string; plan: FullPlan; course?: Course; copy?: Course; day: string; state?: State}) {
  const navigate = useNavigate(), {courses, roles} = plan, base = course ?? copy;
  // El id se elige aquí: si falla a la mitad y se reintenta, no se crea dos veces.
  const [id] = useState(() => course?.id ?? crypto.randomUUID());
  const [status, setStatus] = useState<State>(state ?? course?.status ?? "Confirmado");
  const [name, setName] = useState(base?.name ?? "");
  // Empieza con el capítulo que se está viendo o, si son todos, con el del evento más reciente.
  const [place, setPlace] = useState(base?.place ?? viewing ?? courses.at(-1)?.place ?? chapters[0]);
  // Con staff asignado no se cambia de capítulo: ese staff es del capítulo.
  const staffed = !!course && plan.assignments.some(a => a.course_id === course.id && !isGuest(a.user_id));
  const [date, setDate] = useState(course?.date ?? day);
  const [from, setFrom] = useState(base?.from_edge ?? 10);
  const [to, setTo] = useState(base?.to_edge ?? 18);
  const [arrive, setArrive] = useState(base?.arrive_before ?? 60);
  const [pax, setPax] = useState(base?.pax?.toString() ?? "");
  const [code, setCode] = useState(course?.code ?? "");
  const [contact, setContact] = useState(base?.contact ?? "");
  const [contactPhone, setContactPhone] = useState(base?.contact_phone ?? "");
  // undefined: nadie lo ha elegido todavía en un evento nuevo, así que sigue el uniforme del día.
  const [chosen, setChosen] = useState<string | undefined>(course ? course.uniform ?? "" : undefined);
  const uniform = chosen ?? dayUniform(courses.filter(c => c.place === place), date) ?? "";
  // Cada evento lleva un Maestro Parrillero, así que no se cuenta: se escribe quién es. Si ya lo cubre alguien con cuenta, se cambia desde el evento.
  const lead = roles.find(r => isLead(r.name)), leadNeed = base?.needs.find(n => n.roleId === lead?.id);
  const member = course && plan.assignments.find(a => a.course_id === course.id && a.role_id === lead?.id && !isGuest(a.user_id));
  const known = knownGuests(plan, {...course, id} as Course);
  const [boss, setBoss] = useState(leadNeed?.guest ?? "");
  const [bossPhone, setBossPhone] = useState(leadNeed?.guest ? plan.phones[phoneId(base!.place, guestId(leadNeed.guest))] ?? "" : "");
  const [bossOk, setBossOk] = useState(course ? leadNeed?.confirmed ?? false : false);
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(roles.map(r => [r.id, r === lead ? 1 : base?.needs.find(n => n.roleId === r.id)?.count ?? 0])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const add = (roleId: string, n: number) => {
    setError("");
    setCounts(c => ({...c, [roleId]: Math.max(0, c[roleId] + n)}));
  };
  function typeBoss(value: string) {
    setBoss(value);
    setBossOk(false);
    const phone = plan.phones[phoneId(place, guestId(value))];
    if (phone) setBossPhone(phone);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const input = courseInput.safeParse({name, place, date, from_edge: from, to_edge: to, status, arrive_before: arrive,
      pax: pax ? Number(pax) : null, code: code.trim() || null, uniform: uniform || null, contact: contact.trim() || null, contact_phone: contactPhone.trim() || null});
    if (!input.success) return setError("Revisa el nombre y la fecha.");
    if (!Object.values(counts).some(n => n > 0)) return setError("Agrega al menos una persona.");
    const typed = guestName.safeParse(boss), guest = typed.success ? plan.names[guestId(typed.data)] ?? typed.data : null;
    const clash = guest && !member && clashOf(plan, {id, ...input.data}, guestId(guest));
    if (clash) return setError(`${guest} ya va a ${clash.name} a esa hora.`);
    setBusy(true);
    setError("");
    try {
      if (await saveCourse(id, input.data, counts, lead && {roleId: lead.id, confirmed: bossOk && (!!member || !!guest), ...member ? {} : {guest, phone: bossPhone}}))
        return navigate(`/eventos/${id}`, {replace: true});
      setError("No se puede quitar un puesto con gente asignada. Quita primero a esas personas.");
    } catch {
      setError("No se pudo guardar. Intenta de nuevo.");
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 lg:max-w-3xl lg:grid-cols-2 lg:gap-x-6">
      <div className="-mb-2 grid lg:col-span-2"><Back to={back}>{base ? "Evento" : "Calendario"}</Back></div>
      <h2 className="lg:col-span-2 font-display text-4xl font-extrabold leading-none">{course ? "Editar evento" : "Nuevo evento"}</h2>
      <div role="group" aria-label="Estado" className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1 lg:col-span-2 lg:max-w-sm">
        {STATES.filter(s => s !== "Cancelado").map(s => (
          <button key={s} type="button" aria-pressed={s === status} onClick={() => setStatus(s)}
            className={`min-h-11 rounded-lg font-medium transition duration-150 active:scale-[.97] ${s === status ? "bg-ink font-semibold text-bg" : "text-mut hover:text-ink"}`}>{s}</button>))}
      </div>
      <label className="grid gap-1">Compañía o evento
        <input className={field} value={name} maxLength={60} required autoComplete="off" onChange={e => setName(e.target.value)} />
      </label>
      {chapters.length > 1 && <label className="grid gap-1">Capítulo
        <select className={`${field} disabled:opacity-60`} value={place} disabled={staffed} onChange={e => setPlace(e.target.value)}>
          {chapters.map(c => <option key={c}>{c}</option>)}
        </select>
      </label>}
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
      <label className="grid gap-1">Llegada del equipo
        <select className={field} value={arrive} onChange={e => setArrive(Number(e.target.value))}>
          {[...new Set([...ARRIVE, arrive])].sort((a, b) => a - b).map(m => <option key={m} value={m}>{edgeTime(from - m / 30)}, {before(m)}</option>)}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">Contacto
          <input className={field} value={contact} maxLength={60} placeholder="Opcional" autoComplete="off" autoCapitalize="words" onChange={e => setContact(e.target.value)} />
        </label>
        <label className="grid gap-1">Teléfono
          <input type="tel" className={field} value={contactPhone} placeholder="Opcional" autoComplete="off" onChange={e => setContactPhone(phoneOnly(e.target.value))} />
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
      {lead && (
        <fieldset className="grid gap-3 rounded-2xl bg-soft p-4 lg:col-span-2 lg:grid-cols-2">
          <legend className="float-left mb-1 font-display text-xl font-extrabold lg:col-span-2">{lead.name}</legend>
          {member ? <p className="clear-both">{plan.names[member.user_id]}</p> : <>
            <label className="clear-both grid gap-1">Nombre
              <input className={field} list="maestros" value={boss} maxLength={60} placeholder="Opcional" autoComplete="off" autoCapitalize="words" onChange={e => typeBoss(e.target.value)} />
              <datalist id="maestros">{known.map(g => <option key={g.id} value={g.name} />)}</datalist>
            </label>
            <label className="grid gap-1">Teléfono
              <input type="tel" className={field} value={bossPhone} placeholder="Opcional" autoComplete="off" onChange={e => setBossPhone(phoneOnly(e.target.value))} />
            </label>
          </>}
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-6 accent-go" checked={bossOk} onChange={e => setBossOk(e.target.checked)} />Ya confirmó
          </label>
        </fieldset>)}
      <fieldset className="grid gap-1 lg:col-span-2">
        <legend className="mb-1">Equipo</legend>
        <ul className="divide-y divide-raise rounded-2xl bg-soft px-4">
          {roles.filter(r => r !== lead).map(r => (
            <li key={r.id} className="flex items-center gap-2 py-2">
              <span className="min-w-0 flex-1 wrap-anywhere">{r.name}</span>
              <button type="button" className={`${onCard} w-11 px-0 text-xl disabled:opacity-40`} aria-label={`Quitar ${r.name}`} disabled={!counts[r.id]} onClick={() => add(r.id, -1)}>−</button>
              <output aria-label={`Personas de ${r.name}`} className={`w-7 text-center font-display text-2xl font-extrabold ${counts[r.id] ? "" : "text-mut"}`}>{counts[r.id]}</output>
              <button type="button" className={`${onCard} w-11 px-0 text-xl disabled:opacity-40`} aria-label={`Agregar ${r.name}`} onClick={() => add(r.id, 1)}>+</button>
            </li>))}
        </ul>
      </fieldset>
      {error && <p role="alert" className="text-flame lg:col-span-2">{error}</p>}
      <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:flex">
        <Link to={back} className={`${secondary} ${link}`}>Descartar</Link>
        <button className={primary} disabled={busy}>{busy ? "Guardando…" : course ? "Guardar cambios" : "Crear evento"}</button>
      </div>
    </form>);
}
