import { compararMes } from "@/lib/mes";

/**
 * As entradas do ano, mês a mês e acumuladas (spec 19).
 *
 * **Entrada aqui é renda:** o que está no pote do tipo `renda`, menos o repasse
 * recebido — decisão do Davi. Não é o "Entrou" do topo do painel, que soma toda
 * entrada do mês (reembolso, renda extra, o que não tem categoria), menos o
 * repasse, que desde a D132 também não conta lá.
 *
 * Pura, sem `server-only`, para o Vitest alcançar.
 */

/**
 * A categoria do pote de renda que **não** conta: repasse não é renda.
 *
 * ⚠ É o slug, e não o nome: renomear a categoria não mexe nele (spec 05). Há
 * teste conferindo que ele ainda existe no `POTES_PADRAO`.
 */
export const SLUG_DO_REPASSE_RECEBIDO = "repasse-recebido";

/** O que o banco soma de um mês. */
export type EntradaDoMesNoBanco = {
  mes: string;
  /** Entrada menos saída no pote de renda, sem o repasse. Pode ser negativa. */
  rendaCentavos: number;
  /** Entradas sem categoria: ficam fora da conta, e a tela avisa. */
  semCategoriaCentavos: number;
};

export type MesDasEntradas = EntradaDoMesNoBanco & {
  /** Do primeiro mês mostrado até este, inclusive. */
  acumuladoCentavos: number;
};

export type EntradasDoAno = {
  totalCentavos: number;
  /** Do mais antigo ao mais novo. */
  meses: MesDasEntradas[];
  temEntradaSemCategoria: boolean;
};

/**
 * `mesesDoAno` são os meses **de um ano só** — é o que faz o acumulado
 * recomeçar a cada ano — e `ate` é o mês mais recente que a tela mostra, o
 * mesmo corte das barras dos potes.
 *
 * ⚠ **Quem manda na lista de meses é `mesesDoAno`, e não o `porMes`.** O
 * `porMes` traz a conta inteira; um mês dele fora da lista é ignorado, e um mês
 * da lista sem linha nele entra zerado.
 */
export function entradasDoAno(
  mesesDoAno: string[],
  porMes: EntradaDoMesNoBanco[],
  ate: string,
): EntradasDoAno {
  const doBanco = new Map(porMes.map((m) => [m.mes, m]));

  let acumulado = 0;

  const meses = mesesDoAno
    .filter((mes) => mes <= ate)
    .sort(compararMes)
    .map((mes): MesDasEntradas => {
      const rendaCentavos = doBanco.get(mes)?.rendaCentavos ?? 0;
      acumulado += rendaCentavos;

      return {
        mes,
        rendaCentavos,
        semCategoriaCentavos: doBanco.get(mes)?.semCategoriaCentavos ?? 0,
        acumuladoCentavos: acumulado,
      };
    });

  return {
    totalCentavos: acumulado,
    meses,
    temEntradaSemCategoria: meses.some((m) => m.semCategoriaCentavos > 0),
  };
}
