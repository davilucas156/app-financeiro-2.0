# Tarefas — Comparativo navegável e ajuste em vários meses

**Etapa:** 2 (Break) do workflow `dev-workflow-davi`
**Spec:** [18-comparativo-navegavel-e-ajuste-em-lote.md](./18-comparativo-navegavel-e-ajuste-em-lote.md) — ✅ aprovada
pelo Davi ("segue", 22/11/2026)
**Status:** ⏳ **aguardando aprovação do Davi.** Nenhuma tarefa foi planejada nem
executada; o Plan (Etapa 3) vai tarefa por tarefa, começando pela A1.

> ⚠ Nenhum dado real neste documento. Slugs, meses e valores são exemplos.

---

## Como a ordem foi pensada

Pelo workflow, o **visual vem primeiro e é aprovado por você** antes de qualquer
lógica. Então:

1. **Fase A** — a tela nova, sem servidor: linha do mês e painel de ajuste com
   dados de mentira. Você olha e aprova (ou pede mudança) aqui, que é onde
   mudar é barato.
2. **Fase B** — o clique mês → painel (item 1). Pequena, e independente da C.
3. **Fase C** — o ajuste em vários meses de verdade (item 3). É a única que pode
   tocar o banco.
4. **Fase D** — documentos.

⚠ **B e C não dependem uma da outra.** Se a C travar (por exemplo, esperando o seu
aval da migração), a B já entrega o clique sozinha.

---

## Fase A · O visual (sem servidor) 

### A1 · Front-end visual: a linha do mês, legível

**Camada:** front-end visual · **Spec:** item 2

**Pronto quando:** em `SecaoDoComparativo`, cada mês de um pote é uma linha
inteira com fio entre uma e outra, altura de toque de no mínimo 44px, seta `›` à
direita, mês atual marcado, e o ⚠ acompanhado de "pouco classificado". A linha de
**média** fica separada das demais por um fio mais forte e continua tracejada.

⚠ **Ainda é só desenho.** A linha nasce como o elemento que será o link, mas sem
`href` — ele entra na B4. As larguras em `em` (`w-[5.6em]`, `w-[8em]`) ficam: elas
existem por causa dos degraus de tamanho de letra da spec 10.

⚠ **Conferir nos três tamanhos de letra e a 360px** — é o critério de pronto da
spec.

### A2 · Front-end visual: o painel "Ajustar vários meses"

**Camada:** front-end visual · **Spec:** item 3, "Componentes"

**Pronto quando:** cada cartão de pote tem o botão "Ajustar vários meses" e, aberto,
mostra as quatro partes (categoria → meses → o que fazer → prévia) **com dados
fixos escritos no próprio componente**, e os quatro estados: aberto, carregando,
erro e sucesso-com-desfazer. O botão "Aplicar" obedece à regra visual de ficar
desabilitado enquanto faltar categoria, mês ou ação.

⚠ **Nada vai ao servidor.** "Aplicar" só troca de estado na tela. Os dados de
mentira saem na C6.

⚠ **Marcar todos / marcar até {mês}** entram aqui, porque são puramente visuais —
mas a regra de "até" (inclusivo ou não, o que acontece com mês que a conta não tem)
vira função pura com teste na C2.

### ⏸ Ponto de parada: **você aprova o visual de A1 e A2** antes da Fase B

**Fase C entregue em 22/11/2026** (plano aprovado com D1 A e D2 A): C1 a C7 e D1
feitas. `tsc`, `eslint`, 1086 testes e `next build` passam. ⚠ **A migração
`0013` foi aplicada em 23/11/2026** (com o "pode" do Davi), mas nada da Fase C
foi exercitado contra um banco ainda: os `CHECK`s, o `for update` e o desfazer
só se provam com banco.

**Aprovado pelo Davi ("segue", 22/11/2026).** Fase B entregue no mesmo dia: B1–B4
feitas, com `poteAbertoNaChegada.ts` (puro, testado) e `hrefDoMesNoPote` em
`hrefs.ts`. `tsc`, `eslint` e 1047 testes passam. Também não foi aberta num
navegador.

**Fase A entregue em 22/11/2026.** A1 em
`SecaoDoComparativo.tsx`; A2 em `ajustar-varios-meses/` (`AjusteEmVariosMeses.tsx`
+ `dadosDeExemplo.ts`, este último apagado na C6). `tsc`, `eslint` e os 1037
testes passam. **Não foi aberto num navegador** — o `/comparativo` exige login.

---

## Fase B · Clique do mês até o painel (item 1)

### B1 · Back-end: o pote viaja pelo comparativo com o seu `slug`

**Camada:** back-end · **Spec:** Descoberta 1

**Pronto quando:** `PoteDoComparativo` carrega o `slug` do pote (`buckets.slug`,
único por usuário), e a página `/comparativo` o entrega a `SecaoDoComparativo`.

⚠ **O link é proporcional a cada pote.** O `transporte` da spec era só um exemplo:
cada linha usa o `slug` do pote em que está — o de Custos Fixos leva ao Custos
Fixos, e assim por diante.

### B2 · Back-end: o href "mês + pote"

**Camada:** back-end (função pura) · **Spec:** item 1

**Pronto quando:** `hrefs.ts` tem uma função irmã de `hrefDoMes` que devolve
`/dashboard?mes=AAAA-MM&pote={slug}`, com teste — incluindo slug com caracteres que
exigem escape.

### B3 · Back-end: o painel lê e valida `pote`

**Camada:** back-end · **Spec:** Descoberta 1, ⚠ do parâmetro vindo do cliente

