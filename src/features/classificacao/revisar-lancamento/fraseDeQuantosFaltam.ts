/** "falta 1" / "faltam 17". Num `.ts` porque o Vitest só olha `.ts`. */
export function fraseDeQuantosFaltam(total: number): string {
  return total === 1 ? "falta 1" : `faltam ${total}`;
}
