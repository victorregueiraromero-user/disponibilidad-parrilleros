import {describe, expect, it} from "vitest";
import {dayDate, edgeTime, editableWeeks, mondayOf, rangeToSlots, fromSaved, savedSlots, slotsToRanges, today, toSaved, todayLabel, toggleRange, weekLabel, habitual} from "./week";

describe("bloques", () => {
  it("de 16:30 en adelante el martes son los bloques 17 a 31 del día 1", () => {
    // 16:30 = 8:00 + 17 bloques de 30 min; hasta las 24:00 = borde 32
    expect(rangeToSlots({day: 1, from: 17, to: 32})).toEqual([49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63]);
  });

  it("el domingo de 23:30 a 24:00 es el último bloque", () => {
    expect(rangeToSlots({day: 6, from: 31, to: 32})).toEqual([223]);
  });

  it("junta bloques seguidos y no une días distintos", () => {
    // lunes 9:00 a 10:00, lunes 23:30 a 24:00, martes 8:00 a 8:30
    expect(slotsToRanges([32, 3, 2, 31, 2])).toEqual([
      {day: 0, from: 2, to: 4},
      {day: 0, from: 31, to: 32},
      {day: 1, from: 0, to: 1},
    ]);
  });

  it("ida y vuelta entre rangos y bloques", () => {
    const ranges = [{day: 2, from: 0, to: 6}, {day: 2, from: 10, to: 32}, {day: 5, from: 3, to: 4}];
    expect(slotsToRanges(ranges.flatMap(rangeToSlots))).toEqual(ranges);
  });
});

describe("números guardados en la base", () => {
  it("lo guardado cuando el día terminaba a las 22:00 se lee igual", () => {
    // Los números de antes: día * 28 + bloque.
    for (let day = 0; day < 7; day++) for (let at = 0; at < 28; at++)
      expect(slotsToRanges([fromSaved(day * 28 + at)])).toEqual([{day, from: at, to: at + 1}]);
  });

  it("los de 22:00 a 24:00 van después: 196 = lunes 22:00, 200 = martes 22:00, 223 = domingo 23:30", () => {
    expect([196, 199, 200, 223].map(n => slotsToRanges([fromSaved(n)])[0])).toEqual([
      {day: 0, from: 28, to: 29}, {day: 0, from: 31, to: 32}, {day: 1, from: 28, to: 29}, {day: 6, from: 31, to: 32}]);
  });

  it("cada bloque tiene su número y vuelve igual", () => {
    const all = Array.from({length: 224}, (_, i) => i);
    expect(all.map(toSaved).sort((a, b) => a - b)).toEqual(all);
    expect(all.map(s => fromSaved(toSaved(s)))).toEqual(all);
  });

  it("al leer quedan en orden, y se rechazan números que no existen", () => {
    expect(slotsToRanges(savedSlots.parse([27, 28, 196, 197, 198, 199]))).toEqual([{day: 0, from: 27, to: 32}, {day: 1, from: 0, to: 1}]);
    expect(savedSlots.parse([28, 196])).toEqual([28, 32]);
    for (const bad of [-1, 224, 1.5]) expect(savedSlots.safeParse([bad]).success).toBe(false);
  });
});

describe("semanas", () => {
  it("usa la fecha de Ciudad de México, no la UTC", () => {
    // 13 dic 2026 23:30 en Ciudad de México = 14 dic 05:30 UTC
    expect(today(new Date("2026-12-14T05:30:00Z"))).toBe("2026-12-13");
  });

  it("el lunes de la semana", () => {
    expect(mondayOf("2026-12-13")).toBe("2026-12-07"); // domingo
    expect(mondayOf("2026-12-14")).toBe("2026-12-14"); // lunes
    expect(mondayOf("2027-01-01")).toBe("2026-12-28"); // viernes, cruza el año
  });

  it("se editan la semana actual y las 4 siguientes", () => {
    expect(editableWeeks(new Date("2026-12-14T05:30:00Z"))).toEqual(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]);
    expect(editableWeeks(new Date("2026-12-14T06:30:00Z"))).toEqual(["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
  });

  it("nombre corto de la semana", () => {
    expect(weekLabel("2026-12-07")).toBe("7 al 13 dic");
    expect(weekLabel("2026-12-28")).toBe("28 dic al 3 ene");
  });
});

describe("edición", () => {
  it("bordes a hora", () => {
    expect([edgeTime(0), edgeTime(17), edgeTime(28), edgeTime(32)]).toEqual(["8:00", "16:30", "22:00", "24:00"]);
  });

  it("fecha de cada día", () => {
    expect(dayDate("2026-12-28", 0)).toBe("28 dic");
    expect(dayDate("2026-12-28", 4)).toBe("1 ene");
  });

  it("dos toques llenan el rango si el inicio estaba vacío", () => {
    expect(toggleRange([1], 3, 5)).toEqual([1, 3, 4, 5]);
    expect(toggleRange([], 5, 3)).toEqual([3, 4, 5]);
    expect(toggleRange([4], 3, 5)).toEqual([3, 4, 5]);
  });

  it("dos toques vacían el rango si el inicio estaba lleno", () => {
    expect(toggleRange([2, 3, 4, 5, 6], 3, 5)).toEqual([2, 6]);
    expect(toggleRange([3, 9], 3, 5)).toEqual([9]);
  });

  it("tocar dos veces la misma casilla la cambia sola", () => {
    expect(toggleRange([], 7, 7)).toEqual([7]);
    expect(toggleRange([7, 8], 7, 7)).toEqual([8]);
  });

  it("saluda con la fecha de hoy en Ciudad de México", () => {
    const now = new Date("2026-12-17T05:30:00Z"); // 23:30 del miércoles en CDMX
    expect(todayLabel(now)).toBe("Miércoles 16 de diciembre");
  });

});

describe("horario habitual", () => {
  it("con menos de dos semanas con horarios no sugiere nada", () => {
    expect(habitual([[1, 2], []])).toEqual([]);
  });

  it("sugiere lo que se repite y pesa más lo reciente", () => {
    // 5 está en las tres; 9 solo en la más reciente (1 / 1.96 ≥ 0.5); 20 solo en la más vieja (0.36 / 1.96).
    expect(habitual([[5, 9], [5], [5, 20]])).toEqual([5, 9]);
  });

  it("las semanas vacías no cuentan", () => {
    expect(habitual([[3], [], [3]])).toEqual([3]);
  });

  it("solo mira las últimas ocho semanas con horarios", () => {
    const old = Array.from({length: 8}, () => [1]);
    expect(habitual([...old, [7], [7], [7], [7]])).toEqual([1]);
  });
});
