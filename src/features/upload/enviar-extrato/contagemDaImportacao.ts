/**
 * A conta do resumo da importação (tarefa D2).
 *
 * ⚠ O nome é `contagem` e não `resumo` porque `ResumoDaImportacao.tsx` mora ao
 * lado: dois arquivos diferindo só na caixa colidem em sistema de arquivos
 * que não distingue maiúscula — o `tsc` pegou.
 *
 * Puro, e num `.ts` de propósito: o componente é `.tsx` e o Vitest só olha
 * `.ts`. A composição de "para decidir" é exatamente o tipo de soma que ganha
 * uma parcela nova daqui a dois meses e ninguém percebe — mesmo movimento de
 * `exibirEnvio.ts` na spec 02.
 */

/**
 * ⚠ **O total importado não está aqui, e não é esquecimento.** Ele esteve: era
 * um campo escrito pela tela e lido por ninguém. As duas funções abaixo tratam
 * da **fila de decisão**, e o total não entra nela.
 *
 * Quem distingue "nada foi importado" de "tudo classificado" é a tela, com o
 * total que ela já tem em mãos — e tem de ser lá: `tudoResolvido` é verdadeiro
 * nos dois casos, e mandar quem importou zero linhas para a `/revisao` seria o
 * caminho inútil que a spec 02 consertou.
 */
export type ContagemDaImportacao = {
  /** O motor bateu regra (D1). */
  classificados: number;
  /** Nenhuma regra bateu: você escolhe a categoria. */
  pendentes: number;
  /**
   * Lançamentos que saíram da conta do mês (par que se anula, ou entrada sua
   * vinda de outra conta sua). **Não pedem decisão**: são gravados como
   * `excluido` e ficam em "Fora da conta" no painel (D122).
   */
  pares: number;
  /** Classificados de valor alto: a regra bateu, você confirma (D1). */
  conferir: number;
  /** Pagamento de fatura e afins: entram, mas fora do cálculo. */
  excluidos: number;
};

/**
 * Quantos lançamentos **esperam por você** em `/revisao`.
 *
 * ⚠ Não é só `pendentes`. A Etapa 2 escreveu "30 classificados · 17 para
 * decidir", mas 17 é só quem não achou regra. Soma-se o de valor alto (D1):
 * os dois caem na mesma tela, a `/revisao`.
 *
 * ⚠ **Os pares que saíram da conta não entram (D122).** Eles são gravados como
 * `excluido`, e `naFilaDeRevisao` deixa `excluido` de fora: contá-los aqui
 * mostrava "23 para decidir" e levava a uma `/revisao` com 17, a mentira por
 * omissão que a D6 da spec 02 já tinha consertado em duas telas. Eles têm o
 * cartão deles no resumo, com o caminho para "Fora da conta".
 *
 * **Os de valor alto contam duas vezes de propósito:** eles estão em
 * `classificados` e aqui. A sobreposição é real — foram classificados **e**
 * pedem confirmação — e a tela diz isso em palavras em vez de escolher um dos
 * dois lados e esconder o outro.
 */
export function paraDecidir(c: ContagemDaImportacao): number {
  return c.pendentes + c.conferir;
}

/** Nada pendente: a tela diz que acabou e **não** oferece link para lugar vazio. */
export function tudoResolvido(c: ContagemDaImportacao): boolean {
  return paraDecidir(c) === 0;
}
