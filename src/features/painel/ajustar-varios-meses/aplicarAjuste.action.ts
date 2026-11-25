"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { lerPedido } from "./ajuste";
import { aplicarAjuste, type ResultadoDoAjuste } from "./aplicarAjuste.service";

/**
 * O "Aplicar" do "Ajustar vários meses" (spec 18, C4).
 *
 * ⚠ Do cliente vêm **a categoria, os meses, a ação e a contagem que a prévia
 * mostrou**; o `user_id` sai de `garantirUsuario()`. `lerPedido` recusa o que a
 * tela jamais mandaria.
 */
export async function aplicarOAjuste(
  entrada: unknown,
): Promise<ResultadoDoAjuste> {
  const usuario = await garantirUsuario();

  const pedido = lerPedido(entrada);
  if (!pedido.ok) return pedido;

  let resultado: ResultadoDoAjuste;

  // Só a gravação no `try`: uma falha depois dela não pode dizer "nada foi
  // alterado".
  try {
    resultado = await aplicarAjuste(usuario.id, pedido.valor);
  } catch (erro) {
    console.error("[painel] falha ao aplicar o ajuste em vários meses", erro);
    return {
      ok: false,
      erro: "Não conseguimos aplicar agora. Nada foi alterado — tente de novo.",
    };
  }

  if (resultado.ok) {
    /*
     * O que muda de número: o painel e o comparativo (potes), a `/revisao` e o
     * `/upload` (a cobertura e as pendências contam o que sai de `excluido`).
     */
    revalidatePath("/dashboard");
    revalidatePath("/comparativo");
    revalidatePath("/revisao");
    revalidatePath("/upload");
  }

  return resultado;
}
