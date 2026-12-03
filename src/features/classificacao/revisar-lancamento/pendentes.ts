import {
  casarRegra,
  type AlvoDaRegra,
  type Criterio,
  type Regra,
} from "@/features/classificacao/motor/regras";
import { pessoaDe } from "@/features/classificacao/motor/pessoa";
import {
  chaveDoCriterio,
  textoDoCriterio,
} from "@/features/classificacao/motor/chaveDaRegra";
import { criterioDaCorrecao } from "./criterioDaCorrecao";
import {
  sugerir,
  type Classificado,
  type Sugestao,
} from "@/features/classificacao/motor/sugestoes";
import type { Direcao } from "@/features/upload/ler-arquivo/lancamentos";
import type { Origem } from "@/features/upload/ler-arquivo/formatos";

/**
 * O que a tela de revisão precisa saber de cada pendente (tarefa D3).
 *
 * Puro: recebe as linhas do banco já lidas e devolve o que a tela renderiza.
 * O serviço `server-only` faz as consultas e chama isto — mesma separação da
 * D1, e pelo mesmo motivo: o Vitest não atravessa `server-only`, e esta é a
 * camada onde as quatro peças da fase A se encontram.
 */

/** Uma linha de `transactions` que espera decisão. */
export type LancamentoPendente = {
  id: string;
  descricao: string;
  valorCentavos: number;
  direcao: Direcao;
  data: string;
  /**
   * O mês em que o lançamento conta (`transactions.mes_referencia`).
   *
   * Não é a data: numa parcela de cartão o mês é o da fatura. A tela o mostra,
   * e a contagem do "pega junto" só vale dentro dele.
   */
  mesReferencia: string;
  origem: Origem;
  parcela: string | null;
  categoriaDoBanco: string | null;
  motivo: string | null;
  /**
   * Preenchido quando **uma regra já classificou** e o lançamento ainda pede
   * confirmação — o valor alto da D1. A tela pergunta outra coisa nesse caso:
   * não "onde vai?", e sim "está certo?".
   */
  categoriaId: string | null;
  /** O que a regra procurava, quando veio de regra (C3). */
  regraChave: string | null;
};

export type PendenteParaRevisar = LancamentoPendente & {
  /** A contraparte, quando é transferência (A3). */
  pessoa: string | null;
  /** O texto que a regra vai procurar se você responder "sempre" (A2/A3). */
  trecho: string | null;
  /** Quantos **outros** pendentes do mesmo mês essa regra pegaria junto. */
  pegaJunto: number;
  /**
   * O mesmo número, para a versão da regra que também exige o valor.
   *
   * Quase sempre menor, e é justamente essa diferença que a tela mostra
   * quando oferece a escolha: "para qualquer valor pega mais 4, só para
   * R$ 300,00 pega mais 1".
   */
  pegaJuntoComValor: number;
  /**
   * A regra que **já** pega este lançamento hoje, quando existe.
   *
   * ⚠ **Não é o conflito, é o ingrediente dele.** Conflito é "a regra que
   * pega manda para outro lugar", e o outro lugar só existe depois que você
   * toca numa categoria — o que acontece no cliente, depois desta função ter
   * rodado. Então aqui sai o fato, e a comparação é da tela.
   */
  jaPega: QuemJaPega | null;
  sugestoes: Sugestao[];
};

type QuemJaPega = {
  texto: string;
  categoriaId: string;
  /** É o mesmo critério que o "sempre" gravaria (e, portanto, atualizaria)? */
  mesmaRegra: boolean;
};

export type ContextoDaRevisao = {
  /** O que você já classificou, para a A4 sugerir. */
  historico: Classificado[];
  /** `pote/categoria` → id da categoria no banco. */
  idPorChave: Map<string, string>;
  /**
   * As regras que já existem, para achar o conflito que faz a tela oferecer a
   * regra por valor. Ausente = nenhuma, e a pergunta continua com duas opções.
   */
  regras?: Regra[];
};

