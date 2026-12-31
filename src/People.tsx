// El administrador le da a cada persona su rol y su capítulo.
import {useCallback, useState} from "react";
import {ROLES, type Person, type RoleName} from "./lib/access";
import {loadPeople, savePerson} from "./lib/supabase";
import {field, primary} from "./ui";
import {useData} from "./useData";

export function People({userId, chapters, onChange}: {userId: string; chapters: string[]; onChange: () => void}) {
  const [data, setData] = useData(useCallback(() => loadPeople(userId), [userId]));
  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl font-bold">Personas</h2>
      {data === undefined && <p className="text-mut">Cargando…</p>}
      {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {data && data !== "error" && (data.people.length === 0
        ? <p className="text-mut">Todavía no hay personas. Acepta solicitudes primero.</p>
        : <ul className="divide-y divide-line border-y border-line">
            {data.people.map(p => <Row key={p.id} person={p} chapters={chapters} leadId={data.leadId} onSaved={saved => {
              setData(d => d && d !== "error" ? {...d, people: d.people.map(x => x.id === saved.id ? saved : x)} : d);
              onChange();
            }} />)}
          </ul>)}
    </div>);
}

function Row({person, chapters, leadId, onSaved}: {person: Person; chapters: string[]; leadId: string | null; onSaved: (p: Person) => void}) {
  const [role, setRole] = useState<RoleName>(person.role);
  const [chapter, setChapter] = useState(person.chapter);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const owner = person.role === "Administrador";
  const options = ROLES.filter(r => r !== "Administrador" && (r !== "Maestro Parrillero" || leadId));
  // Quien coordina necesita un capítulo.
  const ready = role !== "Coordinador capítulo" || chapter !== null;

  async function save() {
    setState("saving");
    try {
      await savePerson(person, role, chapter, leadId);
      onSaved({...person, role, chapter});
      setState("idle");
    } catch {
      setState("error");
    }
  }

  return (
    <li className="grid gap-2 py-3">
      <span className="wrap-anywhere">{person.name}{owner && <span className="text-sm text-mut">, administrador</span>}</span>
      <div className="grid gap-2 sm:grid-cols-2">
        {!owner && <label className="grid gap-1 text-sm text-mut">Rol
          <select className={`${field} text-ink`} aria-label={`Rol de ${person.name}`} value={role} disabled={state === "saving"} onChange={e => setRole(e.target.value as RoleName)}>
            {options.map(r => <option key={r}>{r}</option>)}
          </select>
        </label>}
        {/* Con un solo capítulo no hay nada que elegir. */}
        {(chapters.length > 1 || (chapters.length > 0 && !person.chapter)) && <label className="grid gap-1 text-sm text-mut">Capítulo
          <select className={`${field} text-ink`} aria-label={`Capítulo de ${person.name}`} value={chapter ?? ""} disabled={state === "saving"} onChange={e => setChapter(e.target.value)}>
            {!chapter && <option value="" disabled>Elige</option>}
            {chapters.map(c => <option key={c}>{c}</option>)}
          </select>
        </label>}
      </div>
      {(role !== person.role || chapter !== person.chapter) && <button type="button" className={`${primary} justify-self-start`} disabled={!ready || state === "saving"}
        aria-label={`Guardar a ${person.name}`} onClick={save}>{state === "saving" ? "Guardando…" : ready ? "Guardar" : "Elige su capítulo"}</button>}
      {state === "error" && <p role="alert" className="text-flame">No se pudo guardar. Intenta de nuevo.</p>}
    </li>);
}
