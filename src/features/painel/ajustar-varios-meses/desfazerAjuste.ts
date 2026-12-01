import type { Acao } from "./ajuste";
import type { ItemDoAjuste } from "./itemDoAjuste";

/**
 * Quando o "Desfazer" do ajuste em vários meses ainda pode acontecer.
 *
 * Puro, e fora do serviço, para ter teste — como o `desfazer.ts` da revisão.
 */

/** O que a guarda lê de cada lançamento, como ele está agora. */
export type LancamentoAgora = {
  id: string;
  categoriaId: string | null;
  classificadoEm: Date | null;
  tiradoPorVoceEm: Date | null;
};

/**
 * O ajuste ainda é a última palavra sobre **todos** os lançamentos?
 *
 * Cada lançamento gravado pelo ajuste carrega o `instante` dele
 * (`classificado_em` ao mover, `tirado_por_voce_em` ao tirar). Quem já não o
 * tem foi mexido depois.
 *
 * ⚠ **Ao tirar, o instante não basta** (T137). Apagar uma categoria movendo
 * para outra leva junto os excluídos e **não toca** em `tirado_por_voce_em`. Só
 * com o instante, o desfazer passava, não achava a categoria antiga e devolvia
 * tudo pendente e sem categoria: a escolha nova sumia, e a tela dizia
 * "Desfeito". Como tirar não muda a categoria, ela tem de ser a de antes.
 *
 * Ao mover, o instante basta: quem troca a categoria troca `classificado_em`.
 * ⚠ Um caminho novo que grave só uma das duas colunas precisa passar por aqui.
 *
 * Recebe só os lançamentos que **ainda existem** (um envio removido leva os
 * dele). Lista vazia é `false`: não há o que desfazer.
 */
export function oAjusteAindaVale(
  ajuste: { acao: Acao; instante: Date; itens: ItemDoAjuste[] },
  atuais: LancamentoAgora[],
): boolean {
  const instante = ajuste.instante.getTime();
  const antes = new Map(ajuste.itens.map((i) => [i.id, i]));

  return (
    atuais.length > 0 &&
    atuais.every((atual) => {
      const item = antes.get(atual.id);

      if (!item) return false;

      return ajuste.acao === "mover"
        ? atual.classificadoEm?.getTime() === instante
        : atual.tiradoPorVoceEm?.getTime() === instante &&
            atual.categoriaId === item.categoriaId;
    })
  );
}
