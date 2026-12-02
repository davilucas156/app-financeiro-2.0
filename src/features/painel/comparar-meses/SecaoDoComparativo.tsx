import Link from "next/link";
import type { ReactElement } from "react";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { emReais } from "@/lib/dinheiro";
import { abreviacaoDoMes, anoDoMes, rotuloDeMes } from "@/lib/mes";
import { larguraEmPct, anosDaSerie, maiorValorDaTela } from "./escalaDasBarras";
import { estiloDoPote } from "@/features/aparencia/tema/estiloDoPote";
import { hrefDoMesNoPote } from "@/features/painel/navegar-entre-meses/hrefs";
import {
  AjusteEmVariosMeses,
  type CategoriaParaAjustar,
} from "@/features/painel/ajustar-varios-meses/AjusteEmVariosMeses";
import type { CategoriaEscolhivel } from "@/features/classificacao/revisar-lancamento/categorias";
import type {
  Comparativo,
  LinhaDoComparativo,
  ValorNoMes,
} from "./comparativo";
import type { LeituraDaMedia } from "./anoDoComparativo";
import type { PoteDoComparativo } from "./poteDoComparativo";

/**
 * O comparativo entre meses (tarefa B3).
 *
 * ## Por que voltou a ter barras
 *
 * O `planejamento_anual_davi.html` desenha, dentro de cada pote, **uma barra
 * por período** — e foi essa tela que o Davi montou à mão todo mês. A primeira
 * versão desta spec tinha reduzido tudo a "este mês contra a média", que
 * responde outra pergunta, menor.
 *
 * As barras são `div` com `width` em porcentagem, como as do `CartaoDoPote` e
 * como as do arquivo original. Nenhuma biblioteca de gráfico: o que não cabe em
 * 360px é o Recharts, não a barra.
 *
 * ## A largura é comparável entre potes, de propósito
 *
 * Todas as barras da seção se medem contra o **maior valor da tela inteira**, e
 * não contra o maior valor de cada pote. É o que o `renderCompBars` do arquivo
 * estático faz, e é o que permite ver que um pote é várias vezes o outro. Barra
 * normalizada por pote deixaria todos os potes cheios e a tela não diria nada.
 */
export function SecaoDoComparativo({
  comparativo,
  potes,
  leitura,
  mesDeReferencia,
  categoriasParaAjustar,
  destinos,
}: {
  /** Por `id` de pote: as categorias com lançamento no ano (spec 18). */
  categoriasParaAjustar: Record<string, CategoriaParaAjustar[]>;
  /** Todas as categorias da conta — o destino de "mover". */
  destinos: CategoriaEscolhivel[];
  comparativo: Comparativo;
  /** O que dá para afirmar sobre a média, já com os outros anos da conta. */
  leitura: LeituraDaMedia;
  /** Nome, emoji e cor de cada pote, na ordem do painel. */
  potes: PoteDoComparativo[];
  /**
   * O mês que a frase compara com os outros (spec 09).
   *
   * ⚠ **Ele passou a ser escrito quando a seção virou tela própria.** Embaixo
   * do painel, o sujeito era óbvio: o mês estava no topo da mesma tela. Numa
   * tela sem seletor de mês, "comparado com maio" fica sem sujeito.
   */
  mesDeReferencia: string;
}) {
  const porId = new Map(potes.map((p) => [p.id, p]));
  const teto = maiorValorDaTela(comparativo.linhas);
  /*
   * "jan" de 2025 e "jan" de 2026 seriam a mesma etiqueta numa tela de treze
   * meses. O ano só aparece quando a série atravessa a virada — dentro de um
   * ano só, repeti-lo em toda linha seria ruído.
   */
  const comAno = anosDaSerie(comparativo.linhas) > 1;

  return (
    <>
      {/* A tela já se chama "Comparativo {ano}"; este título nomeia as barras. */}
      <SectionTitle>Pote a pote</SectionTitle>

      <Frase leitura={leitura} mes={mesDeReferencia} />

      <div className="mt-4 space-y-5">
        {comparativo.linhas.map((linha) => {
          const pote = porId.get(linha.poteId);
          if (!pote) return null;

          return (
            <Card key={linha.poteId} className="p-4">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-bold break-words">
                  {pote.emoji} {pote.nome}
                </span>
                <Diferenca linha={linha} />
              </div>

              {/*
                Sem `space-y`: quem separa as linhas agora é o fio de cada uma
                (spec 18, A1). Espaço em branco entre barras finas era o único
                separador, e com nove meses o olho não tinha onde parar.
              */}
              <div className="mt-3">
                {linha.serie.map((valor) => (
                  <BarraDoMes
                    key={valor.mes}
                    valor={valor}
                    teto={teto}
                    pote={pote}
                    atual={valor.mes === mesDeReferencia}
                    comAno={comAno}
                  />
                ))}

                {linha.mediaCentavos !== null && (
                  <LinhaDaMedia centavos={linha.mediaCentavos} teto={teto} />
                )}
              </div>

              {/*
                ⚠ **Montado sempre, mesmo sem categoria** (D81): é ele que guarda
                o "Desfazer" do ajuste que acabou de esvaziar o pote. Quem decide
                sumir é o componente, e aí o `empty:hidden` leva o fio junto,
                para não sobrar uma linha solta no rodapé do cartão.
              */}
              <div className="mt-3 border-t border-border pt-3 empty:hidden">
                <AjusteEmVariosMeses
                  poteNome={pote.nome}
                  meses={linha.serie.map((v) => v.mes)}
                  comAno={comAno}
                  categorias={categoriasParaAjustar[pote.id] ?? []}
                  destinos={destinos}
                />
              </div>
            </Card>
          );
        })}
      </div>
    </>
  );
}

