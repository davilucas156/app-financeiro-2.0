import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { buckets, categories } from "@/db/schema";
import { CHAVES_DE_REPASSE } from "./repasse";

/**
 * O contrário de "é repasse", para o `where` (D132). Ver `repasse.ts`.
 *
 * Lê a mesma lista de chaves que a soma do painel. A chave é `pote/categoria`,
 * como em `chaveDaCategoria`, montada no banco com os dois slugs.
 *
 * ⚠ **`coalesce(..., false)`, e não só o `not in`.** A cobertura junta com
 * `left join` (um lançamento sem categoria precisa continuar na conta), e para
 * ele `buckets.slug` e `categories.slug` são nulos: `null in (...)` é nulo, e
 * `not null` também — o `where` descartaria justamente o dinheiro que a
 * cobertura existe para medir. Sem categoria **não é** repasse.
 *
 * Precisa de `categories` e `buckets` na consulta (com `inner` ou `left join`).
 */
export function naoERepasse(): SQL {
  const chaves = sql.join(
    CHAVES_DE_REPASSE.map((chave) => sql`${chave}`),
    sql`, `,
  );

  return sql`not coalesce((${buckets.slug} || '/' || ${categories.slug}) in (${chaves}), false)`;
}
