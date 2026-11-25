import { describe, expect, it } from "vitest";
import { poteAbertoNaChegada } from "./poteAbertoNaChegada";

const potes = [{ slug: "transporte" }, { slug: "custos-fixos" }];

describe("poteAbertoNaChegada", () => {
  it("um slug da conta abre aquele pote", () => {
    expect(poteAbertoNaChegada("custos-fixos", potes)).toBe("custos-fixos");
  });

  it("um slug que a conta não tem não abre nada, e não dá erro", () => {
    expect(poteAbertoNaChegada("inventado", potes)).toBeUndefined();
  });

  it("sem parâmetro, nada abre", () => {
    expect(poteAbertoNaChegada(undefined, potes)).toBeUndefined();
    expect(poteAbertoNaChegada("", potes)).toBeUndefined();
  });

  it("repetido na URL (array) não escolhe nenhum", () => {
    expect(
      poteAbertoNaChegada(["transporte", "custos-fixos"], potes),
    ).toBeUndefined();
  });

  it("a comparação é exata: caixa e espaços diferentes não casam", () => {
    expect(poteAbertoNaChegada("Transporte", potes)).toBeUndefined();
    expect(poteAbertoNaChegada(" transporte", potes)).toBeUndefined();
  });

  it("conta sem potes não abre nada", () => {
    expect(poteAbertoNaChegada("transporte", [])).toBeUndefined();
  });
});
