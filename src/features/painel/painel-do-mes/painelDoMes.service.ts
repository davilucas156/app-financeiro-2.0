import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import {
  buckets,
  categories,
  transactions,
  type ClassificadoPor,
  type StatusDoLancamento,
} from "@/db/schema";
import { getDb } from "@/lib/db";
import { chaveDaCategoria } from "@/features/classificacao/motor/chaveDaCategoria";
import { naFilaDeRevisao } from "@/features/classificacao/revisar-lancamento/filaDeRevisao";
import type { FonteDeSugestao } from "@/features/classificacao/motor/sugestoes";
import type { CategoriaEscolhivel } from "@/features/classificacao/revisar-lancamento/categorias";
import { rotuloDaFonte } from "@/features/classificacao/revisar-lancamento/rotuloDaFonte";
import {
  coberturaDoMes,
  type Cobertura,
} from "@/features/painel/somar-o-mes/cobertura";
import { paresDeValorIdentico } from "@/features/painel/somar-o-mes/paresDeValorIdentico";
import {
  foraDaConta,
  type ForaDaConta,
} from "@/features/painel/fora-da-conta/foraDaConta";
import { categoriaDeRepasse } from "@/features/painel/somar-o-mes/repasse";
import {
  entradaNaoAbate,
  somarOMes,
  type CategoriaComPote,
} from "@/features/painel/somar-o-mes/somarOMes";
import {
  mesEscolhido,
  mesesEPadrao,
} from "@/features/painel/navegar-entre-meses/mesesEPadrao";
import { nomeDoTitular } from "@/features/painel/somar-o-mes/nomeDoTitular.service";
import { rendaDoMes } from "@/features/painel/renda-do-mes/rendaDoMes.service";
import type { RendaDeclarada } from "@/features/painel/renda-do-mes/rendaDeclarada";
import type { Direcao } from "@/features/upload/ler-arquivo/lancamentos";
import { ehEntradaDeTransferenciaPropria } from "@/features/upload/ler-arquivo/transferenciaPropria";
import type { LancamentoNoPainel, PoteNoPainel } from "./painelDoMes.types";

/**
 * O que o painel lê (tarefas D1 e D3).
 *
 * ⚠ `userId` vem de `garantirUsuario()`, nunca de fora — e o `mes` **vem do
 * cliente**, então ele entra no `where` junto com o `user_id` e é conferido
 * contra a lista de meses que a própria conta tem.
 *
 * ## Uma passada de lançamentos serve a tudo
 *
 * A soma dos potes, as categorias, a cobertura em dinheiro e a lista de dentro
 * do pote saem das **mesmas linhas**. Consultar de novo para a lista seria uma
 * segunda verdade sobre o mesmo mês — e duas verdades divergem no dia em que um
 * dos dois `where` for ajustado.
 */

export type DadosDoPainel = {
  mes: string;
  meses: string[];
  entrouCentavos: number;
  saiuCentavos: number;
  diferencaCentavos: number;
  cobertura: Cobertura;
  /** Quantos lançamentos ainda esperam decisão — o tamanho da fila de `/revisao`. */
  faltamDecidir: number;
  renda: RendaDeclarada | null;
  potes: PoteNoPainel[];
  /**
   * As categorias que a troca da D4 oferece.
   *
   * ⚠ Saem da **mesma** consulta que monta os potes, com uma coluna a mais
   * (`categories.slug`). Uma segunda consulta seria uma segunda verdade sobre
   * as mesmas categorias — a mesma razão pela qual uma passada de lançamentos
   * serve a tudo aqui.
   */
  categorias: CategoriaEscolhivel[];
  /**
   * O dinheiro que ficou de fora da conta deste mês, e por quê.
   *
   * ⚠ Existe desde que o par que se anula passou a sair sozinho. Dinheiro que
   * some sem deixar rastro é pior do que dinheiro contado errado: o número
   * errado ao menos dá para conferir contra o extrato. Até aqui o painel
   * filtrava `status !== "excluido"` e aquelas linhas não apareciam em tela
   * nenhuma do app.
   */
  foraDaConta: ForaDaConta;
};

