import { describe, expect, it } from "vitest";
import { erroDoActionState } from "./erroDoActionState";

describe("erroDoActionState", () => {
  it("antes do primeiro envio não há erro", () => {
    expect(erroDoActionState(null)).toBeNull();
  });

  it("sucesso não tem erro", () => {
    expect(erroDoActionState({ ok: true })).toBeNull();
  });

  it("recusa devolve a frase", () => {
    expect(erroDoActionState({ ok: false, erro: "Não deu." })).toBe("Não deu.");
  });
});
