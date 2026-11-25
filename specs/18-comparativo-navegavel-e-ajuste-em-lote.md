# Spec — Comparativo navegável, mais legível, e ajuste em vários meses

**Etapa:** 1 (Spec) do workflow `dev-workflow-davi`
**Depende de:** spec 04 (painel do mês e a troca de categoria da D4), spec 09 e 12
(a tela `/comparativo`, o recorte por ano), spec 14 (remover um mês, e a
distinção entre os dois tipos de `excluido`), spec 15 (legibilidade do
comparativo)
**Pedido do Davi:** _"na aba de comparativo, cada mês em determinado pote seja
clicável e leve à tela do painel, ao mês e pote que o usuário clicou"_ · _"melhore a
visualização dos gastos de cada mês — hoje são separados por apenas uma bolinha
dentro do card de cada pote, isso não está muito amigável"_ · _"em algum lugar
coerente seja possível mudar uma regra que foi aplicada em vários meses, sem
aplicar em cada mês específico"_
**Status:** ✅ **aprovada pelo Davi** ("segue", 22/11/2026), com as Pendências
nos padrões descritos. Três escolhas já foram dele (ver "Decisões já tomadas").

> ⚠ Nenhum dado real neste documento. Meses, categorias e valores são exemplos.

## O que esta funcionalidade resolve

São três pedidos sobre a mesma tela, e eles não pesam igual.

**1. Cada mês, num pote, vira um link.** Hoje a barra de "ago" dentro de
Transporte é só desenho: quem quer ver **quais** lançamentos formaram aquele
número precisa sair do comparativo, abrir o painel, trocar de mês e expandir o
pote. O número do comparativo passa a ser a porta para o detalhe dele.

**2. A linha de cada mês fica legível.** Hoje as linhas de um pote são uma
pilha de `rótulo · barrinha · valor` sem nada entre elas — a única separação é o
espaço, e a barra é fina (`h-2`). Com 9 meses por pote, o olho não tem onde
parar.

**3. Corrigir o passado de uma vez.** O exemplo do Davi: transporte alto até
agosto, menor depois do vale-transporte da empresa; o pote ficou "poluído" com
os meses antigos. Hoje a única saída é abrir cada mês, cada lançamento, e
**trocar a categoria um por um** — a D4 da spec 04 só sabe trocar um. Esta
spec acrescenta o mesmo gesto em lote.

⚠ **O pedido do item 3 contraria uma decisão escrita no código**, e é preciso
dizer isso em voz alta antes de aprová-lo: `mexerNaRegra.service.ts` afirma
_"mexer não reescreve o passado"_, e `troca.ts` afirma que corrigir um
lançamento "corrige só este lançamento". O item 3 **reescreve o passado de
propósito**, em vários meses. A contradição é só aparente porque ele é uma ação
explícita, com prévia e com desfazer — mas **não é uma regra mudando**: ver
Descoberta 2.

---

## O que eu medi antes de desenhar

### Descoberta 1 — o painel não sabe abrir "um pote", só "um mês"

`hrefDoMes(mes)` devolve `/dashboard?mes=2026-08`. O pote só abre por clique
local: `CartaoDoPote` guarda `aberto` em `useState(false)`, e **nenhuma URL
consegue pedir um pote aberto**. Link do comparativo para "agosto, Transporte"
precisa de duas coisas novas no painel: um parâmetro (`&pote=`) e um cartão que
nasça aberto e rolado até a vista.

⚠ **O parâmetro vem da URL, logo do cliente.** Mesma disciplina do `?mes=`: ele
é conferido contra os potes **da própria conta** antes de virar qualquer coisa.
Um pote inventado cai no painel normal do mês, sem erro.

### Descoberta 2 — "mudar a regra" e "mudar os meses" são coisas diferentes, e o Davi pediu a segunda

A palavra do pedido é _regra_, mas o exemplo é _meses_: "minha conta de
transporte ficou poluída com esses meses anteriores". Regra, aqui, é
`classification_rules` — o texto que classifica o **próximo** extrato. O que o
Davi quer mexer são os **lançamentos já gravados**, em vários meses. As
respostas dele confirmaram: _"só os meses existentes"_, sem tocar nas regras.

