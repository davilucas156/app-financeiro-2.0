"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { formatoDeMesValido } from "@/lib/mes";
import { declararRenda } from "./rendaDoMes.service";
import { recusaDaRenda } from "./validarRenda";

/**
 * Informar a renda de um mês (tarefa D2).
 *
 * ⚠ O mês e o valor vêm do cliente; o `user_id` sai de `garantirUsuario()`.
 * O formato do mês é conferido aqui **e** no banco (`monthly_income_mes_ck`) —
 * o check recusaria com erro de banco, e conferir antes devolve uma frase em
 * vez de um 500.
 */

export type ResultadoDaRenda = { ok: true } | { ok: false; erro: string };

export type EntradaDaRenda = { mes: string; centavos: number };

export async function informarRenda(
  entrada: EntradaDaRenda,
): Promise<ResultadoDaRenda> {
  const usuario = await garantirUsuario();

  // Entrada malformada (sem `mes` string) não pode chegar ao TypeError do catch
  // genérico: devolve a mesma frase de mês inválido.
  if (typeof entrada?.mes !== "string" || !formatoDeMesValido(entrada.mes)) {
    return { ok: false, erro: "Mês inválido. Recarregue a tela." };
  }

  const recusa = recusaDaRenda(entrada.centavos);
  if (recusa !== null) return { ok: false, erro: recusa };

  try {
    await declararRenda(usuario.id, entrada.mes, entrada.centavos);

    revalidatePath("/dashboard");

    return { ok: true };
  } catch (erro) {
    console.error("[painel] falha ao gravar a renda do mês", erro);
    return {
      ok: false,
      erro: "Não conseguimos salvar. Nada foi alterado — tente de novo.",
    };
  }
}
