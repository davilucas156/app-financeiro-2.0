"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { formatoDeMesValido } from "@/lib/mes";
import { ehUuid } from "@/lib/uuid";
import { enviosDoMes } from "./enviosDoMes.service";
import { oQueSaiDoMes, type OQueSaiDoMes } from "./oQueSaiDoMes";
import {
  NAO_ENCONTRADO,
  removerOMes,
  type ResultadoDaRemocao,
} from "./removerOMes.service";

/**
 * O que a confirmação de "remover este mês" chama (tarefas C2 e D2).
 *
 * ⚠ Do cliente vem **só o mês**. O `user_id` sai de `garantirUsuario()`, e é
 * ele que decide o que existe — o mês sozinho não autoriza nada.
 */

export type ResultadoDoResumo =
  { ok: true; resumo: OQueSaiDoMes } | { ok: false; erro: string };

const FALHA = "Não deu para remover agora. Nada foi apagado pela metade.";

const PEDIDO_INCOMPLETO =
  "Não entendi o pedido. Recarregue a tela e abra a confirmação de novo.";

/**
 * O que sairia, para a tela mostrar **antes** de apagar.
 *
 * É aqui que a consulta (B2) e a regra (B1) se juntam, e é por isso que nenhuma
 * das duas fazia isso sozinha: o service ficaria impossível de testar sem
 * banco, e a regra existe para ser testável.
 *
 * ⚠ **É uma action e não uma consulta da rota**, de propósito. A `/dashboard` é
 * a tela mais carregada do app e remover um mês acontece uma vez a cada muitos
 * meses. Pendurar esta consulta em todo carregamento do painel faria todo mundo
 * pagar pelo caso raro — a tela pergunta quando o dedo toca.
 */
export async function resumoDaRemocao(
  mes: unknown,
): Promise<ResultadoDoResumo> {
  const usuario = await garantirUsuario();

  // Uma action recebe o que o cliente quiser: `["2026-01"]` passa no regex.
  if (typeof mes !== "string" || !formatoDeMesValido(mes)) {
    return { ok: false, erro: NAO_ENCONTRADO };
  }

  try {
    const resumo = oQueSaiDoMes(mes, await enviosDoMes(usuario.id, mes));

    /*
     * ⚠ **Mês sem envio vira recusa, e não um resumo vazio.** Assim a tela tem
     * uma ramificação só e nunca chega a desenhar uma confirmação de "apagar
     * nada" — que é o que ela mostraria se o mês tivesse saído noutra aba.
     */
    if (resumo.envios.length === 0) {
      // A resposta diz "a tela foi atualizada": que seja verdade.
      revalidarOndeOMesAparece();
      return { ok: false, erro: NAO_ENCONTRADO };
    }

    return { ok: true, resumo };
  } catch (erro) {
    console.error("[remover-o-mes] falha ao resumir", erro);
    return { ok: false, erro: FALHA };
  }
}

/**
 * Apagar, de verdade.
 *
 * ⚠ **Não redireciona.** Um `redirect()` aqui mataria o retorno, e com ele a
 * única chance de dizer que deu errado. Quem navega é o componente, depois de
 * ver `ok: true`.
 */
export async function removerMes(
  _anterior: ResultadoDaRemocao | null,
  dados: FormData,
): Promise<ResultadoDaRemocao> {
  const usuario = await garantirUsuario();
  const mes = String(dados.get("mes") ?? "");

  /*
   * Os envios que a confirmação listou (D129). Sem eles — um cliente velho ou
   * forjado — não há o que conferir, e apagar às cegas é justo o que a conferência
   * existe para impedir.
   */
  const enviados = dados.getAll("importId");
  const listados = enviados.filter((id): id is string => ehUuid(id));

  if (listados.length === 0 || listados.length !== enviados.length) {
    return { ok: false, erro: PEDIDO_INCOMPLETO };
  }

  try {
    // Mês que não existe mais (outra aba, outro clique) volta como recusa.
    const resultado = await removerOMes(usuario.id, mes, listados);

    // A recusa por "mês que não existe mais" também: a tela estava velha.
    if (resultado.ok || resultado.erro === NAO_ENCONTRADO) {
      revalidarOndeOMesAparece();
    }

    return resultado;
  } catch (erro) {
    console.error("[remover-o-mes] falha ao remover", erro);

    /*
     * "Nada foi apagado pela metade" é **verdade por construção** e não
     * promessa: as duas deleções estão na mesma transação.
     */
    return { ok: false, erro: FALHA };
  }
}

/**
 * ⚠ **`/revisao` é a menos óbvia das quatro.** Remover um mês pode levar
 * lançamentos que estavam esperando decisão — e o tamanho dessa fila aparece no
 * painel. As outras três são diretas: o painel perdeu um mês, a lista de envios
 * encolheu, e o ano do comparativo perdeu um mês.
 */
function revalidarOndeOMesAparece() {
  revalidatePath("/dashboard");
  revalidatePath("/upload");
  revalidatePath("/comparativo");
  revalidatePath("/revisao");
}
