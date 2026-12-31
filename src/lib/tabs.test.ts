import {describe, expect, it} from "vitest";
import {tabsFor} from "./tabs";

const current = (path: string) => tabsFor(true, path).filter(t => t.current).map(t => t.label);

describe("pestañas", () => {
  it("quien organiza ve Calendario, Equipo, Mi horario y Ajustes", () => {
    expect(tabsFor(true, "/").map(t => t.to)).toEqual(["/", "/equipo", "/horario", "/ajustes"]);
  });

  it("cada pantalla marca su pestaña", () => {
    for (const path of ["/", "/semana/2027-01-04", "/eventos/nuevo"]) expect(current(path)).toEqual(["Calendario"]);
    expect(current("/equipo/2026-12-14")).toEqual(["Equipo"]);
    expect(current("/horario")).toEqual(["Mi horario"]);
    expect(current("/ajustes")).toEqual(["Ajustes"]);
  });

  it("el staff no tiene barra", () => {
    expect(tabsFor(false, "/")).toEqual([]);
  });
});
