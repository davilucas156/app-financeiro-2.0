import { describe, expect, it } from "vitest";
import { recusaDaRenda, TETO_CENTAVOS } from "./validarRenda";

describe("recusaDaRenda", () => {
  it.each([0, 1, 120_000, TETO_CENTAVOS])("aceita %d", (centavos) => {
    expect(recusaDaRenda(centavos)).toBeNull();
  });

  it.each([-1, 1.5, NaN, Infinity, "100", null, undefined])(
    "recusa %s como valor inválido",
    (centavos) => {
      expect(recusaDaRenda(centavos)).toBe("Escreva um valor válido.");
    },
  );

  it("um centavo acima do teto já é alto demais", () => {
    expect(recusaDaRenda(TETO_CENTAVOS + 1)).toMatch(/alto demais/);
  });

  it("o teto cabe na coluna `integer` do Postgres", () => {
    expect(TETO_CENTAVOS).toBeLessThan(2 ** 31);
  });
});
