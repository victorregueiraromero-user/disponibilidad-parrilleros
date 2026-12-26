// El dueño nombra o quita admins entre los miembros aceptados.
import {useEffect, useState} from "react";
import {Link} from "react-router";
import type {Person} from "./lib/access";
import {loadPeople, setAdmin} from "./lib/supabase";
import {quiet, secondary} from "./ui";

export function People({userId}: {userId: string}) {
  const [list, setList] = useState<Person[] | "error">();
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadPeople(userId).then(p => live && setList(p), () => live && setList("error"));
    return () => { live = false };
  }, [userId]);

  async function toggle(p: Person) {
    setBusy(p.id);
    setFailed(false);
    try {
      await setAdmin(p.id, !p.admin);
      setList(l => Array.isArray(l) ? l.map(x => x.id === p.id ? {...x, admin: !p.admin} : x) : l);
    } catch {
      setFailed(true);
    }
    setBusy(null);
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">Personas</h2>
        <Link to="/" className={`${quiet} -mr-3`}>‹ Volver</Link>
      </div>
      <p className="text-mut">Los admins aceptan solicitudes y ven la disponibilidad de todos.</p>
      {list === undefined && <p className="text-mut">Cargando…</p>}
      {list === "error" && <p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p>}
      {Array.isArray(list) && (list.length === 0
        ? <p className="text-mut">Todavía no hay miembros. Acepta solicitudes primero.</p>
        : <ul className="divide-y divide-line border-y border-line">
            {list.map(p => (
              <li key={p.id} className="flex min-h-16 items-center gap-3 py-2">
                <span className="grid flex-1">
                  <span className="break-words">{p.name}</span>
                  <span className={`text-sm ${p.admin ? "text-acc" : "text-mut"}`}>{p.owner ? "Admin, tú" : p.admin ? "Admin" : "Miembro"}</span>
                </span>
                {!p.owner && (
                  <button type="button" className={secondary} disabled={busy !== null} aria-label={`${p.admin ? "Quitar admin a" : "Hacer admin a"} ${p.name}`} onClick={() => toggle(p)}>
                    {busy === p.id ? "Guardando…" : p.admin ? "Quitar admin" : "Hacer admin"}
                  </button>)}
              </li>))}
          </ul>)}
      {failed && <p role="alert" className="text-acc">No se pudo guardar. Intenta de nuevo.</p>}
    </div>);
}
