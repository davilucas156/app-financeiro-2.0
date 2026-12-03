import type { PoteNoPainel } from "./painelDoMes.types";

/**
 * Como a tela lê um pote do painel (tarefas B2 e B3).
 *
 * Puro, e num `.ts` de propósito: os componentes são `.tsx` e o Vitest só olha
 * `.ts`. A decisão que vale teste é `estadoDoPote` — os quatro estados que a
 * tela precisa distinguir **sem ler o número**.
 */

/**
 * Os quatro estados, mais o normal.
 *
 * ⚠ **Vazio, zerado e negativo mostrariam "R$ 0,00" numa tela descuidada**, e
 * significam coisas diferentes:
 *
 * | | O que aconteceu |
 * |---|---|
 * | `vazio` | Nada caiu aqui |
 * | `negativo` | Num pote de gasto, reembolso maior que o gasto; num de renda, saiu mais do que entrou |
 * | `normal` com zero | A soma deu zero com lançamento na lista: entrou e saiu o mesmo, ou é transferência sua, que não abate |
 *
 * A ordem das perguntas importa: **vazio vem antes de tudo**, porque um pote
 * sem lançamento nenhum não estourou coisa alguma, e "sem meta" vem antes de
 * comparar com a meta que não existe.
 */
export type EstadoDoPote =
  "vazio" | "sem-meta" | "negativo" | "estourado" | "normal";

export function estadoDoPote(
  pote: Pick<PoteNoPainel, "percentual" | "totalCentavos" | "lancamentos">,
  metaCentavos: number | null,
): EstadoDoPote {
  if (pote.lancamentos === 0) return "vazio";
  if (pote.totalCentavos < 0) return "negativo";
  if (pote.percentual === null || metaCentavos === null) return "sem-meta";
  if (pote.totalCentavos > metaCentavos) return "estourado";

  return "normal";
}

/**
 * A linha embaixo da barra, em uma frase.
 *
 * `potes-padrao.ts` é explícito e a regra vale aqui: **nunca mostrar "0%"** num
 * pote que não tem meta. Sem meta não há percentual nenhum a mostrar — há uma
 * observação ("eventual", "sem meta"), que é outra coisa.
 *
 * ⚠ **Meta zerada não é falta de meta** (D131): o pote tem percentual, e a meta
 * deu R$ 0,00 porque ele é 0% ou a renda do mês é zero. Chamar de "sem meta"
 * contradizia o vermelho de estourado e o "meta R$ 0,00" do mesmo cartão.
 */
export function legendaDoPote(
  estado: EstadoDoPote,
  pote: Pick<PoteNoPainel, "observacao" | "tipo">,
  fracao: number | null,
): string {
  switch (estado) {
    case "vazio":
      return "nada caiu aqui este mês";
    case "sem-meta":
      return pote.observacao ?? "sem meta";
    case "negativo":
      // O total vem orientado pelo tipo: negativo na renda é o contrário.
      return pote.tipo === "renda"
        ? "saiu mais do que entrou"
        : "devolveram mais do que saiu";
    default:
      // Em `normal` e `estourado` há meta; sem fração, ela é zero.
      return fracao === null
        ? "meta está zerada"
        : `${porcentagemDaMeta(fracao)}% da meta`;
  }
}

/**
 * ⚠ **O arredondamento não cruza a meta.** A cor compara centavos: R$ 1.200,01
 * numa meta de R$ 1.200,00 é vermelho, e "100% da meta" ao lado diria que não
 * passou. Só a meta exata mostra 100%.
 */
function porcentagemDaMeta(fracao: number): number {
  const arredondada = Math.round(fracao * 100);

  if (fracao > 1) return Math.max(101, arredondada);
  if (fracao < 1) return Math.min(99, arredondada);

  return 100;
}
