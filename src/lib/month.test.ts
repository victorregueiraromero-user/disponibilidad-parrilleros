import {expect, it} from "vitest";
import {longDay, monthDays, monthLabel, moveMonth} from "./month";

it("enero de 2027 empieza en viernes y tiene 31 días", () => {
  const days = monthDays("2027-01");
  expect(days.slice(0, 5)).toEqual([null, null, null, null, "2027-01-01"]);
  expect(days.at(-1)).toBe("2027-01-31");
});
it("febrero: sin huecos si empieza en lunes, y con 29 días en bisiesto", () => {
  expect(monthDays("2027-02")).toHaveLength(28);
  expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
});
it("cambia de mes y de año", () => {
  expect(moveMonth("2027-01", -1)).toBe("2026-12");
  expect(moveMonth("2026-12", 1)).toBe("2027-01");
});
it("los nombra en español", () => {
  expect(monthLabel("2027-01")).toBe("Enero 2027");
  expect(longDay("2027-01-08")).toBe("Viernes 8 de enero");
});
