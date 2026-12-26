import {describe, expect, it} from "vitest";
import {nameSchema, pendingRequests, people, step} from "./access";

describe("acceso", () => {
  it("sin nombre, primero pide acceso", () => {
    expect(step({name: null, member: false, organizer: false, owner: false})).toBe("name");
  });

  it("con nombre y sin aceptar, espera", () => {
    expect(step({name: "Ana", member: false, organizer: false, owner: false})).toBe("pending");
  });

  it("aceptado, usa la app", () => {
    expect(step({name: "Ana", member: true, organizer: false, owner: false})).toBe("ready");
  });

  it("quien organiza entra sin pedir acceso", () => {
    expect(step({name: null, member: false, organizer: true, owner: false})).toBe("ready");
  });

  it("el nombre no puede ir vacío ni pasar de 60 caracteres", () => {
    expect(nameSchema.parse("  Ana  ")).toBe("Ana");
    expect(nameSchema.safeParse("   ").success).toBe(false);
    expect(nameSchema.safeParse("a".repeat(61)).success).toBe(false);
  });
});

describe("solicitudes", () => {
  it("quedan las que no fueron aceptadas, ordenadas por nombre", () => {
    const ana = {id: "a", name: "Ana"}, beto = {id: "b", name: "Beto"}, ulises = {id: "u", name: "Úrsula"};
    expect(pendingRequests([ulises, beto, ana], ["b"])).toEqual([ana, ulises]);
  });
});

describe("personas", () => {
  it("solo miembros aceptados, por nombre, con quién es admin y quién es el dueño", () => {
    const ana = {id: "a", name: "Ana"}, beto = {id: "b", name: "Beto"}, vic = {id: "v", name: "Víctor"}, pend = {id: "p", name: "Pedro"};
    expect(people([vic, beto, pend, ana], ["a", "b", "v"], ["v", "b"], "v")).toEqual([
      {id: "a", name: "Ana", admin: false, owner: false},
      {id: "b", name: "Beto", admin: true, owner: false},
      {id: "v", name: "Víctor", admin: true, owner: true},
    ]);
  });
});
