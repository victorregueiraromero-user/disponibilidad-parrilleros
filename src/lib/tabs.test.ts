import {describe, expect, it} from "vitest";
import {tabsFor} from "./tabs";

const weeks = ["2026-12-21", "2026-12-28"];
const current = (organizer: boolean, path: string) => tabsFor(organizer, path, weeks).filter(t => t.current).map(t => t.label);

describe("pestañas", () => {
  it("quien organiza ve Inicio, Equipo y Solicitudes", () => {
    expect(tabsFor(true, "/", weeks).map(t => t.to)).toEqual(["/", "/equipo", "/solicitudes"]);
  });

  it("ver disponibilidad y personas quedan dentro de Equipo; editar su semana, dentro de Inicio", () => {
    expect(current(true, "/equipo/2026-12-21")).toEqual(["Equipo"]);
    expect(current(true, "/personas")).toEqual(["Equipo"]);
    expect(current(true, "/solicitudes")).toEqual(["Solicitudes"]);
    expect(current(true, "/semana/2026-12-21")).toEqual(["Inicio"]);
  });

  it("quien participa ve Inicio y sus dos semanas", () => {
    expect(tabsFor(false, "/", weeks).map(t => t.to)).toEqual(["/", "/semana/2026-12-21", "/semana/2026-12-28"]);
    expect(current(false, "/")).toEqual(["Inicio"]);
    expect(current(false, "/semana/2026-12-28")).toEqual(["Próxima"]);
  });
});
