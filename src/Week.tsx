// Cargar la disponibilidad de una semana en una grilla: se toca la hora de inicio y luego la final.
import {useEffect, useState} from "react";
import {Link, useParams} from "react-router";
import {DAYS, SLOTS_PER_DAY, dayDate, edgeTime, editableWeeks, slotsToRanges, toggleRange, weekLabel} from "./lib/week";
import {loadWeek, saveWeek} from "./lib/supabase";
import {primary, secondary} from "./ui";

const cols = "grid grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] gap-0.5";
const rows = Array.from({length: SLOTS_PER_DAY}, (_, i) => i);

export function Week({userId}: {userId: string}) {
  const {monday = ""} = useParams();
  const editable = editableWeeks().includes(monday);
  const [slots, setSlots] = useState<number[] | "error">();
  const [anchor, setAnchor] = useState<number | null>(null);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    if (!editable) return;
    let live = true;
    loadWeek(userId, monday).then(s => live && setSlots(s), () => live && setSlots("error"));
    return () => { live = false };
  }, [userId, monday, editable]);

  const back = <Link to="/" className={`${secondary} inline-flex items-center`}>Volver</Link>;
  if (!editable) return <div className="grid gap-4 justify-items-start"><p>Esa semana no se puede cargar.</p>{back}</div>;
  if (slots === undefined) return <p className="text-mut">Cargando…</p>;
  if (slots === "error") return <p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p>;

  const list = slots;
  const on = new Set(list);
  const dayOf = (slot: number) => Math.floor(slot / SLOTS_PER_DAY);

  function tap(slot: number) {
    setSave("idle");
    // El primer toque marca el inicio; el segundo, en el mismo día, llena o vacía el rango.
    if (anchor === null || dayOf(anchor) !== dayOf(slot)) return setAnchor(slot);
    setSlots(toggleRange(list, anchor, slot));
    setAnchor(null);
  }

  async function submit() {
    setSave("saving");
    setAnchor(null);
    try {
      await saveWeek(userId, monday, list);
      setSave("saved");
    } catch {
      setSave("error");
    }
  }

  const summary = slotsToRanges(list).map(r => `${DAYS[r.day].slice(0, 3)} ${edgeTime(r.from)} a ${edgeTime(r.to)}`);

  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{weekLabel(monday)}</h2>
        {back}
      </div>
      <p role="status" className="text-sm text-mut">
        {anchor === null ? "Toca la hora de inicio y luego la final." : "Ahora toca la hora final del mismo día."}
      </p>
      <div>
        <div className={`${cols} sticky top-0 z-10 bg-bg py-1`} aria-hidden="true">
          <span />
          {DAYS.map((name, day) => (
            <span key={day} className="flex flex-col items-center text-xs leading-tight">
              <b>{name[0]}</b><span className="text-mut">{dayDate(monday, day).split(" ")[0]}</span>
            </span>))}
        </div>
        <div className="grid gap-0.5">
          {rows.map(row => (
            <div key={row} className={cols}>
              <span className="text-[11px] leading-[26px] text-mut">{row % 2 ? "" : edgeTime(row)}</span>
              {DAYS.map((name, day) => {
                const slot = day * SLOTS_PER_DAY + row, isOn = on.has(slot), isAnchor = slot === anchor;
                return <button key={day} type="button" aria-label={`${name} ${edgeTime(row)}`} aria-pressed={isOn}
                  onClick={() => tap(slot)}
                  className={`h-[26px] rounded ${isOn ? "bg-acc" : isAnchor ? "bg-anchor" : "bg-soft"} ${isAnchor ? "ring-2 ring-inset ring-acc" : ""}`} />;
              })}
            </div>))}
        </div>
      </div>
      <div className="grid gap-1 text-sm">
        <b>Resumen</b>
        {summary.length ? summary.map(s => <span key={s}>{s}</span>) : <span className="text-mut">Sin horarios</span>}
      </div>
      <div className="sticky bottom-0 grid gap-2 border-t border-line bg-bg py-3">
        <button type="button" className={primary} disabled={save === "saving"} onClick={submit}>Guardar disponibilidad</button>
        {save === "saved" && <p role="status" className="text-mut">Guardado.</p>}
        {save === "error" && <p role="alert" className="text-acc">No se pudo guardar. Intenta de nuevo.</p>}
      </div>
    </div>);
}
