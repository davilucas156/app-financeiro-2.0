import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { ajusteEmLote, categories, transactions } from "@/db/schema";
import { getDb } from "@/lib/db";
import { CATEGORIA_NAO_ENCONTRADA, type Pedido } from "./ajuste";
import type { ItemDoAjuste } from "./itemDoAjuste";
import { lancamentosDoAjuste } from "./lancamentosDoAjuste.service";

/**
 * Aplicar o ajuste em vários meses — **tudo ou nada** (spec 18, C4).
 *
 * ## É a única operação do app que reescreve o passado de propósito
 *
 * `mexerNaRegra.service.ts` diz que mexer numa regra não reescreve o passado, e
 * continua certo: **isto não é uma regra mudando.** É uma ação explícita, com
 * prévia, que tira ou move os lançamentos que já estão gravados — e que o
 * `desfazerAjuste` consegue reverter.
 *
 * ## O que garante "só grava o que a prévia mostrou"
 *
 * O pedido traz `esperados`, a contagem que a prévia exibiu. Com as linhas já
 * **travadas** (`for update`), se a contagem agora é outra — alguém moveu um
 * lançamento em outra aba, uma categoria mudou — o servidor **recusa sem gravar
 * nada** e pede para ver a prévia de novo. Gravar "o que está lá agora" seria
 * gravar uma coisa que ninguém viu.
 *
 * ## O estado anterior sai daqui, na mesma transação
 *
 * `ajuste_em_lote` recebe o que o **servidor** leu, antes de alterar. O cliente
 * não manda estado nenhum.
 *
 * ⚠ `userId` vem de `garantirUsuario()`; categoria, destino e meses vêm do
 * cliente e entram no `where` **junto** com ele.
 */

export type ResultadoDoAjuste =
  /** `instante`: o carimbo que o "Desfazer" devolve para dizer qual ajuste é. */
  { ok: true; quantos: number; instante: string } | { ok: false; erro: string };

const DESTINO_NAO_ENCONTRADO =
  "A categoria de destino não existe mais. Recarregue a tela.";

const MOTIVO_TIRADO = "você tirou do cálculo (ajuste em vários meses)";

export async function aplicarAjuste(
  userId: string,
  pedido: Pedido,
): Promise<ResultadoDoAjuste> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [origem] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          eq(categories.id, pedido.categoriaId),
          eq(categories.userId, userId),
        ),
      )
      .limit(1);

    if (!origem) return { ok: false as const, erro: CATEGORIA_NAO_ENCONTRADA };

    if (pedido.acao === "mover") {
      const [destino] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(
            eq(categories.id, pedido.destinoId),
            eq(categories.userId, userId),
          ),
        )
        .limit(1);

      if (!destino) return { ok: false as const, erro: DESTINO_NAO_ENCONTRADO };
    }

    // ⚠ **A sombra primeiro, os lançamentos depois**, a mesma ordem do
    // desfazer (T26): ao contrário, "Aplicar" numa aba e "Desfazer" na outra
    // se travavam.
    await tx
      .select({ userId: ajusteEmLote.userId })
      .from(ajusteEmLote)
      .where(eq(ajusteEmLote.userId, userId))
      .for("update");

    const linhas = await lancamentosDoAjuste(tx, userId, pedido, true);

    if (linhas.length !== pedido.esperados) {
      return {
        ok: false as const,
        erro:
          linhas.length === 0
            ? "Não há mais lançamentos dessa categoria nesses meses. Veja a prévia de novo."
            : "Os lançamentos mudaram desde a prévia. Veja a prévia de novo antes de aplicar.",
      };
    }

    const instante = new Date();

    const itens: ItemDoAjuste[] = linhas.map((l) => ({
      id: l.id,
      categoriaId: l.categoriaId,
      classificadoPor: l.classificadoPor,
      regraId: l.regraId,
      regraChave: l.regraChave,
      fonteDaSugestao: l.fonteDaSugestao,
      classificadoEm: l.classificadoEm?.toISOString() ?? null,
      status: l.status,
      motivo: l.motivo,
    }));

    // Substitui o do ajuste anterior: o desfazer é do **último**.
    await tx
      .insert(ajusteEmLote)
      .values({ userId, instante, acao: pedido.acao, itens })
      .onConflictDoUpdate({
        target: ajusteEmLote.userId,
        set: { instante, acao: pedido.acao, itens, criadoEm: new Date() },
      });

    const alteracao =
      pedido.acao === "mover"
        ? {
            /*
             * ⚠ **As cinco colunas na mesma linha**: `regra_chave` e
             * `fonte_da_sugestao` exigem `classificado_por` compatível, e
             * limpar em dois updates derrubaria a transação entre um e outro.
             *
             * ⚠ **`status` e `motivo` não se mexem**, como em
             * `apagarCategoria.mover`: um valor alto em `revisao_pendente`
             * continua pedindo conferência. Mover em lote não resolve a
             * pendência de ninguém — você não olhou cada lançamento.
             */
            categoriaId: pedido.destinoId,
            classificadoPor: "manual" as const,
            regraId: null,
            regraChave: null,
            fonteDaSugestao: null,
            classificadoEm: instante,
          }
        : {
            // A categoria **fica**: é o que deixa "trazer de volta" devolver o
            // lançamento ao lugar que ele tinha.
            status: "excluido" as const,
            motivo: MOTIVO_TIRADO,
            tiradoPorVoceEm: instante,
          };

    const gravados = await tx
      .update(transactions)
      .set(alteracao)
      .where(
        and(
          eq(transactions.userId, userId),
          inArray(
            transactions.id,
            linhas.map((l) => l.id),
          ),
        ),
      )
      .returning({ id: transactions.id });

    // Travadas e lidas há instantes: se a conta não fecha, algo está errado, e
    // a única resposta segura é desfazer a transação inteira.
    if (gravados.length !== linhas.length) {
      throw new Error(
        `ajuste em lote gravou ${gravados.length} de ${linhas.length}`,
      );
    }

    return {
      ok: true as const,
      quantos: gravados.length,
      instante: instante.toISOString(),
    };
  });
}
