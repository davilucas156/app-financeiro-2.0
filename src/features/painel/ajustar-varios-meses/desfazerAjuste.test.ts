import { describe, expect, it } from "vitest";
import { oAjusteAindaVale, type LancamentoAgora } from "./desfazerAjuste";
import type { ItemDoAjuste } from "./itemDoAjuste";

const INSTANTE = new Date("2026-11-30T12:00:00.000Z");
const DEPOIS = new Date("2026-11-30T12:05:00.000Z");
const ANTES = new Date("2026-10-01T09:00:00.000Z");

/** Como o lançamento estava antes do ajuste: na categoria `lazer`. */
const item = (id: string): ItemDoAjuste => ({
  id,
  categoriaId: "lazer",
  classificadoPor: "regra",
  regraId: "r1",
  regraChave: "cinema",
  fonteDaSugestao: null,
  classificadoEm: ANTES.toISOString(),
  status: "importado",
  motivo: null,
});

const ajuste = (acao: "mover" | "tirar") => ({
  acao,
  instante: INSTANTE,
  itens: [item("a"), item("b")],
});

/** Logo depois de "mover": categoria nova, `classificado_em` do ajuste. */
const movido = (
  id: string,
  mudou: Partial<LancamentoAgora> = {},
): LancamentoAgora => ({
  id,
  categoriaId: "mercado",
  classificadoEm: INSTANTE,
  tiradoPorVoceEm: null,
  ...mudou,
});

/** Logo depois de "tirar": a categoria fica, e entra `tirado_por_voce_em`. */
const tirado = (
  id: string,
  mudou: Partial<LancamentoAgora> = {},
): LancamentoAgora => ({
  id,
  categoriaId: "lazer",
  classificadoEm: ANTES,
  tiradoPorVoceEm: INSTANTE,
  ...mudou,
});

describe("oAjusteAindaVale ao mover", () => {
  it("vale quando ninguém mexeu, mesmo com a categoria diferente da de antes", () => {
    expect(oAjusteAindaVale(ajuste("mover"), [movido("a"), movido("b")])).toBe(
      true,
    );
  });

  it("não vale se um lançamento foi reclassificado depois", () => {
    expect(
      oAjusteAindaVale(ajuste("mover"), [
        movido("a"),
        movido("b", { classificadoEm: DEPOIS }),
      ]),
    ).toBe(false);
  });

  it("não vale se a classificação foi zerada (categoria apagada devolvendo)", () => {
    expect(
      oAjusteAindaVale(ajuste("mover"), [
        movido("a", { categoriaId: null, classificadoEm: null }),
      ]),
    ).toBe(false);
  });
});

describe("oAjusteAindaVale ao tirar", () => {
  it("vale quando ninguém mexeu", () => {
    expect(oAjusteAindaVale(ajuste("tirar"), [tirado("a"), tirado("b")])).toBe(
      true,
    );
  });

  it("não vale se um lançamento foi trazido de volta", () => {
    expect(
      oAjusteAindaVale(ajuste("tirar"), [
        tirado("a"),
        tirado("b", { tiradoPorVoceEm: null }),
      ]),
    ).toBe(false);
  });

  it("⚠ não vale se a categoria foi apagada movendo para outra (T137)", () => {
    // `apagarCategoria.mover` leva o excluído junto e mantém o
    // `tirado_por_voce_em`: só a categoria denuncia a escolha nova.
    const depoisDeApagar = { categoriaId: "mercado", classificadoEm: DEPOIS };

    expect(
      oAjusteAindaVale(ajuste("tirar"), [
        tirado("a", depoisDeApagar),
        tirado("b", depoisDeApagar),
      ]),
    ).toBe(false);
  });

  it("⚠ não vale se a categoria foi apagada devolvendo os lançamentos", () => {
    expect(
      oAjusteAindaVale(ajuste("tirar"), [
        tirado("a", { categoriaId: null, classificadoEm: null }),
      ]),
    ).toBe(false);
  });
});

describe("oAjusteAindaVale e a lista de lançamentos", () => {
  it("ignora o que sumiu: confere só os que ainda existem", () => {
    expect(oAjusteAindaVale(ajuste("tirar"), [tirado("b")])).toBe(true);
  });

  it("lista vazia não vale: não há o que desfazer", () => {
    expect(oAjusteAindaVale(ajuste("tirar"), [])).toBe(false);
  });

  it("lançamento que não era do ajuste não vale", () => {
    expect(oAjusteAindaVale(ajuste("tirar"), [tirado("z")])).toBe(false);
  });
});
