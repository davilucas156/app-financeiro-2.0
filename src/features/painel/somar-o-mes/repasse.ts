import { chaveDaCategoria } from "@/features/classificacao/motor/chaveDaCategoria";

/**
 * Repasse não conta como entrada nem como saída (D132).
 *
 * Decisão do Davi, em 02/12/2026: dinheiro que só **passa** por você — um
 * repasse recebido, ou um repasse ou empréstimo enviado — não é renda e não é
 * gasto. Hoje o app já tira de cena o repasse que se anula sozinho (os pares,
 * `excluido`); isto cobre o que **você mesmo** classificou nas duas categorias
 * padrão de repasse.
 *
 * ## O que "não conta" quer dizer
 *
 * O lançamento **continua no pote** e continua na lista, marcado; só não entra
 * em nenhum valor: nem no "Entrou" e no "Saiu" do topo, nem no total do pote e
 * da categoria, nem na cobertura, nem no comparativo. É o mesmo desenho de
 * `entradaNaoAbate` (a transferência sua), e pelo mesmo motivo: ele foi posto ali
 * por você, e tirá-lo da vista em silêncio seria o app decidindo por você.
 *
 * ## Como o app reconhece um repasse
 *
 * Pelo **slug** das duas categorias padrão, e não pelo nome: renomear a
 * categoria não mexe nele (spec 05). Categoria que você criou por conta própria,
 * com outro nome, **não** é reconhecida; se isso passar a importar, o caminho é
 * uma marca na própria categoria.
 *
 * Pura, sem `server-only`, para a soma do painel (TypeScript) e o comparativo
 * (SQL, em `repasseNoBanco.ts`) lerem a **mesma** lista. Há teste conferindo que
 * as duas chaves ainda existem no `POTES_PADRAO`.
 */
export const CHAVES_DE_REPASSE: readonly string[] = [
  // Entrada: o que alguém te repassou.
  chaveDaCategoria("renda", "repasse-recebido"),
  // Saída: o que você repassou ou emprestou.
  chaveDaCategoria("outros-repasses", "repasses"),
];

/** Esta categoria é de repasse? Recebe os slugs do pote e da categoria. */
export function categoriaDeRepasse(
  poteSlug: string,
  categoriaSlug: string,
): boolean {
  return CHAVES_DE_REPASSE.includes(chaveDaCategoria(poteSlug, categoriaSlug));
}
