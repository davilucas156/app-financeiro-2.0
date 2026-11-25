"use server";

import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { lerSelecao } from "./ajuste";
import {
  previaDoAjuste,
  type ResultadoDaPrevia,
} from "./previaDoAjuste.service";

/**
 * A prévia do "Ajustar vários meses" (spec 18, C3).
 *
 * ⚠ Do cliente vêm **a categoria e os meses**, e nada mais; o `user_id` sai de
 * `garantirUsuario()`. `lerSelecao` recusa o que a tela jamais mandaria — uma
 * Server Action recebe qualquer coisa. Só lê: não há `revalidatePath` porque
 * nada mudou.
 */
export async function preverAjuste(
  entrada: unknown,
): Promise<ResultadoDaPrevia> {
  const usuario = await garantirUsuario();

  const selecao = lerSelecao(entrada);
  if (!selecao.ok) return selecao;

  try {
    return await previaDoAjuste(usuario.id, selecao.valor);
  } catch (erro) {
    console.error("[painel] falha na prévia do ajuste", erro);
    return {
      ok: false,
      erro: "Não conseguimos calcular a prévia agora. Tente de novo.",
    };
  }
}
