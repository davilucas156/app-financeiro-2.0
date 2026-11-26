import { describe, expect, it } from "vitest";
import { fraseDeQuantosFaltam } from "./fraseDeQuantosFaltam";

describe("fraseDeQuantosFaltam", () => {
  it("um só fica no singular", () => {
    expect(fraseDeQuantosFaltam(1)).toBe("falta 1");
  });

  it("vários ficam no plural", () => {
    expect(fraseDeQuantosFaltam(17)).toBe("faltam 17");
  });
});
