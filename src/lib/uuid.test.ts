import { describe, expect, it } from "vitest";
import { ehUuid } from "./uuid";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("ehUuid", () => {
  it("aceita o formato canônico, em minúsculas ou maiúsculas", () => {
    expect(ehUuid(UUID)).toBe(true);
    expect(ehUuid(UUID.toUpperCase())).toBe(true);
  });

  it.each([
    ["null", null],
    ["número", 42],
    ["objeto", {}],
    ["array com um uuid", [UUID]],
    ["texto vazio", ""],
    ["espaço no fim", `${UUID} `],
    ["quebra de linha no fim", `${UUID}\n`],
    ["sem hífens", UUID.replaceAll("-", "")],
    ["entre chaves", `{${UUID}}`],
    ["um caractere a menos", UUID.slice(1)],
    ["letra fora do hexadecimal", `g${UUID.slice(1)}`],
  ])("recusa %s", (_caso, valor) => {
    expect(ehUuid(valor)).toBe(false);
  });
});