export async function dadosDoPainel(
  userId: string,
  mesPedido?: string,
): Promise<DadosDoPainel | null> {
  const db = getDb();

  const porMes = await db
    .select({
      mes: transactions.mesReferencia,
      /*
       * ⚠ **Contados só os que entram na conta**, porque é esta contagem que
       * decide qual mês abre sozinho. O porquê está no docblock de
       * `mesesEPadrao`, junto da regra que o usa.
       */
      comMovimento: sql<number>`count(*) filter (where ${transactions.status} <> 'excluido')::int`,
    })
    .from(transactions)
    .where(eq(transactions.userId, userId))
    .groupBy(transactions.mesReferencia);

  /*
   * ⚠ **Sem `orderBy` de propósito** (tarefa A2 da spec 14). A ordem da fileira
   * e a escolha do mês padrão querem ordens opostas, e as duas se decidem em
   * `mesesEPadrao`, que ordena por dentro e tem teste. Uma cláusula aqui
   * pareceria sustentar a correção sem sustentar — foi exatamente assim que a
   * fileira ficou de trás para frente.
   */
  const navegacao = mesesEPadrao(porMes);
  if (navegacao === null) return null;

  const { meses } = navegacao;

  // ⚠ O mês vem da URL, e um mês inventado não pode virar consulta.
  const mes = mesEscolhido(navegacao, mesPedido);

  const [
    linhasDoBanco,
    potesDoBanco,
    categoriasDoBanco,
    renda,
    [pendencia],
    titular,
  ] = await Promise.all([
    db
      .select({
        id: transactions.id,
        data: transactions.data,
        descricao: transactions.descricaoOriginal,
        valorCentavos: transactions.valorCentavos,
        direcao: transactions.direcao,
        status: transactions.status,
        categoriaId: transactions.categoriaId,
        classificadoPor: transactions.classificadoPor,
        regraChave: transactions.regraChave,
        fonteDaSugestao: transactions.fonteDaSugestao,
        // Para a lista de "fora da conta": o motivo explica a ausência, e a
        // impressão com o `parDe` é o que junta os dois lados do par.
        motivo: transactions.motivo,
        impressao: transactions.impressao,
        parDe: transactions.parDe,
        // O terceiro tipo de `excluido` (spec 18): sem ele, o que você tirou
        // do cálculo seria descrito como pagamento de fatura.
        tiradoPorVoceEm: transactions.tiradoPorVoceEm,
      })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.mesReferencia, mes),
        ),
      )
      .orderBy(asc(transactions.data), asc(transactions.id)),

    /*
     * ⚠ **Os potes vêm da tabela de potes** (tarefa B5 da spec 05).
     *
     * Até aqui eles saíam do `innerJoin` com `categories`, e com o seed isso
     * nunca apareceu: todo pote tinha categoria. A B4 da spec 05 tornou o
     * defeito alcançável — apagar a última categoria de um pote faria o join
     * não devolver linha nenhuma para ele, e o pote sumiria da tela.
     *
     * A A3 desta spec é explícita em sentido contrário: **pote ausente da tela
     * não é o mesmo que pote vazio.**
     *
     * Duas consultas e não um `leftJoin` porque uma seleção plana de duas
     * tabelas num `leftJoin` não carrega a nulidade no tipo — o TypeScript
     * prometeria colunas que viriam nulas. Estas duas já cabem no
     * `Promise.all` que existe.
     */
    db
      .select({
        id: buckets.id,
        slug: buckets.slug,
        nome: buckets.nome,
        emoji: buckets.emoji,
        cor: buckets.cor,
        tipo: buckets.tipo,
        ordem: buckets.ordem,
        percentual: buckets.percentualMeta,
        observacao: buckets.observacao,
      })
      .from(buckets)
      .where(eq(buckets.userId, userId))
      .orderBy(asc(buckets.ordem), asc(buckets.id)),

    db
      .select({
        id: categories.id,
        slug: categories.slug,
        nome: categories.nome,
        emoji: categories.emoji,
        ordem: categories.ordem,
        poteId: buckets.id,
        poteSlug: buckets.slug,
        poteNome: buckets.nome,
        poteEmoji: buckets.emoji,
        poteCor: buckets.cor,
        poteTipo: buckets.tipo,
        poteOrdem: buckets.ordem,
      })
      .from(categories)
      .innerJoin(buckets, eq(buckets.id, categories.bucketId))
      .where(eq(categories.userId, userId))
      .orderBy(asc(buckets.ordem), asc(categories.ordem)),

    rendaDoMes(userId, mes),

    db
      .select({ n: sql<number>`count(*)::int` })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          eq(transactions.mesReferencia, mes),
          naFilaDeRevisao(),
        ),
      ),

    nomeDoTitular(userId),
  ]);

  /*
   * ⚠ **Marcada aqui, uma vez, e lida por tudo o que vem depois** — a soma, a
   * lista e o aviso da tela. Três lugares decidindo sozinhos o que é
   * transferência sua seriam três chances de a soma não bater com a lista.
   */
  const linhas = linhasDoBanco.map((l) => ({
    ...l,
    transferenciaPropria: ehEntradaDeTransferenciaPropria(l, titular),
  }));

  const paraSomar: CategoriaComPote[] = categoriasDoBanco.map((c) => ({
    id: c.id,
    pote: { id: c.poteId, tipo: c.poteTipo },
    // D132: o repasse fica na lista e fora de toda soma.
    repasse: categoriaDeRepasse(c.poteSlug, c.slug),
  }));

  const escolhiveis: CategoriaEscolhivel[] = categoriasDoBanco.map((c) => ({
    id: c.id,
    chave: chaveDaCategoria(c.poteSlug, c.slug),
    nome: c.nome,
    emoji: c.emoji,
    ordem: c.ordem,
    pote: {
      id: c.poteId,
      slug: c.poteSlug,
      nome: c.poteNome,
      emoji: c.poteEmoji,
      cor: c.poteCor,
      tipo: c.poteTipo,
      ordem: c.poteOrdem,
    },
  }));

  const soma = somarOMes(linhas, paraSomar);
  const somaPorPote = new Map(soma.potes.map((p) => [p.poteId, p]));
  const categoriaPorId = new Map(
    categoriasDoBanco.map((c) => [
      c.id,
      { ...c, repasse: categoriaDeRepasse(c.poteSlug, c.slug) },
    ]),
  );

  // Um pote por vez, na ordem do banco — inclusive os que não receberam nada
  // **e os que não têm categoria nenhuma**. Pote ausente da tela não é o mesmo
  // que pote vazio, e a A3 distingue os dois.
  const potes: PoteNoPainel[] = potesDoBanco.map((p) => {
    const somaDele = somaPorPote.get(p.id);
    const lista = listaDoPote(linhas, categoriaPorId, p.id);

    return {
      id: p.id,
      slug: p.slug,
      nome: p.nome,
      emoji: p.emoji,
      cor: p.cor,
      tipo: p.tipo,
      percentual: p.percentual,
      observacao: p.observacao,
      totalCentavos: somaDele?.totalCentavos ?? 0,
      lancamentos: somaDele?.lancamentos ?? 0,
      categorias: (somaDele?.categorias ?? []).map((c) => ({
        id: c.categoriaId,
        nome: categoriaPorId.get(c.categoriaId)?.nome ?? "categoria removida",
        emoji: categoriaPorId.get(c.categoriaId)?.emoji ?? "❓",
        totalCentavos: c.totalCentavos,
        lancamentos: c.lancamentos,
      })),
      lista,
    };
  });

  return {
    mes,
    meses,
    entrouCentavos: soma.entrouCentavos,
    saiuCentavos: soma.saiuCentavos,
    diferencaCentavos: soma.diferencaCentavos,
    cobertura: coberturaDoMes(soma),
    faltamDecidir: pendencia?.n ?? 0,
    renda,
    potes,
    categorias: escolhiveis,
    // Das **mesmas** linhas, como tudo o mais aqui: a consulta já traz o mês
    // inteiro, excluídos inclusive, porque o `where` nunca filtrou status.
    foraDaConta: foraDaConta(linhas),
  };
}

