import type { Direcao } from "@/features/upload/ler-arquivo/lancamentos";

/**
 * O que o servidor do painel entrega para a tela.
 *
 * Mora fora do `poteNoPainel.ts` porque é o contrato entre as duas pontas: o
 * serviço monta, a tela desenha, e a troca de categoria e o comparativo usam
 * partes dele sem ter nada a ver com a legenda do cartão.
 */

export type CategoriaNoPainel = {
  id: string;
  nome: string;
  emoji: string;
  totalCentavos: number;
  lancamentos: number;
};

export type LancamentoNoPainel = {
  id: string;
  data: string;
  descricao: string;
  valorCentavos: number;
  direcao: Direcao;
  categoriaId: string;
  categoriaNome: string;
  categoriaEmoji: string;
  /**
   * A frase que responde "por que isso caiu aqui?" (C3).
   *
   * Seis meses depois, a resposta tem de estar na tela — e não num `join` que
   * ninguém vai escrever.
   */
  procedencia: string;
  /**
   * A classificação veio de uma regra? (D4 da spec 04)
   *
   * A procedência acima é frase para ler; esta é o sinal para decidir. Trocar
   * a categoria de um lançamento que veio de regra precisa avisar que **a
   * regra continua valendo** — e "a frase começa com 'uma regra'" seria uma
   * condição de tela apoiada em texto.
   */
  veioDeRegra: boolean;
  /** Par de valor idêntico dentro do pote (A4). */
  conferir: boolean;
  /**
   * Entrada que é você movendo dinheiro entre contas suas, num pote de gasto.
   * Ela está na lista, mas **não abate** o pote — a tela precisa dizer isso,
   * senão a soma parece não fechar com a lista.
   */
  deVoceMesmo: boolean;
  /**
   * Está numa categoria de repasse (D132): fica na lista, mas **não entra em
   * nenhum valor** — nem no total do pote, nem no "Entrou" e no "Saiu". A tela
   * diz isso, senão a soma parece não fechar com a lista.
   */
  naoConta: boolean;
};

export type PoteNoPainel = {
  id: string;
  slug: string;
  nome: string;
  emoji: string;
  /** Hex ou `var(--color-…)`, direto do banco — nunca token do Tailwind. */
  cor: string;
  tipo: "gasto" | "renda";
  percentual: number | null;
  /** "eventual", "sem meta" — o texto que `potes-padrao.ts` guarda. */
  observacao: string | null;
  totalCentavos: number;
  lancamentos: number;
  categorias: CategoriaNoPainel[];
  lista: LancamentoNoPainel[];
};
