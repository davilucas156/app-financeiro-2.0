import { describe, expect, it } from "vitest";
import {
  fraseDoDesfeito,
  fraseDoFeito,
  lerCarimbo,
  lerPedido,
  lerSelecao,
  MAXIMO_DE_MESES,
  mesesAte,
  podeAplicar,
  fraseDaPrevia,
} from "./ajuste";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

describe("lerSelecao", () => {
  it("aceita categoria e meses, em ordem e sem repetir", () => {
    const r = lerSelecao({
      categoriaId: A,
      meses: ["2026-03", "2026-01", "2026-03"],
    });

    expect(r).toEqual({
      ok: true,
      valor: { categoriaId: A, meses: ["2026-01", "2026-03"] },
    });
  });

  it("recusa o que não é objeto", () => {
    expect(lerSelecao(null).ok).toBe(false);
    expect(lerSelecao("x").ok).toBe(false);
    expect(lerSelecao(undefined).ok).toBe(false);
  });

  it("recusa id que não é uuid", () => {
    expect(lerSelecao({ categoriaId: "1; drop", meses: ["2026-01"] }).ok).toBe(
      false,
    );
  });

  it("recusa zero meses, com a frase de quem esqueceu de marcar", () => {
    const r = lerSelecao({ categoriaId: A, meses: [] });

    expect(r).toEqual({ ok: false, erro: "Marque ao menos um mês." });
  });

  it("recusa mês fora de 01–12 e mês que não é texto", () => {
    expect(lerSelecao({ categoriaId: A, meses: ["2026-13"] }).ok).toBe(false);
    expect(lerSelecao({ categoriaId: A, meses: ["2026-00"] }).ok).toBe(false);
    expect(lerSelecao({ categoriaId: A, meses: [202601] }).ok).toBe(false);
  });

  it("recusa meses que não são lista", () => {
    expect(lerSelecao({ categoriaId: A, meses: "2026-01" }).ok).toBe(false);
  });

  it("recusa mais meses do que o máximo", () => {
    const meses = Array.from({ length: MAXIMO_DE_MESES + 1 }, (_, i) => {
      const ano = 2020 + Math.floor(i / 12);
      return `${ano}-${String((i % 12) + 1).padStart(2, "0")}`;
    });

    expect(lerSelecao({ categoriaId: A, meses }).ok).toBe(false);
  });
});

describe("lerPedido", () => {
  const base = { categoriaId: A, meses: ["2026-01"], esperados: 3 };

  it("aceita mover para outra categoria", () => {
    const r = lerPedido({ ...base, acao: "mover", destinoId: B });

    expect(r).toEqual({
      ok: true,
      valor: { ...base, acao: "mover", destinoId: B },
    });
  });

  it("aceita tirar do cálculo, sem destino", () => {
    expect(lerPedido({ ...base, acao: "tirar" }).ok).toBe(true);
  });

  it("recusa mover para a mesma categoria", () => {
    expect(lerPedido({ ...base, acao: "mover", destinoId: A }).ok).toBe(false);
  });

  it("recusa mover sem destino ou com destino que não é uuid", () => {
    expect(lerPedido({ ...base, acao: "mover" }).ok).toBe(false);
    expect(lerPedido({ ...base, acao: "mover", destinoId: "x" }).ok).toBe(
      false,
    );
  });

  it("recusa ação desconhecida", () => {
    expect(lerPedido({ ...base, acao: "apagar" }).ok).toBe(false);
  });

  it("recusa `esperados` zero, negativo, fracionário ou ausente", () => {
    for (const esperados of [0, -1, 1.5, undefined, "3"]) {
      expect(lerPedido({ ...base, esperados, acao: "tirar" }).ok).toBe(false);
    }
  });
});

describe("mesesAte", () => {
  const meses = ["2026-01", "2026-02", "2026-03", "2026-04"];

  it("marca até o mês, inclusive", () => {
    expect(mesesAte(meses, "2026-03")).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
    ]);
  });

  it("o primeiro mês marca só ele", () => {
    expect(mesesAte(meses, "2026-01")).toEqual(["2026-01"]);
  });

  it("mês que a lista não tem não marca nada", () => {
    expect(mesesAte(meses, "2026-09")).toEqual([]);
  });
});

