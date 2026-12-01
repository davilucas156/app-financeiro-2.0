import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import {
  hrefDoMes,
  hrefDoMesNoPote,
} from "@/features/painel/navegar-entre-meses/hrefs";
import { emReais } from "@/lib/dinheiro";
import { abreviacaoDoMes, rotuloDeMes } from "@/lib/mes";
import type {
  EntradasDoAno as Entradas,
  MesDasEntradas,
} from "./contaDasEntradas";

/**
 * O bloco "Entradas {ano}" da `/comparativo` (spec 19).
 *
 * ## ⚠ As três colunas dependem da largura **e** do tamanho da letra
 *
 * "mês · no mês · acumulado" cabe numa linha no celular com a letra padrão e não
 * cabe com a letra "Maior" (spec 10). A régua é uma *container query* em `em`:
 * o `em` se resolve contra a letra do contêiner (`text-3xs`), então ela mede
 * "quantos caracteres cabem", e não pixels. Quando não cabem, o acumulado desce
 * para a linha de baixo, **com o nome escrito** — ali o cabeçalho da coluna já
 * não o explica.
 */
export function EntradasDoAno({
  entradas,
  ano,
  slugDoPoteDeRenda,
}: {
  entradas: Entradas;
  ano: string;
  /** `undefined` na conta sem pote de renda: o link abre só o mês. */
  slugDoPoteDeRenda: string | undefined;
}) {
  return (
    <>
      <SectionTitle>Entradas {ano}</SectionTitle>

      <Card className="p-4">
        <p className="font-mono text-lg font-medium break-words text-green">
          {emReais(entradas.totalCentavos)}
        </p>
        <p className="mt-1 font-mono text-3xs text-dim">no ano</p>
        <p className="mt-1 text-2xs leading-relaxed text-dim">
          Só o pote de Renda, sem repasses.
        </p>

        <div className="@container mt-3 font-mono text-3xs">
          {/* Só enfeite para quem vê: cada linha já se descreve no rótulo. */}
          <div
            aria-hidden="true"
            className="hidden gap-2 pb-1 text-dim @min-[23em]:flex"
          >
            <span className="w-[3.6em] shrink-0">mês</span>
            <span className="flex-1 text-right">no mês</span>
            <span className="flex-1 text-right">acumulado</span>
            <span className="w-[1em] shrink-0" />
          </div>

          {entradas.meses.map((m) => (
            <LinhaDoMes key={m.mes} mes={m} slug={slugDoPoteDeRenda} />
          ))}
        </div>

        {entradas.temEntradaSemCategoria && (
          <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-gold">
            Há entradas sem categoria, então o total pode estar menor do que o
            real.{" "}
            <Link href="/revisao" className="underline underline-offset-4">
              Revisar os pendentes
            </Link>
            .
          </p>
        )}
      </Card>
    </>
  );
}

/** A linha inteira é o link para o painel daquele mês, como nas barras. */
function LinhaDoMes({
  mes,
  slug,
}: {
  mes: MesDasEntradas;
  slug: string | undefined;
}) {
  const semCategoria =
    mes.semCategoriaCentavos > 0
      ? `${emReais(mes.semCategoriaCentavos)} em entradas sem categoria, fora da conta`
      : null;

  return (
    <Link
      href={slug ? hrefDoMesNoPote(mes.mes, slug) : hrefDoMes(mes.mes)}
      // ⚠ O `aria-label` substitui o texto da linha: o aviso tem de ir nele.
      aria-label={`Abrir ${rotuloDeMes(mes.mes)}: ${emReais(mes.rendaCentavos)} no mês, ${emReais(mes.acumuladoCentavos)} acumulado${semCategoria ? `. ${semCategoria}` : ""}`}
      className="-mx-2 flex min-h-11 flex-col justify-center rounded-md border-t border-border px-2 py-1.5 transition-colors hover:bg-card2"
    >
      <span className="flex items-center gap-2">
        <span className="w-[3.6em] shrink-0 text-dim">
          {abreviacaoDoMes(mes.mes)}
          {semCategoria && <span className="text-gold"> ⚠</span>}
        </span>

        <span className="flex min-w-0 flex-1 flex-col items-end gap-0.5 @min-[23em]:flex-row @min-[23em]:items-center @min-[23em]:gap-2">
          <span className="text-right whitespace-nowrap text-text @min-[23em]:flex-1">
            {emReais(mes.rendaCentavos)}
          </span>
          {/* A quebra, quando precisa, é entre a palavra e o valor: nunca
              entre o "R$" e o número. */}
          <span className="text-right text-dim @min-[23em]:flex-1">
            <span className="@min-[23em]:hidden">acumulado </span>
            <span className="whitespace-nowrap">
              {emReais(mes.acumuladoCentavos)}
            </span>
          </span>
        </span>

        <span
          aria-hidden="true"
          className="w-[1em] shrink-0 text-center text-xs text-dim"
        >
          ›
        </span>
      </span>

      {semCategoria && (
        <span className="mt-0.5 block leading-snug text-gold">
          ⚠ {semCategoria}
        </span>
      )}
    </Link>
  );
}