Então a funcionalidade se chama **ajuste em vários meses**, e a tela não deve
usar a palavra "regra". Chamar de regra faria quem a usa esperar que o próximo
extrato mude também — e não muda.

### Descoberta 3 — `excluido` tem dois tipos hoje, e esta spec precisa de um terceiro

A spec 14 e o `trazerDeVolta` distinguem pelo `parDe`:

- `parDe` nulo → pagamento de fatura. **Não volta**: trazê-lo contaria o gasto do
  cartão duas vezes.
- `parDe` preenchido → repasse anulado. Volta.

"Tirar do cálculo" em lote é um **terceiro tipo**: o Davi tirou, o Davi pode
trazer. Marcá-lo como `excluido` sem `parDe` o faria parecer pagamento de fatura
— e a tela o trataria como irreversível. Marcá-lo com `parDe` inventaria um par
que não existe. **Nenhum dos dois encaixa**, e como o tipo mora numa coluna e num
`CHECK`, resolver isso provavelmente pede **uma coluna nova e uma migração**.
É a primeira pergunta do Plan, e a migração só roda em produção com o seu aval.

### Descoberta 4 — o comparativo só mostra potes de gasto

`historicoDosMeses` filtra `buckets.tipo = 'gasto'` de propósito (spec 12). O
ajuste em lote **nasce de um pote de gasto**; o destino, não — pode ser
qualquer categoria. Quem move despesa de Transporte para "Renda" estaria
errando, mas isso também é possível hoje na troca de um lançamento, e a tela
não tem por que ser mais restritiva do que a D4.

---

## Decisões já tomadas

| # | Pergunta | Decisão do Davi |
|---|---|---|
| 1 | O que fazer com os lançamentos antigos | **Os dois, escolhidos na hora:** mover para outra categoria **ou** tirar do cálculo |
| 2 | Como escolher quais são afetados | **Uma categoria inteira** (ex.: Transporte › Uber), nos meses escolhidos |
| 3 | Vale para os próximos extratos? | **Não.** Só os meses existentes; as regras ficam como estão |

---

## Página: `/comparativo` (alterada)

**Propósito:** responder "o que está acontecendo ao longo do ano" — e agora também
levar ao detalhe de cada número, e corrigir vários meses sem sair da tela.

### Componentes

| Componente | Estado inicial | Variações |
|---|---|---|
| **Linha do mês** (por pote) | Uma linha **inteira clicável**: etiqueta do mês, barra, valor e uma seta `›` à direita | Mês atual: fundo levemente marcado e a etiqueta em destaque. Mês pouco classificado: continua apagado e com ⚠, agora com a palavra "pouco classificado" (hoje é só um símbolo). Pote sem lançamento no mês: linha ainda clicável |
| **Separação entre linhas** | Fio fino entre uma linha e outra, e alvo de toque de no mínimo 44px | A linha de **média** fica separada das demais por um fio mais forte e continua tracejada — não é um mês, é a régua |
| **Botão "Ajustar vários meses"** (por pote) | Discreto, no rodapé do cartão do pote | Some em pote **sem nenhuma categoria com lançamento** no ano mostrado |
| **Painel de ajuste** (expande no lugar, dentro do cartão) | Fechado | **Aberto:** passos abaixo · **Carregando:** botão "Aplicar" desabilitado e com texto · **Erro:** mensagem do servidor no próprio painel · **Sucesso:** resumo com o desfazer |

O painel de ajuste, aberto, tem quatro partes, nesta ordem:

1. **Categoria** — lista só as categorias **daquele pote** que têm lançamento no
   ano mostrado, com a contagem. Nenhuma pré-selecionada.
2. **Meses** — uma caixa por mês do ano mostrado (só os que existem na conta),
   mais "marcar todos" e "marcar até {mês}". Nenhum pré-marcado.
3. **O que fazer** — duas opções, nenhuma pré-escolhida:
   _Mover para outra categoria_ (abre a lista de destino, a mesma da D4) ou
   _Tirar do cálculo_.
