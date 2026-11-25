import { pessoaDe } from "@/features/classificacao/motor/pessoa";
import type { Criterio } from "@/features/classificacao/motor/regras";
import { trechoEstavel } from "@/features/classificacao/motor/trecho";
import type { Origem } from "@/features/upload/ler-arquivo/formatos";

/**
 * O critério que uma correção sua vira (tarefa D5).
 *
 * ## Por que isto existe num arquivo só
 *
 * Dois lugares precisam da mesma resposta:
 *
 * - a **tela**, que mostra "a regra vai procurar por X" antes de você confirmar;
 * - o **serviço**, que grava a regra quando você confirma.
 *
 * Eu tinha escrito os dois separados, e é exatamente o tipo de duplicação que
 * este projeto evita em toda parte: se divergirem, a tela mostra um texto e o
 * banco guarda outro. Você aprovaria uma regra e receberia outra — o pior erro
 * possível numa pergunta cuja única função é te deixar conferir.
 *
 * ⚠ **`textoDoCriterio` e `chaveDoCriterio` mudaram de casa na D7.** Foram para
 * `motor/chaveDaRegra.ts`, porque o seed também produz regra e precisava da
 * mesma chave — e estava produzindo outra. Ver o arquivo de lá.
 */

/**
 * Numa transferência o que identifica é **quem** (A3); no cartão é o trecho
 * estável (A2).
 *
 * `null` quando não há nada estável — e aí não nasce regra nenhuma, que é
 * melhor do que nascer uma que pegue o que não deve.
 */
export function criterioDaCorrecao(
  descricao: string,
  origem: Origem,
  /**
   * Presente = a regra vale **só para este valor**. Ausente = para qualquer
   * um, que é o que ela sempre fez.
   *
   * Quem decide é você, na tela, e só no caso em que a escolha existe — ver
   * `acharConflito` (`conflito.ts`). Aqui o parâmetro é só o "sim" já tomado.
   */
  valorCentavos?: number,
): Criterio | null {
  const base = criterioBase(descricao, origem);
  if (!base || valorCentavos === undefined) return base;

  // Exata: `minimo === maximo` é o valor que você acabou de ver na tela. Abrir
  // isso numa faixa é uma edição na `/regras`, não uma decisão a tomar agora.
  return {
    ...base,
    minimoCentavos: valorCentavos,
    maximoCentavos: valorCentavos,
  };
}

function criterioBase(descricao: string, origem: Origem): Criterio | null {
  const pessoa = pessoaDe(descricao);
  if (pessoa) return { tipo: "pessoa", nome: pessoa };

  const trecho = trechoEstavel(descricao, origem);
  return trecho ? { tipo: "descricao_contem", termo: trecho } : null;
}