type LinhaDoBanco = {
  id: string;
  data: string;
  descricao: string;
  valorCentavos: number;
  direcao: Direcao;
  status: StatusDoLancamento;
  categoriaId: string | null;
  classificadoPor: ClassificadoPor | null;
  regraChave: string | null;
  fonteDaSugestao: FonteDeSugestao | null;
  /** Entrada que é uma transferência entre contas suas. */
  transferenciaPropria: boolean;
};

/**
 * Os lançamentos daquele pote (tarefa D3).
 *
 * Cada um traz **de onde veio a classificação** — a procedência da C3. É aqui
 * que "por que isso caiu em Lazer?" ganha resposta na tela, seis meses depois,
 * que é a única razão daquelas colunas existirem.
 */
function listaDoPote(
  linhas: LinhaDoBanco[],
  categoriaPorId: Map<
    string,
    {
      nome: string;
      emoji: string;
      poteId: string;
      poteTipo: "gasto" | "renda";
      repasse: boolean;
    }
  >,
  poteId: string,
): LancamentoNoPainel[] {
  const doPote = linhas.filter(
    (l): l is LinhaDoBanco & { categoriaId: string } =>
      l.status !== "excluido" &&
      l.categoriaId !== null &&
      categoriaPorId.get(l.categoriaId)?.poteId === poteId,
  );

  /*
   * ⚠ **A entrada que não abate não entra no "confira".** O aviso pergunta se a
   * entrada é reembolso ou duplicata; uma transferência sua não é nenhuma das
   * duas, e não mexe no pote — não há o que conferir. Deixá-la entrar marcava
   * também a saída correspondente, e o aporte aparecia com um aviso de erro.
   */
  const abate = (l: LinhaDoBanco) => !naoAbate(l, categoriaPorId);

  /*
   * ⚠ **Repasse (D132) também fica fora do "confira"**: não soma, então não há
   * o que conferir contra a outra metade do par.
   */
  const repasse = (l: { categoriaId: string }) =>
    categoriaPorId.get(l.categoriaId)?.repasse === true;
  const conferir = paresDeValorIdentico(
    doPote.filter((l) => abate(l) && !repasse(l)),
  );

  return doPote.map((l) => {
    const categoria = categoriaPorId.get(l.categoriaId);

    return {
      id: l.id,
      data: l.data,
      descricao: l.descricao,
      valorCentavos: l.valorCentavos,
      direcao: l.direcao,
      categoriaId: l.categoriaId,
      categoriaNome: categoria?.nome ?? "categoria removida",
      categoriaEmoji: categoria?.emoji ?? "❓",
      procedencia: procedencia(l),
      veioDeRegra: l.classificadoPor === "regra",
      conferir: conferir.has(l.id),
      deVoceMesmo: !abate(l),
      naoConta: repasse(l),
    };
  });
}

/** A decisão é do `somarOMes`; aqui só se acha o tipo do pote da linha. */
function naoAbate(
  l: LinhaDoBanco,
  categoriaPorId: Map<string, { poteTipo: "gasto" | "renda" }>,
): boolean {
  const tipo = l.categoriaId
    ? categoriaPorId.get(l.categoriaId)?.poteTipo
    : null;

  return tipo ? entradaNaoAbate(l, tipo) : false;
}

/** A frase que responde "por que isso caiu aqui?" (C3). */
function procedencia(l: LinhaDoBanco): string {
  switch (l.classificadoPor) {
    case "regra":
      return l.regraChave
        ? `uma regra procurava por ${l.regraChave.split(":").slice(1).join(":")}`
        : "uma regra que já foi apagada";
    case "sugestao":
      return `você aceitou a sugestão (${
        l.fonteDaSugestao ? rotuloDaFonte(l.fonteDaSugestao) : "sem fonte"
      })`;
    case "manual":
      return "você escolheu";
    case null:
      return "sem procedência";
    default:
      // Uma origem nova não compila até ganhar a sua frase.
      return l.classificadoPor satisfies never;
  }
}
