// Cargar la disponibilidad de una semana: rangos desde/hasta por día.
import {useEffect, useState, type FormEvent} from "react";
import {Link, useParams} from "react-router";
import {DAYS, SLOTS_PER_DAY, dayDate, edgeTime, editableWeeks, nextRange, rangeToSlots, slotsToRanges, weekLabel, type Range} from "./lib/week";
import {loadWeek, saveWeek} from "./lib/supabase";
import {field, primary, secondary} from "./ui";

const edges = (from: number, to: number) => Array.from({length: to - from + 1}, (_, i) => from + i);

export function Week({userId}: {userId: string}) {
  const {monday = ""} = useParams();
  const editable = editableWeeks().includes(monday);
  const [ranges, setRanges] = useState<Range[] | "error">();
  const [save, setSave] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    if (!editable) return;
    let live = true;
    loadWeek(userId, monday).then(s => live && setRanges(slotsToRanges(s)), () => live && setRanges("error"));
    return () => { live = false };
  }, [userId, monday, editable]);

  const back = <Link to="/" className={`${secondary} inline-flex items-center`}>Volver</Link>;
  if (!editable) return <div className="grid gap-4 justify-items-start"><p>Esa semana no se puede cargar.</p>{back}</div>;
  if (ranges === undefined) return <p className="text-mut">Cargando…</p>;
  if (ranges === "error") return <p role="alert" className="text-acc">No se pudo cargar. Recarga la página.</p>;

  function update(next: Range[]) {
    setRanges(next);
    setSave("idle");
  }
  const list = ranges;
  const change = (i: number, r: Range) => update(list.map((x, j) => j === i ? r : x));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSave("saving");
    // Los rangos que se tocan o se enciman quedan como uno solo.
    const slots = [...new Set(list.flatMap(rangeToSlots))].sort((a, b) => a - b);
    try {
      await saveWeek(userId, monday, slots);
      setRanges(slotsToRanges(slots));
      setSave("saved");
    } catch {
      setSave("error");
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{weekLabel(monday)}</h2>
        {back}
      </div>
      {DAYS.map((name, day) => {
        const next = nextRange(list, day);
        return (
          <fieldset key={day} className="grid gap-2">
            <legend className="mb-2 font-semibold">{name} <span className="font-normal text-mut">{dayDate(monday, day)}</span></legend>
            {list.map((r, i) => r.day === day && (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <label className="grid gap-1">
                  <span className="text-sm text-mut">Desde</span>
                  <select className={field} value={r.from}
                    onChange={e => { const from = +e.target.value; change(i, {...r, from, to: Math.max(r.to, from + 1)}); }}>
                    {edges(0, SLOTS_PER_DAY - 1).map(x => <option key={x} value={x}>{edgeTime(x)}</option>)}
                  </select>
                </label>
                <label className="grid gap-1">
                  <span className="text-sm text-mut">Hasta</span>
                  <select className={field} value={r.to} onChange={e => change(i, {...r, to: +e.target.value})}>
                    {edges(r.from + 1, SLOTS_PER_DAY).map(x => <option key={x} value={x}>{edgeTime(x)}</option>)}
                  </select>
                </label>
                <button type="button" className={secondary} onClick={() => update(list.filter((_, j) => j !== i))}>Quitar</button>
              </div>))}
            {next && <button type="button" className={`${secondary} justify-self-start`} onClick={() => update([...list, next])}>Agregar horario</button>}
          </fieldset>);
      })}
      <div className="sticky bottom-0 grid gap-2 border-t border-line bg-bg py-3">
        <button className={primary} disabled={save === "saving"}>Guardar disponibilidad</button>
        {save === "saved" && <p role="status" className="text-mut">Guardado.</p>}
        {save === "error" && <p role="alert" className="text-acc">No se pudo guardar. Intenta de nuevo.</p>}
      </div>
    </form>);
}
