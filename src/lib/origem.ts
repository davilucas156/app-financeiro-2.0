/**
 * De onde veio um lançamento ou um envio: a conta ou o cartão.
 *
 * Fica em `lib/` e não junto de quem monta a lista de envios porque três telas
 * nomeiam a mesma coluna (a lista de envios, a revisão e a remoção do mês), e
 * uma tela que só quer a palavra não deve trazer, no pacote do cliente, um
 * módulo com `Intl` e consulta (T134, D46).
 *
 * ⚠ **Uma tradução só.** Escrever "conta"/"cartão" de novo numa tela seria a
 * segunda tradução da mesma coluna: no dia em que uma mudasse, duas telas
 * passariam a chamar a mesma coisa por nomes diferentes.
 */
export type OrigemDoExtrato = "csv_conta" | "csv_cartao";

const ROTULO_DE_ORIGEM: Record<OrigemDoExtrato, string> = {
  csv_conta: "conta",
  csv_cartao: "cartão",
};

export function rotuloDeOrigem(origem: OrigemDoExtrato): string {
  return ROTULO_DE_ORIGEM[origem];
}
