import "server-only";
import { and, count, eq, inArray } from "drizzle-orm";
import { transactions } from "@/db/schema";
import { jaClassificado } from "@/features/classificacao/revisar-lancamento/filaDeRevisao";
import { getDb } from "@/lib/db";

/**
 * Quantos lançamentos cada categoria tem nos meses mostrados (spec 18, C6).
 *
 * Existe para o painel de ajuste **listar só as categorias que têm o que
 * ajustar**: uma categoria sem lançamento no ano não tem o que mover, e
 * oferecê-la só levaria a uma prévia "nenhum lançamento".
 *
 * ⚠ **Mesmo recorte do ajuste**: sem `excluido`, com `user_id`. A contagem que a
 * tela mostra aqui e a que a prévia mostra depois descrevem os mesmos
 * lançamentos.
 *
 * ⚠ `userId` vem de `garantirUsuario()`; os meses saem do histórico da própria
 * conta, e nunca da URL.
 */
export async function contagemPorCategoria(
  userId: string,
  meses: string[],
): Promise<Map<string, number>> {
  if (meses.length === 0) return new Map();

  const linhas = await getDb()
    .select({
      categoriaId: transactions.categoriaId,
      quantos: count(),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        inArray(transactions.mesReferencia, meses),
        jaClassificado(),
      ),
    )
    .groupBy(transactions.categoriaId);

  return new Map(
    linhas
      .filter(
        (l): l is { categoriaId: string; quantos: number } =>
          l.categoriaId !== null,
      )
      .map((l) => [l.categoriaId, l.quantos]),
  );
}
