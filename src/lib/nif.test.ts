import { describe, expect, it } from "vitest";
import { nifValido } from "./nif";

describe("nifValido", () => {
  it.each([
    ["123456789", true],
    ["123456780", false],
    ["12345678", false],
    [" 123 456 789 ", true],
    ["12345678A", false],
    ["", false],
  ])("valida %j como %s", (nif, esperado) => {
    expect(nifValido(nif)).toBe(esperado);
  });
});
