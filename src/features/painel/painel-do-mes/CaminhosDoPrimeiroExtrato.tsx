import Link from "next/link";
import { ROTA_PASSOS } from "@/features/autenticacao/rotas-de-acesso";

/**
 * Os dois caminhos de quem ainda não tem mês nenhum: enviar o extrato, ou
 * aprender a pegá-lo. O painel e o comparativo vazios usam os mesmos.
 */
export function CaminhosDoPrimeiroExtrato() {
  return (
    <span className="flex flex-wrap items-center justify-center gap-3">
      <Link
        href="/upload"
        className="inline-flex min-h-11 items-center rounded-card bg-primary px-5 text-sm font-bold text-bg transition-colors hover:bg-orange"
      >
        Enviar extrato
      </Link>
      {/*
        ⚠ **O segundo caminho até a `/passos` (spec 09, C2).** Quem chega aqui
        pelo "Começar" do primeiro acesso está olhando uma tela vazia e um botão
        que pede um arquivo que ele ainda não tem.
      */}
      <Link
        href={ROTA_PASSOS}
        className="inline-flex min-h-11 items-center rounded-card border border-border2 px-5 text-sm font-bold text-text transition-colors hover:bg-card2"
      >
        Como pegar o extrato
      </Link>
    </span>
  );
}
