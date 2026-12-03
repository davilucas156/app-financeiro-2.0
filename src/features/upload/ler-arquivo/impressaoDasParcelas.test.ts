import { pathToFileURL } from "node:url";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { impressaoDigital } from "./preparar";
import type { Lancamento } from "./lancamentos";
import type { Origem } from "./formatos";

/**
 * O script de migração (`scripts/impressaoDasParcelas.mjs`) repete a chave de
 * `impressaoDigital`. Se as duas se afastarem, a migração grava uma impressão
 * e o reenvio de um arquivo grava outra: as parcelas duplicam, sem sintoma.
 * Este arquivo é a trava.
 */

type LinhaDoScript = {
  origem: Origem;
  data: string;
  direcao: "entrada" | "saida";
  valorCentavos: number;
  descricao: string;
  parcela: string | null;
};

type LinhaDoBanco = LinhaDoScript & {
  id: string;
  userId: string;
  importId: string;
  impressao: string;
};

type Troca = {
  id: string;
  de: string;
  para: string;
  ocorrenciaAntiga: number;
  ocorrenciaNova: number;
  incerta: boolean;
};

type Plano = {
  trocas: Troca[];
  jaMigradas: string[];
  semMatch: string[];
  colisoes: string[][];
};

type Script = {
  impressaoAntiga: (l: LinhaDoScript, n: number) => string;
  impressaoNova: (l: LinhaDoScript, n: number) => string;
  planejarMigracao: (linhas: LinhaDoBanco[]) => Plano;
};

async function carregar(): Promise<Script> {
  const caminho = path.resolve(
    import.meta.dirname,
    "../../../../scripts/impressaoDasParcelas.mjs",
  );
  return (await import(pathToFileURL(caminho).href)) as Script;
}

const base: LinhaDoScript = {
  origem: "csv_cartao",
  data: "2026-03-19",
  direcao: "saida",
  valorCentavos: 1990,
  descricao: "Vindi   Investidor10   Rio de Janeir BRA",
  parcela: "7/12",
};

const comoLancamento = (l: LinhaDoScript): Lancamento => ({
  ...l,
  categoriaDoBanco: null,
  linha: 1,
});

describe("a chave do script de migração", () => {
  it("é a mesma de `impressaoDigital`, com e sem parcela e com acento", async () => {
    const { impressaoNova } = await carregar();

    const casos: LinhaDoScript[] = [
      base,
      { ...base, parcela: null },
      { ...base, parcela: "10/12", descricao: "Padaria Açaí  Ltda" },
      { ...base, origem: "csv_conta", parcela: null, direcao: "entrada" },
    ];

    for (const caso of casos) {
      for (const n of [1, 2, 3]) {
        expect(impressaoNova(caso, n)).toBe(
          impressaoDigital(caso.origem, comoLancamento(caso), n),
        );
      }
    }
  });

  it("sem parcela, a chave nova é a antiga", async () => {
    const { impressaoAntiga, impressaoNova } = await carregar();
    const semParcela = { ...base, parcela: null };

    expect(impressaoNova(semParcela, 1)).toBe(impressaoAntiga(semParcela, 1));
  });

  it("com parcela, a chave nova é diferente da antiga", async () => {
    const { impressaoAntiga, impressaoNova } = await carregar();

    expect(impressaoNova(base, 1)).not.toBe(impressaoAntiga(base, 1));
  });
});

describe("planejarMigracao", () => {
  const doBanco = async (
    parcial: Partial<LinhaDoBanco> & { n?: number },
  ): Promise<LinhaDoBanco> => {
    const { impressaoAntiga } = await carregar();
    const { n = 1, ...resto } = parcial;
    const linha = { ...base, ...resto };

    return {
      id: "id-1",
      userId: "u1",
      importId: "i1",
      impressao: impressaoAntiga(linha, n),
      ...linha,
    };
  };

  it("troca a impressão antiga pela nova, com a ocorrência 1", async () => {
    const { planejarMigracao, impressaoNova } = await carregar();
    const linha = await doBanco({});

    const plano = planejarMigracao([linha]);

    expect(plano.trocas).toHaveLength(1);
    expect(plano.trocas[0]).toMatchObject({
      id: "id-1",
      de: linha.impressao,
      para: impressaoNova(base, 1),
      ocorrenciaAntiga: 1,
      ocorrenciaNova: 1,
      incerta: false,
    });
  });

  it("é inofensivo rodar duas vezes", async () => {
    const { planejarMigracao, impressaoNova } = await carregar();
    const jaNova = {
      ...(await doBanco({})),
      impressao: impressaoNova(base, 1),
    };

    const plano = planejarMigracao([jaNova]);

    expect(plano.trocas).toHaveLength(0);
    expect(plano.jaMigradas).toEqual(["id-1"]);
  });

  it("não toca em quem não bate com nenhuma das duas chaves", async () => {
    const { planejarMigracao } = await carregar();
    const estranha = { ...(await doBanco({})), impressao: "0".repeat(64) };

    const plano = planejarMigracao([estranha]);

    expect(plano.trocas).toHaveLength(0);
    expect(plano.semMatch).toEqual(["id-1"]);
  });

  it("acha a ocorrência antiga quando a linha era a segunda idêntica", async () => {
    const { planejarMigracao } = await carregar();
    const segunda = await doBanco({ n: 2 });

    const [troca] = planejarMigracao([segunda]).trocas;

    expect(troca.ocorrenciaAntiga).toBe(2);
    // Ninguém de mesma parcela veio antes dela entre os sobreviventes.
    expect(troca.ocorrenciaNova).toBe(1);
    expect(troca.incerta).toBe(true);
  });

  it("renumera as ocorrências só entre as de mesma parcela", async () => {
    const { planejarMigracao } = await carregar();
    const a = await doBanco({ id: "a", parcela: "1/12", n: 1 });
    const b = await doBanco({ id: "b", parcela: "2/12", n: 2 });
    const c = await doBanco({ id: "c", parcela: "2/12", n: 3 });

    const trocas = planejarMigracao([a, b, c]).trocas;
    const por = (id: string) => trocas.find((t) => t.id === id)!;

    expect(por("a").ocorrenciaNova).toBe(1);
    expect(por("b").ocorrenciaNova).toBe(1);
    expect(por("c").ocorrenciaNova).toBe(2);
  });

  it("aponta duas linhas que ganhariam a mesma impressão", async () => {
    const { planejarMigracao } = await carregar();
    // Mesma conta, mesma linha, em envios diferentes: o banco não deixaria
    // as duas existirem com a impressão antiga, então é um caso de segurança.
    const a = await doBanco({ id: "a", importId: "i1" });
    const b = { ...(await doBanco({ id: "b", importId: "i2" })) };

    const plano = planejarMigracao([a, b]);

    expect(plano.colisoes).toEqual([["a", "b"]]);
  });
});
