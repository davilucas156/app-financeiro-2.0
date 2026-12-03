import { describe, expect, it } from "vitest";
import {
  aindaComoADecisaoDeixou,
  podeVoltar,
  avisoDoVoltar,
  restaurar,
  rumoDoDesfazer,
  type PodeVoltar,
  type Sombra,
} from "./desfazer";

const DECISAO = new Date("2026-11-24T12:00:00.123Z");
const DEPOIS = new Date("2026-11-24T12:05:00.000Z");

describe("o Voltar só vale enquanto a decisão é a última palavra", () => {
  const decidiu = { decididoEm: DECISAO, statusDepois: "importado" as const };
  const tirou = { decididoEm: DECISAO, statusDepois: "excluido" as const };

  const classificado = {
    classificadoEm: new Date(DECISAO.getTime()),
    status: "importado" as const,
    tiradoPorVoceEm: null,
  };
  const fora = {
    classificadoEm: DECISAO,
    status: "excluido" as const,
    tiradoPorVoceEm: DECISAO,
  };

  it("vale quando nada mudou, com categoria ou fora do cálculo", () => {
    expect(aindaComoADecisaoDeixou(classificado, decidiu)).toBe(true);
    expect(aindaComoADecisaoDeixou(fora, tirou)).toBe(true);
  });

  it.each([
    ["movido pelo ajuste em lote", { classificadoEm: DEPOIS }],
    ["categoria apagada, que zera o instante", { classificadoEm: null }],
    // Não mexe em `classificado_em`: só o status e a outra coluna denunciam.
    [
      "tirado do cálculo em lote",
      { status: "excluido" as const, tiradoPorVoceEm: DEPOIS },
    ],
  ])("não vale: %s", (_caso, mudanca) => {
    expect(
      aindaComoADecisaoDeixou({ ...classificado, ...mudanca }, decidiu),
    ).toBe(false);
  });

  // Também não mexe em `classificado_em`.
  it("não vale: trazido de volta depois do Fora do cálculo", () => {
    expect(
      aindaComoADecisaoDeixou(
        { ...fora, status: "importado", tiradoPorVoceEm: null },
        tirou,
      ),
    ).toBe(false);
  });

  it("não vale: trazido de volta e tirado de novo", () => {
    expect(
      aindaComoADecisaoDeixou({ ...fora, tiradoPorVoceEm: DEPOIS }, tirou),
    ).toBe(false);
  });

  it("sombra anterior às colunas segue valendo", () => {
    expect(
      aindaComoADecisaoDeixou(
        { ...classificado, classificadoEm: DEPOIS },
        { decididoEm: null, statusDepois: null },
      ),
    ).toBe(true);
  });
});

describe("o que o Voltar grava", () => {
  const base: Sombra = {
    userId: "u1",
    transactionId: "t1",
    categoriaId: "c1",
    classificadoPor: "regra",
    regraId: "r1",
    regraChave: "descricao_contem:PADARIA",
    fonteDaSugestao: null,
    classificadoEm: DECISAO,
    status: "revisao_pendente",
    motivo: "valor alto: confira",
    decididoEm: DECISAO,
    statusDepois: "importado",
    regraCriada: false,
    irmaos: 0,
    criadoEm: DECISAO,
  };

  it("com categoria, devolve exatamente o que havia", () => {
    expect(restaurar(base)).toEqual({
      categoriaId: "c1",
      classificadoPor: "regra",
      regraId: "r1",
      regraChave: "descricao_contem:PADARIA",
      fonteDaSugestao: null,
      classificadoEm: DECISAO,
      status: "revisao_pendente",
      motivo: "valor alto: confira",
      tiradoPorVoceEm: null,
    });
  });

  it("quem nunca teve categoria volta com o status e o motivo que tinha", () => {
    const nunca: Sombra = {
      ...base,
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      classificadoEm: null,
      status: "importado",
      motivo: null,
    };

    expect(restaurar(nunca)).toMatchObject({
      categoriaId: null,
      status: "importado",
      motivo: null,
      tiradoPorVoceEm: null,
    });
  });

  it("categoria apagada no meio vira pendente limpo, e diz por quê", () => {
    // O `set null` zera só a categoria; a procedência fica para trás.
    const volta = restaurar({
      ...base,
      categoriaId: null,
      status: "importado",
    });

    expect(volta).toEqual({
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      fonteDaSugestao: null,
      classificadoEm: null,
      status: "revisao_pendente",
      motivo: expect.stringContaining("foi apagada"),
      tiradoPorVoceEm: null,
    });
  });
});

