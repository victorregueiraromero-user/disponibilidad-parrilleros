import {describe, expect, it} from "vitest";
import {alertsOf, candidates, clashOf, courseAlerts, coursesToReview, guestId, guestName, historyFrom, isGuest, isShort, knownGuests, leadName, missing, personStatus, weekCourses, whyNot, withGuests, type Plan} from "./assign";
import type {Course} from "./courses";
import {rangeToSlots} from "./week";

// Miércoles 13 de enero de 2027, de 10:00 a 14:00. Su semana empieza el lunes 11.
const course = (id: string, over: Partial<Course> = {}): Course =>
  ({id, name: id, place: "Centro", date: "2027-01-13", from_edge: 4, to_edge: 12, pax: null, code: null, uniform: null, status: "Confirmado", arrive_before: 0, contact: null, contact_phone: null, needs: [{roleId: "i", role: "Instructor", count: 1, guest: null, confirmed: false}, {roleId: "h", role: "Ayudante", count: 2, guest: null, confirmed: false}], ...over});
const wed = (from: number, to: number) => rangeToSlots({day: 2, from, to});
const week = (user_id: string, week_start: string, slots: number[]) => ({user_id, week_start, slots});
const go = (course_id: string, user_id: string, role_id = "h") => ({course_id, user_id, role_id});
const plan = (over: Partial<Plan> = {}): Plan => ({courses: [course("a")], assignments: [], weeks: [], names: {}, phones: {}, ...over});
const TODAY = "2027-01-11";

describe("quién puede", () => {
  const status = (...weeks: [string, number[]][]) => personStatus(course("a"), weeks.map(([m, s]) => week("x", m, s)));

  it("Puede: cargó esa semana y cubre todo el curso", () => {
    expect(status(["2027-01-11", wed(4, 12)])).toEqual({status: "Puede", hours: []});
  });
  it("Puede un rato: cubre una parte, con sus horas", () => {
    expect(status(["2027-01-11", wed(0, 8)])).toEqual({status: "Puede un rato", hours: ["10:00 a 12:00"]});
    expect(status(["2027-01-11", [...wed(4, 7), ...wed(8, 12)]])).toEqual({status: "Puede un rato", hours: ["10:00 a 11:30", "12:00 a 14:00"]});
  });
  it("No puede: cargó esa semana, pero no a esa hora ni ese día", () => {
    expect(status(["2027-01-11", wed(12, 20)]).status).toBe("No puede");
    expect(status(["2027-01-11", rangeToSlots({day: 3, from: 4, to: 12})]).status).toBe("No puede");
  });
  it("un curso que termina a las 23:30: quien cargó hasta las 22:00 puede un rato", () => {
    const late = course("noche", {from_edge: 19, to_edge: 31});
    expect(personStatus(late, [week("x", "2027-01-11", wed(16, 28))])).toEqual({status: "Puede un rato", hours: ["17:30 a 22:00"]});
    expect(personStatus(late, [week("x", "2027-01-11", wed(16, 32))]).status).toBe("Puede");
  });
  it("Suele poder: sin esa semana, su habitual cubre todo", () => {
    expect(status(["2026-12-21", wed(0, 14)], ["2026-12-28", wed(4, 12)]).status).toBe("Suele poder");
  });
  it("Suele no poder: su habitual no cubre todo, aunque cubra un rato o nada", () => {
    expect(status(["2026-12-21", wed(4, 8)], ["2026-12-28", wed(4, 8)]).status).toBe("Suele no poder");
    // Ocho semanas distintas: ningún bloque llega a la mitad, pero sí hay historia.
    expect(status(...Array.from({length: 8}, (_, i): [string, number[]] => [`2026-11-0${i + 1}`, [i]])).status).toBe("Suele no poder");
  });
  it("Sin horarios: menos de 2 semanas con horarios; las vacías no cuentan", () => {
    expect(status().status).toBe("Sin horarios");
    expect(status(["2026-12-28", wed(4, 12)], ["2026-12-21", []]).status).toBe("Sin horarios");
  });
  it("una semana guardada vacía es como no cargada, y lo cargado manda sobre lo habitual", () => {
    const usual: [string, number[]][] = [["2026-12-21", wed(4, 12)], ["2026-12-28", wed(4, 12)]];
    expect(status(...usual, ["2027-01-11", []]).status).toBe("Suele poder");
    expect(status(...usual, ["2027-01-11", wed(20, 28)]).status).toBe("No puede");
  });
  it("no usa semanas posteriores al curso", () => {
    expect(status(["2027-01-18", wed(4, 12)], ["2027-01-25", wed(4, 12)]).status).toBe("Sin horarios");
  });
  it("lee 12 semanas hacia atrás desde hoy, o desde el curso si ya pasó", () => {
    expect(historyFrom("2027-03-10", "2027-01-13")).toBe("2026-10-19");
    expect(historyFrom("2026-12-15", "2027-01-13")).toBe("2026-09-21");
  });
});