/**
 * ⚠ **A tela sempre diz sobre quantos meses está falando.**
 *
 * É o risco nomeado na spec: com um mês anterior, "a média" é aquele mês, e
 * chamar isso de média seria dar peso estatístico a uma amostra de um. A frase
 * vem pronta da `compararMeses` justamente para não poder ser esquecida aqui.
 *
 * ⚠ **Sem `default` no `switch`, de propósito:** o tipo de retorno não aceita
 * `undefined`, então um caso novo na `LeituraDaMedia` não compila até ter texto.
 */
function Frase({
  leitura,
  mes,
}: {
  leitura: LeituraDaMedia;
  mes: string;
}): ReactElement | null {
  switch (leitura.tipo) {
    case "com-media":
      return (
        <p className="font-mono text-3xs leading-relaxed text-dim">
          Cada pote, mês a mês.{" "}
          <span className="text-text">{rotuloDeMes(mes)}</span>{" "}
          <span className="text-text">{leitura.frase}</span> — a média é a dos
          meses classificados.
        </p>
      );

    case "ano-passado":
      return (
        <p className="font-mono text-3xs leading-relaxed text-dim">
          Cada pote, mês a mês, em {leitura.ano}. A linha da média é{" "}
          {leitura.mesesNaMedia === 1
            ? "a do único mês classificado"
            : `a dos ${leitura.mesesNaMedia} meses classificados`}{" "}
          do ano.
        </p>
      );

    // Quem fala é o `AvisoDeAnoCurto`, no topo da tela.
    case "primeiro-mes-do-ano":
      return null;

    /*
     * ⚠ **Dois motivos, dois caminhos.** Dizer "volte quando tiver dois meses"
     * para quem tem três no banco mal classificados seria falso, e mandaria a
     * pessoa para a tela errada. Aqui um manda enviar extrato e o outro manda
     * revisar.
     */
    case "primeiro-mes-da-conta":
      return (
        <p className="text-xs leading-relaxed text-dim">
          Este é o primeiro mês da conta, então ainda não há com o que comparar.
          As barras já estão aqui, e cada extrato novo acrescenta uma.{" "}
          <Link href="/upload" className="underline underline-offset-4">
            Enviar outro extrato
          </Link>
          .
        </p>
      );

    case "falta-classificar":
      return (
        <p className="text-xs leading-relaxed text-gold">
          {leitura.descartados === 1
            ? "Há um mês anterior aqui, mas ele não está classificado o bastante para servir de comparação"
            : `Há ${leitura.descartados} meses anteriores aqui, e nenhum está classificado o bastante para servir de comparação`}{" "}
          — a média mentiria para baixo.{" "}
          <Link href="/revisao" className="underline underline-offset-4">
            Revisar os pendentes
          </Link>
          .
        </p>
      );
  }
}

function Diferenca({ linha }: { linha: LinhaDoComparativo }) {
  if (linha.diferencaCentavos === null) return null;

  if (linha.diferencaCentavos === 0) {
    return (
      <span className="shrink-0 font-mono text-3xs text-dim">
        igual à média
      </span>
    );
  }

  const acima = linha.diferencaCentavos > 0;

  return (
    <span
      className={`shrink-0 font-mono text-3xs ${acima ? "text-red" : "text-green"}`}
    >
      {acima ? "+" : "−"}
      {emReais(Math.abs(linha.diferencaCentavos))}
    </span>
  );
}

/**
 * ⚠ **Mês mal classificado não some: fica apagado.**
 *
 * Ele sai da média porque não pode servir de régua. Tirá-lo também da barra
 * faria um mês inteiro do ano do Davi desaparecer da tela — e desaparecer é
 * exatamente o que um comparativo existe para impedir.
 *
 * ## As duas colunas se medem em `em`, e não em pixel (spec 10, tarefa E1)
 *
 * `w-[5.6em]` e `w-[8em]` são exatamente os antigos `w-14` e `w-20` enquanto o
 * `text-3xs` valer 10px — 5,6 × 10 e 8 × 10. A diferença aparece nos degraus de
 * tamanho de letra: em "Maior" o `text-3xs` vai a 14px e "R$ 1.234,56" passa a
 * pedir ~92px de DM Mono, dentro de uma caixa de 80. O valor quebraria em duas
 * linhas e desalinharia a linha inteira.
 *
 * ⚠ **`em` porque ele se resolve contra a fonte deste elemento**, que é
 * justamente o que muda. `rem` não serviria: ele olha para a raiz, que não se
 * mexe. A barra é `flex-1` e absorve a diferença — é a parte da linha que pode
 * ceder sem perder informação.
 */
