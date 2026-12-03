import {
  casarRegra,
  type AlvoDaRegra,
  type Regra,
} from "@/features/classificacao/motor/regras";

/**
 * A prioridade que a regra recém-gravada precisa para valer no lançamento que a
 * motivou (T156), ou `null` quando ela já vence.
 *
 * ⚠ **"Sempre" tem de valer.** A regra nova entra na faixa das correções, e uma
 * regra antiga de **outro critério** pode empatar ali e ganhar o desempate: a
 * pessoa respondia "sempre" e o mês seguinte caía no destino antigo, calado.
 * Menor vence, então um abaixo de quem está ganhando resolve.
 */
export function prioridadeParaVencer(
  regras: Regra[],
  regraId: string,
  alvo: AlvoDaRegra,
): number | null {
  const vencedora = casarRegra(regras, alvo);
  if (!vencedora || vencedora.id === regraId) return null;

  return vencedora.prioridade - 1;
}
