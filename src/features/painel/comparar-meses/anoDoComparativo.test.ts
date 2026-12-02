import { describe, expect, it } from "vitest";
import {
  anoAnteriorDe,
  anoEscolhido,
  anosDoHistorico,
  leituraDaMedia,
  mesesDoAno,
} from "./anoDoComparativo";
import { compararMeses, type MesComCobertura } from "./comparativo";

function mes(m: string, coberturaSaiuPct: number | null = 90): MesComCobertura {
  return { mes: m, coberturaSaiuPct };
}

describe("anosDoHistorico", () => {
  it("devolve vazio quando a conta não tem mês nenhum", () => {
    expect(anosDoHistorico([])).toEqual([]);
  });

  it("não repete o ano que aparece em vários meses", () => {
    const meses = [mes("2026-01"), mes("2026-02"), mes("2026-03")];

    expect(anosDoHistorico(meses)).toEqual(["2026"]);
  });

  it("devolve os dois anos, do mais antigo ao mais novo, na virada", () => {
    const meses = [mes("2025-12"), mes("2026-01")];

    expect(anosDoHistorico(meses)).toEqual(["2025", "2026"]);
  });

  /*
   * ⚠ Ordena o resultado, e não confia na ordem da entrada. O
   * `historicoDosMeses` entrega ordenado hoje; um `group by` que mude de plano
   * amanhã não pode virar um seletor com 2026 antes de 2025.
   */
  it("ordena mesmo recebendo os meses fora de ordem", () => {
    const meses = [mes("2026-03"), mes("2024-07"), mes("2025-11")];

    expect(anosDoHistorico(meses)).toEqual(["2024", "2025", "2026"]);
  });
});

describe("anoEscolhido", () => {
  const meses = [mes("2025-12"), mes("2026-01"), mes("2026-02")];

  it("sem pedido, abre no ano do mês de referência", () => {
    expect(anoEscolhido(meses, "2026-02", undefined)).toBe("2026");
    expect(anoEscolhido(meses, "2025-12", undefined)).toBe("2025");
  });

  it("aceita o pedido quando a conta tem mês naquele ano", () => {
    expect(anoEscolhido(meses, "2026-02", "2025")).toBe("2025");
  });

  it("recusa ano que a conta não tem, e cai no do mês de referência", () => {
    expect(anoEscolhido(meses, "2026-02", "2019")).toBe("2026");
  });

  it("trata `null` como ausência de pedido", () => {
    expect(anoEscolhido(meses, "2026-02", null)).toBe("2026");
  });

  /*
   * ⚠ **O valor vem da URL, e a URL aceita qualquer coisa.** Sem esta recusa, o
   * ano chegaria ao `mesesDoAno` e devolveria uma tela vazia — indistinguível
   * de um mês que não foi importado.
   */
  it("recusa lixo sem virar consulta", () => {
    expect(anoEscolhido(meses, "2026-02", "<script>")).toBe("2026");
    expect(anoEscolhido(meses, "2026-02", "")).toBe("2026");
    expect(anoEscolhido(meses, "2026-02", "2026-01")).toBe("2026");
  });

  it("sem histórico, ainda devolve o ano do mês de referência", () => {
    expect(anoEscolhido([], "2026-02", "2026")).toBe("2026");
  });
});

describe("anoAnteriorDe", () => {
  it("com um ano só na lista, o próprio ano não tem anterior", () => {
    expect(anoAnteriorDe(["2026"], "2026")).toBeUndefined();
  });

  it("com um ano só na lista, um ano posterior tem esse como anterior", () => {
    expect(anoAnteriorDe(["2025"], "2026")).toBe("2025");
  });

  it("pega o anterior mais próximo, e não o primeiro da lista", () => {
    expect(anoAnteriorDe(["2023", "2024", "2025", "2026"], "2026")).toBe(
      "2025",
    );
    expect(anoAnteriorDe(["2023", "2024", "2025", "2026"], "2025")).toBe(
      "2024",
    );
  });

  it("devolve undefined quando `ano` é menor que todos", () => {
    expect(anoAnteriorDe(["2024", "2025"], "2024")).toBeUndefined();
    expect(anoAnteriorDe(["2024", "2025"], "2019")).toBeUndefined();
  });

  it("aceita `ano` fora da lista, e acha o maior menor que ele", () => {
    expect(anoAnteriorDe(["2023", "2026"], "2025")).toBe("2023");
    expect(anoAnteriorDe(["2023", "2026"], "2030")).toBe("2026");
  });

  it("devolve undefined para lista vazia", () => {
    expect(anoAnteriorDe([], "2026")).toBeUndefined();
  });
});