export function prepararRevisao(
  pendentes: LancamentoPendente[],
  { historico, idPorChave, regras = [] }: ContextoDaRevisao,
): PendenteParaRevisar[] {
  const comIdentidade = pendentes.map((p) => {
    // ⚠ **O mesmo módulo que o serviço usa para gravar a regra.**
    //
    // Eu tinha escrito os dois separados. Se divergirem, a tela mostra um
    // texto e o banco guarda outro — você aprovaria uma regra e receberia
    // outra, numa pergunta cuja única função é te deixar conferir.
    const criterio = criterioDaCorrecao(p.descricao, p.origem);

    const pessoa = pessoaDe(p.descricao);

    return {
      ...p,
      pessoa,
      trecho: criterio ? textoDoCriterio(criterio) : null,
      criterio,
      // A mesma regra, estreitada ao valor deste lançamento. Só serve se
      // houver conflito — mas o `pegaJunto` dela é calculado junto, porque a
      // tela mostra os dois números lado a lado para você comparar.
      criterioComValor: criterio
        ? criterioDaCorrecao(p.descricao, p.origem, p.valorCentavos)
        : null,
      jaPega: acharQuemJaPega(regras, criterio, {
        descricao: p.descricao,
        valorCentavos: p.valorCentavos,
        direcao: p.direcao,
        pessoa,
      }),
    };
  });

  return comIdentidade.map((p) => ({
    ...semCriterio(p),
    pegaJunto: p.criterio ? quantosMaisPega(p.criterio, p, comIdentidade) : 0,
    pegaJuntoComValor: p.criterioComValor
      ? quantosMaisPega(p.criterioComValor, p, comIdentidade)
      : 0,
    sugestoes: p.categoriaId
      ? // Já tem categoria: a pergunta é de confirmação, não de escolha.
        // Oferecer sugestões aqui seria convidar a trocar por um palpite pior
        // do que a regra que já bateu.
        []
      : sugerir(
          {
            descricao: p.descricao,
            origem: p.origem,
            pessoa: p.pessoa,
            categoriaDoBanco: p.categoriaDoBanco,
          },
          { historico, idPorChave },
        ),
  }));
}

type ComCriterio = LancamentoPendente & {
  pessoa: string | null;
  trecho: string | null;
  criterio: Criterio | null;
  criterioComValor: Criterio | null;
  jaPega: QuemJaPega | null;
};

function semCriterio(p: ComCriterio) {
  const {
    criterio: _criterio,
    criterioComValor: _criterioComValor,
    ...resto
  } = p;
  return resto;
}

/**
 * Qual regra existente já classificaria este lançamento, e o que ela procura.
 *
 * O texto vai junto porque a tela precisa **nomear** a regra concorrente para
 * a escolha fazer sentido: "já existe uma regra para Davi Lucas mandando para
 * Aluguel" é uma frase que dá para responder; "há um conflito" não é.
 */
function acharQuemJaPega(
  regras: Regra[],
  doSempre: Criterio | null,
  alvo: AlvoDaRegra,
): QuemJaPega | null {
  const regra = casarRegra(regras, alvo);
  if (!regra) return null;

  return {
    texto: textoDoCriterio(regra.criterio),
    categoriaId: regra.categoriaId,
    mesmaRegra:
      doSempre !== null &&
      chaveDoCriterio(regra.criterio) === chaveDoCriterio(doSempre),
  };
}

/**
 * O número que a B3 mostra antes de você confirmar a regra.
 *
 * Ver "isto vai pegar mais 4" antes de tocar em "Sempre" é a diferença entre
 * uma regra boa e uma surpresa em novembro — e é a única defesa contra um
 * trecho curto demais, porque o erro de trecho curto é silencioso.
 *
 * Conta só quem **ainda não tem categoria**: um lançamento que já foi
 * classificado não seria pego pela regra nova.
 *
 * ⚠ **E só o mesmo mês do alvo.** A fila traz todos os meses, mas o
 * `aplicarAosIrmaos` só aplica a regra aos do mês do lançamento decidido; a
 * tela diz "deste mês" e o número precisa ser esse.
 */
function quantosMaisPega(
  criterio: Criterio,
  alvo: ComCriterio,
  todos: ComCriterio[],
): number {
  const regra = {
    id: "candidata",
    criterio,
    categoriaId: "x",
    prioridade: 0,
  };

  return todos.filter(
    (outro) =>
      outro.id !== alvo.id &&
      outro.mesReferencia === alvo.mesReferencia &&
      !outro.categoriaId &&
      casarRegra([regra], {
        descricao: outro.descricao,
        valorCentavos: outro.valorCentavos,
        direcao: outro.direcao,
        pessoa: outro.pessoa,
      }) !== null,
  ).length;
}
