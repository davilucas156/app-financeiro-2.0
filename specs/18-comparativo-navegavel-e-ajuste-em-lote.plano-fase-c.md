# Plano — Fase C: ajuste em vários meses

**Etapa:** 3 (Plan) do workflow `dev-workflow-davi`, só da Fase C
**Spec:** [18-comparativo-navegavel-e-ajuste-em-lote.md](./18-comparativo-navegavel-e-ajuste-em-lote.md) ·
**Tarefas:** [….tarefas.md](./18-comparativo-navegavel-e-ajuste-em-lote.tarefas.md)
**Status:** ⏳ **aguardando aprovação do Davi**, e **duas decisões** dele (D1 e D2
abaixo) que mudam o plano. Nada da Fase C foi escrito.

> ⚠ Nenhum dado real neste documento.

---

## O que a leitura do código mudou

### 1. "Tirado por você" **já existe** — e a tela o chama de pagamento de fatura

Na `/revisao`, "fora do cálculo" já é uma decisão
(`decidirLancamento.service.ts`: `status: "excluido"`, motivo _"você marcou como
fora do cálculo"_, `parDe` nulo). O painel, em "Fora da conta", separa os
excluídos **só pelo `parDe`**: nulo vira "passagem" e a frase fixa é _"…é pagamento
de fatura"_. E `trazerDeVolta` recusa `parDe` nulo dizendo a mesma coisa.

⚠ **Hoje, quem tira um lançamento do cálculo pela revisão o vê descrito como
pagamento de fatura e não consegue trazê-lo de volta pelo painel.** Isso não é
da spec 18 — mas o terceiro tipo que a Descoberta 3 pedia **conserta esse caso
junto**, e é por isso que a C7 mexe em `trazerDeVolta`. (Visto no código; não
reproduzi na tela.)

### 2. Excluído **com categoria** já é um estado legal

O `CHECK` do banco só exige `(categoria_id is null) = (classificado_por is null)`;
`apagarCategoria.devolver` já trata "excluído com categoria". Então "tirar do
cálculo" em lote **mantém a categoria** — e "trazer de volta" pode devolver o
lançamento **à categoria que ele tinha**, em vez de mandá-lo para a fila.

### 3. Desfazer só com ids **não** restaura nada

A spec 18 (Pendência 1) dizia: o servidor devolve os ids e o "Desfazer" os
reenvia. Só que um id não diz **em que categoria o lançamento estava** nem **por
que regra ele caiu lá** — e a procedência (`regra_id`, `regra_chave`,
`fonte_da_sugestao`) é a resposta a "por que isso caiu aqui?", que o projeto
criou colunas para guardar. Reenviar o estado anterior pelo cliente seria
confiar em dado do cliente para reescrever o banco.

---

## ⚠ Duas decisões do Davi

### D1 · Como marcar "tirado por você" no banco

| | Prós | Contras |
|---|---|---|
| **A · Coluna `tirado_por_voce_em` (timestamp, nula)** — **recomendo** | Explícita; diz **quando**; sobrevive a `apagarCategoria`. Aditiva: coluna nula, nada é reescrito | Migração. Para os já existentes (os da `/revisao`) preciso de **um `UPDATE` de preenchimento** na mesma migração |
| **B · Sem migração, por inferência** (`excluido` + `parDe` nulo + `classificado_em` preenchido) | Zero banco | Implícita: `apagarCategoria.devolver` zera `classificado_em` e o lançamento **volta a parecer fatura**. É o tipo de condição "apoiada em texto" que o projeto evita |

⚠ **Em qualquer das duas, a migração (A) só vai a produção com o seu aval
explícito.** Eu a gero, mostro o SQL inteiro, e **não rodo**.

⚠ **Com a A, o `CHECK` `tirado_por_voce_em is null or status = 'excluido'`
obriga três lugares a zerar a coluna ao sair de `excluido`:** `trazerDeVolta`,
`desfazerDecisao` (o "Voltar" da revisão) e o desfazer do ajuste. Está nas tarefas
abaixo; esquecer um deles derruba a gravação com erro de banco.

### D2 · Como o "Desfazer" lembra o estado anterior

| | |
|---|---|
| **A · Uma linha por usuário em tabela nova `ajuste_em_lote`, com o estado anterior (jsonb) — recomendo** | Mesmo desenho do `decision_undo` (chave primária = `user_id`: "desfaz o **último** ajuste", sem pilha nem limpeza). O cliente não manda estado nenhum. Ao restaurar, o servidor confere se categorias e regras ainda existem. Vai **na mesma migração** da D1 |
| **B · Sem tabela: o cliente reenvia o estado anterior** | Sem migração para isto. Mas o servidor passa a gravar procedência vinda do cliente |
| **C · Sem tabela e sem estado: desfazer devolve só a categoria original, procedência `manual`** | Simples, mas **perde a procedência** de cada lançamento ("regra X" vira "você escolheu") |

⚠ **Isto troca a Pendência 1 da spec** (padrão "sem tabela"). Por isso pergunto.

---

## Ordem e dependências

`C2` (regras puras) e `C3` (prévia) **não precisam do banco novo** e podem vir
antes da migração. `C1` é o que espera as suas decisões; `C4`, `C5` e `C7`
dependem dela. Ordem proposta: **C2 → C3 → C1 → C4 → C5 → C6 → C7 → D1**.

---

## C2 · Regras puras

**Arquivos novos** (em `src/features/painel/ajustar-varios-meses/`):

- `ajuste.ts` — `pedidoValido` (categoria, ≥1 mês no formato `formatoDeMesValido`,
  sem repetido, no máximo 36, ação `mover` com destino ≠ origem ou `tirar`),
  `mesesAte(meses, ate)` (inclusivo, ignora mês fora da lista), `podeAplicar`,
  `fraseDaPrevia`.
- `ajuste.test.ts`.

**Reuso:** `ehTrocaDeVerdade` (`trocar-categoria/troca.ts`), `formatoDeMesValido`
(`lib/mes.ts`), `emReais`.

**Casos:** zero meses; mês duplicado; mês inválido (`2026-13`); destino igual à
origem; "marcar até" com mês que a conta não tem; prévia com 1 lançamento
(singular) e com zero.

## C3 · Prévia (só leitura)

**Novos:** `previaDoAjuste.service.ts` (`server-only`), `previaDoAjuste.action.ts`,
`valorDoAjuste.ts` (puro, com teste).

**Como:** busca (id, data, descrição, valor, direção, mês) da categoria nos meses
pedidos, com `user_id` em tudo e `status <> 'excluido'`; a **soma é a de
`somarOMes`** — `entradaNaoAbate` + `ehTransferenciaPropria` + `nomeDoTitular` —,
para a prévia nunca divergir do painel.

**Erros:** categoria que não é do usuário → a mesma frase para "não existe" e "não
é seu" (D5 da spec 02); lista de meses vazia ou inválida → recusa antes de consultar.

## C1 · Banco (depende de D1 e D2)

**Modificar:** `src/db/schema.ts` — coluna `tiradoPorVoceEm`, `CHECK`, e a tabela
`ajusteEmLote` (`user_id` PK com `cascade`; `criado_em`; `instante` (o mesmo
`Date` gravado nos lançamentos, para o desfazer conferir); `acao`; `itens` jsonb).
**Gerado:** `src/db/migrations/00NN_….sql` por `npm run db:generate`, com o
`UPDATE` de preenchimento dos já existentes.

**Pronto quando:** SQL revisado **por você**. **Não é aplicada** por mim.

## C4 · Aplicar, tudo ou nada

**Novos:** `aplicarAjuste.service.ts`, `aplicarAjuste.action.ts` (+ teste de
integração do que for puro).

**Como (numa transação):** confere a categoria de origem e o destino (com
`user_id`); trava as linhas (`for update`); se a contagem travada ≠ a da prévia
(`esperados` vem no pedido), **recusa sem gravar** ("algo mudou — recarregue");
grava o estado anterior em `ajuste_em_lote` (substitui o anterior do usuário);
então:

- **mover:** `categoria_id`, `classificado_por = manual`, `regra_id`, `regra_chave`,
  `fonte_da_sugestao` nulos, `classificado_em = instante` — **as cinco colunas na
  mesma linha** (os `CHECK`s). `status` e `motivo` **não mudam**, como em
  `apagarCategoria.mover`: mover em lote não resolve a pendência de ninguém, porque
  você não olhou cada lançamento.
- **tirar:** `status = excluido`, `motivo`, `tirado_por_voce_em = instante`;
  categoria **mantida**.

`mes_referencia` não muda. Só `status <> excluido`. Entrada e saída juntas.

**Casos:** categoria apagada no meio; lançamento já movido por outra aba (contagem
diferente); toque duplo (a segunda chamada recusa, pois a contagem mudou).

## C5 · Desfazer

**Novos:** `desfazerAjuste.service.ts`, `desfazerAjuste.action.ts`. Sem
parâmetro de estado: lê a linha do usuário.

**Como:** trava as linhas do lote; se alguma **já não está como o ajuste a
deixou** (`classificado_em`/`tirado_por_voce_em` ≠ `instante`), recusa tudo —
algo mexeu depois. Restaura cada uma; se a categoria ou a regra do estado
anterior já não existe, devolve esse lançamento **pendente e limpo** (o que
`decision_undo` já faz). Zera `tirado_por_voce_em`. Apaga a linha do desfazer.

## C6 · Ligar o painel de ajuste

**Modificar:** `AjusteEmVariosMeses.tsx` (tira os dados de exemplo; chama prévia,
aplicar, desfazer; mostra o erro do servidor); `SecaoDoComparativo.tsx` e
`TelaDoComparativo.tsx` (recebem as categorias por pote);
`src/app/(app)/comparativo/page.tsx` (busca).
**Novo:** `categoriasParaAjuste.service.ts` — categorias de cada pote de gasto com
contagem por mês do ano mostrado (uma consulta, `user_id`).
**Apagar:** `dadosDeExemplo.ts`.
**Reuso:** a lista de destino é `ListaDeCategorias` + `CategoriaEscolhivel`, a mesma
da D4 — e não a lista de mentira da Fase A.

⚠ **Ao fim, `revalidatePath` de `/comparativo` e `/dashboard`** (as actions
existentes fazem o mesmo).

## C7 · "Tirados por você" em Fora da conta

**Modificar:** `foraDaConta.ts` (+ teste) — `tipoDoExcluido` (`fatura` · `repasse` ·
`voce`) e o grupo `tirados`; `painelDoMes.service.ts` (seleciona a coluna);
`ForaDaContaNoPainel.tsx` (grupo novo, com "trazer de volta"); `trazerDeVolta.service.ts` e
`.action.ts` (reconhecem o tipo **antes** da recusa de `parDe` nulo: volta
`importado` na categoria que tinha, ou `revisao_pendente` se não tinha);
`decidirLancamento.service.ts` (a decisão "fora do cálculo" grava a coluna) e
`desfazerDecisao.service.ts` (zera a coluna ao reabrir).

⚠ **A recusa de pagamento de fatura continua igual** — o teste novo precisa provar
que `fatura` ainda não volta.

## D1 · Documentos

`estado-do-projeto.md`, `architecture.md` (o ajuste em lote e os **três** tipos de
`excluido`), e o comentário de `mexerNaRegra.service.ts` ("mexer não reescreve o
passado"), que passa a apontar a exceção.

---

## Verificação ao fim

`tsc`, `eslint`, `vitest` e `next build`. Para o que só o banco prova (os `CHECK`s,
o `for update`, o desfazer), testo contra um **banco de teste** e **não** contra
produção — se não houver um à mão, digo que essa parte não foi exercitada.
