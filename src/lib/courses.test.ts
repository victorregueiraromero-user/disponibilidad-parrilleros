import {describe, expect, it} from "vitest";
import {courseInput, coursesWithNeeds, courseWhen, moveStart, myCourses, peopleNeeded, splitCourses} from "./courses";

const row = (id: string, date: string, from_edge = 4) => ({id, name: id, place: "Centro", date, from_edge, to_edge: 12});
const roles = [{id: "i", name: "Instructor"}, {id: "h", name: "Ayudante"}];
const need = (course_id: string, role_id: string, count: number) => ({course_id, role_id, count});

describe("cursos", () => {
  it("van por fecha y hora, cada uno con sus puestos", () => {
    const list = coursesWithNeeds([row("c", "2027-02-07"), row("b", "2027-01-09", 8), row("a", "2027-01-09")], [need("a", "i", 1), need("a", "h", 2), need("c", "h", 1)], roles);
    expect(list.map(c => c.id)).toEqual(["a", "b", "c"]);
    expect(list[0].needs).toEqual([{roleId: "h", role: "Ayudante", count: 2}, {roleId: "i", role: "Instructor", count: 1}]);
    expect(peopleNeeded(list[0].needs)).toBe(3);
  });

  it("el de hoy está entre los próximos; los anteriores van del más reciente al más viejo", () => {
    const list = coursesWithNeeds([row("viejo", "2026-11-01"), row("ayer", "2026-12-25"), row("hoy", "2026-12-26"), row("luego", "2027-01-09")], [], roles);
    const {next, past} = splitCourses(list, "2026-12-26");
    expect(next.map(c => c.id)).toEqual(["hoy", "luego"]);
    expect(past.map(c => c.id)).toEqual(["ayer", "viejo"]);
  });

  it("los míos: solo aquellos a los que voy, con mi puesto, por fecha y hora", () => {
    const list = myCourses([row("c", "2027-02-07"), row("ajeno", "2027-01-08"), row("b", "2027-01-09", 8), row("a", "2027-01-09")],
      [{course_id: "c", role_id: "i"}, {course_id: "a", role_id: "h"}, {course_id: "b", role_id: "h"}, {course_id: "pasado", role_id: "i"}], roles);
    expect(list.map(c => [c.id, c.role])).toEqual([["a", "Ayudante"], ["b", "Ayudante"], ["c", "Instructor"]]);
    expect(myCourses([row("ajeno", "2027-01-08")], [], roles)).toEqual([]);
  });

  it("dice cuándo es, con el día de la semana correcto", () => {
    expect(courseWhen(row("a", "2027-01-09"))).toBe("Sáb 9 ene, 10:00 a 14:00");
    expect(courseWhen(row("a", "2027-02-07"))).toBe("Dom 7 feb, 10:00 a 14:00");
  });

  it("al mover el inicio conserva la duración, hasta las 24:00", () => {
    expect(moveStart(4, 12, 8)).toBe(16);
    expect(moveStart(4, 12, 27)).toBe(32);
  });

  it("no acepta nombre o lugar vacíos, fechas inválidas ni un final antes del inicio", () => {
    const ok = {name: " Parrilla ", place: "Centro", date: "2027-01-09", from_edge: 4, to_edge: 12};
    expect(courseInput.parse(ok).name).toBe("Parrilla");
    for (const bad of [{name: "  "}, {place: ""}, {name: "a".repeat(61)}, {place: "a".repeat(81)}, {date: ""}, {date: "2027-02-30"}, {to_edge: 4}, {to_edge: 33}])
      expect(courseInput.safeParse({...ok, ...bad}).success).toBe(false);
  });
});
