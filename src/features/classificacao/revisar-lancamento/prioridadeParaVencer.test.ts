import { describe, expect, it } from "vitest";
import { casarRegra, type Regra } from "@/features/classificacao/motor/regras";
import { prioridadeParaVencer } from "./prioridadeParaVencer";

const alvo = {
  descricao: "Pix enviado para Fulana de Tal Mercado Central",
  valorCentavos: 30_000,
  direcao: "saida" as const,
  pessoa: "Fulana de Tal",
};

const antiga: Regra = {
  id: "a",
  criterio: { tipo: "descricao_contem", termo: "Fulana de Tal Mercado" },
  categoriaId: "mercado",
  prioridade: 10,
};

const nova: Regra = {
  id: "b",
  criterio: { tipo: "pessoa", nome: "Fulana de Tal" },
  categoriaId: "aluguel",
  prioridade: 10,
};

describe("prioridadeParaVencer", () => {
  it("passa na frente de uma regra de outro critério que ganharia", () => {
    expect(casarRegra([antiga, nova], alvo)?.id).toBe("a");

    const prioridade = prioridadeParaVencer([antiga, nova], "b", alvo);

    expect(prioridade).toBe(9);
    expect(
      casarRegra([antiga, { ...nova, prioridade: prioridade! }], alvo)?.id,
    ).toBe("b");
  });

  it("não mexe quando a nova já vence", () => {
    expect(prioridadeParaVencer([nova], "b", alvo)).toBeNull();
  });
});
