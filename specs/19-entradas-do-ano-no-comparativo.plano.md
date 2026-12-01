# Plano — Entradas do ano no comparativo

**Etapa:** 3 (Plan) · **Tarefas:** `19-entradas-do-ano-no-comparativo.tarefas.md`
**Status:** executado em sequência, sem parada entre as fases (pedido do Davi:
_"execute as 3 tarefas em sequência sem precisar de confirmação minha"_)

Comportamento novo, pasta própria: `src/features/painel/entradas-do-ano/`.

## Arquivos a criar

- `contaDasEntradas.ts` — puro. `entradasDoAno(meses, porMes)` devolve total, linhas
  (valor, acumulado, sem categoria) e `temEntradaSemCategoria`. Guarda também o
  `SLUG_DO_REPASSE_RECEBIDO`.
- `contaDasEntradas.test.ts` — a conta e a guarda do slug contra `POTES_PADRAO`.
- `EntradasDoAno.tsx` — o bloco. Server Component, sem estado.
- `entradasPorMes.service.ts` — `server-only`. Uma consulta agrupada por mês.

## Arquivos a modificar

- `comparar-meses/TelaDoComparativo.tsx` — recebe `entradas` e
  `slugDoPoteDeRenda`; desenha o bloco e um título "Gastos no ano" antes dos
  cartões, para eles não parecerem parte das entradas.
- `app/(app)/comparativo/page.tsx` — chama o serviço e a função pura.
- `references/architecture.md` — a pasta nova.

## Reuso

`Card`, `SectionTitle`, `emReais`, `abreviacaoDoMes`, `rotuloDeMes`,
`compararMes`, `mesesDoAno`, `hrefDoMes`, `hrefDoMesNoPote`.

## Caminho feliz

A página já tem os meses do ano. O serviço soma por mês; a função pura cruza com
esses meses, até o mês mais recente, e acumula.

## Edge cases

- Mês sem renda: R$ 0,00. Mês negativo: mostrado com o sinal.
- Mês só com repasse: R$ 0,00, sem aviso.
- Conta sem pote de renda: o link do mês abre o painel sem pote.
- Tela estreita ou letra "Maior": o acumulado desce (container query em `em`,
  que acompanha o tamanho da letra).

## Erros

Falha da consulta segue o tratamento da tela, como as outras consultas dela.

## Banco de dados

Só leitura, sem migration. `transactions` com `left join` em `categories` e
`buckets` (um para um: não multiplica linha).
