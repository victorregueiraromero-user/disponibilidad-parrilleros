import {describe, expect, it} from "vitest";
import {busiestSlot, heat, teamWeek, whoAt} from "./team";

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";

describe("disponibilidad de todos", () => {
  it("lista solo miembros, por nombre, y sin horarios a quien no cargó", () => {
    const people = teamWeek(
      [{id: A, name: "Beto"}, {id: B, name: "Ana"}, {id: C, name: "Carla"}],
      [A, B],
      [{user_id: A, slots: [3, 4]}, {user_id: C, slots: [1]}]);
    expect(people).toEqual([{id: B, name: "Ana", slots: []}, {id: A, name: "Beto", slots: [3, 4]}]);
  });

  it("dice quién puede a una hora y cuál hora junta a más gente", () => {
    const people = [{id: A, name: "Ana", slots: [30, 31]}, {id: B, name: "Beto", slots: [31, 32]}];
    expect(whoAt(people, 31).map(p => p.name)).toEqual(["Ana", "Beto"]);
    expect(busiestSlot(people, 1)).toBe(31);
    expect(busiestSlot(people, 0)).toBe(0);
  });

  it("usa número claro debajo de la mitad y oscuro desde la mitad", () => {
    expect(heat(0, 6)).toEqual({bg: "#2c2a28", fg: "#f2efe9"});
    expect(heat(2, 6).fg).toBe("#f2efe9");
    expect(heat(3, 6).fg).toBe("#1c1b1a");
    expect(heat(6, 6).bg).toBe("rgb(255,122,48)");
  });
});
