"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { lerCarimbo } from "./ajuste";
import {
  desfazerAjuste,
  type ResultadoDoDesfazerAjuste,
} from "./desfazerAjuste.service";

/**
 * O "Desfazer" do "Ajustar vários meses" (spec 18, C5).
 *
 * ⚠ **Do cliente vem só o carimbo** do ajuste que a tela mostra (`lerCarimbo`).
 * O estado de cada lançamento sai de `ajuste_em_lote` sob o `user_id` da sessão.
 */
export async function desfazerOAjuste(
  entrada: unknown,
): Promise<ResultadoDoDesfazerAjuste> {
  const usuario = await garantirUsuario();

  const carimbo = lerCarimbo(entrada);
  if (!carimbo.ok) return carimbo;

  let resultado: ResultadoDoDesfazerAjuste;

  try {
    resultado = await desfazerAjuste(usuario.id, carimbo.valor);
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