describe("o que o botão recebe (T111)", () => {
  const decidido = new Date("2026-06-10T12:00:00Z");
  const linha = {
    transactionId: "t1",
    descricao: "PADARIA",
    regraCriada: false,
    irmaos: 0,
    decididoEm: decidido,
    statusDepois: "importado" as const,
    classificadoEm: decidido,
    status: "importado" as const,
    tiradoPorVoceEm: null,
  };

  it("lançamento como a decisão deixou: acende, sem as colunas internas", () => {
    expect(podeVoltar(linha)).toEqual({
      transactionId: "t1",
      descricao: "PADARIA",
      regraCriada: false,
      irmaos: 0,
    });
  });

  it("mexido depois, ou sem sombra: apagado", () => {
    expect(podeVoltar({ ...linha, status: "excluido" })).toBeNull();
    expect(podeVoltar(undefined)).toBeNull();
  });

  it("sombra com uma coluna e sem a outra é recusada", () => {
    expect(podeVoltar({ ...linha, statusDepois: null })).toBeNull();
  });
});

const sombra = (extra: Partial<PodeVoltar> = {}): PodeVoltar => ({
  transactionId: "t1",
  descricao: "PADARIA CEU AZUL BETIM BRA",
  regraCriada: false,
  irmaos: 0,
  ...extra,
});

describe("o aviso do Voltar (D6)", () => {
  it("não diz nada quando não há o que voltar", () => {
    expect(avisoDoVoltar(null)).toBeNull();
  });

  it("não diz nada quando a decisão anterior não criou regra", () => {
    // Decisão sem regra desfaz inteira, sem sobra. Um aviso aqui não
    // explicaria nada — só gastaria a atenção que o aviso de verdade precisa.
    expect(avisoDoVoltar(sombra())).toBeNull();
  });

  it("avisa que a regra fica, mesmo quando ela não pegou mais ninguém", () => {
    const aviso = avisoDoVoltar(sombra({ regraCriada: true }));

    expect(aviso).toContain("continua valendo");
    // Sem irmãos, não inventa número nenhum.
    expect(aviso).not.toMatch(/\d/);
  });

  it("diz quantos irmãos seguem classificados", () => {
    expect(avisoDoVoltar(sombra({ regraCriada: true, irmaos: 4 }))).toContain(
      "os outros 4 que ela pegou seguem classificados",
    );
  });

  it("fala no singular quando é um só", () => {
    const aviso = avisoDoVoltar(sombra({ regraCriada: true, irmaos: 1 }));

    expect(aviso).toContain("o outro que ela pegou segue classificado.");
    expect(aviso).not.toContain("os outros 1");
  });
});

describe("rumoDoDesfazer: o que o Voltar faz com o lançamento travado (T104)", () => {
  const sombra = { decididoEm: DECISAO, statusDepois: "importado" as const };
  const igual = {
    classificadoEm: DECISAO,
    status: "importado" as const,
    tiradoPorVoceEm: null,
  };

  it("restaura quando a decisão ainda é a última palavra", () => {
    expect(rumoDoDesfazer(igual, sombra)).toBe("restaurar");
  });

  it("lançamento que sumiu não tem o que desfazer", () => {
    expect(rumoDoDesfazer(undefined, sombra)).toBe("nada-para-desfazer");
  });

  it("lançamento mexido depois recusa, sem restaurar", () => {
    expect(rumoDoDesfazer({ ...igual, classificadoEm: DEPOIS }, sombra)).toBe(
      "mudou-depois",
    );
  });

  it("sombra antiga, sem as duas colunas, segue como sempre foi", () => {
    expect(
      rumoDoDesfazer(
        { ...igual, classificadoEm: DEPOIS },
        { decididoEm: null, statusDepois: null },
      ),
    ).toBe("restaurar");
  });
});
