import { rotuloDeMes } from "@/lib/mes";
import { fraseDeQuantosFaltam } from "./fraseDeQuantosFaltam";

/**
 * O mês do lançamento aberto e quantos faltam decidir (tarefa B1).
 *
 * Existe porque decidir dezessete coisas sem saber quantas faltam é o tipo de
 * tarefa que se abandona no meio.
 *
 * ⚠ **Sem barra e sem "N de M", de propósito.** O servidor só sabe quantos
 * estão na fila: o total encolhe a cada decisão e nada conta o que já saiu. A
 * barra que havia aqui ficava sempre em 0%.
 */
export function QuantosFaltam({ total, mes }: { total: number; mes: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="font-mono text-3xs font-bold tracking-[1.5px] text-dim uppercase">
        {rotuloDeMes(mes)}
      </span>
      <span className="font-mono text-xs font-bold text-text">
        {fraseDeQuantosFaltam(total)}
      </span>
    </div>
  );
}
