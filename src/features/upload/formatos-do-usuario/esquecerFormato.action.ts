"use server";

import { revalidatePath } from "next/cache";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import { ehUuid } from "@/lib/uuid";
import { apagarFormato } from "./formatosDoUsuario.service";

export type RespostaDeEsquecer = { ok: true } | { ok: false; erro: string };

const NAO_ENCONTRADO = "Formato não encontrado.";

export async function esquecerFormato(id: string): Promise<RespostaDeEsquecer> {
  // Fora do `try`: o `redirect` dela é uma exceção, e não pode ser engolido.
  const usuario = await garantirUsuario();

  if (!ehUuid(id)) return { ok: false, erro: NAO_ENCONTRADO };

  try {
    const apagado = await apagarFormato(usuario.id, id);
    if (!apagado) return { ok: false, erro: NAO_ENCONTRADO };
  } catch (erro) {
    console.error("[formatos] falha ao esquecer um formato", erro);
    return {
      ok: false,
      erro: "Não conseguimos esquecer este formato. Nada foi alterado — tente de novo.",
    };
  }

  revalidatePath("/formatos");
  revalidatePath("/upload");

  return { ok: true };
}
