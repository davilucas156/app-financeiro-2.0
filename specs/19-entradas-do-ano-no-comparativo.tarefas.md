# Tarefas — Entradas do ano no comparativo

**Etapa:** 2 (Break) · **Spec:** `19-entradas-do-ano-no-comparativo.md`
**Status:** ✅ executadas em sequência em 30/11/2026. O Davi dispensou a
confirmação entre elas; o visual das variações (A2) ainda não foi visto por ele.

Ordem: primeiro o visual, com dados inventados; depois a ligação com o banco.

## Fase A — Visual (dados inventados)

### A1. Bloco "Entradas {ano}"
**Camada:** front-end visual

Total do ano em destaque, a linha _"Só o pote de Renda, sem repasses"_ e a lista
com mês, valor no mês e acumulado. Fica antes dos cartões dos potes.

**Pronto quando:** de 320px para cima não há rolagem lateral nem valor cortado,
inclusive no tamanho "Maior"; funciona no tema claro e no escuro; cada linha tem
no mínimo 44px.

### A2. Variações do bloco
**Camada:** front-end visual

Mês com R$ 0,00; mês com `⚠` e a frase das entradas sem categoria; link para a
`/revisao` quando algum mês do ano tem o aviso; ano inteiro zerado.

**Pronto quando:** o Davi aprovar o visual das variações.

## Fase B — A conta

### B1. Renda e acumulado por mês
**Camada:** back-end (função pura, com teste)

A partir dos valores de cada mês do ano: valor, acumulado e total.

**Pronto quando:** há teste para ordem dos meses, acumulado, recomeço a cada
ano, mês zerado, mês negativo e corte no mês mais recente.

### B2. Consulta das entradas
**Camada:** back-end + banco (só leitura, sem migration)

Por mês, do usuário da sessão: renda líquida do pote de Renda sem
`repasse-recebido`, e o valor das entradas sem categoria. `excluido` fica fora.

**Pronto quando:** filtra por `user_id` da sessão; categoria de repasse renomeada
continua fora; entrada em pote de gasto não conta; verificado por rota
temporária, apagada antes do commit.

## Fase C — Ligação

### C1. Ligar o bloco aos dados
**Camada:** front-end integrado

A `/comparativo` entrega ao bloco os dados reais do ano escolhido.

**Pronto quando:** trocar o ano troca total, meses e acumulado; conta sem mês
mantém o estado vazio atual.

### C2. Toque no mês e no aviso
**Camada:** front-end integrado

A linha do mês abre o painel daquele mês com o pote de Renda aberto; o aviso
leva à `/revisao`.

**Pronto quando:** o toque foi testado em largura de celular e o cartão do pote
de Renda aparece aberto no topo da tela.

---

## Registro: verificação da execução (30/11/2026)

- **Conta (B1):** testes em `contaDasEntradas.test.ts`.
- **Consulta (B2):** comparada, só com leitura, a uma segunda conta feita com o
  `somarOMes`, numa rota temporária (já apagada): 10 meses, nenhuma divergência;
  5 com repasse e 7 com entrada em pote de gasto. ⚠ Nenhum mês tinha entrada sem
  categoria, então essa soma não foi exercitada com valor diferente de zero. O
  filtro por usuário e a categoria renomeada foram conferidos pelo código.
- **Visual (A1, A2):** bloco real com dados inventados em 320, 360, 390 e 768px,
  nos três tamanhos de letra; tema claro em 320 e 360. Sem rolagem lateral nem
  valor partido. A primeira versão separava o "R$" do número a 320px com letra
  "Maior"; corrigido. O ano inteiro zerado não foi visto na tela.
- **Toque (C2):** 320, 360 e 390px: abriu o mês certo com o pote de Renda aberto,
  a 16px do topo. O link do aviso foi conferido na tela, sem tocar nele.
- **C1:** `tsc` e `next build` passam. ⚠ A `/comparativo` com sessão aberta
  (dados reais e troca de ano) **não foi vista no navegador**: pedia login.
- **Não testado:** celular físico e o site publicado.

---

## Registro: o clique no mês no celular (comparativo que já existe)

Conferido em 30/11/2026, a pedido do Davi. **Funciona, e nada foi corrigido.**

- **Como:** componentes reais do comparativo e do painel com dados inventados,
  numa rota temporária (já apagada), dentro de um quadro com largura de celular
  no Chrome do computador. O toque foi levado ao painel de teste pela mesma
  navegação do app.
- **Toque:** 320, 360 e 390px, em três potes (primeiro, do meio e último de
  gasto). Nos 9 casos o toque acertou a linha (44px), o destino tinha o mês e o
  pote certos, o cartão abriu e parou a 16px do topo, sem rolagem lateral.
- **Letra "Maior":** 320 e 360px, 72 linhas, nenhum valor cortado. A 320px a
  barra encolhe para 11px: o valor continua legível, mas a barra quase não
  compara.
- **Não testado:** celular físico (Safari do iPhone inclusive) e o site
  publicado, que pedia login.
