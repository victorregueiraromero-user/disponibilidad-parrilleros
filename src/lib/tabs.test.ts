import {describe, expect, it} from "vitest";
import {tabsFor} from "./tabs";

const current = (path: string) => tabsFor(true, path).filter(t => t.current).map(t => t.label);

describe("pestañas", () => {
  it("quien organiza ve Inicio, Equipo, Cursos y Admin", () => {
    expect(tabsFor(true, "/").map(t => t.to)).toEqual(["/", "/equipo", "/cursos", "/admin"]);
  });

  it("cada pantalla marca su pestaña", () => {
    expect(current("/")).toEqual(["Inicio"]);
    expect(current("/equipo")).toEqual(["Equipo"]);
    expect(current("/equipo/2026-12-14")).toEqual(["Equipo"]);
    expect(current("/cursos")).toEqual(["Cursos"]);
    expect(current("/cursos/nuevo")).toEqual(["Cursos"]);
    expect(current("/admin")).toEqual(["Admin"]);
  });

  it("quien participa no tiene barra", () => {
    expect(tabsFor(false, "/")).toEqual([]);
  });
});
