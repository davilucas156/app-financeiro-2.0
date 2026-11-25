import { entradaNaoAbate } from "@/features/painel/somar-o-mes/somarOMes";
import type { Direcao } from "@/features/upload/ler-arquivo/lancamentos";

/**
 * Quanto dinheiro o ajuste mexe — a soma que a prévia mostra (spec 18, C3).
 *
 * ⚠ **É a conta do `somarOMes`, e não uma soma nova.** Se a prévia dissesse R$ X
 * e o pote mostrasse outro número depois de aplicar, a prévia teria mentido. Por
 * isso a orientação por tipo de pote e a exceção da transferência entre contas
 * suas vêm da mesma função — `entradaNaoAbate` — e não de uma cópia.
 *
 * | | Entrada | Saída |
 * |---|---|---|
 * | Pote de **gasto** | abate (menos a transferência sua) | soma |
 * | Pote de **renda** | soma | abate |
 *
 * Pode dar **negativo**, e o negativo se mostra: um reembolso maior que o gasto
 * é o que o pote mostraria.
 */
export function valorDoAjuste(
  linhas: {
    valorCentavos: number;
    direcao: Direcao;
    transferenciaPropria: boolean;
  }[],
  tipoDoPote: "gasto" | "renda",
): number {
  let total = 0;

  for (const l of linhas) {
    if (entradaNaoAbate(l, tipoDoPote)) continue;

    const somaNoPote =
      tipoDoPote === "gasto" ? l.direcao === "saida" : l.direcao === "entrada";

    total += somaNoPote ? l.valorCentavos : -l.valorCentavos;
  }

  return total;
}
