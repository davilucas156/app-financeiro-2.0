"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import {
  desfazerAjuste,
  type ResultadoDoDesfazerAjuste,
} from "./desfazerAjuste.service";

/**
 * O "Desfazer" do "Ajustar vários meses" (spec 18, C5).
 *
 * ⚠ **Não recebe nada do cliente**: o ajuste que volta, e o estado de cada
 * lançamento, saem de `ajuste_em_lote` sob o `user_id` da sessão.
 */
export async function desfazerOAjuste(): Promise<ResultadoDoDesfazerAjuste> {
  const usuario = await garantirUsuario();

  let resultado: ResultadoDoDesfazerAjuste;

  try {
    resultado = await desfazerAjuste(usuario.id);
  } catch (erro) {
    console.error("[painel] falha ao desfazer o ajuste", erro);
    return {
      ok: false,
      erro: "Não conseguimos desfazer agora. Nada foi alterado — tente de novo.",
    };
  }

  if (resultado.ok) {
    revalidatePath("/dashboard");
    revalidatePath("/comparativo");
    revalidatePath("/revisao");
    revalidatePath("/upload");
  }

  return resultado;
}
