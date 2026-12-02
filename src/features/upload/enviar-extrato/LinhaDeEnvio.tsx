"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmarDesfazerEnvio } from "@/features/upload/enviar-extrato/ConfirmarDesfazerEnvio";
import type { EnvioExibido } from "@/features/upload/enviar-extrato/exibirEnvio";
import {
  LinhasIgnoradas,
  rotuloDeIgnoradas,
} from "@/features/upload/enviar-extrato/LinhasIgnoradas";
import { rotuloDeMes } from "@/lib/mes";
import { contar } from "@/lib/plural";

/**
 * Uma linha do histórico, com o desfazer ligado (tarefas B3 e D5).
 *
 * É o **único** pedaço de cliente da lista, e existe por um motivo só: lembrar
 * se esta linha está pedindo confirmação. Isso é estado de tela — não existe no
 * servidor e não vale um parâmetro na URL.
 *
 * Nada de lógica aqui. Quem apaga é a server action, com o `user_id` da
 * sessão; daqui sai apenas o id do envio.
 */
export function LinhaDeEnvio({ envio }: { envio: EnvioExibido }) {
  const [pediuConfirmacao, setConfirmando] = useState(false);
  const [apagado, setApagado] = useState(false);

  // Depois de apagar com sucesso a confirmação some, mesmo que a linha ainda
  // fique na tela por um instante até a lista ser revalidada.
  const confirmando = pediuConfirmacao && !apagado;

  /*
   * Fechar a confirmação devolve o foco ao "Desfazer": o botão que estava sob o
   * dedo some quando ela abre, e o foco ficaria perdido (T129). Só depois do
   * "Cancelar", e não ao montar a linha.
   */
  const devolverOFoco = useRef(false);

  useEffect(() => {
    if (!confirmando && devolverOFoco.current) {
      devolverOFoco.current = false;
      document.getElementById(`desfazer-envio-${envio.id}`)?.focus();
    }
  }, [confirmando, envio.id]);

  const mes = rotuloDeMes(envio.mes);
  const quantos = contar(envio.lancamentos, "lançamento", "lançamentos");

  return (
    <li className="rounded-card border border-border bg-card px-4 py-3.5">
      {/* Empilha no celular: mês, arquivo e botão lado a lado em 360px
          espremeriam o nome do arquivo até sumir. */}
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-sm font-bold">{mes}</span>
        <span className="font-mono text-4xs tracking-[1px] text-dim uppercase">
          {envio.rotuloDeOrigem}
        </span>
      </div>

      <p className="mt-1 truncate font-mono text-3xs text-dim">
        {envio.nomeArquivo}
      </p>

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="font-mono text-2xs text-dim">
          {quantos} · {envio.enviadoEm}
        </span>

        {!confirmando && (
          <Button
            variant="secondary"
            className="shrink-0 px-3.5 text-xs"
            id={`desfazer-envio-${envio.id}`}
            onClick={() => setConfirmando(true)}
            aria-label={`Desfazer a importação de ${mes}, ${quantos}`}
          >
            Desfazer
          </Button>
        )}
      </div>

      {/*
        As linhas que ficaram de fora, com o motivo — meses depois, não só no
        instante do envio. Fechado por padrão: é informação de conferência, não
        o assunto principal da linha.

        `<details>` nativo e não estado meu: abre e fecha sem JavaScript, e o
        leitor de tela já sabe anunciar que é uma seção expansível.
      */}
      {envio.ignoradas.length > 0 && (
        <details className="mt-3 border-t border-border pt-3">
          <summary className="cursor-pointer font-mono text-2xs text-gold marker:text-dim">
            {rotuloDeIgnoradas(envio.ignoradas.length)}
          </summary>
          <LinhasIgnoradas linhas={envio.ignoradas} className="mt-2" />
        </details>
      )}

      {confirmando && (
        <ConfirmarDesfazerEnvio
          envio={envio}
          aoCancelar={() => {
            devolverOFoco.current = true;
            setConfirmando(false);
          }}
          aoApagar={() => setApagado(true)}
        />
      )}
    </li>
  );
}
