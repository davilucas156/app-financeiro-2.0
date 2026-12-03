import "server-only";
import { and, eq } from "drizzle-orm";
import { decisionUndo, transactions } from "@/db/schema";
import { getDb } from "@/lib/db";
import { restaurar, rumoDoDesfazer } from "./desfazer";

/**
 * Desfazer a última decisão da revisão (tarefa D6).
 *
 * ## O cliente não escolhe o que desfazer
 *
 * Qual lançamento volta sai da linha que o próprio servidor gravou em
 * `decision_undo`, sob o `user_id` da sessão. O id que vem da tela só é
 * **comparado** com ela: se outra decisão trocou a sombra, recusa (T111).
 *
 * ## Desfazer reabre um lançamento, não a cascata
 *
 * Se aquela decisão criou regra, a regra **fica**, e os irmãos que ela pegou
 * seguem classificados. É o que a tarefa manda: desfazer uma classificação não
 * é desfazer o aprendizado, e apagar a regra em silêncio seria pior surpresa.
 *
 * A tela avisa isso **antes** — ver `avisoDoVoltar` em `desfazer.ts`.
 *
 * ## Só desfaz enquanto a decisão é a última palavra
 *
 * Se o lançamento mudou depois (ajuste em vários meses, "trazer de volta",
 * categoria apagada), o "Voltar" recusa sem gravar nada — ver
 * `aindaComoADecisaoDeixou`.
 *
 * ## Não existe refazer
 *
 * A linha do desfazer é apagada junto. Um botão que desfaz duas vezes o mesmo
 * passo — ou que ressuscita um passo já desfeito — seria pior do que um botão
 * que desfaz uma vez e apaga.
 */

export type ResultadoDoDesfazer =
  { ok: true; descricao: string } | { ok: false; erro: string };

const NADA_PARA_DESFAZER =
  "Não há nada para desfazer. Recarregue a tela se ela parecer atrasada.";

const SUBSTITUIDA =
  "Houve outra decisão enquanto você tocava em Voltar. Nada foi alterado — olhe a tela de novo.";

const MUDOU_DEPOIS =
  "Esse lançamento foi mexido depois dessa decisão, então não dá para voltar sem pisar na escolha nova. Nada foi alterado.";

export async function desfazerDecisao(
  userId: string,
  transactionIdVisto: string,
): Promise<ResultadoDoDesfazer> {
  const db = getDb();

  return db.transaction(async (tx) => {
    /*
     * ⚠ **A ordem dos locks é a mesma do `decidirNaTransacao`: o lançamento
     * primeiro, a sombra depois** (T104). Com a sombra primeiro, um "Voltar"
     * segurava a sombra e esperava o lançamento, enquanto o "decidir" desse
     * mesmo lançamento segurava o lançamento e esperava a sombra — um deadlock,
     * que o Postgres resolve derrubando um dos dois com "tente de novo".
     *
     * Por isso a primeira leitura da sombra **não trava**: serve só para saber
     * qual lançamento travar. A sombra é relida, já travada, logo abaixo.
     */
    const [vista] = await tx
      .select({ transactionId: decisionUndo.transactionId })
      .from(decisionUndo)
      .where(eq(decisionUndo.userId, userId))
      .limit(1);

    if (!vista) return { ok: false, erro: NADA_PARA_DESFAZER };

    // O botão falava de outro lançamento. Recusa **sem apagar** a sombra.
    if (vista.transactionId !== transactionIdVisto) {
      return { ok: false, erro: SUBSTITUIDA };
    }

    const doLancamento = and(
      eq(transactions.id, vista.transactionId),
      eq(transactions.userId, userId),
    );

    // Travado antes de comparar: entre conferir e gravar, nada pode mudar.
    const [atual] = await tx
      .select({
        classificadoEm: transactions.classificadoEm,
        status: transactions.status,
        tiradoPorVoceEm: transactions.tiradoPorVoceEm,
      })
      .from(transactions)
      .where(doLancamento)
      .for("update")
      .limit(1);

    /*
     * `for update` porque dois toques quase simultâneos no celular acontecem.
     * Sem o lock, os dois leriam a mesma sombra e o segundo restauraria por
     * cima de um lançamento que já tinha voltado.
     */
    const [sombra] = await tx
      .select()
      .from(decisionUndo)
      .where(eq(decisionUndo.userId, userId))
      .for("update")
      .limit(1);

    if (!sombra) return { ok: false, erro: NADA_PARA_DESFAZER };

    /*
     * Outra decisão trocou a sombra entre a primeira leitura e o lock: o
     * lançamento travado não é o dela. Recusa **sem apagar** — a sombra nova é
     * de uma decisão que ainda pode voltar.
     */
    if (sombra.transactionId !== vista.transactionId) {
      return { ok: false, erro: SUBSTITUIDA };
    }

    // A sombra sai **de qualquer jeito**, inclusive nas recusas abaixo. Uma
    // sombra que não se aplica mais deixaria o botão aceso prometendo desfazer
    // o que não dá.
    await tx.delete(decisionUndo).where(eq(decisionUndo.userId, userId));

    const rumo = rumoDoDesfazer(atual, sombra);

    if (rumo === "nada-para-desfazer") {
      return { ok: false, erro: NADA_PARA_DESFAZER };
    }

    if (rumo === "mudou-depois") return { ok: false, erro: MUDOU_DEPOIS };

    const [voltou] = await tx
      .update(transactions)
      .set(restaurar(sombra))
      .where(doLancamento)
      .returning({ descricao: transactions.descricaoOriginal });

    if (!voltou) return { ok: false, erro: NADA_PARA_DESFAZER };

    return { ok: true, descricao: voltou.descricao };
  });
}
