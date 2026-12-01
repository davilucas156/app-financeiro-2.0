import { ehUuid } from "@/lib/uuid";
import { formatoDeMesValido } from "@/lib/mes";
import { contar } from "@/lib/plural";
import { ehTrocaDeVerdade } from "@/features/painel/trocar-categoria/troca";

/**
 * As regras puras do ajuste em vários meses (spec 18, tarefa C2).
 *
 * Puro, e num `.ts` de propósito: os componentes são `.tsx` e o Vitest só olha
 * `.ts`. Mesmo recorte de `troca.ts`: o que decide **antes** de gravar mora
 * aqui, e tanto a tela quanto o servidor leem a mesma resposta.
 *
 * ⚠ **O servidor chama isto de novo.** A tela usa estas funções para saber se o
 * botão "Aplicar" liga; o servidor as usa para **recusar** o que a tela jamais
 * mandaria. Uma action pode receber qualquer coisa — o que vem do cliente é
 * dado, e `lerSelecao`/`lerPedido` são a porta.
 */

/** Um ano de meses, três vezes: mais que isto não é um ajuste, é um engano. */
export const MAXIMO_DE_MESES = 36;

export type Acao = "mover" | "tirar";

/** O que a prévia precisa: de que categoria, em quais meses. */
export type Selecao = { categoriaId: string; meses: string[] };

/** O que "Aplicar" precisa: a seleção, o que fazer e o que a prévia mostrou. */
export type Pedido = Selecao &
  (
    | { acao: "mover"; destinoId: string; esperados: number }
    | { acao: "tirar"; esperados: number }
  );

export type Lido<T> = { ok: true; valor: T } | { ok: false; erro: string };

const NAO_ENTENDI = "Não entendi o pedido. Recarregue a tela.";

/** A mesma frase para "não existe" e "não é seu" — ver a D5 da spec 02. */
export const CATEGORIA_NAO_ENCONTRADA =
  "Essa categoria não existe mais. Recarregue a tela.";

/**
 * Categoria e meses, vindos do cliente.
 *
 * ⚠ **Meses repetidos viram um só e saem em ordem**: marcar "ago" duas vezes
 * não pode contar os lançamentos de agosto em dobro. ⚠ **Mês fora de 01–12 é
 * recusado**, e não ignorado — `2026-13` jamais veio de uma tela nossa.
 */
export function lerSelecao(entrada: unknown): Lido<Selecao> {
  if (typeof entrada !== "object" || entrada === null) {
    return { ok: false, erro: NAO_ENTENDI };
  }

  const { categoriaId, meses } = entrada as Record<string, unknown>;

  if (!ehUuid(categoriaId)) return { ok: false, erro: NAO_ENTENDI };

  if (!Array.isArray(meses) || meses.length === 0) {
    return { ok: false, erro: "Marque ao menos um mês." };
  }

  if (!meses.every((m) => typeof m === "string" && formatoDeMesValido(m))) {
    return { ok: false, erro: NAO_ENTENDI };
  }

  const unicos = [...new Set(meses as string[])].sort();

  if (unicos.length > MAXIMO_DE_MESES) {
    return {
      ok: false,
      erro: `Escolha no máximo ${MAXIMO_DE_MESES} meses de uma vez.`,
    };
  }

  return { ok: true, valor: { categoriaId, meses: unicos } };
}

export function lerPedido(entrada: unknown): Lido<Pedido> {
  const selecao = lerSelecao(entrada);
  if (!selecao.ok) return selecao;

  const { acao, destinoId, esperados } = entrada as Record<string, unknown>;

  // `esperados` é o que a prévia mostrou. Zero não é um pedido: a tela
  // desabilita "Aplicar" nele, e o servidor concorda.
  if (!Number.isInteger(esperados) || (esperados as number) < 1) {
    return { ok: false, erro: NAO_ENTENDI };
  }

  if (acao === "tirar") {
    return {
      ok: true,
      valor: { ...selecao.valor, acao, esperados: esperados as number },
    };
  }

  if (acao !== "mover" || !ehUuid(destinoId)) {
    return { ok: false, erro: NAO_ENTENDI };
  }

  if (!ehTrocaDeVerdade(selecao.valor.categoriaId, destinoId)) {
    return {
      ok: false,
      erro: "Escolha outra categoria de destino — essa é a mesma de origem.",
    };
  }

  return {
    ok: true,
    valor: {
      ...selecao.valor,
      acao,
      destinoId,
      esperados: esperados as number,
    },
  };
}

/**
 * Qual ajuste o "Desfazer" quer desfazer: o `instante` que o "Aplicar"
 * devolveu para a tela (D81).
 *
 * ⚠ **É uma condição, e não estado.** Diz qual ajuste a tela está mostrando; o
 * que volta continua saindo de `ajuste_em_lote`, no servidor. Carimbo velho ou
 * inventado só leva à recusa.
 */
