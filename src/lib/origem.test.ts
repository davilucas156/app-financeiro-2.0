import { describe, expect, it } from "vitest";
import { rotuloDeOrigem } from "./origem";

describe("rotuloDeOrigem", () => {
  it("chama a conta de conta e o cartão de cartão", () => {
    expect(rotuloDeOrigem("csv_conta")).toBe("conta");
    expect(rotuloDeOrigem("csv_cartao")).toBe("cartão");
  });
});
