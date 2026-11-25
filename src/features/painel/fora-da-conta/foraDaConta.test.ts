import { describe, expect, it } from "vitest";
import {
  foraDaConta,
  tipoDoExcluido,
  type LinhaForaDaConta,
} from "./foraDaConta";

let n = 0;

const linha = (p: Partial<LinhaForaDaConta> = {}): LinhaForaDaConta => {
  const i = ++n;
  return {
    id: `t${i}`,
    data: "2026-08-28",
    descricao: "ALGUMA COISA",
    valorCentavos: 30000,
    direcao: "entrada",
    status: "excluido",
    motivo: null,
    impressao: `imp${i}`,
    parDe: null,
    tiradoPorVoceEm: null,
    ...p,
  };
};

/** Os dois lados de um par, apontando um para o outro. */
function par(p: Partial<LinhaForaDaConta> = {}): LinhaForaDaConta[] {
  const a = linha({
    impressao: "A",
    parDe: "B",
    direcao: "entrada",
    data: "2026-08-28",
    descricao: "Pix recebido",
    motivo: "repasse anulado — o mesmo valor saiu em 2026-08-30",
    ...p,
  });
  const b = linha({
    impressao: "B",
    parDe: "A",
    direcao: "saida",
    data: "2026-08-30",
    descricao: "Pix enviado",
    motivo: "repasse anulado — o mesmo valor entrou em 2026-08-28",
    valorCentavos: a.valorCentavos,
  });
  return [a, b];
}

