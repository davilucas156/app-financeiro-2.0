# Spec 21 — Tarefas e plano

## A. Visual

- [x] A1. `tema.ts`: `"grafite"` em `TEMAS`, em `TemaEfetivo` e nos rótulos. O
      `SeletorDeTema` já lista tudo que está em `TEMAS`.
- [x] A2. `globals.css`: variáveis `--grafite-*` e o bloco
      `:root[data-tema="grafite"]`. `color-scheme` segue `dark`.

## B. Fora do CSS

- [x] B1. `coresDoSistema.ts`: `FUNDO_GRAFITE`.
- [x] B2. `app/layout.tsx`: `themeColor` com os três fundos.
- [x] B3. `aparencia-clerk.ts`: terceiro conjunto de cores.

## C. Cor dos potes

- [x] C1. `corNoTema.ts`: `SUPERFICIE_GRAFITE_MAIS_CLARA` (= `--grafite-card2`)
      e `corParaPreenchimentoNoGrafite` (mínimo 3).
- [x] C2. `estiloDoPote.ts`: carregar `--pote-grafite` e
      `--pote-texto-grafite`. O argumento escuro do `light-dark()` vira
      `var(--pote-escuro-do-tema, var(--pote-escuro))`.
- [x] C3. `globals.css`: no Grafite, preencher `--pote-escuro-do-tema` **no
      próprio elemento** (declarado em `:root` não funcionaria; ver
      `estiloDoPote.ts`).

## D. Testes e documentação

- [x] D1. Contraste da paleta, espelho CSS ↔ hex, estilo do pote.
- [x] D2. `references/design-system.md` e `references/architecture.md`.

## Casos de borda

- Cookie desconhecido continua caindo no Escuro.
- Hex de pote ilegível volta intacto.
- "Seguir o sistema" nunca resolve para Grafite.
- Escuro e Claro não mudam: sem o bloco do Grafite, o `var()` cai no valor de
  hoje.
