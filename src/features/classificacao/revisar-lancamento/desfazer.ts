import type { decisionUndo, StatusDoLancamento } from "@/db/schema";

/**
 * O que o "Voltar" decide sem tocar no banco (tarefa D6): o aviso que a tela
 * mostra, se o desfazer ainda pode acontecer e o que ele grava.
 *
 * Puro, e num arquivo próprio pela mesma razão de `pendentes.ts`: o serviço é
 * `server-only`, o botão é componente de cliente, e o que tem decisão dentro é
 * o que precisa de teste.
 */

export type Sombra = typeof decisionUndo.$inferSelect;

/**
 * O lançamento ainda está como a decisão o deixou?
 *
 * Se não está, alguém mexeu nele depois — um ajuste em vários meses, um "trazer
 * de volta", uma categoria apagada — e restaurar a sombra pisaria nessa escolha
 * mais nova sem avisar. É a mesma garantia do desfazer do ajuste em lote.
 *
 * ⚠ **Três colunas, e não só o instante.** Tirar do cálculo em lote deixa
 * `classificado_em` como estava, e só aparece em `status` e
 * `tirado_por_voce_em`. "Trazer de volta" depois de um "Fora do cálculo" também.
 *
 * Sombra sem as duas colunas é anterior a elas: não há com o que comparar, e o
 * "Voltar" segue como sempre foi. Com uma preenchida e a outra não, o registro
 * está torto e o "Voltar" recusa (T111).
 */
export function aindaComoADecisaoDeixou(
  atual: {
    classificadoEm: Date | null;
    status: StatusDoLancamento;
    tiradoPorVoceEm: Date | null;
  },
  sombra: Pick<Sombra, "decididoEm" | "statusDepois">,
): boolean {
  if (sombra.decididoEm === null && sombra.statusDepois === null) return true;
  if (sombra.decididoEm === null || sombra.statusDepois === null) return false;

  const instante = sombra.decididoEm.getTime();

  if (atual.classificadoEm?.getTime() !== instante) return false;
  if (atual.status !== sombra.statusDepois) return false;

  // Só o "Fora do cálculo" preenche `tirado_por_voce_em`, e com o mesmo instante.
  return sombra.statusDepois === "excluido"
    ? atual.tiradoPorVoceEm?.getTime() === instante
    : atual.tiradoPorVoceEm === null;
}

export type RumoDoDesfazer =
  "restaurar" | "nada-para-desfazer" | "mudou-depois";

/**
 * O que o "Voltar" faz com o lançamento que leu, já travado (T104).
 *
 * É a decisão inteira, sem banco: o serviço só executa o que ela devolve.
 * `undefined` é o lançamento que sumiu (o envio foi removido, por exemplo).
 */
export function rumoDoDesfazer(
  atual:
    | {
        classificadoEm: Date | null;
        status: StatusDoLancamento;
        tiradoPorVoceEm: Date | null;
      }
    | undefined,
  sombra: Pick<Sombra, "decididoEm" | "statusDepois">,
): RumoDoDesfazer {
  if (!atual) return "nada-para-desfazer";

  return aindaComoADecisaoDeixou(atual, sombra) ? "restaurar" : "mudou-depois";
}

const CATEGORIA_APAGADA =
  "a categoria deste lançamento foi apagada antes de você voltar";

/**
 * As colunas de volta — com uma guarda.
 *
 * ⚠ **Se a categoria da sombra foi apagada entre decidir e desfazer**, o
 * `on delete set null` da `decision_undo` já a zerou, e restaurar
 * `classificado_por` com `categoria_id` nulo bateria no
 * `transactions_classificacao_ck`.
 *
 * Nesse caso o lançamento volta **pendente, limpo e dizendo por quê**: a
 * categoria não existe mais, não há para onde voltar. O sinal de que foi
 * apagada é a sombra ter procedência sem ter categoria. Quem **nunca** teve
 * categoria volta com o status e o motivo que tinha.
 *
 * ⚠ **`tirado_por_voce_em` sempre zera** (spec 18): reabrir um lançamento que
 * você tinha tirado do cálculo o tira de `excluido`, e o
 * `transactions_tirado_por_voce_ck` recusa a coluna preenchida fora dele.
 */
export function restaurar(sombra: Sombra) {
  if (sombra.categoriaId === null) {
    const apagada = sombra.classificadoPor !== null;

    return {
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      fonteDaSugestao: null,
      classificadoEm: null,
      status: apagada ? ("revisao_pendente" as const) : sombra.status,
      motivo: apagada ? CATEGORIA_APAGADA : sombra.motivo,
      tiradoPorVoceEm: null,
    };
  }

  return {
    categoriaId: sombra.categoriaId,
    classificadoPor: sombra.classificadoPor,
    regraId: sombra.regraId,
    regraChave: sombra.regraChave,
    fonteDaSugestao: sombra.fonteDaSugestao,
    classificadoEm: sombra.classificadoEm,
    status: sombra.status,
    motivo: sombra.motivo,
    tiradoPorVoceEm: null,
  };
}

/** A sombra da última decisão, do jeito que a tela precisa vê-la. */
export type PodeVoltar = {
  /**
   * De qual lançamento o botão está falando. Volta no toque só para o servidor
   * **conferir** que a sombra ainda é essa (T111), nunca para escolher.
   */
  transactionId: string;
  /** A descrição do lançamento que vai reabrir. */
  descricao: string;
  /** Aquela decisão criou uma regra? */
  regraCriada: boolean;
  /** Quantos irmãos a regra pegou junto. */
  irmaos: number;
};

/**
 * A sombra lida com o lançamento vivo → o que o botão recebe, ou `null` quando
 * o "Voltar" recusaria (T111): botão aceso que só sabe dizer não é pior que
 * apagado.
 */
export function podeVoltar(
  linha:
    | (PodeVoltar &
        Pick<Sombra, "decididoEm" | "statusDepois"> &
        Parameters<typeof aindaComoADecisaoDeixou>[0])
    | undefined,
): PodeVoltar | null {
  if (!linha || !aindaComoADecisaoDeixou(linha, linha)) return null;

  const { transactionId, descricao, regraCriada, irmaos } = linha;

  return { transactionId, descricao, regraCriada, irmaos };
}

/**
 * O aviso que aparece **antes** de tocar em "Voltar".
 *
 * ## Por que ele existe
 *
 * Desfazer reabre **um** lançamento. Se aquela decisão criou uma regra, a regra
 * fica, e os irmãos que ela pegou seguem classificados — é o que a D6 manda
 * ("desfazer uma classificação não é desfazer o aprendizado"), e é
 * surpreendente se ninguém disser.
 *
 * Avisar depois seria explicar um susto. Avisar antes é informação.
 *
 * ## Por que ele some quando não há regra
 *
 * Decisão sem regra desfaz inteira, sem sobra. Um aviso ali não explicaria
 * nada — só gastaria a atenção que o aviso de verdade vai precisar.
 */
export function avisoDoVoltar(voltar: PodeVoltar | null): string | null {
  if (!voltar || !voltar.regraCriada) return null;

  if (voltar.irmaos === 0) {
    return "Voltar reabre o lançamento anterior. A regra que você criou continua valendo.";
  }

  const outros =
    voltar.irmaos === 1
      ? "o outro que ela pegou segue classificado"
      : `os outros ${voltar.irmaos} que ela pegou seguem classificados`;

  return `Voltar reabre o lançamento anterior. A regra que você criou continua valendo, e ${outros}.`;
}
