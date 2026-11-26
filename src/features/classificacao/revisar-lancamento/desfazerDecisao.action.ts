"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import {
  desfazerDecisao,
  type ResultadoDoDesfazer,
} from "./desfazerDecisao.service";

/**
 * O que o "Voltar" chama (tarefa D6).
 *
 * ⚠ **Sem parâmetro nenhum, e isso é a proteção.** O cliente não escolhe o que
 * desfazer — ele pede "desfaça", e o que volta sai da sombra que o servidor
 * gravou sob o `user_id` da sessão. Não há id do navegador para conferir
 * porque não há id do navegador.
 */
export async function desfazer(): Promise<ResultadoDoDesfazer> {
  const usuario = await garantirUsuario();

  let resultado: ResultadoDoDesfazer;

  // Só a gravação no `try`: uma falha depois dela não pode dizer "nada foi
  // alterado".
  try {
    resultado = await desfazerDecisao(usuario.id);
  } catch (erro) {
    console.error("[revisao] falha ao desfazer a decisão", erro);
    return {
      ok: false,
      erro: "Não conseguimos desfazer. Nada foi alterado — tente de novo.",
    };
  }

  // Também na recusa: a sombra saiu, e o botão precisa apagar.
  revalidatePath("/revisao");

  if (resultado.ok) {
    // O lançamento reaberto volta para a fila e — porque a fila é ordenada por
    // data e você sempre decide o primeiro — volta para o topo dela. Painel e
    // upload contam pendências, e o comparativo mede a cobertura de cada mês —
    // tudo isso também mudou.
    revalidatePath("/dashboard");
    revalidatePath("/upload");
    revalidatePath("/comparativo");
  }

  return resultado;
}
