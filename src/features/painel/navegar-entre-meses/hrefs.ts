/**
 * Os endereços das duas telas de abas.
 *
 * Ficam num lugar só porque o `/dashboard?mes=` e o `/comparativo?ano=` são
 * usados em mais de um componente, e um deles mudando de forma sem os outros
 * acompanharem quebraria a navegação sem erro nenhum.
 */

/** O painel de um mês (`mes` no formato da conta, ex.: `2026-08`). */
export function hrefDoMes(mes: string): string {
  return `/dashboard?mes=${encodeURIComponent(mes)}`;
}

/** O `id` do cartão de um pote, para a âncora `#pote-<slug>` do link. */
export function idDoCartaoDoPote(slug: string): string {
  return `pote-${slug}`;
}

/**
 * O painel de um mês **com um pote já aberto e na tela** (spec 18).
 *
 * O `slug` é o do pote em que o link está — cada pote leva ao seu, e nenhum é
 * fixo. Vai duas vezes de propósito: em `?pote=` para o painel **abrir** o
 * cartão, e em `#pote-<slug>` para o navegador **rolar** até ele, sem
 * JavaScript de rolagem. O `id` do cartão sai de `idDoCartaoDoPote`, e os dois
 * precisam concordar.
 */
export function hrefDoMesNoPote(mes: string, slug: string): string {
  const s = encodeURIComponent(slug);

  const ancora = encodeURIComponent(idDoCartaoDoPote(slug));

  return `${hrefDoMes(mes)}&pote=${s}#${ancora}`;
}

/** O comparativo de um ano. Aceita número ou texto, como a rota recebe. */
export function hrefDoComparativo(ano: string | number): string {
  return `/comparativo?ano=${encodeURIComponent(ano)}`;
}