function BarraDoMes({
  valor,
  teto,
  pote,
  atual,
  comAno,
}: {
  valor: ValorNoMes;
  teto: number;
  pote: PoteDoComparativo;
  atual: boolean;
  comAno: boolean;
}) {
  const largura = larguraEmPct(valor.totalCentavos, teto);
  const cor = pote.cor;

  return (
    /*
      ⚠ **Spec 18: a linha inteira é o alvo, e é um link** (A1 e B4). `min-h-11`
      (44px) e o fio em cima fazem o trabalho que o espaço entre barras não
      fazia; o `href` leva ao painel **daquele mês, com aquele pote aberto** — o
      slug é o do pote desta linha, nunca um fixo. A seta `›` diz "isto leva a
      algum lugar". O `-mx-2 px-2` deixa o fundo do mês atual passar do
      alinhamento do texto, sem empurrar as colunas para dentro.

      Mês sem lançamento no pote continua sendo link: o painel abre com o
      cartão visível e vazio, e o clique nunca é recusado.
    */
    <Link
      href={hrefDoMesNoPote(valor.mes, pote.slug)}
      aria-label={`Abrir ${rotuloDeMes(valor.mes)} no pote ${pote.nome}: ${emReais(valor.totalCentavos)}`}
      className={`-mx-2 flex min-h-11 flex-col justify-center rounded-md border-t border-border px-2 py-1 transition-colors first:border-t-0 ${atual ? "bg-card2 hover:bg-border" : "hover:bg-card2"}`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`w-[5.6em] shrink-0 font-mono text-3xs ${atual ? "font-bold text-text" : "text-dim"}`}
        >
          {abreviacaoDoMes(valor.mes)}
          {comAno && `/${anoDoMes(valor.mes).slice(2)}`}
          {!valor.confiavel && <span className="text-gold"> ⚠</span>}
        </span>

        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-bg">
          <span
            className="block h-full rounded-full"
            style={{
              ...estiloDoPote(cor),
              width: `${largura}%`,
              opacity: valor.confiavel ? 1 : 0.3,
            }}
          />
        </span>

        <span
          className={`w-[8em] shrink-0 text-right font-mono text-3xs ${atual ? "text-text" : "text-dim"}`}
        >
          {emReais(valor.totalCentavos)}
        </span>

        <SetaDaLinha />
      </div>

      {/*
        O ⚠ sozinho era um símbolo que ninguém sabia ler. A frase diz o que ele
        quer dizer — e o que isso custa: o mês fica fora da média.
      */}
      {!valor.confiavel && (
        <p className="mt-0.5 text-3xs leading-snug text-gold">
          ⚠ pouco classificado — fica fora da média
        </p>
      )}
    </Link>
  );
}

/**
 * A seta de "isto leva a algum lugar", e o espaço que ela ocupa.
 *
 * ⚠ **A linha da média usa a mesma coluna, vazia** (`reservar`). Sem isso as
 * barras dos meses terminariam antes das barras da média, e a régua tracejada
 * deixaria de medir contra o mesmo comprimento.
 */
function SetaDaLinha({ reservar = false }: { reservar?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="w-[1em] shrink-0 text-center text-xs text-dim"
    >
      {reservar ? "" : "›"}
    </span>
  );
}

/**
 * A régua tracejada contra a qual as outras barras se leem.
 *
 * ⚠ **Ela estava em `dim2` — 1,69 de contraste — e isso era um erro de
 * categoria** (tarefa C1 da spec 15). `dim2` é o token do **desabilitado**, e a
 * média não é um enfeite: é o único número da linha que diz se a barra acima
 * está alta ou baixa. Apagá-la até quase sumir esvaziava a comparação que dá
 * nome à tela.
 *
 * A barra continua tracejada, e é ela que carrega a diferença de natureza —
 * "isto não é um mês, é a régua". A distinção estava dita duas vezes, e uma das
 * duas custava a leitura.
 */
function LinhaDaMedia({ centavos, teto }: { centavos: number; teto: number }) {
  const largura = larguraEmPct(centavos, teto);

  return (
    /*
      Fio **mais forte** que o das linhas: a média não é um mês, é a régua, e
      não pode parecer a próxima linha da lista. Não tem `›` — não leva a lugar
      nenhum —, mas reserva a coluna dele.
    */
    <div className="-mx-2 mt-1 flex min-h-11 items-center gap-2 border-t-2 border-border2 px-2">
      <span className="w-[5.6em] shrink-0 font-mono text-3xs text-dim">
        média
      </span>
      <span className="h-2.5 flex-1 overflow-hidden rounded-full">
        <span
          className="block h-full rounded-full border border-dashed border-dim"
          style={{ width: `${largura}%` }}
        />
      </span>
      <span className="w-[8em] shrink-0 text-right font-mono text-3xs text-dim">
        {emReais(centavos)}
      </span>
      <SetaDaLinha reservar />
    </div>
  );
}
