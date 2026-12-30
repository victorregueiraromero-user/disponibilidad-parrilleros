// Cargar la disponibilidad de una semana en una grilla: se toca la hora de inicio y luego la final.
// Se puede copiar la semana anterior o usar el horario habitual (lib/week.ts, habitual) y luego ajustar.
import {useEffect, useState} from "react";
import {DAYS, SLOTS_PER_DAY, addDays, dayDate, edgeTime, habitual, slotsToRanges, toggleRange, weekLabel} from "./lib/week";
import {loadHistory, loadWeek, saveWeek} from "./lib/supabase";
import {onCard, primary} from "./ui";

const cols = "grid grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] gap-0.5";
const rows = Array.from({length: SLOTS_PER_DAY}, (_, i) => i);

// Lo marcado y sin guardar, por persona y semana: no se pierde al cambiar de semana o de pestaña.
const drafts = new Map<string, number[]>();
window.addEventListener("beforeunload", e => { if (drafts.size) e.preventDefault(); });

const rangesText = (slots: number[]) => slotsToRanges(slots).map(r => `${DAYS[r.day].slice(0, 3)} ${edgeTime(r.from)} a ${edgeTime(r.to)}`);

// onSaved: avisa si la semana quedó con horarios. aboveTabs: el botón de guardar queda encima de la barra de pestañas, que está fija abajo.
export function WeekEditor({userId, monday, aboveTabs, onSaved}: {userId: string; monday: string; aboveTabs: boolean; onSaved: (any: boolean) => void}) {
  const draft = `${userId} ${monday}`;
  const [slots, setSlots] = useState<number[] | "error">();
  const [saved, setSaved] = useState<number[]>([]);
  const [history, setHistory] = useState<{week: string; slots: number[]}[]>([]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");
  // Las casillas que acaban de cambiar, para encenderlas o apagarlas una tras otra desde el inicio.
  const [flash, setFlash] = useState<{id: number; slots: number[]; on: boolean; from: number} | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([loadWeek(userId, monday), loadHistory(userId, monday)])
      .then(([s, h]) => { if (live) { setSaved(s); setSlots(drafts.get(draft) ?? s); setHistory(h); } }, () => live && setSlots("error"));
    return () => { live = false };
  }, [userId, monday, draft]);

  if (slots === undefined) return <p className="text-mut">Cargando…</p>;
  if (slots === "error") return <p role="alert" className="text-flame">No se pudo cargar. Recarga la página.</p>;

  const list = slots;
  const on = new Set(list);
  const dayOf = (slot: number) => Math.floor(slot / SLOTS_PER_DAY);

  const same = (a: number[], b: number[]) => a.length === b.length && a.every(s => b.includes(s));
  const pending = !same(list, saved);
  function change(next: number[]) {
    if (same(next, saved)) drafts.delete(draft); else drafts.set(draft, next);
    setSlots(next);
  }

  function tap(slot: number) {
    setSave("idle");
    // El primer toque marca el inicio; el segundo, en el mismo día, llena o vacía el rango.
    if (anchor === null || dayOf(anchor) !== dayOf(slot)) {
      setFlash(null);
      return setAnchor(slot);
    }
    const next = toggleRange(list, anchor, slot), now = new Set(next);
    setFlash({id: Date.now(), slots: [...new Set([...list, ...next])].filter(s => on.has(s) !== now.has(s)), on: now.has(anchor), from: anchor});
    change(next);
    setAnchor(null);
  }

  // Copiar o usar el habitual reemplaza la grilla; se enciende desde el primer bloque que cambia.
  function fill(next: number[]) {
    const now = new Set(next), changed = [...new Set([...list, ...next])].filter(s => on.has(s) !== now.has(s)).sort((a, b) => a - b);
    if (!changed.length) return;
    setSave("idle");
    setAnchor(null);
    setFlash({id: Date.now(), slots: changed, on: true, from: changed[0]});
    change(next);
  }

  const previous = history.find(h => h.week === addDays(monday, -7))?.slots ?? [];
  const usual = habitual(history.map(h => h.slots));
  const usualText = rangesText(usual);

  async function submit() {
    setSave("saving");
    setAnchor(null);
    try {
      await saveWeek(userId, monday, list);
      setSaved(list);
      // Si se siguió marcando mientras se guardaba, eso queda pendiente.
      if (drafts.get(draft) === list) drafts.delete(draft);
      setSave("saved");
      onSaved(list.length > 0);
    } catch {
      setSave("error");
    }
  }

  const summary = rangesText(list);

  return (
    <div className="grid gap-4">
      <h2 className="font-display text-2xl font-bold">{weekLabel(monday)}</h2>
      {(usual.length > 0 || previous.length > 0) && (
        <div className="grid gap-3 rounded-2xl bg-soft p-3 lg:flex lg:items-center lg:justify-between">
          {usual.length > 0 && (
            <div className="flex items-center gap-3">
              <span className="grid min-w-0 flex-1 text-sm">
                <b className="font-medium">Tu horario habitual</b>
                <span className="text-mut">{usualText.slice(0, 2).join(", ")}{usualText.length > 2 ? ` y ${usualText.length - 2} más` : ""}</span>
              </span>
              <button type="button" className={onCard} onClick={() => fill(usual)}>Usar</button>
            </div>)}
          {previous.length > 0 && <button type="button" className={onCard} onClick={() => fill(previous)}>Copiar semana anterior</button>}
        </div>)}
      <p role="status" className="text-sm text-mut">
        {anchor === null ? "Toca la hora de inicio y luego la final." : "Ahora toca la hora final del mismo día."}
      </p>
      {/* En computadora, el resumen y Guardar van al lado de la grilla y siguen a la vista al bajar. */}
      <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-8">
        <div>
          <div className={`${cols} sticky top-0 z-10 bg-bg py-1`} aria-hidden="true">
            <span />
            {DAYS.map((name, day) => (
              <span key={day} className="flex flex-col items-center text-xs leading-tight">
                <b className="font-display text-base">{name[0]}</b><span className="text-mut">{dayDate(monday, day).split(" ")[0]}</span>
              </span>))}
          </div>
          <div className="grid gap-0.5">
            {rows.map(row => (
              <div key={row} className={cols}>
                <span className="text-[11px] leading-[26px] text-mut">{row % 2 ? "" : edgeTime(row)}</span>
                {DAYS.map((name, day) => {
                  const slot = day * SLOTS_PER_DAY + row, isOn = on.has(slot), isAnchor = slot === anchor;
                  const lit = flash?.slots.includes(slot) ? flash : null;
                  return <button key={lit ? `${day}-${lit.id}` : day} type="button" aria-label={`${name} ${edgeTime(row)}`} aria-pressed={isOn}
                    onClick={() => tap(slot)}
                    style={lit ? {animation: `${lit.on ? "ignite" : "douse"} .38s ease-out ${Math.abs(slot - lit.from) * 22}ms backwards`} : undefined}
                    className={`h-[26px] rounded ${isOn ? "bg-go" : isAnchor ? "bg-anchor" : "bg-soft hover:bg-raise"} ${isAnchor ? (isOn ? "ring-2 ring-inset ring-ink" : "animate-[ember_1.4s_ease-in-out_infinite]") : ""}`} />;
                })}
              </div>))}
          </div>
        </div>
        <div className="contents lg:sticky lg:top-4 lg:grid lg:gap-4">
          <div className="grid gap-1 text-sm">
            <b>Resumen</b>
            {summary.length ? summary.map(s => <span key={s}>{s}</span>) : <span className="text-mut">Sin horarios</span>}
          </div>
          <div className={`sticky ${aboveTabs ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))]" : "bottom-0"} grid gap-2 border-t border-line bg-bg py-3 lg:static lg:border-t-0 lg:py-0`}>
            <button type="button" className={`${primary} inline-flex items-center justify-center gap-2`} disabled={save === "saving"} onClick={submit}>
              {save === "saving" && <span aria-hidden="true" className="size-4 rounded-full border-2 border-bg/30 border-t-bg animate-[spin_.7s_linear_infinite]" />}
              {save === "saved" && <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 animate-[pop_.3s_ease-out]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>}
              {save === "saving" ? "Guardando…" : save === "saved" ? "Guardado" : "Guardar disponibilidad"}
            </button>
            {pending && save === "idle" && <p role="status" className="text-center text-sm text-mut">Cambios sin guardar</p>}
            {save === "saved" && <p role="status" className="sr-only">Guardado.</p>}
            {save === "error" && <p role="alert" className="text-flame">No se pudo guardar. Intenta de nuevo.</p>}
          </div>
        </div>
      </div>
    </div>);
}
