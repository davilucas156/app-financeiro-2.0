import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { buckets, categories, transactions } from "@/db/schema";
import { getDb } from "@/lib/db";
import {
  SLUG_DO_REPASSE_RECEBIDO,
  type EntradaDoMesNoBanco,
} from "./contaDasEntradas";

/**
 * A renda e as entradas sem categoria de cada mês da conta (spec 19).
 *
 * ⚠ `userId` vem de `garantirUsuario()`, nunca de fora.
 *
 * **Uma consulta agrupada**, e não uma por mês. O `left join` é necessário
 * porque a mesma passada mede o que **não** tem categoria; cada lançamento tem no
 * máximo uma categoria e cada categoria um pote, então nenhuma linha se repete.
 *
 * ⚠ **`excluido` fica de fora**, como em toda soma do app.
 *
 * **A conta da renda é a do pote no painel** — entrada soma, saída abate —,
 * e o repasse recebido fica de fora aqui **e** no painel (D132; antes o painel
 * o somava). A regra de "entrada sua não abate" do `somarOMes` não aparece aqui
 * porque só vale para pote de gasto.
 */
export async function entradasPorMes(
  userId: string,
): Promise<EntradaDoMesNoBanco[]> {
  return getDb()
    .select({
      mes: transactions.mesReferencia,
      rendaCentavos: sql<number>`coalesce(sum(
        case when ${buckets.tipo} = 'renda'
              and ${categories.slug} <> ${SLUG_DO_REPASSE_RECEBIDO}
             then case when ${transactions.direcao} = 'entrada'
                       then ${transactions.valorCentavos}
                       else -${transactions.valorCentavos}
                  end
             else 0
        end
      ), 0)::int`,
      semCategoriaCentavos: sql<number>`coalesce(sum(
        case when ${transactions.direcao} = 'entrada'
              and ${transactions.categoriaId} is null
             then ${transactions.valorCentavos} else 0 end
      ), 0)::int`,
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoriaId))
    .leftJoin(buckets, eq(buckets.id, categories.bucketId))
    .where(
      and(eq(transactions.userId, userId), ne(transactions.status, "excluido")),
    )
    .groupBy(transactions.mesReferencia);
}