describe("choques", () => {
  const courses = [course("a"), course("tarde", {from_edge: 12, to_edge: 20}), course("cruza", {from_edge: 11, to_edge: 13}), course("otro día", {date: "2027-01-14"})];
  it("solo si las horas se cruzan el mismo día", () => {
    const at = (id: string) => clashOf({courses, assignments: [go(id, "x")]}, courses[0], "x")?.id;
    expect(at("cruza")).toBe("cruza");
    expect(at("tarde")).toBeUndefined();
    expect(at("otro día")).toBeUndefined();
    expect(at("a")).toBeUndefined();
    expect(clashOf({courses, assignments: [go("cruza", "y")]}, courses[0], "x")).toBeUndefined();
  });
});

describe("lista para elegir", () => {
  it("sigue el orden de la tabla", () => {
    const old = (id: string, s: number[]) => [week(id, "2026-12-21", s), week(id, "2026-12-28", s)];
    const weeks = [week("no", "2027-01-11", wed(20, 28)), week("rato", "2027-01-11", wed(4, 6)), week("sí", "2027-01-11", wed(4, 12)), ...old("suele", wed(4, 12)), ...old("suele no", wed(20, 28))];
    expect(candidates(plan(), course("a"), ["no", "nada", "suele no", "rato", "suele", "sí"], weeks).map(c => c.status))
      .toEqual(["Puede", "Suele poder", "Puede un rato", "Suele no poder", "Sin horarios", "No puede"]);
  });
  it("a igualdad, primero quien tiene menos cursos ese mes, luego por nombre", () => {
    const p = plan({courses: [course("a"), course("b", {date: "2027-01-20"}), course("feb", {date: "2027-02-03"})],
      assignments: [go("b", "1"), go("feb", "3")], names: {1: "Ana", 2: "Óscar", 3: "Beto"}});
    expect(candidates(p, p.courses[0], ["1", "2", "3"], []).map(c => [c.name, c.month])).toEqual([["Beto", 0], ["Óscar", 0], ["Ana", 1]]);
  });
  it("quien choca queda al final con el otro curso, y quien ya va a este no sale", () => {
    const p = plan({courses: [course("a"), course("b")], assignments: [go("b", "1"), go("a", "2", "i")]});
    const list = candidates(p, p.courses[0], ["1", "2", "3"], [week("1", "2027-01-11", wed(4, 12))]);
    expect(list.map(c => [c.id, c.clash])).toEqual([["3", undefined], ["1", "b"]]);
  });
});

describe("antes de guardar", () => {
  const p = plan({courses: [course("a"), course("b", {from_edge: 8, to_edge: 16})], assignments: [go("a", "1", "i"), go("b", "2")]});
  it("deja a quien está libre", () => expect(whyNot(p, "a", "h", "3")).toBeNull());
  it("no deja choques, puestos completos, repetidos ni cursos que cambiaron", () => {
    expect(whyNot(p, "a", "h", "2")).toBe("Ya va a b a esa hora.");
    expect(whyNot(p, "a", "i", "3")).toBe("Ese puesto ya está completo.");
    expect(whyNot(p, "a", "h", "1")).toBe("Esa persona ya va a este evento.");
    expect(whyNot(p, "borrado", "h", "3")).toContain("cambió");
    expect(whyNot(p, "a", "sin", "3")).toContain("cambió");
  });
});

