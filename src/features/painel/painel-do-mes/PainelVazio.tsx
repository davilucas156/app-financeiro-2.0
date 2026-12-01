import { EstadoVazio } from "@/components/ui/EstadoVazio";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { CaminhosDoPrimeiroExtrato } from "./CaminhosDoPrimeiroExtrato";

/**
 * O painel de quem ainda não tem nenhum mês no banco.
 *
 * Saiu da rota `/dashboard` para ela ficar só com a decisão ("há dados?"), e
 * não com o desenho do caso vazio.
 */
export function PainelVazio() {
  return (
    <>
      <SectionTitle>Painel do mês</SectionTitle>
      <EstadoVazio
        emoji="📦"
        titulo="Nenhum mês no banco ainda"
        descricao="Envie o extrato da conta e da fatura para o painel montar seus potes."
        acao={<CaminhosDoPrimeiroExtrato />}
      />
    </>
  );
}
