/**
 * Qual pote abre sozinho quando o painel é aberto por um link do comparativo
 * (spec 18, tarefa B3).
 *
 * O link é `/dashboard?mes=2026-08&pote=<slug>`, e o `pote` **vem da URL, logo
 * do cliente**. Mesma disciplina do `?mes=` e do `?ano=`: ele é conferido contra
 * os potes **da própria conta** antes de virar qualquer coisa.
 *
 * ⚠ **Pote que não existe devolve `undefined`, e não erro.** O painel abre
 * normal, com todos fechados. Um link velho (pote apagado, slug digitado à mão)
 * não pode transformar a tela do mês numa tela de falha.
 *
 * ⚠ **Só texto único vale.** `?pote=a&pote=b` chega como array, e escolher um
 * dos dois seria adivinhar o que a pessoa quis.
 *
 * ⚠ **O que sai é o `slug` da própria conta, nunca o texto recebido.** Quem usa
 * o resultado compara com o `slug` dos potes e não tem como receber outra coisa.
 */
export function poteAbertoNaChegada(
  pedido: string | string[] | undefined,
  potes: { slug: string }[],
): string | undefined {
  if (typeof pedido !== "string") return undefined;

  return potes.find((p) => p.slug === pedido)?.slug;
}
