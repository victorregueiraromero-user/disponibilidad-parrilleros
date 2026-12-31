// Quien organiza acepta o rechaza las solicitudes pendientes.
import {useEffect, useState} from "react";
import type {Request} from "./lib/access";
import {acceptRequest, loadRequests, rejectRequest} from "./lib/supabase";
import {primary, secondary} from "./ui";

// all: de todos los capítulos, así que dice de cuál es cada una. onAccept: avisa que hay una persona nueva.
export function Requests({all, onAccept}: {all: boolean; onAccept: () => void}) {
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
      if (action === acceptRequest) onAccept();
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
      <h2 className="font-display text-2xl font-bold">Solicitudes</h2>
      {requests === undefined && <p className="text-mut">Cargando…</p>}
      {requests === "error" && <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>}
      {Array.isArray(requests) && (requests.length === 0
        ? <p className="text-mut">No hay solicitudes.</p>
        : <ul className="divide-y divide-line border-y border-line">
            {requests.map(r => (
              <li key={r.id} className={`grid gap-2 py-3 ${leaving === r.id ? "animate-[leave_.22s_ease-in_forwards]" : ""}`}>
                <span className="wrap-anywhere">{r.name}{all && <span className="text-sm text-mut">, {r.chapter ?? "sin capítulo"}</span>}</span>
                <div className="flex gap-2">
                  <button type="button" className={primary} disabled={busy !== null} onClick={() => decide(r.id, acceptRequest)}>Aceptar</button>
                  <button type="button" className={secondary} disabled={busy !== null} onClick={() => decide(r.id, rejectRequest)}>Rechazar</button>
                </div>
              </li>))}
          </ul>)}
      {failed && <p role="alert" className="text-flame">No se pudo guardar. Intenta de nuevo.</p>}
    </div>);
}
