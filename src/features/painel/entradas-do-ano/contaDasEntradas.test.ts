import { describe, expect, it } from "vitest";
import { POTES_PADRAO } from "@/features/onboarding/potes-padrao";
import {
  entradasDoAno,
  SLUG_DO_REPASSE_RECEBIDO,
  type EntradaDoMesNoBanco,
} from "./contaDasEntradas";

function noBanco(
  mes: string,
  rendaCentavos: number,
  semCategoriaCentavos = 0,
): EntradaDoMesNoBanco {
  return { mes, rendaCentavos, semCategoriaCentavos };
}

describe("entradasDoAno", () => {
  it("ordena os meses e acumula do mais antigo ao mais novo", () => {
    const r = entradasDoAno(
      ["2026-03", "2026-01", "2026-02"],
      [
        noBanco("2026-02", 200),
        noBanco("2026-03", 300),
        noBanco("2026-01", 100),
      ],
      "2026-03",
    );

    expect(
      r.meses.map((m) => [m.mes, m.rendaCentavos, m.acumuladoCentavos]),
    ).toEqual([
      ["2026-01", 100, 100],
      ["2026-02", 200, 300],
      ["2026-03", 300, 600],
    ]);
    expect(r.totalCentavos).toBe(600);
  });

  it("recomeça o acumulado a cada ano: o que é de fora da lista não entra", () => {
    const r = entradasDoAno(
      ["2026-01"],
      [noBanco("2025-12", 900, 50), noBanco("2026-01", 100)],
      "2026-01",
    );

    expect(r.totalCentavos).toBe(100);
    expect(r.meses).toHaveLength(1);
    expect(r.temEntradaSemCategoria).toBe(false);
  });

  it("mostra o mês sem linha no banco zerado, mantendo o acumulado", () => {
    const r = entradasDoAno(
      ["2026-01", "2026-02"],
      [noBanco("2026-01", 100)],
      "2026-02",
    );

    expect(r.meses[1]).toEqual({
      mes: "2026-02",
      rendaCentavos: 0,
      semCategoriaCentavos: 0,
      acumuladoCentavos: 100,
    });
  });

  it("deixa o mês negativo abater o acumulado", () => {
    const r = entradasDoAno(
      ["2026-01", "2026-02"],
      [noBanco("2026-01", 500), noBanco("2026-02", -200)],
      "2026-02",
    );

    expect(r.meses[1].rendaCentavos).toBe(-200);
    expect(r.totalCentavos).toBe(300);
  });

  it("corta no mês mais recente que a tela mostra", () => {
    const r = entradasDoAno(
      ["2026-01", "2026-02", "2026-03"],
      [noBanco("2026-01", 100), noBanco("2026-03", 700, 10)],
      "2026-02",
    );

    expect(r.meses.map((m) => m.mes)).toEqual(["2026-01", "2026-02"]);
    expect(r.totalCentavos).toBe(100);
    expect(r.temEntradaSemCategoria).toBe(false);
  });

  it("avisa quando algum mês mostrado tem entrada sem categoria", () => {
    const r = entradasDoAno(
      ["2026-01", "2026-02"],
      [noBanco("2026-01", 100), noBanco("2026-02", 0, 4500)],
      "2026-02",
    );

    expect(r.temEntradaSemCategoria).toBe(true);
    expect(r.meses[1].semCategoriaCentavos).toBe(4500);
    // O aviso não muda a conta: o sem categoria fica fora do total.
    expect(r.totalCentavos).toBe(100);
  });

  it("devolve vazio quando o ano não tem mês", () => {
    expect(entradasDoAno([], [], "2026-01")).toEqual({
      totalCentavos: 0,
      meses: [],
      temEntradaSemCategoria: false,
    });
  });
});

describe("SLUG_DO_REPASSE_RECEBIDO", () => {
  it("é o slug de uma categoria do pote de renda do padrão", () => {
    const slugsDaRenda = POTES_PADRAO.filter((p) => p.tipo === "renda").flatMap(
      (p) => p.categorias.map((c) => c.slug),
    );

    expect(slugsDaRenda).toContain(SLUG_DO_REPASSE_RECEBIDO);
  });
});
