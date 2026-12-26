import {describe, expect, it} from "vitest";
import {BANDS, bandHours, bandWho, heat, teamWeek} from "./team";

const A = "00000000-0000-4000-8000-00000000000a", B = "00000000-0000-4000-8000-00000000000b", C = "00000000-0000-4000-8000-00000000000c";

describe("disponibilidad de todos", () => {
  it("lista solo miembros, por nombre, y sin horarios a quien no cargó", () => {
    const people = teamWeek(
      [{id: A, name: "Beto"}, {id: B, name: "Ana"}, {id: C, name: "Carla"}],
      [A, B],
      [{user_id: A, slots: [3, 4]}, {user_id: C, slots: [1]}]);
    expect(people).toEqual([{id: B, name: "Ana", slots: []}, {id: A, name: "Beto", slots: [3, 4]}]);
  });

  it("da las horas de cada persona dentro de la mañana, la tarde y la noche", () => {
    const [manana, tarde, noche] = BANDS;
    // Martes (día 1): de 11:00 a 13:00 y de 17:00 a 22:00.
    const slots = [...Array.from({length: 4}, (_, i) => 28 + 6 + i), ...Array.from({length: 10}, (_, i) => 28 + 18 + i)];
    expect(bandHours(slots, 1, manana)).toEqual(["11:00 a 12:00"]);
    expect(bandHours(slots, 1, tarde)).toEqual(["12:00 a 13:00"]);
    expect(bandHours(slots, 1, noche)).toEqual(["17:00 a 22:00"]);
    expect(bandHours(slots, 2, noche)).toEqual([]);
  });

  it("cuenta en la franja a quien puede aunque sea un rato", () => {
    const people = [{id: A, name: "Ana", slots: [16]}, {id: B, name: "Beto", slots: [15]}, {id: C, name: "Carla", slots: []}];
    expect(bandWho(people, 0, BANDS[2]).map(x => [x.person.name, x.hours])).toEqual([["Ana", ["16:00 a 16:30"]]]);
    expect(bandWho(people, 0, BANDS[1]).map(x => x.person.name)).toEqual(["Beto"]);
  });

  it("va del gris al verde, con número claro debajo de la mitad y oscuro desde la mitad", () => {
    expect(heat(0, 6)).toEqual({bg: "#2c2a28", fg: "#f2efe9"});
    expect(heat(2, 6).fg).toBe("#f2efe9");
    expect(heat(3, 6).fg).toBe("#1c1b1a");
    expect(heat(6, 6).bg).toBe("rgb(58,164,87)");
  });
});
