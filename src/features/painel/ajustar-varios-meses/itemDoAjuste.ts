import type { ClassificadoPor, StatusDoLancamento } from "@/db/schema";
import type { FonteDeSugestao } from "@/features/classificacao/motor/sugestoes";

/**
 * Como um lançamento estava **antes** do ajuste em vários meses (spec 18, C1).
 *
 * Mora em `ajuste_em_lote.itens` (jsonb) e é a única coisa que o "Desfazer"
 * lê. As colunas são as mesmas que `decision_undo` guarda, mais o `id` — o
 * ajuste mexe em muitos lançamentos, e a sombra de um só não serve.
 *
 * ⚠ **`classificadoEm` é texto ISO, e não `Date`**: um jsonb não guarda `Date`,
 * e o que voltaria seria uma string de qualquer jeito. Quem restaura converte.
 *
 * ⚠ **`categoriaId` e `regraId` aqui não têm chave estrangeira** — é json. O
 * restaurar confere se ainda existem antes de gravá-los. Sem a **categoria**, o
 * lançamento volta pendente e limpo. Sem a **regra**, só o `regraId` fica nulo:
 * categoria, status e `regraChave` voltam como estavam.
 */
export type ItemDoAjuste = {
  id: string;
  categoriaId: string | null;
  classificadoPor: ClassificadoPor | null;
  regraId: string | null;
  regraChave: string | null;
  fonteDaSugestao: FonteDeSugestao | null;
  classificadoEm: string | null;
  status: StatusDoLancamento;
  motivo: string | null;
};