describe("avisos", () => {
  const with_ = (slots: number[], monday = "2027-01-11") => plan({assignments: [go("a", "x")], weeks: [week("x", monday, slots)]});
  it("Ya no puede: cargó esa semana y no cubre todo el curso", () => {
    expect(alertsOf(with_(wed(4, 8)), course("a"), "x", TODAY)).toEqual({alerts: ["Ya no puede"], hours: ["10:00 a 12:00"]});
    expect(alertsOf(with_(wed(20, 28)), course("a"), "x", TODAY).alerts).toEqual(["Ya no puede"]);
    expect(alertsOf(with_(wed(4, 12)), course("a"), "x", TODAY).alerts).toEqual([]);
  });
  it("sin cargar, vacía o de otra semana no avisa", () => {
    expect(alertsOf(plan({assignments: [go("a", "x")]}), course("a"), "x", TODAY).alerts).toEqual([]);
    expect(alertsOf(with_([]), course("a"), "x", TODAY).alerts).toEqual([]);
    expect(alertsOf(with_(wed(20, 28), "2027-01-04"), course("a"), "x", TODAY).alerts).toEqual([]);
  });
  it("Choque: avisa en los dos cursos, y el contador cuenta cursos próximos", () => {
    const full = {needs: [{roleId: "h", role: "Ayudante", count: 1, guest: null, confirmed: false}]};
    const p = plan({courses: [course("a", full), course("b", full), course("c", {...full, date: "2027-01-15"})], assignments: [go("a", "x"), go("b", "x"), go("a", "y"), go("c", "y")]});
    expect(courseAlerts(p, p.courses[0], TODAY)).toEqual(["Choque"]);
    expect(coursesToReview(p, TODAY)).toBe(2);
    expect(coursesToReview(p, "2027-01-13")).toBe(2);
    expect(coursesToReview(p, "2027-01-14")).toBe(0);
  });
  it("con los dos avisos, cada uno sale una vez", () => {
    const p = plan({courses: [course("a"), course("b")], assignments: [go("a", "x"), go("b", "x"), go("a", "y")], weeks: [week("x", "2027-01-11", wed(20, 28)), week("y", "2027-01-11", wed(20, 28))]});
    expect(courseAlerts(p, p.courses[0], TODAY)).toEqual(["Ya no puede", "Choque"]);
  });
  it("Faltan: lo que sobra en un puesto no tapa otro, y cuenta para el contador", () => {
    const p = plan({assignments: [go("a", "1", "i"), go("a", "2", "i")]});
    expect(missing(p, p.courses[0])).toBe(2);
    expect(coursesToReview(p, TODAY)).toBe(1);
  });
  it("falta personal solo en eventos confirmados que no han pasado, hasta completar todos los puestos", () => {
    const short = (over: Partial<Course>, assignments = [go("a", "1", "i"), go("a", "2")]) => {
      const p = plan({courses: [course("a", over)], assignments});
      expect(coursesToReview(p, TODAY)).toBe(Number(isShort(p, p.courses[0], TODAY)));
      return isShort(p, p.courses[0], TODAY);
    };
    expect(short({})).toBe(true);
    expect(short({date: TODAY})).toBe(true);
    expect(short({date: "2027-01-10"})).toBe(false);
    expect(short({status: "Tentativo"})).toBe(false);
    expect(short({status: "Cancelado"})).toBe(false);
    expect(short({}, [go("a", "1", "i"), go("a", "2"), go("a", "3")])).toBe(false);
  });
});

it("el nombre del Maestro Parrillero, solo si ya está asignado a ese curso", () => {
  const needs = [{roleId: "m", role: "Maestro Parrillero", count: 1, guest: null, confirmed: false}, {roleId: "h", role: "Ayudante", count: 2, guest: null, confirmed: false}];
  const p = plan({courses: [course("a", {needs}), course("b", {needs})], assignments: [go("a", "x"), go("a", "y", "m"), go("b", "x")], names: {x: "Ana", y: "Beto"}});
  expect(leadName(p, p.courses[0])).toBe("Beto");
  expect(leadName(p, p.courses[1])).toBeUndefined();
  expect(leadName(p, course("c"))).toBeUndefined();
});

