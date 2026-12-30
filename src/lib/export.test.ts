import {describe, expect, it} from "vitest";
import {withGuests} from "./assign";
import type {Course} from "./courses";
import {leadText, longWeek, report} from "./export";
import {toExcel, toPdf} from "./files";

const lead = (guest: string | null, confirmed = true) => ({roleId: "m", role: "Maestro Parrillero", count: 1, guest, confirmed});
const crew = {roleId: "p", role: "Parrillero", count: 3, guest: null, confirmed: false};
const course = (id: string, date: string, over: Partial<Course> = {}): Course => ({id, name: `Evento ${id}`, place: "Guadalajara", date, from_edge: 9, to_edge: 17,
  pax: 15, code: "GDLP1", uniform: "Verde", status: "Confirmado", arrive_before: 60, contact: "Luz Secreta", contact_phone: "33", needs: [lead("Juan Pérez"), crew], ...over});
// Semana del lunes 11 al domingo 17 de enero de 2027.
const plan = withGuests({
  courses: [course("tarde", "2027-01-13", {from_edge: 19, needs: [lead(null), crew]}), course("a", "2027-01-13"), course("vacío", "2027-01-16", {pax: null, code: null, uniform: null, needs: []}),
    course("quizá", "2027-01-14", {status: "Tentativo"}), course("no", "2027-01-15", {status: "Cancelado"}), course("otra", "2027-01-18")],
  assignments: [{course_id: "a", user_id: "2", role_id: "p"}, {course_id: "a", user_id: "1", role_id: "p"}, {course_id: "tarde", user_id: "3", role_id: "p"}, {course_id: "otra", user_id: "4", role_id: "p"}],
  weeks: [], phones: {}, names: {1: "Ana López", 2: "Óscar Ruiz", 3: "Ana Mora", 4: "Óscar Díaz"}});

describe("reporte", () => {
  it("la semana lleva los siete días y solo los confirmados, en orden de llegada", () => {
    const r = report(plan, "semana", "2027-01-14");
    expect(r).toMatchObject({title: "Eventos de la semana", when: "11 al 17 de enero de 2027", file: "eventos-semana-2027-01-11", courses: 3, pax: 30});
    expect(r.days.map(d => d.items.map(i => i.name))).toEqual([[], [], ["Evento a", "Evento tarde"], [], [], ["Evento vacío"], []]);
    expect(r.days[2].items[0]).toEqual({arrival: "11:30", name: "Evento a", code: "GDLP1", place: "Guadalajara", pax: 15, lead: "Juan Pérez", possible: false,
      staff: ["Ana López", "Óscar"], missing: 1, uniform: "Verde"});
    expect(JSON.stringify(r)).not.toContain("Secreta");
  });
  it("marca el maestro que falta y el que es posible", () => {
    const [a, late] = report(plan, "dia", "2027-01-13").days[0].items;
    expect(leadText(a)).toBe("Juan Pérez");
    expect(leadText(late)).toBe("Sin asignar");
    expect(leadText({...a, possible: true})).toBe("Juan Pérez (posible)");
    expect(leadText(report(plan, "dia", "2027-01-16").days[0].items[0])).toBe("");
  });
  it("el día lleva solo ese día", () => {
    expect(report(plan, "dia", "2027-01-13")).toMatchObject({title: "Eventos del día", when: "13 de enero de 2027", file: "eventos-2027-01-13", courses: 2});
    expect(report(plan, "dia", "2027-01-12")).toMatchObject({courses: 0, days: [{name: "Martes", items: []}]});
  });
  it("una semana entre dos meses dice los dos", () => expect(longWeek("2026-12-28")).toBe("28 de diciembre al 3 de enero de 2027"));
  it("crea un Excel y un PDF de verdad", async () => {
    const r = report(plan, "semana", "2027-01-13");
    const start = async (b: Blob) => new TextDecoder("latin1").decode((await b.arrayBuffer()).slice(0, 4));
    expect(await start(await toExcel(r))).toBe("PK\x03\x04");
    expect(await start(await toPdf(r))).toBe("%PDF");
  });
});
