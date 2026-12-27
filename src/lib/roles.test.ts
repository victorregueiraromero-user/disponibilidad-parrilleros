import {describe, expect, it} from "vitest";
import {roleExists, roleName, rolesWithPeople, togglePerson} from "./roles";

const helper = {id: "h", name: "Ayudante", people: ["ana"]}, cook = {id: "c", name: "Instructor", people: []};

describe("puestos", () => {
  it("van por nombre, cada uno con quienes saben hacerlo", () => {
    expect(rolesWithPeople([{id: "c", name: "Instructor"}, {id: "h", name: "Ayudante"}], [{user_id: "ana", role_id: "h"}])).toEqual([helper, cook]);
  });

  it("el nombre no puede ir vacío ni pasar de 40 caracteres", () => {
    expect(roleName.parse("  Ayudante ")).toBe("Ayudante");
    expect(roleName.safeParse("   ").success).toBe(false);
    expect(roleName.safeParse("a".repeat(41)).success).toBe(false);
  });

  it("no distingue mayúsculas ni acentos al buscar repetidos", () => {
    expect(roleExists([helper, cook], "INSTRÚCTOR")).toBe(true);
    expect(roleExists([helper, cook], "Parrillero")).toBe(false);
  });

  it("marca y desmarca a una persona solo en ese puesto", () => {
    const on = togglePerson([helper, cook], "c", "ana");
    expect(on).toEqual([helper, {...cook, people: ["ana"]}]);
    expect(togglePerson(on, "c", "ana")).toEqual([helper, cook]);
  });
});
