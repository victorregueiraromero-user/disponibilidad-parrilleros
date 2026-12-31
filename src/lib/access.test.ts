import {describe, expect, it} from "vitest";
import {nameSchema, pendingRequests, people, roleOf, step} from "./access";

describe("acceso", () => {
  it("sin nombre, primero pide acceso", () => {
    expect(step({name: null, member: false, organizer: false, owner: false, chapter: null})).toBe("name");
  });

  it("con nombre y sin aceptar, espera", () => {
    expect(step({name: "Ana", member: false, organizer: false, owner: false, chapter: null})).toBe("pending");
  });

  it("aceptado, usa la app", () => {
    expect(step({name: "Ana", member: true, organizer: false, owner: false, chapter: null})).toBe("ready");
  });

  it("quien organiza entra sin pedir acceso", () => {
    expect(step({name: null, member: false, organizer: true, owner: false, chapter: null})).toBe("ready");
  });

  it("el nombre no puede ir vacío ni pasar de 60 caracteres", () => {
    expect(nameSchema.parse("  Ana  ")).toBe("Ana");
    expect(nameSchema.safeParse("   ").success).toBe(false);
    expect(nameSchema.safeParse("a".repeat(61)).success).toBe(false);
  });
});

describe("solicitudes", () => {
  it("quedan las que no fueron aceptadas, ordenadas por nombre", () => {
    const ana = {id: "a", name: "Ana", chapter: null}, beto = {id: "b", name: "Beto", chapter: null}, ulises = {id: "u", name: "Úrsula", chapter: null};
    expect(pendingRequests([ulises, beto, ana], ["b"])).toEqual([ana, ulises]);
  });
});

describe("personas", () => {
  it("solo miembros aceptados, por nombre, con su rol", () => {
    const chapter = "Guadalajara", p = (id: string, name: string) => ({id, name, chapter});
    expect(people([p("v", "Víctor"), p("m", "Mario"), p("b", "Beto"), p("p", "Pedro"), p("a", "Ana")], ["a", "b", "m", "v"], ["v", "b"], ["m", "b"], "v")).toEqual([
      {...p("a", "Ana"), role: "Staff"},
      {...p("b", "Beto"), role: "Coordinador capítulo"},
      {...p("m", "Mario"), role: "Maestro Parrillero"},
      {...p("v", "Víctor"), role: "Administrador"},
    ]);
  });

  it("el coordinador ve qué capítulo lleva", () => {
    const a = {name: "Ana", member: true, organizer: true, owner: false, chapter: "Guadalajara"};
    expect(roleOf(a)).toBe("Coordinador capítulo Guadalajara");
    expect(roleOf({...a, owner: true})).toBe("Administrador");
    expect(roleOf({...a, organizer: false, chapter: null})).toBe("Staff");
  });
});
