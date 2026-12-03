import { describe, expect, it } from "vitest";
import { emBlocos } from "./emBlocos";

describe("emBlocos", () => {
  it("divide mantendo a ordem, e o último leva o resto", () => {
    expect(emBlocos([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("lista vazia não vira um bloco vazio", () => {
    expect(emBlocos([], 10)).toEqual([]);
  });
});
