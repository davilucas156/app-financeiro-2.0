import type { StatusDoLancamento } from "@/db/schema";
import type { Direcao } from "@/features/upload/ler-arquivo/lancamentos";

/**
 * O dinheiro que saiu da conta do mês, e por quê.
 *
 * ## Por que esta tela existe
 *
 * O par que se anula passou a sair da conta sozinho (`marcarParesQueSeAnulam`).
 * Isso conserta o número — um repasse que entrou e saiu deixava as entradas do
 * mês infladas nos dois lados — e cria um problema novo: dinheiro que some sem
 * deixar rastro é pior do que dinheiro contado errado. Pelo menos o número
 * errado dá para conferir contra o extrato.
 *
 * Então o painel para de esconder o `excluido`, que era o comportamento até
 * aqui (`painelDoMes.service.ts` filtrava `status !== "excluido"` e nunca mais
 * mostrava aquelas linhas em lugar nenhum do app).
 *
 * ## Os dois tipos de ausência não merecem o mesmo espaço
 *
 * **O par anulado** é listado lançamento a lançamento, com os dois lados e o
 * valor. É ele que pode estar errado — salário e aluguel do mesmo valor na
 * mesma semana viram um par falso —, e é de lá que sai o "trazer de volta".
 *
 * **A passagem** (pagamento de fatura) é contada, não listada. Acontece todo
 * mês, sempre pelo mesmo motivo, e nunca esteve em dúvida. Listar linha a
 * linha enterraria o par anulado no meio do que é rotina.
 */

export type LinhaForaDaConta = {
  id: string;
  data: string;
  descricao: string;
  valorCentavos: number;
  direcao: Direcao;
  status: StatusDoLancamento;
  motivo: string | null;
  impressao: string;
  /**
   * A impressão do outro lado. Entre os excluídos que não foram tirados por
   * você, só o par anulado tem. Fora de `excluido`, é a marca de que já teve
   * par (ver `trazerDeVolta`).
   */
  parDe: string | null;
  /**
   * Quando **você** tirou este lançamento do cálculo (spec 18). Nulo = não foi
   * você. É o que o separa do pagamento de fatura, que também tem `parDe` nulo.
   *
   * ⚠ Obrigatório de propósito: quem esquecesse de selecionar a coluna
   * compilaria, e o que você tirou voltaria a parecer fatura.
   */
  tiradoPorVoceEm: Date | null;
};

/**
 * Os três tipos de `excluido`, e o que cada um permite.
 *
 * | | `parDe` | `tiradoPorVoceEm` | Volta? |
 * |---|---|---|---|
 * | `fatura` | nulo | nulo | **Não** — contaria o cartão duas vezes |
 * | `repasse` | preenchido | nulo | Sim, os dois lados |
 * | `voce` | — | preenchido | Sim, só ele |
 *
 * ⚠ **`voce` vem primeiro**: a coluna é a resposta explícita, e o `parDe` nulo
 * dele **não** o torna fatura. Era exatamente esse engano: quem tirava um
 * lançamento do cálculo pela `/revisao` o via descrito como pagamento de fatura.
 */
export type TipoDoExcluido = "fatura" | "repasse" | "voce";

export function tipoDoExcluido(
  l: Pick<LinhaForaDaConta, "parDe" | "tiradoPorVoceEm">,
): TipoDoExcluido {
  if (l.tiradoPorVoceEm !== null) return "voce";

  return l.parDe === null ? "fatura" : "repasse";
}

export type LancamentoTirado = {
  id: string;
  data: string;
  descricao: string;
  valorCentavos: number;
  direcao: Direcao;
};

export type LadoDoPar = {
  id: string;
  data: string;
  descricao: string;
  direcao: Direcao;
};

export type ParAnulado = {
  /**
   * A impressão do lado mais antigo — identidade estável do par na tela.
   *
   * Estável importa: a tela usa isto como `key` do React e como alvo do
   * "trazer de volta". Um índice mudaria quando outro par fosse desfeito, e o
   * botão passaria a apontar para o par errado.
   */
  chave: string;
  valorCentavos: number;
  /**
   * Um ou dois. **Dois** é o caso normal. **Um** acontece quando o par
   * atravessa o mês: o outro lado existe, está gravado, mas cai no mês
   * anterior ou no seguinte — e aí é o `motivo` que diz onde ele está.
   */
  lados: LadoDoPar[];
  motivo: string;
};

