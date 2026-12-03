import { describe, expect, it } from "vitest";
import { POTES_PADRAO } from "@/features/onboarding/potes-padrao";
import { CHAVES_DE_REPASSE, categoriaDeRepasse } from "./repasse";

describe("categoriaDeRepasse (D132)", () => {
  it("reconhece as duas categorias padrão de repasse", () => {
    expect(categoriaDeRepasse("renda", "repasse-recebido")).toBe(true);
    expect(categoriaDeRepasse("outros-repasses", "repasses")).toBe(true);
  });

  it("não confunde com as vizinhas", () => {
    expect(categoriaDeRepasse("renda", "salario")).toBe(false);
    expect(categoriaDeRepasse("renda", "renda-extra")).toBe(false);
    expect(categoriaDeRepasse("outros-repasses", "avulsos")).toBe(false);
    expect(categoriaDeRepasse("outros-repasses", "multas")).toBe(false);
  });

  it("o pote importa: o mesmo slug em outro pote não é repasse", () => {
    expect(categoriaDeRepasse("lazer", "repasses")).toBe(false);
    expect(categoriaDeRepasse("outros-repasses", "repasse-recebido")).toBe(
      false,
    );
  });

  it("as chaves ainda existem no POTES_PADRAO", () => {
    // Renomear o slug lá, sem mexer aqui, desligaria a regra em silêncio.
    const existentes = POTES_PADRAO.flatMap((p) =>
      p.categorias.map((c) => `${p.slug}/${c.slug}`),
    );

    for (const chave of CHAVES_DE_REPASSE) {
      expect(existentes).toContain(chave);
    }
  });
});
