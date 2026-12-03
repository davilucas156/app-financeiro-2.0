"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { desfazerEnvio } from "@/features/upload/desfazer-envio/desfazerEnvio.action";
import type { ResultadoDesfazer } from "@/features/upload/desfazer-envio/respostaDoDesfazer";
import {
  fraseDosMeses,
  type EnvioExibido,
} from "@/features/upload/enviar-extrato/exibirEnvio";
import { erroDoActionState } from "@/lib/erroDoActionState";
import { rotuloDeMes } from "@/lib/mes";
import { contar } from "@/lib/plural";

/**
 * A confirmação do "Desfazer" de um envio (tarefas B3 e D5).
 *
 * ⚠ **Mora num filho que só existe enquanto a confirmação está aberta** (T129).
 * O `useActionState` não tem "zerar": com ele na linha, o erro de uma tentativa
 * velha reaparecia ao reabrir a caixa, antes de qualquer toque. Aqui, fechar
 * desmonta o componente e leva o resultado junto.
 *
 * ⚠ **O foco vai para o "Cancelar" ao abrir** — o caminho seguro, e o que o
 * teclado e o leitor de tela encontram primeiro. Quem devolve o foco ao
 * "Desfazer" ao fechar é a linha, que é quem tem o botão.
 */
export function ConfirmarDesfazerEnvio({
  envio,
  aoCancelar,
  aoApagar,
}: {
  envio: EnvioExibido;
  aoCancelar: () => void;
  /** O envio saiu: a linha para de pedir confirmação, mesmo antes da lista. */
  aoApagar: () => void;
}) {
  const [resultado, agir, apagando] = useActionState<
    ResultadoDesfazer | null,
    FormData
  >(async (anterior, dados) => {
    const resposta = await desfazerEnvio(anterior, dados);
    if (resposta.ok) aoApagar();
    return resposta;
  }, null);

  const mes = rotuloDeMes(envio.mes);
  const quantos = contar(envio.lancamentos, "lançamento", "lançamentos");
  const erro = erroDoActionState(resultado);
  const um = envio.lancamentos === 1;
  // Envio que cruza a virada do mês (D130): apagar leva as linhas de todos.
  const meses = fraseDosMeses(envio.porMes);

  return (
    <form action={agir}>
      {/*
        O id viaja no formulário, e não numa variável de closure, para o
        servidor receber sempre o mesmo dado — venha o envio de onde vier.
        Ele não autoriza nada sozinho: quem decide é o `user_id` da sessão.
      */}
      <input type="hidden" name="importId" value={envio.id} />

      {/*
        A confirmação diz **o que** vai sumir, com número, mês e arquivo.
        Um "tem certeza?" genérico pede certeza sem dar a informação que
        ela exige.
      */}
      <div
        role="alert"
        className="mt-3 rounded-card border border-red/20 bg-red/8 p-4"
      >
        <p className="text-xs font-bold text-red">
          {meses
            ? `Apagar ${quantos} de ${envio.porMes.length} meses?`
            : `Apagar ${quantos} de ${mes}?`}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-dim">
          {um ? "Veio" : "Vieram"} de {envio.nomeArquivo}, enviado em{" "}
          {envio.enviadoEm}
          {meses ? ` — ${meses}` : ""}. Só {um ? "este some" : "estes somem"} —
          o que veio de outros arquivos fica. Se algum era um lado de repasse, o
          outro lado volta para a revisão. Dá para enviar o mesmo arquivo de
          novo depois.
        </p>

        <div className="mt-4 flex gap-2">
          <Button
            variant="secondary"
            className="text-xs"
            disabled={apagando}
            onClick={aoCancelar}
            autoFocus
          >
            Cancelar
          </Button>

          {/* `loading` desabilita: o duplo toque não dispara duas vezes.
              Se ainda assim disparar, a segunda deleção não acha nada. */}
          <Button
            type="submit"
            loading={apagando}
            className="bg-red text-bg enabled:hover:bg-red/80 text-xs"
          >
            {apagando ? "Apagando…" : "Apagar"}
          </Button>
        </div>

        {erro && (
          <p className="mt-3 text-xs leading-relaxed text-red">{erro}</p>
        )}
      </div>
    </form>
  );
}
