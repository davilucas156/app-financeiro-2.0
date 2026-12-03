# Spec — Entradas do ano no comparativo

**Etapa:** 1 (Spec) do workflow `dev-workflow-davi`
**Depende de:** spec 04 (painel do mês), spec 12 (recorte por ano), spec 18
(linha de mês clicável)
**Pedido do Davi:** _"na página de comparativo quero que tenha a representação de
quanto tive de entrada no ano, com detalhamento de quanto por mês e o total do
ano acumulado até ali"_
**Status:** ✅ **aprovada pelo Davi** ("de resto pode continuar", 30/11/2026), com
a correção de que repasse não é renda

> ⚠ Nenhum dado real neste documento. Meses e valores são exemplos.

## Decisões já tomadas (pelo Davi)

1. **Entrada é só o que está no pote de Renda.** Não é o "Entrou" do topo do
   painel, que soma toda entrada do mês.
2. **Formato: total do ano em destaque + lista de meses**, cada linha com o valor
   do mês e o acumulado até ele.
3. **Repasse não é renda.** A categoria "Repasse recebido" fica fora da conta.

## Página: `/comparativo`

**Propósito novo:** responder "quanto entrou de renda neste ano, mês a mês".

### Componentes

Um bloco **"Entradas {ano}"**, antes dos cartões dos potes de gasto.

```
ENTRADAS 2026
R$ 9.600,00 no ano

mês        no mês       acumulado
jan   R$ 3.000,00   R$ 3.000,00   ›
fev   R$ 3.200,00   R$ 6.200,00   ›
mar   R$ 3.400,00   R$ 9.600,00   ›
```

| Componente | Estado normal | Variações |
|---|---|---|
| Total do ano | soma dos meses mostrados | R$ 0,00 quando nada está no pote de Renda |
| Linha do mês | mês, valor no mês, acumulado | mês sem renda aparece com R$ 0,00; mês com entrada sem categoria leva aviso |
| Aviso de entrada sem categoria | oculto | diz quanto ficou de fora e leva à `/revisao` |

- **Carregando e erro:** os mesmos da tela. O bloco não tem estado próprio.
- **Conta sem mês nenhum:** vale o estado vazio que a tela já tem; o bloco não
  aparece.
- De 320px para cima não há rolagem lateral nem valor cortado, inclusive no
  tamanho de letra "Maior". Se as três colunas não couberem numa linha, o
  acumulado desce para a linha de baixo.
- Cada linha de mês tem no mínimo 44px de altura (alvo de toque).

### O que conta como entrada

- Lançamentos classificados em categoria de pote do tipo **renda**, **menos a
  categoria "Repasse recebido"**. Ela é reconhecida pelo identificador interno
  (`repasse-recebido`), que não muda quando a categoria é renomeada.
- **Entrada soma e saída abate**, como no cartão do pote de Renda no painel.
- ⚠ Em mês com repasse, o valor daqui fica **diferente** do cartão do pote de
  Renda, que continua somando o repasse. O bloco diz isso numa linha:
  _"Só o pote de Renda, sem repasses"_. O painel não muda.
  **Atualização de 02/12/2026 (D132):** o painel também deixou de somar o
  repasse (recebido e enviado), então esta diferença acabou; a frase continua
  verdadeira.
- Repasse é dinheiro classificado: não conta como "sem categoria" e não gera
  aviso.
- Lançamento fora da conta (`excluido`) não entra.
- Entrada classificada em pote de **gasto** (reembolso) não é renda: ela
  continua abatendo o gasto.
- A renda **declarada** (a que serve de régua das metas) não entra nesta conta.

### ⚠ O risco desta escolha

Entrada ainda **sem categoria** fica de fora, e o total sai menor do que o real
com cara de fechado. Por isso:

- o mês que tem entrada sem categoria leva `⚠` e a frase
  _"R$ X em entradas sem categoria, fora da conta"_;
- o bloco mostra um link para a `/revisao` quando algum mês do ano tem o aviso;
- o mês marcado **continua** no total e no acumulado, com o valor que já está no
  pote.

O aviso olha só para **entrada**. A marca "pouco classificado" das barras mede a
**saída** e não é reaproveitada aqui.

### Comportamentos do usuário

| Ação do usuário | Resposta do sistema |
|---|---|
| Abre `/comparativo` | Vê o bloco do ano padrão, do mês mais antigo ao mais novo |
| Troca o ano no seletor | Total, meses e acumulado passam a ser do ano escolhido; o acumulado recomeça do zero em cada ano |
| Toca na linha de um mês | Abre o painel daquele mês com o pote de Renda aberto |
| Toca no link do aviso | Vai para a `/revisao` |

### Quais meses aparecem

Os mesmos das barras dos potes: os meses do ano que a conta tem, até o mês mais
recente. Mês sem extrato importado não aparece (não é inventado com zero).

### Dados envolvidos

- Lê: lançamentos do usuário da sessão, agrupados por mês — renda líquida do
  pote de Renda e entradas sem categoria.
- Escreve: nada.

## Fora desta spec

- Média mensal de renda e comparação com anos anteriores.
- Saldo do ano (renda menos gastos).
- Divisão da renda por categoria (salário, renda extra).
