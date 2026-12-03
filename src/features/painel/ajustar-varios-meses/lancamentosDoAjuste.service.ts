import "server-only";
import { and, eq, inArray, ne } from "drizzle-orm";
import { transactions } from "@/db/schema";
import type { TransacaoDoBanco } from "@/lib/transacaoDoBanco";
import type { Selecao } from "./ajuste";

/**
 * Os lançamentos que um ajuste alcança — a **mesma consulta** da prévia e do
 * "Aplicar" (spec 18, C3 e C4).
 *
 * ⚠ **Uma consulta só, de propósito.** A prévia promete "N lançamentos" e o
 * "Aplicar" confere que são os mesmos N antes de gravar. Duas consultas
 * escritas à mão divergem no dia em que alguém mexer num filtro de uma delas, e
 * a prévia passa a prometer o que o aplicar não grava.
 *
 * ⚠ **`user_id` no `where`, junto com a categoria.** Ela e os meses vêm do
 * cliente (`references/architecture.md`, Thin Client / Fat Server).
 *
 * ⚠ **`excluido` nunca entra** (Pendência 4): quem já está fora da conta não é
 * afetado por um ajuste de pote.
 *
 * `travar` põe `for update` — o "Aplicar" o usa para que dois toques quase
 * simultâneos não leiam as mesmas linhas.
 */
export async function lancamentosDoAjuste(
  executor: Pick<TransacaoDoBanco, "select">,
  userId: string,
  selecao: Selecao,
  travar: boolean,
) {
  const consulta = executor
    .select({
      id: transactions.id,
      descricao: transactions.descricaoOriginal,
      valorCentavos: transactions.valorCentavos,
      direcao: transactions.direcao,
      mesReferencia: transactions.mesReferencia,
      status: transactions.status,
      motivo: transactions.motivo,
      categoriaId: transactions.categoriaId,
      classificadoPor: transactions.classificadoPor,
      regraId: transactions.regraId,
      regraChave: transactions.regraChave,
      fonteDaSugestao: transactions.fonteDaSugestao,
      classificadoEm: transactions.classificadoEm,
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.categoriaId, selecao.categoriaId),
        inArray(transactions.mesReferencia, selecao.meses),
        ne(transactions.status, "excluido"),
      ),
    );

  // Travando, sempre na ordem do id: duas transações que pegam as mesmas linhas
  // em ordens diferentes se travam (T26).
  return travar
    ? await consulta.orderBy(transactions.id).for("update")
    : await consulta;
}
