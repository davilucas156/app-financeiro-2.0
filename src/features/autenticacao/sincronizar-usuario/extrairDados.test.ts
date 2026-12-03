import { describe, expect, it } from "vitest";
import { extrairDados } from "./extrairDados";

const emails = [
  { id: "e1", email_address: "outro@exemplo.com" },
  { id: "e2", email_address: "principal@exemplo.com" },
];

describe("extrairDados", () => {
  it("lê o e-mail primário, e não o primeiro da lista", () => {
    const r = extrairDados({
      id: "user_1",
      primary_email_address_id: "e2",
      email_addresses: emails,
      first_name: "Fulana",
      last_name: "de Tal",
    });

    expect(r).toEqual({
      id: "user_1",
      email: "principal@exemplo.com",
      nome: "Fulana de Tal",
    });
  });

  it("⚠ sem primário não há e-mail (T93)", () => {
    const r = extrairDados({ id: "user_1", email_addresses: emails });

    expect(r?.email).toBeNull();
  });

  it("sem id não há o que sincronizar", () => {
    expect(extrairDados({ email_addresses: emails })).toBeNull();
    expect(extrairDados(null)).toBeNull();
  });
});
