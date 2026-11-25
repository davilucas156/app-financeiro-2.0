/**
 * O valor de renda que veio do cliente serve? Puro, fora da action porque um
 * arquivo `"use server"` só exporta funções assíncronas — e a borda precisa de
 * teste.
 */

/** O maior valor que ainda é digitação plausível: R$ 10 milhões. */
export const TETO_CENTAVOS = 1_000_000_000;

/** A frase da recusa, ou `null` quando o valor pode ser gravado. */
export function recusaDaRenda(centavos: unknown): string | null {
  if (
    typeof centavos !== "number" ||
    !Number.isInteger(centavos) ||
    centavos < 0
  ) {
    return "Escreva um valor válido.";
  }

  /*
   * O teto não é regra de negócio, é defesa contra dedo escorregado.
   *
   * Um zero a mais na renda divide todas as metas por dez e o painel fica
   * plausível — nenhuma barra estoura, tudo parece sob controle. É o erro
   * silencioso que esta tela existe para não cometer.
   */
  if (centavos > TETO_CENTAVOS) {
    return "Esse valor parece alto demais. Confira antes de salvar.";
  }

  return null;
}
