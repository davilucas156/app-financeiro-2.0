import type { transactions } from "@/db/schema";
import { FONTES_DE_SUGESTAO } from "@/features/classificacao/motor/sugestoes";
import { ehUuid } from "@/lib/uuid";
import type { ItemDoAjuste } from "./itemDoAjuste";

/**
 * O que o "Desfazer" do ajuste grava de volta em cada lançamento, e como ele
 * confia no que leu de `ajuste_em_lote.itens` (T63).
 *
 * Puro e fora do serviço para ter teste: o serviço tem `server-only`, e o
 * Vitest só alcança módulos assim.
 */

/** Todas as colunas que o desfazer grava. Faltar ou sobrar uma não compila. */
export type EstadoRestaurado = Required<
  Pick<
    typeof transactions.$inferInsert,
    | "categoriaId"
    | "classificadoPor"
    | "regraId"
    | "regraChave"
    | "fonteDaSugestao"
    | "classificadoEm"
    | "tiradoPorVoceEm"
    | "status"
    | "motivo"
  >
>;

/**
 * O lançamento como ele estava — com uma guarda, como a do `restaurar` de
 * `revisar-lancamento/desfazer.ts`.
 *
 * ⚠ **Categoria que já não existe**: restaurar `classificado_por` com
 * `categoria_id` nulo bateria no `transactions_classificacao_ck`. O lançamento
 * volta **pendente e limpo**, e é honesto — não há para onde voltar, e inventar
 * uma categoria seria pior do que pedir a decisão de novo.
 *
 * ⚠ **Regra que já não existe** só perde o `regra_id`; a `regra_chave`
 * congelada fica, que é exatamente para isso que ela existe.
 *
 * ⚠ **`tirado_por_voce_em` sempre zera**: o `transactions_tirado_por_voce_ck`
 * exige que ela seja nula fora de `excluido`.
 */
export function restaurar(
  item: ItemDoAjuste,
  categorias: Set<string>,
  regras: Set<string>,
): EstadoRestaurado {
  // O `satisfies` é necessário: chave a mais que entra por spread não é conferida.
  const comum = {
    tiradoPorVoceEm: null,
  } satisfies Partial<EstadoRestaurado>;

  if (item.categoriaId !== null && !categorias.has(item.categoriaId)) {
    return {
      ...comum,
      categoriaId: null,
      classificadoPor: null,
      regraId: null,
      regraChave: null,
      fonteDaSugestao: null,
      classificadoEm: null,
      status: "revisao_pendente" as const,
      motivo: "a categoria deste lançamento foi apagada depois do ajuste",
    };
  }

  return {
    ...comum,
    categoriaId: item.categoriaId,
    classificadoPor: item.classificadoPor,
    regraId:
      item.regraId !== null && regras.has(item.regraId) ? item.regraId : null,
    regraChave: item.regraChave,
    fonteDaSugestao: item.fonteDaSugestao,
    classificadoEm: item.classificadoEm ? new Date(item.classificadoEm) : null,
    status: item.status,
    motivo: item.motivo,
  };
}

const CLASSIFICADO_POR = ["regra", "sugestao", "manual"];
// `excluido` não entra: `lancamentosDoAjuste` o filtra, e a sombra nunca o guarda.
const STATUS = ["importado", "revisao_pendente"];

const textoOuNulo = (v: unknown) => v === null || typeof v === "string";

const uuidOuNulo = (v: unknown) => v === null || ehUuid(v);

const umDe = (lista: readonly string[], v: unknown) =>
  typeof v === "string" && lista.includes(v);

const instanteValido = (v: unknown) =>
  v === null || (typeof v === "string" && !Number.isNaN(Date.parse(v)));

/**
 * A coluna é `jsonb`: o banco garante que é JSON e **nada além disso**. Antes
 * de virar `UPDATE`, cada item passa pela forma que o `restaurar` supõe.
 *
 * Devolve `null` se **qualquer** item estiver malformado: restaurar metade de
 * um lote deixaria a conta num estado que ninguém escolheu. Lista vazia
 * também é `null` — não há o que desfazer.
 *
 * ⚠ `id`, `categoriaId` e `regraId` precisam ser `uuid` porque entram num
 * `inArray` sobre colunas `uuid`: texto qualquer derrubaria a consulta com erro
 * de tipo.
 */
export function lerItensDaSombra(entrada: unknown): ItemDoAjuste[] | null {
  if (!Array.isArray(entrada) || entrada.length === 0) return null;

  const itens: ItemDoAjuste[] = [];

  for (const bruto of entrada as unknown[]) {
    if (typeof bruto !== "object" || bruto === null) return null;

    const i = bruto as Record<string, unknown>;

    const valido =
      ehUuid(i.id) &&
      uuidOuNulo(i.categoriaId) &&
      (i.classificadoPor === null ||
        umDe(CLASSIFICADO_POR, i.classificadoPor)) &&
      uuidOuNulo(i.regraId) &&
      textoOuNulo(i.regraChave) &&
      (i.fonteDaSugestao === null ||
        umDe(FONTES_DE_SUGESTAO, i.fonteDaSugestao)) &&
      instanteValido(i.classificadoEm) &&
      umDe(STATUS, i.status) &&
      textoOuNulo(i.motivo);

    if (!valido) return null;

    // Já conferido acima; o cast é só o que o `valido` não consegue dizer ao TS.
    itens.push(i as unknown as ItemDoAjuste);
  }

  return itens;
}