export type ForaDaConta = {
  pares: ParAnulado[];
  /** Pagamento de fatura e afins: contados, não listados. */
  passagens: { quantas: number; totalCentavos: number };
  /**
   * O que **você** tirou do cálculo, lançamento a lançamento.
   *
   * Listados, e não contados como a passagem: foi escolha sua, às vezes em lote,
   * e é aqui que se desfaz — um por um, com "trazer de volta".
   */
  tirados: LancamentoTirado[];
  /**
   * Quanto os pares tiraram de cada lado do mês.
   *
   * ⚠ **`entradaAnulada` é o número que motivou tudo isto.** Era ele que
   * mentia: R$ 300 de repasse faziam as entradas de agosto parecerem R$ 1.800.
   * Mostrá-lo aqui é o que permite somar de volta e bater com o extrato do
   * banco, que não sabe o que é repasse.
   */
  entradaAnuladaCentavos: number;
  saidaAnuladaCentavos: number;
};

export function foraDaConta(linhas: LinhaForaDaConta[]): ForaDaConta {
  const excluidos = linhas.filter((l) => l.status === "excluido");

  const porImpressao = new Map(excluidos.map((l) => [l.impressao, l]));
  const jaAgrupado = new Set<string>();

  const pares: ParAnulado[] = [];
  let entradaAnuladaCentavos = 0;
  let saidaAnuladaCentavos = 0;

  for (const l of excluidos) {
    if (tipoDoExcluido(l) !== "repasse" || jaAgrupado.has(l.impressao)) {
      continue;
    }

    /*
     * ⚠ O outro lado pode não estar aqui, e isso é normal.
     *
     * No par que atravessa o envio só o lado novo recebe `parDe` — o antigo
     * fica intacto, porque reabri-lo seria reescrever o passado. E mesmo com
     * os dois marcados, o outro pode estar no mês anterior. Nos dois casos o
     * par aparece com um lado só, e o `motivo` nomeia a data do outro.
     */
    // `repasse` implica `parDe` preenchido; o `null` aqui só acalma o tipo.
    const outro = l.parDe === null ? undefined : porImpressao.get(l.parDe);

    jaAgrupado.add(l.impressao);
    if (outro) jaAgrupado.add(outro.impressao);

    /*
     * O mais antigo vem primeiro: é a ordem dos lados e de onde sai a `chave`.
     * Com a mesma data, o `id` desempata — sem isso, quem era "o mais antigo"
     * dependia da ordem em que o banco devolveu as linhas.
     */
    const ordenados = (outro ? [l, outro] : [l]).sort(
      (a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id),
    );

    const lados = ordenados.map((x): LadoDoPar => ({
      id: x.id,
      data: x.data,
      descricao: x.descricao,
      direcao: x.direcao,
    }));

    for (const lado of lados) {
      if (lado.direcao === "entrada") entradaAnuladaCentavos += l.valorCentavos;
      else saidaAnuladaCentavos += l.valorCentavos;
    }

    pares.push({
      chave: ordenados[0].impressao,
      valorCentavos: l.valorCentavos,
      lados,
      motivo: l.motivo ?? "repasse anulado",
    });
  }

  const passagens = excluidos.filter((l) => tipoDoExcluido(l) === "fatura");

  const tirados = excluidos
    .filter((l) => tipoDoExcluido(l) === "voce")
    .map((l): LancamentoTirado => ({
      id: l.id,
      data: l.data,
      descricao: l.descricao,
      valorCentavos: l.valorCentavos,
      direcao: l.direcao,
    }))
    .sort((a, b) => b.data.localeCompare(a.data) || a.id.localeCompare(b.id));

  return {
    // Mais recente primeiro: é o mês que você acabou de importar que você quer
    // conferir, não o começo dele.
    pares: pares.sort(
      (a, b) =>
        b.lados[0].data.localeCompare(a.lados[0].data) ||
        a.chave.localeCompare(b.chave),
    ),
    passagens: {
      quantas: passagens.length,
      totalCentavos: passagens.reduce((s, l) => s + l.valorCentavos, 0),
    },
    tirados,
    entradaAnuladaCentavos,
    saidaAnuladaCentavos,
  };
}
