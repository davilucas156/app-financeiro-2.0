import { describe, expect, it } from "vitest";
import {
  hrefDoComparativo,
  hrefDoMes,
  hrefDoMesNoPote,
  idDoCartaoDoPote,
} from "./hrefs";

describe("idDoCartaoDoPote", () => {
  it("é o slug com prefixo, o mesmo que o link usa como âncora", () => {
    expect(idDoCartaoDoPote("transporte")).toBe("pote-transporte");
  });
});

describe("hrefs das abas", () => {
  it("mês e ano com caractere especial não criam parâmetro nem âncora", () => {
    expect(hrefDoMes("2026-08&x=1")).toBe("/dashboard?mes=2026-08%26x%3D1");
    expect(hrefDoMesNoPote("2026#08", "a/b?c")).toBe(
      "/dashboard?mes=2026%2308&pote=a%2Fb%3Fc#pote-a%2Fb%3Fc",
    );
    expect(hrefDoComparativo("20 26")).toBe("/comparativo?ano=20%2026");
  });

  it("o mês leva ao painel dele", () => {
    expect(hrefDoMes("2026-08")).toBe("/dashboard?mes=2026-08");
  });

  it("o mês num pote leva ao painel, com o pote pedido e a âncora dele", () => {
    expect(hrefDoMesNoPote("2026-08", "transporte")).toBe(
      "/dashboard?mes=2026-08&pote=transporte#pote-transporte",
    );
  });

  it("cada pote leva ao seu: o slug não é fixo", () => {
    expect(hrefDoMesNoPote("2026-03", "custos-fixos")).toBe(
      "/dashboard?mes=2026-03&pote=custos-fixos#pote-custos-fixos",
    );
  });

  it("slug com caractere especial é escapado no parâmetro", () => {
    expect(hrefDoMesNoPote("2026-08", "a&b c")).toBe(
      "/dashboard?mes=2026-08&pote=a%26b%20c#pote-a%26b%20c",
    );
  });

  it("o ano leva ao comparativo, com texto ou número", () => {
    expect(hrefDoComparativo("2026")).toBe("/comparativo?ano=2026");
    expect(hrefDoComparativo(2026)).toBe("/comparativo?ano=2026");
  });
});
