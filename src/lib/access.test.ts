import {describe, expect, it} from "vitest";
import {nameSchema, step} from "./access";

describe("acceso", () => {
  it("sin nombre, primero pide acceso", () => {
    expect(step({name: null, member: false, organizer: false})).toBe("name");
  });

  it("con nombre y sin aceptar, espera", () => {
    expect(step({name: "Ana", member: false, organizer: false})).toBe("pending");
  });

  it("aceptado, usa la app", () => {
    expect(step({name: "Ana", member: true, organizer: false})).toBe("ready");
  });

  it("quien organiza entra sin pedir acceso", () => {
    expect(step({name: null, member: false, organizer: true})).toBe("ready");
  });

  it("el nombre no puede ir vacío ni pasar de 60 caracteres", () => {
    expect(nameSchema.parse("  Ana  ")).toBe("Ana");
    expect(nameSchema.safeParse("   ").success).toBe(false);
    expect(nameSchema.safeParse("a".repeat(61)).success).toBe(false);
  });
});
