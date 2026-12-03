/**
 * A lista em pedaços de até `tamanho`, na mesma ordem.
 *
 * Serve ao `insert` de muitas linhas: o Postgres aceita 65.535 parâmetros por
 * comando, e um lançamento gasta quase vinte (T94).
 */
export function emBlocos<T>(lista: T[], tamanho: number): T[][] {
  const blocos: T[][] = [];

  for (let i = 0; i < lista.length; i += tamanho) {
    blocos.push(lista.slice(i, i + tamanho));
  }

  return blocos;
}
