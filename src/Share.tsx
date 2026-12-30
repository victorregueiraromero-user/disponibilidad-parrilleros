// Compartir cómo quedó una semana o un día: imagen para WhatsApp, PDF o Excel. En celular abre el menú de compartir.
import {useState} from "react";
import type {Plan} from "./lib/assign";
import {report, type Period} from "./lib/export";
import {deliver, type Format} from "./lib/files";
import {weekLabel} from "./lib/week";
import {onCard, primary, secondary} from "./ui";

const FORMATS: [Format, string][] = [["png", "Imagen"], ["pdf", "PDF"], ["xlsx", "Excel"]];

// main: en la semana, donde es la acción principal y las fechas ya están a la vista.
export function Share({plan, period, date, main}: {plan: Plan; period: Period; date: string; main?: boolean}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<Format | null>(null);
  const [failed, setFailed] = useState(false);

  async function save(format: Format) {
    setBusy(format);
    setFailed(false);
    try {
      await deliver(report(plan, period, date), format);
    } catch {
      setFailed(true);
    }
    setBusy(null);
  }

  return (
    <div className="grid gap-2">
      <button type="button" aria-expanded={open} className={main ? primary : secondary} onClick={() => setOpen(!open)}>Compartir {period === "dia" ? "día" : "semana"}{period === "semana" && !main && <span className="font-normal text-mut"> {weekLabel(date)}</span>}</button>
      {open && (
        <div className="grid grid-cols-3 gap-2 animate-[rise_.2s_ease-out]">
          {FORMATS.map(([f, label]) => (
            <button key={f} type="button" className={`${onCard} px-2`} disabled={busy !== null} onClick={() => save(f)}>{busy === f ? "Creando…" : label}</button>))}
        </div>)}
      {failed && <p role="alert" className="text-flame">No se pudo crear el archivo. Intenta de nuevo.</p>}
    </div>);
}