export function lerCarimbo(entrada: unknown): Lido<Date> {
  if (typeof entrada !== "string") return { ok: false, erro: NAO_ENTENDI };

  const data = new Date(entrada);

  // Só o formato que o servidor emite: a volta tem de dar o mesmo texto.
  if (Number.isNaN(data.getTime()) || data.toISOString() !== entrada) {
    return { ok: false, erro: NAO_ENTENDI };
  }

  return { ok: true, valor: data };
}

/** O que foi gravado, como a tela de sucesso conta. */
export type Feito = { ano: string; quantos: number } & (
  { acao: "mover"; destinoNome: string } | { acao: "tirar" }
);

/**
 * ⚠ **A frase leva o ano.** A mensagem continua na tela quando se troca de ano
 * (T138), e sem ele pareceria falar do ano mostrado.
 */
export function fraseDoFeito(feito: Feito): string {
  const { ano, quantos } = feito;

  if (feito.acao === "tirar") {
    return `${contar(quantos, `lançamento de ${ano} tirado`, `lançamentos de ${ano} tirados`)} do cálculo.`;
  }

  return `${contar(quantos, `lançamento de ${ano} movido`, `lançamentos de ${ano} movidos`)} para ${feito.destinoNome}.`;
}

export function fraseDoDesfeito(ano: string, quantos: number): string {
  return `Desfeito. ${contar(quantos, `lançamento de ${ano} voltou ao que era`, `lançamentos de ${ano} voltaram ao que eram`)}.`;
}

/**
 * "Marcar até {mês}": todos os meses da lista **até ele, inclusive**.
 *
 * Mês que a lista não tem devolve **nada marcado** — marcar "até" um mês
 * desconhecido e adivinhar onde cortar seria escolher por quem escolheu.
 * Comparação por texto: `YYYY-MM` ordena igual a data.
 */
export function mesesAte(meses: string[], ate: string): string[] {
  if (!meses.includes(ate)) return [];

  return meses.filter((m) => m <= ate);
}

/**
 * O botão "Aplicar" só liga com tudo escolhido **e** algo a mudar.
 *
 * ⚠ **"Algo a mudar" é `quantidade > 0`, e não só "marquei um mês"**: marcar
 * meses em que a categoria não tem lançamento não é um ajuste, e gravar zero
 * linhas dizendo "pronto" seria mentir.
 */
export function podeAplicar(estado: {
  categoriaId: string | null;
  mesesMarcados: number;
  acao: Acao | null;
  destinoId: string | null;
  quantidade: number;
}): boolean {
  if (estado.categoriaId === null) return false;
  if (estado.mesesMarcados === 0 || estado.quantidade === 0) return false;

  if (estado.acao === "tirar") return true;
  if (estado.acao !== "mover" || estado.destinoId === null) return false;

  return ehTrocaDeVerdade(estado.categoriaId, estado.destinoId);
}

export type Previa =
  | { tipo: "escolha" }
  | { tipo: "nenhum" }
  | {
      tipo: "resumo";
      /** "3 lançamentos" */
      lancamentos: string;
      /** "R$ 120,00" já formatado por quem chama. */
      valor: string;
      /** "2 meses" */
      meses: string;
      /** O que acontece, sem o ponto final. */
      desfecho: string;
    };

/**
 * A frase da prévia, em partes, para a tela poder pôr em negrito o que importa.
 *
 * ⚠ **Nunca diz "movidos" antes de saber para onde**: com a ação escolhida e o
 * destino ainda não, o desfecho pede o destino em vez de inventar um.
 */
export function fraseDaPrevia(dados: {
  selecionou: boolean;
  quantidade: number;
  valorFormatado: string;
  mesesAfetados: number;
  categoriaNome: string;
  acao: Acao | null;
  destinoNome: string | null;
}): Previa {
  if (!dados.selecionou) return { tipo: "escolha" };
  if (dados.quantidade === 0) return { tipo: "nenhum" };

  let desfecho: string;

  if (dados.acao === "tirar") {
    desfecho = "serão tirados do cálculo";
  } else if (dados.acao === "mover") {
    desfecho =
      dados.destinoNome === null
        ? "— escolha para onde mover"
        : `serão movidos para ${dados.destinoNome}`;
  } else {
    desfecho = "— escolha o que fazer";
  }

  return {
    tipo: "resumo",
    lancamentos: contar(dados.quantidade, "lançamento", "lançamentos"),
    valor: dados.valorFormatado,
    meses: contar(dados.mesesAfetados, "mês", "meses"),
    desfecho: `de ${dados.categoriaNome} ${desfecho}`,
  };
}