4. **Prévia, antes de gravar** — "**N lançamentos**, **R$ X**, em **M meses**
   serão movidos para {categoria}" (ou "tirados do cálculo"). Vem do servidor.

### Comportamentos do usuário

| Ação do usuário | Resposta do sistema |
|---|---|
| Toca na linha de "ago", no pote Transporte | Vai para `/dashboard?mes=2026-08&pote=transporte`: o painel abre em agosto, **com o pote Transporte já expandido e na tela**. ⚠ `transporte` é só o exemplo: o parâmetro é sempre o `slug` do pote em que a linha está (Custos Fixos leva a `pote=custos-fixos`, e assim por diante) |
| Toca na linha de um mês em que o pote não tem lançamento | Abre o painel nesse mês com o pote visível e vazio ("nada caiu aqui este mês") — o clique nunca é recusado |
| Toca em "Ajustar vários meses" | O painel de ajuste abre no lugar; os outros cartões não se mexem |
| Escolhe uma categoria e marca os meses | A prévia se recalcula no servidor e mostra contagem, valor e meses. Enquanto não há categoria **e** ao menos um mês **e** uma ação, "Aplicar" fica desabilitado |
| Marca meses em que a categoria não tem lançamento | Eles contam zero na prévia; se **todos** forem zero, a prévia diz "nenhum lançamento nesses meses" e "Aplicar" fica desabilitado |
| Escolhe "mover" e a categoria de destino é a **mesma** de origem | A opção aparece marcada como "já é esta" e não é tocável — o mesmo cuidado de `ehTrocaDeVerdade` na D4 |
| Toca em "Aplicar" | O servidor grava tudo **ou nada** numa transação. A tela mostra "{N} lançamentos movidos para {categoria}", atualiza barras e cartões, e oferece **Desfazer** |
| Toca em "Desfazer" (logo após aplicar) | O servidor devolve exatamente aqueles lançamentos ao estado anterior. O botão some ao sair da tela ou aplicar outro ajuste |
| Aplica "tirar do cálculo" | Os lançamentos saem de todo pote e de "entrou/saiu" do mês, como o `excluido` de hoje. Aparecem no painel em **"Fora da conta"**, num grupo próprio ("tirados por você"), com **"trazer de volta"** |
| Algo mudou no meio (categoria apagada, lançamento já movido por outra aba) | O servidor recusa com uma frase clara e **nada é gravado**. A tela pede para recarregar |

### Dados envolvidos

- **Lê:** o histórico já carregado (`historicoDosMeses`); para o painel de
  ajuste, as categorias do pote com a contagem por mês; para a prévia, uma
  consulta nova **só de leitura** (contagem, soma e meses afetados).
- **Escreve:** `transactions.categoria_id` (e a procedência — ver abaixo) ou o
  novo marcador de "tirado por você". Nada em `classification_rules`.

---

## Página: `/dashboard` (alterada)

**Propósito:** mostrar o mês. Ganha só a capacidade de **chegar** com um pote
aberto.

### Componentes

| Componente | Estado inicial | Variações |
|---|---|---|
| **Cartão do pote** | Fechado, como hoje | **Aberto de início** quando a URL pede aquele pote; rolado até a vista. Pote vazio não abre (o botão já é desabilitado nele) |
| **Fora da conta** | Como hoje | Ganha o grupo **"tirados por você"**, com **"trazer de volta"** em cada lançamento — separado dos pares anulados e das passagens |

### Comportamentos do usuário

| Ação do usuário | Resposta do sistema |
|---|---|
| Abre `/dashboard?mes=2026-08&pote=transporte` | Mês de agosto, pote Transporte aberto e visível |
| Abre com `pote=` que não existe na conta | O painel do mês, sem pote aberto e sem erro |
| Abre com `mes=` que a conta não tem | O comportamento de hoje: cai no mês padrão |
| Toca em "trazer de volta" num lançamento "tirado por você" | O lançamento volta para `revisao_pendente`, como o `trazerDeVolta` já faz para o par anulado, e entra na fila de `/revisao` |
| Toca na seta de voltar do navegador | Volta ao comparativo, **no mesmo ano** (o `?ano=` está na URL) |