describe("Maestro Parrillero sin cuenta", () => {
  const led = (id: string, guest: string | null, over: Partial<Course> = {}) =>
    course(id, {needs: [{roleId: "m", role: "Maestro Parrillero", count: 1, guest, confirmed: false}, {roleId: "h", role: "Ayudante", count: 2, guest: null, confirmed: false}], ...over});
  const p = (...courses: Course[]) => withGuests(plan({courses}));

  it("es la misma persona con otras mayúsculas, acentos o espacios; la ñ sí cambia el nombre", () => {
    expect(guestId(" JUAN  perez ")).toBe(guestId("Juan Pérez"));
    expect(guestId("Peña")).not.toBe(guestId("Pena"));
    expect(isGuest(guestId("Ana"))).toBe(true);
    expect(isGuest("00000000-0000-4000-8000-000000000001")).toBe(false);
  });
  it("el nombre se limpia y tiene los límites de la base", () => {
    expect(guestName.parse("  Juan   Pérez ")).toBe("Juan Pérez");
    for (const bad of ["", "   ", "a".repeat(61)]) expect(guestName.safeParse(bad).success).toBe(false);
  });
  it("cubre el puesto: sale como MP, no falta y no se puede agregar a otro", () => {
    const x = p(led("a", "Juan Pérez"));
    expect(leadName(x, x.courses[0])).toBe("Juan Pérez");
    expect(missing(x, x.courses[0])).toBe(2);
    expect(whyNot(x, "a", "m", "1")).toBe("Ese puesto ya está completo.");
  });
  it("no queda en dos cursos a la misma hora, y avisa si un horario cambia", () => {
    const free = p(led("a", null), led("b", "Juan Pérez"));
    expect(whyNot(free, "a", "m", guestId("juan perez"))).toBe("Ya va a b a esa hora.");
    const both = p(led("a", "Juan Pérez"), led("b", "juan perez"));
    expect(courseAlerts(both, both.courses[0], TODAY)).toEqual(["Choque"]);
  });
  it("recuerda los nombres: primero quien más ha ido, luego el más reciente, y al final quien choca", () => {
    const x = p(led("a", null), led("b", "Choca"), led("c", "Vieja", {date: "2026-11-01"}), led("d", "Nueva", {date: "2026-12-01"}),
      led("e", "Juan Perez", {date: "2026-10-01"}), led("f", "Juan Pérez", {date: "2026-10-08"}));
    expect(knownGuests(x, x.courses[0]).map(g => [g.name, g.times, g.clash])).toEqual(
      [["Juan Pérez", 2, undefined], ["Nueva", 1, undefined], ["Vieja", 1, undefined], ["Choca", 1, "b"]]);
    expect(knownGuests(p(led("a", null)), course("a"))).toEqual([]);
  });
});

describe("llegada y estado", () => {
  it("hay que poder desde la llegada; antes de las 8:00 no cuenta", () => {
    const status = (over: Partial<Course>, slots: number[]) => personStatus(course("a", over), [week("x", "2027-01-11", slots)]).status;
    expect(status({arrive_before: 60}, wed(4, 12))).toBe("Puede un rato");
    expect(status({arrive_before: 60}, wed(2, 12))).toBe("Puede");
    expect(status({from_edge: 0, arrive_before: 60}, wed(0, 12))).toBe("Puede");
  });
  it("la llegada también choca con otro evento", () => {
    const next = course("b", {from_edge: 12, to_edge: 20, arrive_before: 30}), courses = [course("a"), next];
    expect(clashOf({courses, assignments: [go("a", "x")]}, next, "x")?.id).toBe("a");
    expect(clashOf({courses, assignments: [go("b", "x")]}, courses[0], "x")?.id).toBe("b");
  });
  it("un evento cancelado no choca, no avisa ni suma al mes", () => {
    const p = plan({courses: [course("a", {needs: [{roleId: "h", role: "Ayudante", count: 1, guest: null, confirmed: false}]}), course("b", {status: "Cancelado"})], assignments: [go("a", "x"), go("b", "x")]});
    expect(coursesToReview(p, TODAY)).toBe(0);
    expect(candidates({...p, assignments: [go("b", "x")]}, p.courses[0], ["x"], [])[0]).toMatchObject({month: 0, clash: undefined});
  });
  it("la semana lleva solo los confirmados", () => {
    const p = plan({courses: [course("a"), course("b", {status: "Tentativo"}), course("c", {status: "Cancelado"}), course("d", {date: "2027-01-18"})]});
    expect(weekCourses(p, "2027-01-11").map(c => c.id)).toEqual(["a"]);
  });
});
