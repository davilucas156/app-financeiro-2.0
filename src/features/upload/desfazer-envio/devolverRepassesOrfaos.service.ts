import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { transactions } from "@/db/schema";
import type { TransacaoDoBanco } from "@/lib/transacaoDoBanco";

/**
 * O que fazer com o outro lado de um repasse quando um lado é apagado (D123).
 *
 * ## O problema
 *
 * Um repasse anulado são dois lançamentos `excluido`, e o `parDe` de um guarda
 * a impressão do outro. Quando o envio de **um** lado é desfeito (ou o mês
 * dele é removido), o outro lado continua `excluido`, apontando para uma
 * linha que não existe mais. Ao reenviar o arquivo, o lado apagado volta como
 * lançamento normal — o que sobrou aponta para ele, e a importação não fecha
 * par com quem aponta — e o mês fica com **metade** do par fora da conta: a
 * saída conta, a entrada não, e o número só se explica em "Fora da conta".
 *
 * Reenviar o arquivo corrigido é justamente o que se faz depois de apagar um
 * envio, então isto não é caso de canto.
 *
 * ## A saída
 *
 * O lado que sobrou volta para a fila de revisão, **do mesmo jeito que o
 * "trazer de volta"** devolve um repasse: `revisao_pendente`, com o `parDe`
 * preservado (é a marca de que ele já teve par, e a importação não o anula
 * outra vez). Quem decide onde ele entra é a pessoa, na `/revisao`.
 *
 * ## Só o repasse
 *
 * - Pagamento de fatura (`parDe` nulo) não aponta para ninguém, então nunca
 *   casa aqui.
 * - O que **você** tirou do cálculo (`tirado_por_voce_em`) fica como está: foi
 *   uma escolha explícita, e não depende de o outro lado existir.
 *
 * ⚠ **Roda dentro da transação de quem apaga**, depois da deleção dos
 * lançamentos, e filtra por `userId` como toda consulta daqui. As impressões
 * vêm do `returning` do `delete`, não do cliente.
 *
 * Devolve quantos voltaram.
 */

export const MOTIVO_DO_REPASSE_ORFAO =
  "o outro lado deste repasse foi apagado com um envio — escolha onde ele entra, ou tire do cálculo";

export async function devolverRepassesOrfaos(
  tx: TransacaoDoBanco,
  userId: string,
  impressoesApagadas: string[],
): Promise<number> {
  // `inArray` com lista vazia não é uma consulta que se queira mandar.
  if (impressoesApagadas.length === 0) return 0;

  const devolvidos = await tx
    .update(transactions)
    .set({ status: "revisao_pendente", motivo: MOTIVO_DO_REPASSE_ORFAO })
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.status, "excluido"),
        isNull(transactions.tiradoPorVoceEm),
        inArray(transactions.parDe, impressoesApagadas),
      ),
    )
    .returning({ id: transactions.id });

  return devolvidos.length;
}