### Dados envolvidos

- **Lê:** o parâmetro `pote` (validado contra os potes do usuário); o novo grupo
  de lançamentos "tirados por você".
- **Escreve:** nada além do "trazer de volta" que já existe.

---

## O que fica de fora

| Fica de fora | Por quê |
|---|---|
| **Mudar a regra para os próximos extratos** | Decisão 3 do Davi. Quem quiser corrigir a regra usa `/regras`, que já existe |
| **Escolher uma regra, ou o pote inteiro, como escopo** | Decisão 2: a unidade é a categoria. É a única que cabe em uma frase de prévia |
| **Selecionar lançamentos soltos dentro do comparativo** | É a troca individual da D4, que já mora no painel — e agora o link do item 1 leva até lá |
| **Ajuste em lote no painel do mês** | O painel é sobre um mês; o ajuste é sobre vários. Quem está no painel já tem a troca individual |
| **Pote de renda no comparativo** | A spec 12 decidiu que o comparativo é só de gasto |
| **Gráfico novo / biblioteca de gráfico** | O item 2 é a **linha** da barra, não o gráfico. Continuam `div` com `width` |

---

## Pendências — decididas por mim, para o Davi confirmar ou trocar

> ⚠ **A Pendência 1 foi trocada no Plan da fase C:** o desfazer usa a tabela
> `ajuste_em_lote` (uma linha por usuário), e o cliente não manda estado nem
> ids. O texto abaixo é o padrão original. Ver o
> `18-comparativo-navegavel-e-ajuste-em-lote.plano-fase-c.md`.

1. **Desfazer sem tabela nova.** O servidor devolve, no sucesso, os ids afetados;
   o "Desfazer" os reenvia. Vale enquanto a tela estiver aberta e some ao
   recarregar. Alternativa: guardar o lote no banco e permitir desfazer depois —
   é mais seguro, e pede outra tabela. **Padrão: sem tabela**, porque o ajuste
   tem prévia e a mensagem final diz o número exato.
2. **A procedência de quem foi movido.** Movidos ficam como `classificado_por =
   manual`, `regra_id`/`regra_chave` nulos, `classificado_em` agora — **igual à
   troca da D4**. Assim, na lista do painel, a frase vira "você escolheu".
3. **O mês de referência não muda.** Mover de categoria não mexe em
   `mes_referencia`. Os lançamentos continuam nos mesmos meses; só o pote muda.
4. **Só lançamentos que contam.** `excluido` nunca é movido nem entra na
   contagem: quem já está fora da conta não é afetado por um ajuste de pote.
5. **Entrada e saída vão juntas.** A categoria é movida inteira, com reembolsos
   dentro. Mover só as saídas deixaria o reembolso num pote e o gasto em outro.
6. **A migração.** Se a Descoberta 3 pedir coluna nova, ela é gerada e
   revisada antes e **só vai à produção com o seu aval explícito** — banco de
   produção não é tocado por iniciativa minha (`references/deploy.md`).
7. **Rolagem até o pote.** Âncora (`#pote-transporte`) e abertura via prop —
   sem JavaScript de rolagem, para funcionar com a página ainda carregando.

---

## Critérios de pronto

- Tocar numa linha de mês leva ao painel **daquele mês, com aquele pote aberto**,
  e o voltar do navegador devolve ao comparativo do mesmo ano.
- Dois meses seguidos do mesmo pote são distinguíveis **sem ler o texto** — há
  fio, altura de linha e seta; a barra não é mais o único separador.
- Nenhum alvo de toque do comparativo abaixo de 44px, nos três tamanhos de letra.
- O ajuste só grava o que a prévia mostrou, **tudo ou nada**, e o painel e o
  comparativo concordam sobre o resultado (mesma regra do `somarOMes`).
- Nenhum id ou mês que vem do cliente entra numa consulta sem o `user_id`.
- `npm test`, `tsc` e `eslint` passam; as regras puras (prévia, validação do
  destino, marcação dos meses) têm teste.
