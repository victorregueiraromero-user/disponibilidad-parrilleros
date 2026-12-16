import {describe, expect, it} from "vitest";
import {dayDate, edgeTime, editableWeeks, mondayOf, nextRange, rangeToSlots, slotsToRanges, today, weekLabel} from "./week";

describe("bloques", () => {
  it("de 16:30 en adelante el martes son los bloques 17 a 27 del día 1", () => {
    // 16:30 = 8:00 + 17 bloques de 30 min; hasta las 22:00 = borde 28
    expect(rangeToSlots({day: 1, from: 17, to: 28})).toEqual([45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55]);
  });

  it("el domingo de 21:30 a 22:00 es el último bloque", () => {
    expect(rangeToSlots({day: 6, from: 27, to: 28})).toEqual([195]);
  });

  it("junta bloques seguidos y no une días distintos", () => {
    // lunes 9:00 a 10:00, lunes 21:30 a 22:00, martes 8:00 a 8:30
    expect(slotsToRanges([28, 3, 2, 27, 2])).toEqual([
      {day: 0, from: 2, to: 4},
      {day: 0, from: 27, to: 28},
      {day: 1, from: 0, to: 1},
    ]);
  });

  it("ida y vuelta entre rangos y bloques", () => {
    const ranges = [{day: 2, from: 0, to: 6}, {day: 2, from: 10, to: 28}, {day: 5, from: 3, to: 4}];
    expect(slotsToRanges(ranges.flatMap(rangeToSlots))).toEqual(ranges);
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

  it("se editan la semana actual y la próxima", () => {
    expect(editableWeeks(new Date("2026-12-14T05:30:00Z"))).toEqual(["2026-12-07", "2026-12-14"]);
    expect(editableWeeks(new Date("2026-12-14T06:30:00Z"))).toEqual(["2026-12-14", "2026-12-21"]);
  });

  it("nombre corto de la semana", () => {
    expect(weekLabel("2026-12-07")).toBe("7 al 13 dic");
    expect(weekLabel("2026-12-28")).toBe("28 dic al 3 ene");
  });
});

describe("edición", () => {
  it("bordes a hora", () => {
    expect([edgeTime(0), edgeTime(17), edgeTime(28)]).toEqual(["8:00", "16:30", "22:00"]);
  });

  it("fecha de cada día", () => {
    expect(dayDate("2026-12-28", 0)).toBe("28 dic");
    expect(dayDate("2026-12-28", 4)).toBe("1 ene");
  });

  it("un horario nuevo empieza donde termina el último del día", () => {
    expect(nextRange([], 3)).toEqual({day: 3, from: 0, to: 28});
    expect(nextRange([{day: 3, from: 2, to: 10}, {day: 4, from: 0, to: 20}], 3)).toEqual({day: 3, from: 10, to: 28});
    expect(nextRange([{day: 3, from: 17, to: 28}], 3)).toBeNull();
  });
});
