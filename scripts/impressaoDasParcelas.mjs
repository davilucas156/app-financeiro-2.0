/**
 * A parte pura da migração da impressão das parcelas (D116, T87).
 *
 * Mora num módulo à parte, sem banco, para o Vitest conseguir importá-la e
 * conferir que ela repete **exatamente** a chave de `impressaoDigital`
 * (`src/features/upload/ler-arquivo/preparar.ts`). Se uma das duas mudar sem a
 * outra, o reenvio de um arquivo grava uma impressão diferente da que a
 * migração gravou, e as parcelas duplicam sem sintoma.
 */
import { createHash } from "node:crypto";

/** Até que ocorrência o script procura. Uma linha idêntica 500 vezes não existe. */
export const MAXIMO_DE_OCORRENCIAS = 500;

/** Igual a `normalizarDescricao`: sem acento, caixa alta, espaços juntados. */
export function normalizarDescricao(descricao) {
  return descricao
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

function sha256(chave) {
  return createHash("sha256").update(chave, "utf8").digest("hex");
}

/** A chave de **antes**: sem a parcela. */
export function impressaoAntiga(l, ocorrencia) {
  return sha256(
    [
      l.origem,
      l.data,
      l.direcao,
      String(l.valorCentavos),
      normalizarDescricao(l.descricao),
      String(ocorrencia),
    ].join("|"),
  );
}

/** A chave de **agora**: a da antiga, mais a parcela no fim quando existe. */
export function impressaoNova(l, ocorrencia) {
  return sha256(
    [
      l.origem,
      l.data,
      l.direcao,
      String(l.valorCentavos),
      normalizarDescricao(l.descricao),
      String(ocorrencia),
      ...(l.parcela === null ? [] : [l.parcela]),
    ].join("|"),
  );
}

function achar(linha, quala) {
  for (let n = 1; n <= MAXIMO_DE_OCORRENCIAS; n++) {
    if (quala(linha, n) === linha.impressao) return n;
  }
  return null;
}

/**
 * Decide o que muda, sem tocar em nada.
 *
 * Recebe as linhas **com parcela** (`id`, `userId`, `importId`, `origem`,
 * `data` em `YYYY-MM-DD`, `direcao`, `valorCentavos`, `descricao`, `parcela`,
 * `impressao`) e devolve:
 *
 * - `trocas`: `{ id, userId, de, para, ocorrenciaAntiga, ocorrenciaNova,
 *   incerta }` — o que gravar;
 * - `jaMigradas`: ids cuja impressão já é a nova (rodar duas vezes é inofensivo);
 * - `semMatch`: ids cuja impressão não bate com nenhuma das duas chaves, que
 *   **não** são tocados e precisam de olho humano;
 * - `colisoes`: pares de ids que ganhariam a mesma impressão nova.
 *
 * ## A ocorrência nova
 *
 * A ocorrência de antes contava as linhas idênticas **ignorando a parcela**; a
 * de agora conta só as de mesma parcela. Para o que sobreviveu no banco, é a
 * posição entre os sobreviventes de mesma parcela e mesmo envio. Quando a
 * ocorrência antiga era 1, a nova é 1 com certeza. Quando era maior, uma linha
 * anterior do arquivo pode ter sido descartada e não deixou rastro — esses
 * casos saem com `incerta: true`.
 */
export function planejarMigracao(linhas) {
  const trocas = [];
  const jaMigradas = [];
  const semMatch = [];

  const reconhecidas = [];
  for (const linha of linhas) {
    if (achar(linha, impressaoNova) !== null) {
      jaMigradas.push(linha.id);
      continue;
    }
    const n = achar(linha, impressaoAntiga);
    if (n === null) semMatch.push(linha.id);
    else reconhecidas.push({ linha, n });
  }

  // Mesma conta, mesmo envio, mesma linha de conteúdo: ordem da ocorrência antiga.
  const grupos = new Map();
  for (const item of reconhecidas) {
    const l = item.linha;
    const chave = [
      l.userId,
      l.importId,
      l.data,
      l.direcao,
      l.valorCentavos,
      normalizarDescricao(l.descricao),
    ].join("|");
    const grupo = grupos.get(chave) ?? [];
    grupo.push(item);
    grupos.set(chave, grupo);
  }

  for (const grupo of grupos.values()) {
    grupo.sort((a, b) => a.n - b.n);
    const contagem = new Map();

    for (const { linha, n } of grupo) {
      const ocorrenciaNova = (contagem.get(linha.parcela) ?? 0) + 1;
      contagem.set(linha.parcela, ocorrenciaNova);

      trocas.push({
        id: linha.id,
        userId: linha.userId,
        de: linha.impressao,
        para: impressaoNova(linha, ocorrenciaNova),
        ocorrenciaAntiga: n,
        ocorrenciaNova,
        incerta: n > 1,
      });
    }
  }

  const colisoes = [];
  const vistas = new Map();
  for (const t of trocas) {
    const chave = `${t.userId}|${t.para}`;
    const outro = vistas.get(chave);
    if (outro) colisoes.push([outro, t.id]);
    else vistas.set(chave, t.id);
  }

  return { trocas, jaMigradas, semMatch, colisoes };
}
