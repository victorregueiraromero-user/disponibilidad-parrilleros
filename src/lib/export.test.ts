import {describe, expect, it} from "vitest";
import {withGuests} from "./assign";
import type {Course} from "./courses";
import {COLUMNS, exportTable} from "./export";
import {toExcel, toPdf} from "./files";

const course = (id: string, date: string, over: Partial<Course> = {}): Course => ({id, name: `Evento ${id}`, place: "Guadalajara", date, from_edge: 9, to_edge: 17,
  pax: 15, code: "GDLP1", uniform: "Verde", needs: [{roleId: "m", role: "Maestro Parrillero", count: 1, guest: "Juan Pérez"}, {roleId: "p", role: "Parrillero", count: 3, guest: null}], ...over});
// Semana del lunes 11 al domingo 17 de enero de 2027.
const plan = withGuests({
  courses: [course("tarde", "2027-01-13", {from_edge: 19}), course("a", "2027-01-13"), course("vacío", "2027-01-16", {pax: null, code: null, uniform: null, needs: []}), course("otra", "2027-01-18")],
  assignments: [{course_id: "a", user_id: "2", role_id: "p"}, {course_id: "a", user_id: "1", role_id: "p"}, {course_id: "otra", user_id: "1", role_id: "p"}],
  weeks: [], names: {1: "Ana", 2: "Óscar"}});

describe("exportar", () => {
  it("la semana lleva los siete días; los que tienen cursos, una fila por curso en orden de llegada", () => {
    const t = exportTable(plan, "semana", "2027-01-14");
    expect(t).toMatchObject({title: "EVENTOS DE LA SEMANA", file: "eventos-semana-2027-01-11", courses: 3});
    expect(t.rows.map(r => r.cells[0])).toEqual(["LUNES", "MARTES", "MIÉRCOLES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO", "DOMINGO"]);
    expect(t.rows[2].cells).toEqual(["MIÉRCOLES", "13 Enero", "Guadalajara", "Ana, Óscar", 15, "12:30", "Juan Pérez", "GDLP1", "Evento a", "VERDE"]);
    expect(t.rows[3].cells[8]).toBe("Evento tarde");
    expect(t.rows[2].color).toBe(t.rows[3].color);
    expect(t.rows[0].cells).toEqual(["LUNES", "11 Enero", ...Array(8).fill("")]);
    for (const r of t.rows) expect(r.cells).toHaveLength(COLUMNS.length);
  });
  it("lo que un curso no tiene cargado queda vacío", () => {
    expect(exportTable(plan, "dia", "2027-01-16").rows[0].cells).toEqual(["SÁBADO", "16 Enero", "Guadalajara", "", "", "12:30", "", "", "Evento vacío", ""]);
  });
  it("el día lleva solo ese día", () => {
    expect(exportTable(plan, "dia", "2027-01-13")).toMatchObject({title: "EVENTOS DEL DÍA", file: "eventos-2027-01-13", courses: 2});
    expect(exportTable(plan, "dia", "2027-01-12")).toMatchObject({courses: 0, rows: [{cells: ["MARTES", "12 Enero", "", "", "", "", "", "", "", ""]}]});
  });
  it("crea un Excel y un PDF de verdad", async () => {
    const t = exportTable(plan, "semana", "2027-01-13");
    const start = async (b: Blob) => new TextDecoder("latin1").decode((await b.arrayBuffer()).slice(0, 4));
    expect(await start(await toExcel(t))).toBe("PK\x03\x04");
    expect(await start(await toPdf(t))).toBe("%PDF");
  });
});
