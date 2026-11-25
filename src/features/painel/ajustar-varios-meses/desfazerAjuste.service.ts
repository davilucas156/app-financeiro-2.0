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
import type { ItemDoAjuste } from "./itemDoAjuste";

/**
 * Desfazer o último ajuste em vários meses (spec 18, C5).
 *
 * ## Não recebe nada do cliente
 *
 * Qual ajuste volta, e como cada lançamento estava, sai de `ajuste_em_lote`,
 * sob o `user_id` da sessão — o mesmo princípio de `desfazerDecisao`. Não há id
 * do navegador para conferir porque não há id do navegador.
 *
 * ## Só desfaz o que o ajuste ainda é a última palavra
 *
 * Cada lançamento gravado pelo ajuste carrega o `instante` dele
 * (`classificado_em` ao mover, `tirado_por_voce_em` ao tirar). Se **algum** já
 * não o tem — alguém trocou a categoria, trouxe de volta — desfazer pisaria na
 * decisão nova. Nesse caso **nada** é restaurado: desfazer metade de um lote
 * deixaria a conta num estado que ninguém escolheu.
 *
 * ## Não existe refazer
 *
 * A linha do desfazer sai junto, **de qualquer jeito**, inclusive na recusa: uma
 * sombra que não se aplica mais deixaria o botão aceso prometendo o que não dá.
 */

export type ResultadoDoDesfazerAjuste =
  { ok: true; quantos: number } | { ok: false; erro: string };

const NADA_PARA_DESFAZER =
  "Não há nada para desfazer. Recarregue a tela se ela parecer atrasada.";

const LANCAMENTOS_SUMIRAM =
  "Os lançamentos desse ajuste não existem mais, então não há o que desfazer.";

const MUDOU_DEPOIS =
  "Esses lançamentos foram mexidos depois do ajuste, então não dá para desfazer sem pisar na escolha nova. Nada foi alterado.";

export async function desfazerAjuste(
  userId: string,
): Promise<ResultadoDoDesfazerAjuste> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [sombra] = await tx
      .select()
      .from(ajusteEmLote)
      .where(eq(ajusteEmLote.userId, userId))
      .for("update")
      .limit(1);

    if (!sombra) return { ok: false as const, erro: NADA_PARA_DESFAZER };

    const apagarSombra = () =>
      tx.delete(ajusteEmLote).where(eq(ajusteEmLote.userId, userId));

    const ids = sombra.itens.map((i) => i.id);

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
      .for("update");

    // Sem isto, o `every` logo abaixo passaria numa lista vazia e a tela diria
    // "Desfeito" sem ter voltado nada.
    if (atuais.length === 0) {
      await apagarSombra();
      return { ok: false as const, erro: LANCAMENTOS_SUMIRAM };
    }

    const instante = sombra.instante.getTime();

    const aindaDoAjuste = atuais.every((a) =>
      sombra.acao === "mover"
        ? a.classificadoEm?.getTime() === instante
        : a.tiradoPorVoceEm?.getTime() === instante,
    );

    if (!aindaDoAjuste) {
      await apagarSombra();
      return { ok: false as const, erro: MUDOU_DEPOIS };
    }

    const [categoriasQueExistem, regrasQueExistem] = await Promise.all([
      existentes(tx, categories, sombra.itens, (i) => i.categoriaId, userId),
      existentes(
        tx,
        classificationRules,
        sombra.itens,
        (i) => i.regraId,
        userId,
      ),
    ]);

    const presentes = new Set(atuais.map((a) => a.id));
    let quantos = 0;

    for (const item of sombra.itens) {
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

/** Quais dos ids guardados ainda existem **nesta conta**. */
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
    .where(and(inArray(tabela.id, ids), eq(tabela.userId, userId)));

  return new Set(linhas.map((l) => l.id));
}

/**
 * O lançamento como ele estava — com uma guarda, como a de `desfazerDecisao`.
 *
 * ⚠ **Categoria que já não existe**: restaurar `classificado_por` com
 * `categoria_id` nulo bateria no `transactions_classificacao_ck`. O lançamento
 * volta **pendente e limpo**, e é honesto — não há para onde voltar, e inventar
 * uma categoria seria pior do que pedir a decisão de novo.
 *
 * ⚠ **Regra que já não existe** só perde o `regra_id`; a `regra_chave`
 * congelada fica, que é exatamente para isso que ela existe.
 *
 * ⚠ **`tirado_por_voce_em` sempre zera**: o `transactions_tirado_por_voce_ck`
 * exige que ela seja nula fora de `excluido`.
 */
function restaurar(
  item: ItemDoAjuste,
  categorias: Set<string>,
  regras: Set<string>,
) {
  const comum = { tiradoPorVoceEm: null };

  if (item.categoriaId !== null && !categorias.has(item.categoriaId)) {
    return {
      ...comum,
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      fonteDaSugestao: null,
      classificadoEm: null,
      status: "revisao_pendente" as const,
      motivo: "a categoria deste lançamento foi apagada depois do ajuste",
    };
  }

  return {
    ...comum,
    categoriaId: item.categoriaId,
    classificadoPor: item.classificadoPor,
    regraId:
      item.regraId !== null && regras.has(item.regraId) ? item.regraId : null,
    regraChave: item.regraChave,
    fonteDaSugestao: item.fonteDaSugestao,
    classificadoEm: item.classificadoEm ? new Date(item.classificadoEm) : null,
    status: item.status,
    motivo: item.motivo,
  };
}