describe("podeAplicar", () => {
  const pronto = {
    categoriaId: A,
    mesesMarcados: 2,
    acao: "mover" as const,
    destinoId: B,
    quantidade: 4,
  };

  it("liga com tudo escolhido", () => {
    expect(podeAplicar(pronto)).toBe(true);
    expect(podeAplicar({ ...pronto, acao: "tirar", destinoId: null })).toBe(
      true,
    );
  });

  it("desliga sem categoria, sem mês ou sem ação", () => {
    expect(podeAplicar({ ...pronto, categoriaId: null })).toBe(false);
    expect(podeAplicar({ ...pronto, mesesMarcados: 0 })).toBe(false);
    expect(podeAplicar({ ...pronto, acao: null })).toBe(false);
  });

  it("desliga quando os meses marcados não têm lançamento nenhum", () => {
    expect(podeAplicar({ ...pronto, quantidade: 0 })).toBe(false);
  });

  it("mover pede destino, e destino não pode ser a origem", () => {
    expect(podeAplicar({ ...pronto, destinoId: null })).toBe(false);
    expect(podeAplicar({ ...pronto, destinoId: A })).toBe(false);
  });
});

describe("fraseDaPrevia", () => {
  const dados = {
    selecionou: true,
    quantidade: 5,
    valorFormatado: "R$ 120,00",
    mesesAfetados: 2,
    categoriaNome: "Corrida",
    acao: "mover" as const,
    destinoNome: "Lazer",
  };

  it("sem seleção pede para escolher", () => {
    expect(fraseDaPrevia({ ...dados, selecionou: false })).toEqual({
      tipo: "escolha",
    });
  });

  it("sem lançamento diz que não há nenhum", () => {
    expect(fraseDaPrevia({ ...dados, quantidade: 0 })).toEqual({
      tipo: "nenhum",
    });
  });

  it("mover com destino conta e nomeia o destino", () => {
    expect(fraseDaPrevia(dados)).toEqual({
      tipo: "resumo",
      lancamentos: "5 lançamentos",
      valor: "R$ 120,00",
      meses: "2 meses",
      desfecho: "de Corrida serão movidos para Lazer",
    });
  });

  it("tirar do cálculo", () => {
    const r = fraseDaPrevia({ ...dados, acao: "tirar", destinoNome: null });

    expect(r).toMatchObject({
      desfecho: "de Corrida serão tirados do cálculo",
    });
  });

  it("mover sem destino pede o destino, e não inventa um", () => {
    const r = fraseDaPrevia({ ...dados, destinoNome: null });

    expect(r).toMatchObject({
      desfecho: "de Corrida — escolha para onde mover",
    });
  });

  it("sem ação pede a ação", () => {
    const r = fraseDaPrevia({ ...dados, acao: null, destinoNome: null });

    expect(r).toMatchObject({ desfecho: "de Corrida — escolha o que fazer" });
  });

  it("usa o singular com um lançamento em um mês", () => {
    const r = fraseDaPrevia({ ...dados, quantidade: 1, mesesAfetados: 1 });

    expect(r).toMatchObject({ lancamentos: "1 lançamento", meses: "1 mês" });
  });
});

describe("lerCarimbo: qual ajuste o Desfazer quer desfazer (D81)", () => {
  const CARIMBO = "2026-11-30T12:00:00.123Z";

  it("aceita o texto que o servidor emite, com os milissegundos", () => {
    const r = lerCarimbo(CARIMBO);

    expect(r).toEqual({ ok: true, valor: new Date(CARIMBO) });
  });

  it.each([
    undefined,
    null,
    1_764_504_000_000,
    {},
    "",
    "ontem",
    "2026-11-30",
    "2026-11-30T12:00:00Z",
    "2026-13-01T00:00:00.000Z",
    ` ${CARIMBO}`,
  ])("recusa %j", (entrada) => {
    expect(lerCarimbo(entrada).ok).toBe(false);
  });
});

describe("as frases de depois do ajuste levam o ano (T138)", () => {
  it("movidos, com o destino", () => {
    expect(
      fraseDoFeito({
        acao: "mover",
        ano: "2026",
        quantos: 12,
        destinoNome: "Mercado",
      }),
    ).toBe("12 lançamentos de 2026 movidos para Mercado.");
  });

  it("tirados, no singular", () => {
    expect(fraseDoFeito({ acao: "tirar", ano: "2026", quantos: 1 })).toBe(
      "1 lançamento de 2026 tirado do cálculo.",
    );
  });

  it("desfeito diz quantos voltaram", () => {
    expect(fraseDoDesfeito("2026", 3)).toBe(
      "Desfeito. 3 lançamentos de 2026 voltaram ao que eram.",
    );
    expect(fraseDoDesfeito("2026", 1)).toBe(
      "Desfeito. 1 lançamento de 2026 voltou ao que era.",
    );
  });
});
