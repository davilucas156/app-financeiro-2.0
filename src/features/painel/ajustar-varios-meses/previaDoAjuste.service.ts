import "server-only";
import { and, eq } from "drizzle-orm";
import { buckets, categories } from "@/db/schema";
import { ehEntradaDeTransferenciaPropria } from "@/features/upload/ler-arquivo/transferenciaPropria";
import { nomeDoTitular } from "@/features/painel/somar-o-mes/nomeDoTitular.service";
import { getDb } from "@/lib/db";
import { CATEGORIA_NAO_ENCONTRADA, type Selecao } from "./ajuste";
import { lancamentosDoAjuste } from "./lancamentosDoAjuste.service";
import { valorDoAjuste } from "./valorDoAjuste";

/**
 * A prévia do ajuste: quanto ele mexeria, **sem gravar nada** (spec 18, C3).
 *
 * ⚠ **Só leitura.** Nenhum `update`, nenhuma transação, nada que a prévia possa
 * deixar para trás se a pessoa fechar o painel.
 *
 * ⚠ **A soma é a do painel** — ver `valorDoAjuste`. Prévia que diz R$ X e pote
 * que depois mostra outro número é prévia que mentiu.
 *
 * `userId` vem de `garantirUsuario()`; a categoria e os meses vêm do cliente e
 * entram no `where` **junto** com ele.
 */

export type ResultadoDaPrevia =
  | {
      ok: true;
      categoriaNome: string;
      quantidade: number;
      centavos: number;
      /** Só os meses em que a categoria **tem** lançamento. */
      meses: string[];
    }
  | { ok: false; erro: string };

export async function previaDoAjuste(
  userId: string,
  selecao: Selecao,
): Promise<ResultadoDaPrevia> {
  const db = getDb();

  const [categoria] = await db
    .select({ nome: categories.nome, poteTipo: buckets.tipo })
    .from(categories)
    .innerJoin(buckets, eq(categories.bucketId, buckets.id))
    .where(
      and(
        eq(categories.id, selecao.categoriaId),
        eq(categories.userId, userId),
      ),
    )
    .limit(1);

  if (!categoria) return { ok: false, erro: CATEGORIA_NAO_ENCONTRADA };

  const [linhas, titular] = await Promise.all([
    lancamentosDoAjuste(db, userId, selecao, false),
    nomeDoTitular(userId),
  ]);

  const centavos = valorDoAjuste(
    linhas.map((l) => ({
      valorCentavos: l.valorCentavos,
      direcao: l.direcao,
      transferenciaPropria: ehEntradaDeTransferenciaPropria(l, titular),
    })),
    categoria.poteTipo,
  );

  const meses = [...new Set(linhas.map((l) => l.mesReferencia))].sort();

  return {
    ok: true,
    categoriaNome: categoria.nome,
    quantidade: linhas.length,
    centavos,
    meses,
  };
}
