import { describe, expect, it } from "vitest";
import type { ItemDoAjuste } from "./itemDoAjuste";
import { lerItensDaSombra, restaurar } from "./restaurarDoAjuste";

const ID = "11111111-1111-4111-8111-111111111111";
const CATEGORIA = "22222222-2222-4222-8222-222222222222";
const REGRA = "33333333-3333-4333-8333-333333333333";
const ANTES = "2026-10-01T09:00:00.000Z";

const item = (mudou: Partial<ItemDoAjuste> = {}): ItemDoAjuste => ({
  id: ID,
  categoriaId: CATEGORIA,
  classificadoPor: "regra",
  regraId: REGRA,
  regraChave: "cinema",
  fonteDaSugestao: null,
  classificadoEm: ANTES,
  status: "importado",
  motivo: null,
  ...mudou,
});

describe("restaurar", () => {
  it("devolve tudo como estava quando categoria e regra ainda existem", () => {
    const r = restaurar(item(), new Set([CATEGORIA]), new Set([REGRA]));

    expect(r).toEqual({
      categoriaId: CATEGORIA,
      classificadoPor: "regra",
      regraId: REGRA,
      regraChave: "cinema",
      fonteDaSugestao: null,
      classificadoEm: new Date(ANTES),
      tiradoPorVoceEm: null,
      status: "importado",
      motivo: null,
    });
  });

  it("categoria apagada: volta pendente e limpo, sem categoria nem procedência", () => {
    const r = restaurar(item(), new Set(), new Set([REGRA]));

    expect(r).toMatchObject({
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      fonteDaSugestao: null,
      classificadoEm: null,
      tiradoPorVoceEm: null,
      status: "revisao_pendente",
    });
    expect(r.motivo).toMatch(/categoria/);
  });

  it("regra apagada: só perde o regraId; a chave congelada e o resto ficam", () => {
    const r = restaurar(item(), new Set([CATEGORIA]), new Set());

    expect(r.regraId).toBeNull();
    expect(r.regraChave).toBe("cinema");
    expect(r.categoriaId).toBe(CATEGORIA);
    expect(r.status).toBe("importado");
  });

  it("lançamento que já estava sem categoria volta sem categoria, sem virar 'apagada'", () => {
    const r = restaurar(
      item({
        categoriaId: null,
        classificadoPor: null,
        regraId: null,
        regraChave: null,
        classificadoEm: null,
        status: "revisao_pendente",
        motivo: "valor alto",
      }),
      new Set(),
      new Set(),
    );

    expect(r.categoriaId).toBeNull();
    expect(r.status).toBe("revisao_pendente");
    expect(r.motivo).toBe("valor alto");
  });

  it("sempre zera tirado_por_voce_em", () => {
    expect(
      restaurar(item(), new Set([CATEGORIA]), new Set([REGRA])).tiradoPorVoceEm,
    ).toBeNull();
  });
});

describe("lerItensDaSombra", () => {
  it("aceita o item que o próprio ajuste grava", () => {
    expect(lerItensDaSombra([item()])).toEqual([item()]);
  });

  it("aceita um item sem categoria nem procedência", () => {
    const solto = item({
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      classificadoEm: null,
    });

    expect(lerItensDaSombra([solto])).toEqual([solto]);
  });

  it("aceita a fonte da sugestão que o motor conhece", () => {
    const sugerido = item({
      classificadoPor: "sugestao",
      regraChave: null,
      fonteDaSugestao: "voce-ja-classificou",
    });

    expect(lerItensDaSombra([sugerido])).toEqual([sugerido]);
  });

  it.each([
    ["não é lista", {}],
    ["lista vazia", []],
    ["item nulo", [null]],
    ["item que não é objeto", ["a"]],
    ["id que não é uuid", [item({ id: "abc" })]],
    ["categoria que não é uuid", [item({ categoriaId: "lazer" })]],
    ["regra que não é uuid", [item({ regraId: "r1" })]],
    [
      "classificadoPor desconhecido",
      [item({ classificadoPor: "robo" as never })],
    ],
    ["status excluído", [item({ status: "excluido" as never })]],
    ["status desconhecido", [item({ status: "x" as never })]],
    ["fonte desconhecida", [item({ fonteDaSugestao: "chute" as never })]],
    ["data impossível", [item({ classificadoEm: "ontem" })]],
    ["motivo que não é texto", [{ ...item(), motivo: 1 }]],
    ["campo faltando", [{ ...item(), status: undefined }]],
  ])("recusa tudo se houver %s", (_nome, entrada) => {
    expect(lerItensDaSombra(entrada)).toBeNull();
  });

  it("um item ruim entre bons recusa o lote inteiro", () => {
    expect(lerItensDaSombra([item(), item({ id: "abc" })])).toBeNull();
  });
});
