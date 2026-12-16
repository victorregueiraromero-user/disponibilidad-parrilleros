// Quien organiza acepta o rechaza las solicitudes pendientes.
import {useEffect, useState} from "react";
import {Link} from "react-router";
import type {Request} from "./lib/access";
import {acceptRequest, loadRequests, rejectRequest} from "./lib/supabase";
import {primary, quiet, secondary} from "./ui";

export function Requests() {
  const [requests, setRequests] = useState<Request[] | "error">();
  const [busy, setBusy] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    loadRequests().then(r => live && setRequests(r), () => live && setRequests("error"));
    return () => { live = false };
  }, []);

  async function decide(id: string, action: (id: string) => Promise<void>) {
    setBusy(id);
    setFailed(false);
    try {
      await action(id);
      setLeaving(id);
      await new Promise(r => setTimeout(r, 220));
      setRequests(rs => Array.isArray(rs) ? rs.filter(r => r.id !== id) : rs);
      setLeaving(null);
    } catch {
      setFailed(true);
    }
    setBusy(null);
  }

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-bold">Solicitudes</h2>
        <Link to="/" className={`${quiet} -mr-3`}>‹ Volver</Link>
      </div>
      {requests === undefined && <p className="text-mut">Cargando…</p>}
      {requests === "error" && <p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p>}
      {Array.isArray(requests) && (requests.length === 0
        ? <p className="text-mut">No hay solicitudes.</p>
        : <ul className="divide-y divide-line border-y border-line">
            {requests.map(r => (
              <li key={r.id} className={`grid gap-2 py-3 ${leaving === r.id ? "animate-[leave_.22s_ease-in_forwards]" : ""}`}>
                <span className="break-words">{r.name}</span>
                <div className="flex gap-2">
                  <button type="button" className={primary} disabled={busy !== null} onClick={() => decide(r.id, acceptRequest)}>Aceptar</button>
                  <button type="button" className={secondary} disabled={busy !== null} onClick={() => decide(r.id, rejectRequest)}>Rechazar</button>
                </div>
              </li>))}
          </ul>)}
      {failed && <p role="alert" className="text-acc">No se pudo guardar. Intenta de nuevo.</p>}
    </div>);
}