describe("mesesDoAno", () => {
  const meses = [
    mes("2025-11"),
    mes("2025-12"),
    mes("2026-01"),
    mes("2026-02"),
  ];

  it("fica só com os meses do ano pedido", () => {
    expect(mesesDoAno(meses, "2026").map((m) => m.mes)).toEqual([
      "2026-01",
      "2026-02",
    ]);
  });

  it("devolve vazio para um ano sem mês", () => {
    expect(mesesDoAno(meses, "2019")).toEqual([]);
  });

  /*
   * O recorte preserva o objeto inteiro: quem chama passa `MesNoHistorico`, com
   * o gasto por pote, e precisa recebê-lo de volta com os potes dentro.
   */
  it("preserva os campos além do mês", () => {
    const comPotes = [
      {
        mes: "2026-01",
        coberturaSaiuPct: 80,
        potes: [{ poteId: "a", totalCentavos: 100 }],
      },
      {
        mes: "2025-01",
        coberturaSaiuPct: 80,
        potes: [{ poteId: "a", totalCentavos: 900 }],
      },
    ];

    expect(mesesDoAno(comPotes, "2026")).toEqual([comPotes[0]]);
  });
});

describe("leituraDaMedia: o que a tela afirma quando o ano é curto (T136)", () => {
  const mes = (m: string, coberturaSaiuPct = 100) => ({
    mes: m,
    coberturaSaiuPct,
    potes: [],
  });

  /** O caminho da página: recorta pelo ano, compara, e lê o resultado. */
  const ler = (historico: ReturnType<typeof mes>[], ano: string) => {
    const mesMaisRecente = historico.at(-1)!.mes;
    const { media, referenciaNoRecorte } = compararMeses(
      mesesDoAno(historico, ano),
      mesMaisRecente,
    );

    return leituraDaMedia(
      media,
      anosDoHistorico(historico),
      ano,
      referenciaNoRecorte,
    );
  };

  it("⚠ num ano que já passou, não cita o mês de referência: só a média do próprio ano (D126)", () => {
    const historico = [mes("2025-01"), mes("2025-02"), mes("2026-06")];

    expect(ler(historico, "2025")).toEqual({
      tipo: "ano-passado",
      ano: "2025",
      mesesNaMedia: 2,
    });
  });

  it("com um mês só na conta, é o primeiro mês da conta", () => {
    expect(ler([mes("2026-12")], "2026")).toEqual({
      tipo: "primeiro-mes-da-conta",
    });
  });

  it("⚠ no primeiro mês de um ano novo, NÃO é o primeiro mês da conta", () => {
    const historico = [mes("2026-11"), mes("2026-12"), mes("2027-01")];

    expect(ler(historico, "2027")).toEqual({
      tipo: "primeiro-mes-do-ano",
      anoAnterior: "2026",
    });
  });

  it("aponta o ano anterior que a conta tem, mesmo com um buraco", () => {
    expect(ler([mes("2024-05"), mes("2027-01")], "2027")).toEqual({
      tipo: "primeiro-mes-do-ano",
      anoAnterior: "2024",
    });
  });

  it("⚠ mês mal classificado é falta de classificação, mesmo com ano anterior", () => {
    const historico = [mes("2026-12"), mes("2027-01", 10), mes("2027-02")];

    expect(ler(historico, "2027")).toEqual({
      tipo: "falta-classificar",
      descartados: 1,
    });
  });

  it("com média, entrega a frase pronta", () => {
    const historico = [mes("2026-12"), mes("2027-01"), mes("2027-02")];

    expect(ler(historico, "2027")).toEqual({
      tipo: "com-media",
      frase: "comparado com janeiro",
    });
  });
});
