import "server-only";
import { getTableColumns, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { users, type Usuario } from "@/db/schema";
import { estaConvidado } from "@/features/autenticacao/allowlist";
import { ehUnicidadeViolada } from "@/lib/erroDoPostgres";

/**
 * A **única** gravação de usuário do projeto.
 *
 * Nasceu na D4 dentro do webhook e saiu de lá na D5, quando a garantia de
 * primeira requisição precisou gravar exatamente a mesma coisa. Duas cópias
 * do portão da allowlist e do `on conflict` divergiriam — e a que divergisse
 * viraria a porta dos fundos por onde entra quem a D3 barrou.
 *
 * Quem chama:
 * - `sincronizar-usuario` (D4) — quando o webhook do Clerk chega;
 * - `garantir-usuario` (D5) — quando o webhook **não** chegou.
 *
 * Os dois caminhos convergem porque a gravação é idempotente.
 *
 * ⚠ **`dados.id` só aceita um id marcado** (`comoIdDeSessaoAutenticada` ou
 * `comoIdDeWebhookVerificado`), não uma string qualquer. A revisão de
 * arquitetura (rodada 12) flagrou que, exportada aceitando `id: string`, um
 * código futuro que importasse isto direto e repassasse um id de fonte não
 * confiável sobrescreveria dados de outro usuário — o único portão era o
 * e-mail estar na allowlist, não o id casar com a sessão.
 */

declare const marcaDeSessao: unique symbol;
declare const marcaDeWebhook: unique symbol;

/**
 * Prova em **tipo** de que o id veio de `auth()` — não de um parâmetro que
 * chegou de qualquer lugar.
 *
 * ⚠ É um lembrete que o compilador cobra, não uma garantia de runtime: nada
 * impede um `as IdDeSessaoAutenticada` em código novo. O valor está em tornar
 * esse descuido **visível e deliberado** em vez de uma string solta que passa
 * batida numa revisão de código.
 */
export type IdDeSessaoAutenticada = string & { readonly [marcaDeSessao]: true };

/** Mesma ideia, para o id de um payload que já passou por `verifyWebhook`. */
export type IdDeWebhookVerificado = string & {
  readonly [marcaDeWebhook]: true;
};

/** Chamar logo depois de `auth()`, nunca com um id de outra origem. */
export function comoIdDeSessaoAutenticada(
  userId: string,
): IdDeSessaoAutenticada {
  return userId as IdDeSessaoAutenticada;
}

/** Chamar logo depois de `verifyWebhook`, nunca com um id de outra origem. */
export function comoIdDeWebhookVerificado(id: string): IdDeWebhookVerificado {
  return id as IdDeWebhookVerificado;
}

export type DadosUsuario = {
  id: IdDeSessaoAutenticada | IdDeWebhookVerificado;
  email: string | null;
  nome: string | null;
};

export type ResultadoSalvar =
  | "criado"
  | "atualizado"
  | "ignorado_nao_convidado"
  | "ignorado_sem_email"
  /** O e-mail já é de outra linha, com outro id (T92, D119). */
  | "ignorado_email_em_uso";

export async function salvarUsuario(dados: DadosUsuario): Promise<{
  resultado: ResultadoSalvar;
  usuario: Usuario | null;
}> {
  if (!dados.email) {
    return { resultado: "ignorado_sem_email", usuario: null };
  }

  // **O portão da D3.** Sem ele, qualquer pessoa que autenticasse no Google
  // viraria registro no nosso banco, mesmo sem acesso a tela nenhuma.
  if (!estaConvidado(dados.email)) {
    return { resultado: "ignorado_nao_convidado", usuario: null };
  }

  // `on conflict (id) do update`: o Clerk reenvia webhook quando não recebe
  // 200 rápido, e a D5 pode gravar a mesma linha antes dele. Entrega
  // duplicada, ou corrida entre os dois caminhos, converge para uma linha só.
  let linhas;

  try {
    linhas = await inserirOuAtualizar(dados.id, dados.email, dados.nome);
  } catch (erro) {
    if (!ehUnicidadeViolada(erro)) throw erro;

    /*
     * O `on conflict` cobre o id; o que sobra de único é o e-mail. Acontece se
     * a conta for apagada e recriada no Clerk, ou se o banco trocar de
     * instância. **Não religa pelo e-mail**: e-mail sozinho não dá acesso a
     * dados financeiros. Religar é manual (D119).
     */
    console.error(
      `[salvar-usuario] o e-mail de ${dados.id} ja pertence a outro id; religar a mao`,
    );
    return { resultado: "ignorado_email_em_uso", usuario: null };
  }

  const [linha] = linhas;

  if (!linha) return { resultado: "atualizado", usuario: null };

  const { inserido, ...usuario } = linha;

  return { resultado: inserido ? "criado" : "atualizado", usuario };
}

function inserirOuAtualizar(id: string, email: string, nome: string | null) {
  return (
    getDb()
      .insert(users)
      .values({ id, email, nome })
      .onConflictDoUpdate({
        target: users.id,
        set: { email, nome, atualizadoEm: new Date() },
      })
      // `xmax = 0` é como o Postgres deixa distinguir insert de update num
      // upsert: numa linha recém-inserida o `xmax` é zero.
      //
      // A primeira versão comparava `criado_em` com `atualizado_em` e chamava
      // de "criado" o que caísse dentro de um segundo. Isso classificava errado
      // toda atualização logo após a criação — que é justamente o caso comum,
      // porque o webhook costuma chegar segundos depois da D5 já ter gravado.
      .returning({
        ...getTableColumns(users),
        inserido: sql<boolean>`(xmax = 0)`,
      })
  );
}
