// Los puestos de los eventos y quién sabe hacer cada uno. Son los mismos en todos los capítulos, así que solo el
// administrador los crea o borra; el coordinador marca a su staff.
import {useEffect, useState, type FormEvent} from "react";
import type {Access} from "./lib/access";
import {isLead} from "./lib/courses";
import {roleExists, roleName, togglePerson, type Role} from "./lib/roles";
import {createRole, deleteRole, loadRoles, setMemberRole} from "./lib/supabase";
import {field, primary, quiet} from "./ui";

const FAILED = "No se pudo guardar. Intenta de nuevo.";
const EXISTS = "Ese puesto ya existe.";

// onLead: cambió quién es Maestro Parrillero.
export function Roles({access, onLead}: {access: Access; onLead: () => void}) {
  const chapter = access.owner ? null : access.chapter;
  const [data, setData] = useState<Awaited<ReturnType<typeof loadRoles>> | "error">();
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  // Las personas que se están guardando ("puesto persona"): su botón espera, los demás siguen.
  const [saving, setSaving] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    loadRoles(chapter).then(d => live && setData(d), () => live && setData("error"));
    return () => { live = false };
  }, [chapter]);

  // Sin contar a quien ya no está en el capítulo.
  const count = (r: Role) => data && data !== "error" ? data.members.filter(m => r.people.includes(m.id)).length : 0;
  const update = (change: (roles: Role[]) => Role[]) =>
    setData(d => d && d !== "error" ? {...d, roles: change(d.roles)} : d);

  function show(id: string | null) {
    setOpen(id);
    setConfirm(false);
    setError("");
  }

  async function add(e: FormEvent) {
    e.preventDefault();
    const parsed = roleName.safeParse(name);
    if (!data || data === "error") return;
    if (!parsed.success) return setError("Escribe el nombre del puesto.");
    if (roleExists(data.roles, parsed.data)) return setError(EXISTS);
    setBusy(true);
    setError("");
    try {
      const role = await createRole(parsed.data);
      if (role) {
        update(rs => [...rs, role].sort((a, b) => a.name.localeCompare(b.name, "es")));
        setName("");
        show(role.id);
      } else setError(EXISTS);
    } catch {
      setError(FAILED);
    }
    setBusy(false);
  }

  // Se marca al instante; si no se pudo guardar, vuelve a como estaba.
  async function toggle(role: Role, userId: string) {
    const key = `${role.id} ${userId}`;
    if (saving.includes(key)) return;
    setSaving(s => [...s, key]);
    setError("");
    update(rs => togglePerson(rs, role.id, userId));
    try {
      await setMemberRole(userId, role.id, !role.people.includes(userId));
      if (isLead(role.name)) onLead();
    } catch {
      update(rs => togglePerson(rs, role.id, userId));
      setError(FAILED);
    }
    setSaving(s => s.filter(k => k !== key));
  }

  async function remove(id: string) {
    if (!confirm) return setConfirm(true);
    setBusy(true);
    setConfirm(false);
    setError("");
    try {
      if (await deleteRole(id)) {
        update(rs => rs.filter(r => r.id !== id));
        setOpen(null);
      } else setError("No se puede borrar: un evento lo usa.");
    } catch {
      setError(FAILED);
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl font-bold">Puestos</h2>
      {data === undefined && <p className="text-mut">Cargando…</p>}
      {data === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {data && data !== "error" && <>
        {data.roles.length === 0
          ? <p className="text-mut">Todavía no hay puestos.</p>
          : <ul className="divide-y divide-line border-y border-line">
              {data.roles.map(r => {
                const isOpen = r.id === open;
                return (
                  <li key={r.id}>
                    <button type="button" aria-expanded={isOpen} onClick={() => show(isOpen ? null : r.id)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left">
                      <span className="min-w-0 flex-1 wrap-anywhere">{r.name}</span>
                      <span className="shrink-0 text-sm text-mut">{count(r) === 1 ? "1 persona" : `${count(r)} personas`}</span>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-mut transition duration-150 ${isOpen ? "rotate-180" : ""}`}><path d="M6 9l6 6 6-6" /></svg>
                    </button>
                    {isOpen && (
                      <div className="grid gap-2 pb-3 animate-[rise_.2s_ease-out]">
                        <div role="group" aria-label={`Quién puede ser ${r.name}`} className="flex flex-wrap gap-2">
                          {data.members.map(m => {
                            const on = r.people.includes(m.id);
                            return (
                              <button key={m.id} type="button" aria-pressed={on} onClick={() => toggle(r, m.id)}
                                className={`min-h-11 max-w-full rounded-lg px-4 py-2 text-left wrap-anywhere transition duration-150 active:scale-[.97] ${on ? "bg-ink font-semibold text-bg" : "bg-soft hover:bg-raise"}`}>
                                {m.name}
                              </button>);
                          })}
                          {data.members.length === 0 && <p className="text-mut">Todavía no hay staff.</p>}
                        </div>
                        {access.owner && <button type="button" className={`${quiet} -ml-3 justify-self-start text-left wrap-anywhere`} disabled={busy} onClick={() => remove(r.id)}>
                          {confirm ? `Sí, borrar ${r.name}` : "Borrar puesto"}
                        </button>}
                      </div>)}
                  </li>);
              })}
            </ul>}
        {access.owner && <form onSubmit={add} className="grid gap-1">
          <label htmlFor="puesto">Nuevo puesto</label>
          <div className="flex gap-2">
            <input id="puesto" className={`${field} min-w-0`} value={name} maxLength={40} required autoComplete="off" onChange={e => { setName(e.target.value); setError(""); }} />
            <button className={`${primary} shrink-0`} disabled={busy}>Crear</button>
          </div>
        </form>}
        {error && <p role="alert" className="text-flame">{error}</p>}
      </>}
    </div>);
}
