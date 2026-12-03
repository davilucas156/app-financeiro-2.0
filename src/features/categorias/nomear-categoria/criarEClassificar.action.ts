"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { ehUuid } from "@/lib/uuid";
import {
  criarEClassificar,
  type ResultadoDeCriarEClassificar,
} from "./criarEClassificar.service";

/**
 * O que o "+ Nova categoria" da revisão chama (tarefa D2).
 *
 * ⚠ Do cliente vêm o nome, o emoji e dois ids. O `user_id` sai de
 * `garantirUsuario()`, e pote e lançamento são conferidos contra ele no
 * serviço.
 */
export async function criarEUsarAqui(entrada: {
  nome: string;
  emoji: string;
  poteId: string;
  lancamentoId: string;
  categoriaVista: string | null;
}): Promise<ResultadoDeCriarEClassificar> {
  if (
    !entrada ||
    !ehUuid(entrada.poteId) ||
    !ehUuid(entrada.lancamentoId) ||
    (entrada.categoriaVista !== null && !ehUuid(entrada.categoriaVista))
  ) {
    return { ok: false, erro: "Não entendi esse pedido. Recarregue a tela." };
  }

  const usuario = await garantirUsuario();

  let resultado: ResultadoDeCriarEClassificar;

  // Só a gravação no `try`: uma falha depois dela não pode dizer "nada foi
  // salvo".
  try {
    resultado = await criarEClassificar(usuario.id, entrada);
  } catch (erro) {
    console.error("[revisao] falha ao criar e classificar", erro);
    return {
      ok: false,
      erro: "Não conseguimos criar. Nada foi salvo — tente de novo.",
    };
  }

  // Na recusa a tela está atrasada, e a fila precisa vir de novo (T111).
  if (!resultado.ok) revalidatePath("/revisao");

  if (resultado.ok) {
    // A revisão avança sozinha: o que foi decidido some da fila. O painel
    // ganhou uma categoria e perdeu uma pendência; a `/categorias` ganhou
    // uma linha; o upload conta pendências.
    revalidatePath("/revisao");
    revalidatePath("/dashboard");
    revalidatePath("/upload");
    revalidatePath("/categorias");
  }

  return resultado;
}
