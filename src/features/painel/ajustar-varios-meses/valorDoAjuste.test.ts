import { describe, expect, it } from "vitest";
import { valorDoAjuste } from "./valorDoAjuste";

const saida = (v: number) => ({
  valorCentavos: v,
  direcao: "saida" as const,
  transferenciaPropria: false,
});
const entrada = (v: number, propria = false) => ({
  valorCentavos: v,
  direcao: "entrada" as const,
  transferenciaPropria: propria,
});

describe("valorDoAjuste", () => {
  it("pote de gasto: a saída soma e o reembolso abate", () => {
    expect(
      valorDoAjuste([saida(5000), saida(3000), entrada(1000)], "gasto"),
    ).toBe(7000);
  });

  it("pote de gasto: transferência sua que entrou não abate", () => {
    expect(valorDoAjuste([saida(30000), entrada(30000, true)], "gasto")).toBe(
      30000,
    );
  });

  it("pote de renda: a entrada soma e a saída abate", () => {
    expect(valorDoAjuste([entrada(10000), saida(2500)], "renda")).toBe(7500);
  });

  it("pote de renda: a transferência sua conta como o usuário classificou", () => {
    expect(valorDoAjuste([entrada(10000, true)], "renda")).toBe(10000);
  });

  it("reembolso maior que o gasto dá negativo, e o negativo fica", () => {
    expect(valorDoAjuste([saida(1000), entrada(4000)], "gasto")).toBe(-3000);
  });

  it("sem lançamento é zero", () => {
    expect(valorDoAjuste([], "gasto")).toBe(0);
  });
});
