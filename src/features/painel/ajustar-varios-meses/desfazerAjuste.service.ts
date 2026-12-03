import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import {
  ajusteEmLote,
  categories,
  classificationRules,
  transactions,
} from "@/db/schema";
import { getDb } from "@/lib/db";
import type { TransacaoDoBanco } from "@/lib/transacaoDoBanco";
import { oAjusteAindaVale } from "./desfazerAjuste";
import type { ItemDoAjuste } from "./itemDoAjuste";
import { lerItensDaSombra, restaurar } from "./restaurarDoAjuste";

/**
 * Desfazer o último ajuste em vários meses (spec 18, C5).
 *
 * ## Do cliente vem só qual ajuste ele está vendo
 *
 * Como cada lançamento estava sai de `ajuste_em_lote`, sob o `user_id` da sessão
 * — o mesmo princípio de `desfazerDecisao`. O `instante` que chega de fora não
 * escolhe nem descreve o que volta: é só uma condição.
 *
 * ## ⚠ Só desfaz o ajuste que a tela está mostrando (D81)
 *
 * Há uma sombra por conta, e cada cartão guarda o próprio "Desfazer". Sem a
 * condição, o botão do pote A desfazia o ajuste feito depois no B, em outra aba
 * inclusive, e dizia "Desfeito".
 *
 * ## Só desfaz o que o ajuste ainda é a última palavra
 *
 * Se **algum** lançamento foi mexido depois — alguém trocou a categoria, trouxe
 * de volta, apagou a categoria — desfazer pisaria na decisão nova. Nesse caso
 * **nada** é restaurado: desfazer metade de um lote deixaria a conta num estado
 * que ninguém escolheu. Como se sabe está em `oAjusteAindaVale`
 * (`desfazerAjuste.ts`).
 *
 * ## Não existe refazer
 *
 * A linha do desfazer sai junto, inclusive na recusa: uma sombra que não se
 * aplica mais deixaria o botão aceso prometendo o que não dá. ⚠ **Menos quando
 * o carimbo é de outro ajuste:** aí ela é a do ajuste mais novo, que continua
 * podendo ser desfeito.
 */

/**
 * `semVolta`: a recusa é **definitiva** para o ajuste que a tela mostra, e
 * apertar de novo só repetiria a mesma frase (T37). Falha passageira, como a
 * transação que caiu, não leva a marca: ali tentar de novo resolve.
 */
export type ResultadoDoDesfazerAjuste =
  { ok: true; quantos: number } | { ok: false; erro: string; semVolta?: true };

const NADA_PARA_DESFAZER =
  "Não há nada para desfazer. Recarregue a tela se ela parecer atrasada.";

const FOI_SUBSTITUIDO =
  "Esse ajuste já foi substituído por outro mais recente. Nada foi alterado.";

const LANCAMENTOS_SUMIRAM =
  "Os lançamentos desse ajuste não existem mais, então não há o que desfazer.";

const REGISTRO_ILEGIVEL =
  "O registro desse ajuste está ilegível, então não dá para desfazer. Nada foi alterado.";

const MUDOU_DEPOIS =
  "Esses lançamentos foram mexidos depois do ajuste, então não dá para desfazer sem pisar na escolha nova. Nada foi alterado.";

export async function desfazerAjuste(
  userId: string,
  instanteVisto: Date,
): Promise<ResultadoDoDesfazerAjuste> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [sombra] = await tx
      .select()
      .from(ajusteEmLote)
      .where(eq(ajusteEmLote.userId, userId))
      .for("update")
      .limit(1);

    if (!sombra) {
      return {
        ok: false as const,
        erro: NADA_PARA_DESFAZER,
        semVolta: true as const,
      };
    }

    // ⚠ Sai **sem** `apagarSombra`: esta sombra é de outro ajuste.
    if (sombra.instante.getTime() !== instanteVisto.getTime()) {
      return {
        ok: false as const,
        erro: FOI_SUBSTITUIDO,
        semVolta: true as const,
      };
    }

    const apagarSombra = () =>
      tx.delete(ajusteEmLote).where(eq(ajusteEmLote.userId, userId));

    /*
     * `itens` é jsonb: o banco só garante que é JSON. Ilegível não serve nem
     * hoje nem depois, então a linha sai junto com a recusa.
     */
    const itens = lerItensDaSombra(sombra.itens);

    if (itens === null) {
      await apagarSombra();
      return {
        ok: false as const,
        erro: REGISTRO_ILEGIVEL,
        semVolta: true as const,
      };
    }

    const ids = itens.map((i) => i.id);

    // Lançamento que sumiu (o envio foi removido) simplesmente não está aqui.
    const atuais = await tx
      .select({
        id: transactions.id,
        categoriaId: transactions.categoriaId,
        classificadoEm: transactions.classificadoEm,
        tiradoPorVoceEm: transactions.tiradoPorVoceEm,
      })
      .from(transactions)
      .where(
        and(eq(transactions.userId, userId), inArray(transactions.id, ids)),
      )
      .orderBy(transactions.id)
      .for("update");

    // Antes da guarda porque a frase é outra: sumir não é ter sido mexido.
    if (atuais.length === 0) {
      await apagarSombra();
      return {
        ok: false as const,
        erro: LANCAMENTOS_SUMIRAM,
        semVolta: true as const,
      };
    }

    if (!oAjusteAindaVale({ ...sombra, itens }, atuais)) {
      await apagarSombra();
      return {
        ok: false as const,
        erro: MUDOU_DEPOIS,
        semVolta: true as const,
      };
    }

    const [categoriasQueExistem, regrasQueExistem] = await Promise.all([
      existentes(tx, categories, itens, (i) => i.categoriaId, userId),
      existentes(tx, classificationRules, itens, (i) => i.regraId, userId),
    ]);

    const presentes = new Set(atuais.map((a) => a.id));
    let quantos = 0;

    for (const item of itens) {
      if (!presentes.has(item.id)) continue;

      await tx
        .update(transactions)
        .set(restaurar(item, categoriasQueExistem, regrasQueExistem))
        .where(
          and(eq(transactions.id, item.id), eq(transactions.userId, userId)),
        );

      quantos += 1;
    }

    await apagarSombra();

    return { ok: true as const, quantos };
  });
}

/**
 * Quais dos ids guardados ainda existem **nesta conta**.
 *
 * ⚠ **`key share` segura a linha até o fim da transação.** Sem a trava, uma
 * categoria ou regra apagada entre esta leitura e o `update` derrubaria o
 * desfazer na chave estrangeira. É a trava mais fraca: só barra quem apaga a
 * linha, muda a chave dela ou a trava para isso.
 */
async function existentes(
  tx: TransacaoDoBanco,
  tabela: typeof categories | typeof classificationRules,
  itens: ItemDoAjuste[],
  idDe: (i: ItemDoAjuste) => string | null,
  userId: string,
): Promise<Set<string>> {
  const ids = [
    ...new Set(itens.map(idDe).filter((id): id is string => id !== null)),
  ];

  if (ids.length === 0) return new Set();

  const linhas = await tx
    .select({ id: tabela.id })
    .from(tabela)
    .where(and(inArray(tabela.id, ids), eq(tabela.userId, userId)))
    .for("key share");

  return new Set(linhas.map((l) => l.id));
}
