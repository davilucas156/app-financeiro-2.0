import type { LinhaIgnorada } from "@/features/upload/ler-arquivo/lancamentos";
import { compararMes, nomeDoMes } from "@/lib/mes";
import { rotuloDeOrigem, type OrigemDoExtrato } from "@/lib/origem";

/**
 * Linha da tabela `imports` → o que aparece na lista "Já importados" (D4).
 *
 * Puro de propósito: sem `server-only`, sem banco, sem sessão. É a parte da
 * D4 que dá para provar, e o Vitest só alcança módulos assim — quem tem
 * `import "server-only"` não carrega fora do Next.
 */

/** Quantos lançamentos de um envio caem em cada mês (D130). */
export type LancamentosDoMes = { mes: string; lancamentos: number };

export type EnvioExibido = {
  id: string;
  mes: string;
  rotuloDeOrigem: string;
  nomeArquivo: string;
  lancamentos: number;
  /**
   * O mesmo total, aberto por mês (D130). Um extrato que cruza a virada do mês
   * tem linhas de mais de um, e apagar o envio leva **todas**: a confirmação
   * precisa dizer isso, e não só o mês que rotula o envio.
   *
   * Vem do que está nos lançamentos, e não de `imports.mes_referencia`.
   */
  porMes: LancamentosDoMes[];
  enviadoEm: string;
  /**
   * As linhas que ficaram de fora, com o **motivo** de cada uma.
   *
   * Vem inteiro, e não como contagem: "3 ignoradas" meses depois não permite
   * fazer nada a respeito.
   */
  ignoradas: LinhaIgnorada[];
};

/** O que a consulta precisa trazer para montar uma linha da tela. */
export type LinhaDeImportacao = {
  id: string;
  mesReferencia: string;
  origem: OrigemDoExtrato;
  nomeArquivo: string;
  lancamentosImportados: number;
  porMes: LancamentosDoMes[];
  ignoradas: LinhaIgnorada[];
  criadoEm: Date;
};

/**
 * O fuso é fixado, não herdado.
 *
 * A coluna é `timestamptz`, então o instante está certo no banco — mas a
 * Vercel roda em **UTC**, e um `Intl` sem `timeZone` usa o fuso do processo.
 * Um envio das 21h de 18/08 sairia como "19/08 às 00h": data errada para quem
 * enviou, no dia seguinte ao que aconteceu.
 */
const FUSO = "America/Sao_Paulo";

const FORMATO = new Intl.DateTimeFormat("pt-BR", {
  timeZone: FUSO,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  hour12: false,
});

/** "18/08 às 21h" — o formato que a B3 aprovou. */
export function enviadoEmPtBr(instante: Date): string {
  const partes = new Map(
    FORMATO.formatToParts(instante).map((p) => [p.type, p.value]),
  );

  const dia = partes.get("day") ?? "--";
  const mes = partes.get("month") ?? "--";
  // `hour12: false` ainda devolve "24" à meia-noite em alguns runtimes.
  const hora = (partes.get("hour") ?? "--").replace(/^24$/, "00");

  return `${dia}/${mes} às ${hora}h`;
}

export function paraEnvioExibido(linha: LinhaDeImportacao): EnvioExibido {
  return {
    id: linha.id,
    mes: linha.mesReferencia,
    rotuloDeOrigem: rotuloDeOrigem(linha.origem),
    nomeArquivo: linha.nomeArquivo,
    lancamentos: linha.lancamentosImportados,
    porMes: [...linha.porMes].sort((a, b) => compararMes(a.mes, b.mes)),
    ignoradas: linha.ignoradas,
    enviadoEm: enviadoEmPtBr(linha.criadoEm),
  };
}

/**
 * "12 de agosto, 60 de setembro e 8 de outubro" — o que a confirmação do
 * "Apagar" mostra quando o envio tem mais de um mês (D130).
 *
 * Devolve `null` com um mês só (ou nenhum): aí o título da confirmação já diz
 * tudo, e repetir o mês seria ruído. O ano só aparece nos meses que não são do
 * mesmo ano do primeiro, como em `nomeDoMes`.
 */
export function fraseDosMeses(porMes: LancamentosDoMes[]): string | null {
  if (porMes.length < 2) return null;

  const ordenado = [...porMes].sort((a, b) => compararMes(a.mes, b.mes));
  const ano = ordenado[0].mes.split("-")[0];
  const partes = ordenado.map(
    (p) => `${p.lancamentos} de ${nomeDoMes(p.mes, ano)}`,
  );

  return partes.length === 2
    ? partes.join(" e ")
    : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}