describe("foraDaConta", () => {
  it("junta os dois lados num par só", () => {
    const r = foraDaConta(par());

    expect(r.pares).toHaveLength(1);
    expect(r.pares[0].lados).toHaveLength(2);
    expect(r.pares[0].valorCentavos).toBe(30000);
  });

  it("os lados saem em ordem de data", () => {
    // A frase que a tela monta é "entrou no dia 28, saiu no dia 30". Fora de
    // ordem ela contaria a história ao contrário.
    const r = foraDaConta(par().reverse());

    expect(r.pares[0].lados.map((l) => l.data)).toEqual([
      "2026-08-28",
      "2026-08-30",
    ]);
  });

  /*
   * ⚠ O número que motivou a tela inteira.
   *
   * Em agosto, R$ 300 de repasse fizeram as entradas do mês parecerem
   * R$ 1.800. Somar este valor de volta tem de dar o que o extrato do banco
   * mostra — o banco não sabe o que é repasse.
   */
  it("diz quanto foi anulado de cada lado", () => {
    const r = foraDaConta(par());

    expect(r.entradaAnuladaCentavos).toBe(30000);
    expect(r.saidaAnuladaCentavos).toBe(30000);
  });

  it("o par que atravessa o mês aparece com um lado só", () => {
    // Só o lado novo recebe `parDe`; o antigo fica intacto no mês anterior.
    const [a] = par();

    const r = foraDaConta([a]);

    expect(r.pares).toHaveLength(1);
    expect(r.pares[0].lados).toHaveLength(1);
    expect(r.pares[0].motivo).toContain("2026-08-30");
    expect(r.entradaAnuladaCentavos).toBe(30000);
    expect(r.saidaAnuladaCentavos).toBe(0);
  });

  it("cada par aparece uma vez, não uma por lado", () => {
    const r = foraDaConta([...par(), ...par()]);
    expect(r.pares).toHaveLength(1);
  });

  it("pagamento de fatura é contado, não listado", () => {
    const r = foraDaConta([
      linha({
        direcao: "saida",
        valorCentavos: 31819,
        motivo: "pagamento da fatura",
      }),
      linha({
        direcao: "saida",
        valorCentavos: 31819,
        motivo: "pagamento da fatura",
      }),
    ]);

    expect(r.pares).toHaveLength(0);
    expect(r.passagens).toEqual({ quantas: 2, totalCentavos: 63638 });
    // Passagem não é anulação: ela nunca foi dinheiro do mês.
    expect(r.saidaAnuladaCentavos).toBe(0);
  });

  it("o que está na conta do mês não aparece aqui", () => {
    const r = foraDaConta([
      linha({ status: "importado" }),
      linha({ status: "revisao_pendente" }),
    ]);

    expect(r.pares).toHaveLength(0);
    expect(r.passagens.quantas).toBe(0);
  });

  it("mês sem nada fora da conta devolve tudo zerado", () => {
    expect(foraDaConta([])).toEqual({
      pares: [],
      passagens: { quantas: 0, totalCentavos: 0 },
      tirados: [],
      entradaAnuladaCentavos: 0,
      saidaAnuladaCentavos: 0,
    });
  });

  /*
   * ⚠ O defeito que a spec 18 achou: quem tirava um lançamento do cálculo pela
   * `/revisao` o via descrito como pagamento de fatura, porque os dois têm
   * `parDe` nulo.
   */
  describe("o que você tirou do cálculo", () => {
    const tirado = (p: Partial<LinhaForaDaConta> = {}) =>
      linha({
        direcao: "saida",
        valorCentavos: 4500,
        tiradoPorVoceEm: new Date("2026-11-22T12:00:00Z"),
        motivo: "você tirou do cálculo",
        ...p,
      });

    it("não é pagamento de fatura, mesmo sem `parDe`", () => {
      const r = foraDaConta([tirado()]);

      expect(r.passagens).toEqual({ quantas: 0, totalCentavos: 0 });
      expect(r.tirados).toHaveLength(1);
    });

    it("é listado lançamento a lançamento, o mais recente primeiro", () => {
      const r = foraDaConta([
        tirado({ id: "a", data: "2026-08-05" }),
        tirado({ id: "b", data: "2026-08-20" }),
      ]);

      expect(r.tirados.map((l) => l.id)).toEqual(["b", "a"]);
    });

    it("convive com a fatura, cada um no seu grupo", () => {
      const r = foraDaConta([
        tirado(),
        linha({ direcao: "saida", valorCentavos: 31819 }),
      ]);

      expect(r.tirados).toHaveLength(1);
      expect(r.passagens).toEqual({ quantas: 1, totalCentavos: 31819 });
    });

    it("não vira par anulado nem mexe no que foi anulado", () => {
      const r = foraDaConta([tirado({ direcao: "entrada" })]);

      expect(r.pares).toHaveLength(0);
      expect(r.entradaAnuladaCentavos).toBe(0);
    });

    it("`tiradoPorVoceEm` nulo continua sendo fatura", () => {
      const r = foraDaConta([linha({ tiradoPorVoceEm: null })]);

      expect(r.passagens.quantas).toBe(1);
      expect(r.tirados).toHaveLength(0);
    });

    it("na mesma data, o `id` desempata, venha na ordem que vier", () => {
      const a = tirado({ id: "a", data: "2026-08-05" });
      const b = tirado({ id: "b", data: "2026-08-05" });

      expect(foraDaConta([a, b]).tirados.map((l) => l.id)).toEqual(["a", "b"]);
      expect(foraDaConta([b, a]).tirados.map((l) => l.id)).toEqual(["a", "b"]);
    });

    it("valor zero é listado como qualquer outro", () => {
      const r = foraDaConta([tirado({ valorCentavos: 0 })]);

      expect(r.tirados.map((l) => l.valorCentavos)).toEqual([0]);
    });

    it("com `parDe` preenchido continua sendo seu, e não vira par", () => {
      const r = foraDaConta([tirado({ parDe: "B" })]);

      expect(r.tirados).toHaveLength(1);
      expect(r.pares).toHaveLength(0);
    });
  });

  describe("tipoDoExcluido", () => {
    it("separa os três", () => {
      const tipo = (parDe: string | null, tiradoPorVoceEm: Date | null) =>
        tipoDoExcluido({ parDe, tiradoPorVoceEm });

      expect(tipo(null, null)).toBe("fatura");
      expect(tipo("B", null)).toBe("repasse");
      expect(tipo(null, new Date())).toBe("voce");
      // `voce` vem primeiro: a coluna é a resposta explícita.
      expect(tipo("B", new Date())).toBe("voce");
    });
  });

  it("a chave do par é estável, e é a do lado mais antigo", () => {
    // A tela usa ela como `key` e como alvo do "trazer de volta". Um índice
    // mudaria quando outro par fosse desfeito, e o botão apontaria para o par
    // errado.
    const r = foraDaConta(par());
    const invertido = foraDaConta(par().reverse());

    expect(r.pares[0].chave).toBe("A");
    expect(invertido.pares[0].chave).toBe("A");
  });

  it("com a mesma data, a ordem de entrada não muda a chave nem os lados", () => {
    // Sem desempate, quem era "o mais antigo" dependia da ordem em que o banco
    // devolveu as linhas. O `id` decide quando a data empata.
    const entrou = linha({
      id: "t-entrou",
      impressao: "E",
      parDe: "S",
      direcao: "entrada",
      data: "2026-08-28",
    });
    const saiu = linha({
      id: "t-saiu",
      impressao: "S",
      parDe: "E",
      direcao: "saida",
      data: "2026-08-28",
      valorCentavos: entrou.valorCentavos,
    });

    const direto = foraDaConta([entrou, saiu]);
    const invertido = foraDaConta([saiu, entrou]);

    expect(direto.pares[0].chave).toBe("E");
    expect(invertido.pares[0].chave).toBe("E");
    expect(invertido.pares[0].lados.map((l) => l.id)).toEqual(
      direto.pares[0].lados.map((l) => l.id),
    );
  });

  it("dois pares de valores diferentes não se misturam", () => {
    const grande = par({ valorCentavos: 90000 });
    grande[0].impressao = "C";
    grande[0].parDe = "D";
    grande[1].impressao = "D";
    grande[1].parDe = "C";

    const r = foraDaConta([...par(), ...grande]);

    expect(r.pares).toHaveLength(2);
    expect(r.pares.map((p) => p.valorCentavos).sort()).toEqual([30000, 90000]);
  });
});
