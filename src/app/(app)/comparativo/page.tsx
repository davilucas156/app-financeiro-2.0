import type { Metadata } from "next";
import { garantirUsuario } from "@/features/autenticacao/garantir-usuario/garantirUsuario.service";
import {
  anoEscolhido,
  anosDoHistorico,
  mesesDoAno,
} from "@/features/painel/comparar-meses/anoDoComparativo";
import { contagemPorCategoria } from "@/features/painel/ajustar-varios-meses/contagemPorCategoria.service";
import type { CategoriaParaAjustar } from "@/features/painel/ajustar-varios-meses/AjusteEmVariosMeses";
import { cartoesDoAno } from "@/features/painel/comparar-meses/cartaoDoAno";
import { compararMeses } from "@/features/painel/comparar-meses/comparativo";
import { historicoDosMeses } from "@/features/painel/comparar-meses/historicoDosMeses.service";
import type { PoteDoComparativo } from "@/features/painel/comparar-meses/poteDoComparativo";
import { TelaDoComparativo } from "@/features/painel/comparar-meses/TelaDoComparativo";
import { entradasDoAno } from "@/features/painel/entradas-do-ano/contaDasEntradas";
import { entradasPorMes } from "@/features/painel/entradas-do-ano/entradasPorMes.service";
import { dadosDoPainel } from "@/features/painel/painel-do-mes/painelDoMes.service";

export const metadata: Metadata = {
  title: "Comparativo",
};

/**
 * `/comparativo` — os potes mês a mês, dentro de um ano (spec 09 A1, spec 12).
 *
 * A rota compõe e busca. O `user_id` sai de `garantirUsuario()` e nunca de um
 * parâmetro — é a razão de `historicoDosMeses` não aceitar id de fora.
 *
 * **Fora da barra de navegação** (spec 09, pendência 1): são 4 itens desde a D9
 * da spec 03, e a 360px um quinto derrubaria o alvo de toque abaixo dos 44px. O
 * caminho até aqui é a aba no topo e a chamada no fim do painel.
 *
 * ⚠ **O mês de referência é o mais recente da conta, e não vem da URL.** Esta
 * tela não tem seletor de mês (spec 09, pendência 2): o painel é sobre um mês,
 * esta é sobre um ano. Sem um mês fixo, "comparado com maio" não teria sujeito.
 *
 * ⚠ **`dadosDoPainel` é chamada pelos potes e pela fileira de abas** — nome,
 * emoji e cor, que o `historicoDosMeses` não devolve (ele traz id e total), e a
 * lista de meses da conta. Sem ela a tela teria nove barras sem saber de quem
 * são, e nenhuma aba.
 *
 * ⚠ **O ano não pede consulta própria.** O recorte é um filtro de array, e o
 * cartão nasce de `comparativo.linhas`. As entradas do ano (spec 19) são outra
 * pergunta — renda, e não gasto — e têm a sua, `entradasPorMes`, que também
 * traz a conta inteira e é recortada em memória.
 */
export default async function ComparativoPage({
  searchParams,
}: PageProps<"/comparativo">) {
  const usuario = await garantirUsuario();
  const { ano: anoDaUrl } = await searchParams;
  /*
   * `?ano=a&ano=b` chega como array; só a string simples vale como pedido.
   */
  const anoPedido = typeof anoDaUrl === "string" ? anoDaUrl : undefined;

  const [dados, historico, entradasDaConta] = await Promise.all([
    dadosDoPainel(usuario.id),
    historicoDosMeses(usuario.id),
    entradasPorMes(usuario.id),
  ]);

  const mesMaisRecente = dados?.mes ?? null;

  /*
   * ⚠ **O `?ano=` passa por `anoEscolhido` antes de qualquer coisa.** Um ano que
   * a conta não tem cairia num recorte vazio, e a tela mostraria "nenhum mês"
   * para quem tem dois anos de extrato — indistinguível de um defeito. É a
   * mesma disciplina que a `dadosDoPainel` aplica ao `?mes=`.
   */
  const anos = anosDoHistorico(historico);
  const ano = anoEscolhido(historico, mesMaisRecente ?? "", anoPedido);

  /*
   * ⚠ **`compararMeses` não sabe o que é ano, e continua não sabendo.** O
   * recorte inteiro — barras, média e frase — é este filtro (Descoberta 2 da
   * spec 12). Se um dia ela precisar de um parâmetro de ano, o desenho quebrou.
   */
  const mesesDesteAno = mesesDoAno(historico, ano);
  const comparativo = compararMeses(mesesDesteAno, mesMaisRecente ?? "");

  /*
   * ⚠ **A única consulta que depende do ano** (spec 18, C6): o "Ajustar vários
   * meses" só oferece as categorias que têm lançamento nos meses mostrados. Sai
   * depois das outras porque o `ano` só se conhece com o histórico em mãos — e é
   * uma contagem agrupada, não uma soma por pote.
   */
  const contagens = await contagemPorCategoria(
    usuario.id,
    mesesDesteAno.map((m) => m.mes),
  );

  const potesDeGasto = (dados?.potes ?? []).filter((p) => p.tipo === "gasto");

  const categoriasParaAjustar: Record<string, CategoriaParaAjustar[]> =
    Object.fromEntries(
      potesDeGasto.map((p) => [
        p.id,
        (dados?.categorias ?? [])
          .filter((c) => c.pote.id === p.id && (contagens.get(c.id) ?? 0) > 0)
          .map((c) => ({
            id: c.id,
            nome: c.nome,
            emoji: c.emoji,
            lancamentos: contagens.get(c.id) ?? 0,
          })),
      ]),
    );

  return (
    <TelaDoComparativo
      categoriasParaAjustar={categoriasParaAjustar}
      destinos={dados?.categorias ?? []}
      mesMaisRecente={mesMaisRecente}
      comparativo={comparativo}
      cartoes={cartoesDoAno(comparativo.linhas)}
      meses={dados?.meses ?? []}
      anos={anos}
      ano={ano}
      entradas={entradasDoAno(
        mesesDesteAno.map((m) => m.mes),
        entradasDaConta,
        mesMaisRecente ?? "",
      )}
      slugDoPoteDeRenda={dados?.potes.find((p) => p.tipo === "renda")?.slug}
      potes={potesDeGasto.map((p): PoteDoComparativo => ({
        id: p.id,
        slug: p.slug,
        nome: p.nome,
        emoji: p.emoji,
        cor: p.cor,
      }))}
    />
  );
}