**Pronto quando:** a página do painel lê `pote` de `searchParams` e o confere contra
os potes **da própria conta**; um `pote` que não existe cai no painel normal do
mês, sem erro. A regra é uma função pura com teste (existe / não existe / vazio /
repetido na URL).

⚠ **Antes de escrever, ler `node_modules/next/dist/docs/`** sobre `searchParams`
nesta versão do Next — o `AGENTS.md` avisa que ela difere do que conheço.

### B4 · Front-end integrado: o pote nasce aberto e a linha vira link

**Camada:** front-end integrado · **Spec:** item 1, "Comportamentos"

**Pronto quando:**
- `CartaoDoPote` aceita "abrir de início" e tem uma âncora (`id` com o `slug`) para
  a rolagem; pote vazio não abre;
- a linha do mês (A1) passa a ser um `Link` para o href da B2;
- o voltar do navegador devolve ao comparativo **no mesmo ano**.

⚠ **Rolagem por âncora, sem JavaScript** (Pendência 7), para funcionar com a página
ainda carregando.

---

## Fase C · Ajuste em vários meses (item 3)

### C1 · Banco: o marcador "tirado por você"

**Camada:** banco de dados · **Spec:** Descoberta 3, Pendência 6

**Pronto quando:** existe uma forma de distinguir "tirado por você" dos dois tipos
de `excluido` de hoje, a migração está **gerada e revisada, e não aplicada em
produção**.

⚠ **É a primeira pergunta do Plan desta fase**: coluna nova + `CHECK`, ou outro
caminho. A tarefa só termina com o seu aval explícito para rodar em produção —
banco de produção não é tocado por iniciativa minha (`references/deploy.md`).

### C2 · Back-end: as regras puras do ajuste

**Camada:** back-end (funções puras, com teste) · **Spec:** Comportamentos, Pendências 3–5

**Pronto quando:** existem funções puras e testadas para:
- validar o pedido (categoria é do pote, ao menos um mês, uma ação escolhida);
- "marcar até {mês}" e "marcar todos";
- recusar destino igual à origem (a mesma régua de `ehTrocaDeVerdade`);
- montar a frase da prévia ("N lançamentos, R$ X, em M meses…") e a de "nenhum
  lançamento nesses meses".

### C3 · Back-end: a prévia, só leitura

**Camada:** back-end · **Spec:** "Dados envolvidos"

**Pronto quando:** um service devolve contagem, soma e meses afetados para
(categoria, meses), **sempre com `user_id`** em todo id e mês que vem do cliente, e
sem contar `excluido`. Exposto por uma action.

⚠ **A soma usa a mesma regra do `somarOMes`** (inclusive a de transferência entre
contas suas, da spec anterior). Se a prévia disser R$ X e o painel mostrar outro
número, a prévia mentiu.

### C4 · Back-end: aplicar, tudo ou nada

**Camada:** back-end · **Spec:** "Toca em Aplicar"

**Pronto quando:** um service grava **numa transação** — mover (procedência `manual`,
`regra_id`/`regra_chave` nulos, `classificado_em` agora, `mes_referencia`
intocado) ou tirar do cálculo (marcador da C1). Devolve os ids afetados. Recusa,
sem gravar nada, se algo mudou entre a prévia e o aplicar (categoria apagada,
lançamento já movido).

### C5 · Back-end: desfazer

**Camada:** back-end · **Spec:** Pendência 1

**Pronto quando:** um service, **sem receber nada do cliente**, lê o estado
anterior que a C4 guardou e devolve cada lançamento a ele, de novo **com
`user_id`** e numa transação.

⚠ **Mudou no Plan:** a Pendência 1 previa desfazer sem tabela nova, com os ids
voltando do navegador. Ficou a tabela `ajuste_em_lote`, uma linha por usuário
(ver `18-comparativo-navegavel-e-ajuste-em-lote.plano-fase-c.md`).

### C6 · Front-end integrado: ligar o painel de ajuste ao servidor

**Camada:** front-end integrado · **Spec:** item 3

**Pronto quando:** o painel da A2 troca os dados fixos pelos reais (categorias do
pote com contagem, meses da conta), chama prévia, aplicar e desfazer, mostra a
mensagem do servidor no erro, e atualiza barras e cartões ao fim.

### C7 · Front-end integrado: "tirados por você" em Fora da conta

**Camada:** front-end integrado + back-end · **Spec:** "Página: /dashboard", Fora da conta

**Pronto quando:** o painel mostra, em "Fora da conta", um grupo próprio "tirados
por você", e o "trazer de volta" aceita esse tipo (volta para `revisao_pendente`),
sem afrouxar a recusa para pagamento de fatura.

⚠ **A tarefa mais fácil de errar**: o `trazerDeVolta` recusa `parDe === null` de
propósito (trazer a fatura contaria o cartão duas vezes). O novo tipo precisa ser
reconhecido **antes** dessa recusa, sem abrir a porta para a fatura.

---

## Fase D · Os documentos

### D1 · Registrar no estado do projeto e na arquitetura

**Pronto quando:** `estado-do-projeto.md` registra a spec 18; `architecture.md`
ganha o ajuste em lote e o terceiro tipo de `excluido`; o comentário de
`mexerNaRegra.service.ts` ("mexer não reescreve o passado") passa a apontar a
exceção explícita.

---

## O que fica de fora

Tudo o que a spec já deixou de fora: mudar a regra dos próximos extratos, escopo
por regra ou pote inteiro, seleção de lançamentos soltos, ajuste em lote no painel
do mês, pote de renda no comparativo e biblioteca de gráfico.
