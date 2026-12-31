// Los capítulos (lugares): el administrador los crea y los borra; en Calendario y Equipo elige cuál ver.
import {useState, type FormEvent} from "react";
import {chapterName, type Access} from "./lib/access";
import {nameKey} from "./lib/assign";
import {createChapter, deleteChapter, loadChapters} from "./lib/supabase";
import {field, primary, quiet} from "./ui";
import {useData} from "./useData";

// Se conserva al cambiar de pestaña; "" son todos.
let viewing = "";

// null: todos. El coordinador siempre ve el suyo.
export function useChapter(access: Access) {
  const [chosen, setChosen] = useState(viewing);
  const pick = (name: string) => { viewing = name; setChosen(name); };
  return [access.owner ? chosen || null : access.chapter, pick] as const;
}

export function ChapterPicker({access, value, onPick}: {access: Access; value: string | null; onPick: (name: string) => void}) {
  const [chapters] = useData(loadChapters);
  if (!access.owner || !Array.isArray(chapters) || chapters.length < 2) return null;
  return (
    <select aria-label="Capítulo" className={`${field} lg:max-w-sm`} value={value ?? ""} onChange={e => onPick(e.target.value)}>
      <option value="">Todos los capítulos</option>
      {chapters.map(c => <option key={c}>{c}</option>)}
    </select>);
}

const FAILED = "No se pudo guardar. Intenta de nuevo.", EXISTS = "Ese capítulo ya existe.";

export function Chapters({list, onList}: {list: string[] | "error" | undefined; onList: (list: string[]) => void}) {
  const [name, setName] = useState("");
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<string | void>) {
    setBusy(true);
    setError("");
    setError(await action().catch(() => FAILED) ?? "");
    setBusy(false);
  }
  function add(e: FormEvent) {
    e.preventDefault();
    if (!Array.isArray(list)) return;
    const parsed = chapterName.safeParse(name);
    if (!parsed.success) return setError("Escribe el nombre del capítulo.");
    if (list.some(c => nameKey(c) === nameKey(parsed.data))) return setError(EXISTS);
    run(async () => {
      const made = await createChapter(parsed.data);
      if (!made) return EXISTS;
      onList([...list, made].sort((a, b) => a.localeCompare(b, "es")));
      setName("");
    });
  }
  function remove(chapter: string) {
    if (confirm !== chapter) return setConfirm(chapter);
    setConfirm(null);
    run(async () => {
      if (!await deleteChapter(chapter)) return "No se puede borrar: tiene personas o eventos.";
      if (viewing === chapter) viewing = "";
      if (Array.isArray(list)) onList(list.filter(c => c !== chapter));
    });
  }

  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl font-bold">Capítulos</h2>
      {list === undefined && <p className="text-mut">Cargando…</p>}
      {list === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {Array.isArray(list) && <>
        {list.length === 0 ? <p className="text-mut">Todavía no hay capítulos.</p>
          : <ul className="divide-y divide-line border-y border-line">
              {list.map(c => <li key={c} className="flex min-h-14 items-center justify-between gap-3 py-1">
                <span className="min-w-0 wrap-anywhere">{c}</span>
                <button type="button" className={`${quiet} shrink-0`} disabled={busy} aria-label={`${confirm === c ? "Sí, borrar" : "Borrar"} ${c}`} onClick={() => remove(c)}>{confirm === c ? "Sí, borrar" : "Borrar"}</button>
              </li>)}
            </ul>}
        <form onSubmit={add} className="grid gap-1">
          <label htmlFor="capitulo">Nuevo capítulo</label>
          <div className="flex gap-2">
            <input id="capitulo" className={`${field} min-w-0`} value={name} maxLength={60} required autoComplete="off" autoCapitalize="words" onChange={e => { setName(e.target.value); setError(""); }} />
            <button className={`${primary} shrink-0`} disabled={busy}>Crear</button>
          </div>
        </form>
        {error && <p role="alert" className="text-flame">{error}</p>}
      </>}
    </div>);
}
