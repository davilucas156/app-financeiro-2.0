# Spec 21 — Tema Grafite

## O pedido

Uma aparência a mais, opcional, no menu de configurações: **Grafite + Teal**.
Os temas Escuro, Claro e Seguir o sistema continuam como estão, e o padrão
continua sendo o Escuro.

Referência: grafite `#252B33`, teal `#2A9D8F`, cinza gelo `#F4F6F8`.
Sensação: profissional, discreta, tecnológica e confiável.

## Comportamento

- Em Configurações → Aparência aparece a quarta opção, **Grafite**.
- Tocar nela troca o app inteiro na hora, sem recarregar.
- A escolha fica gravada no aparelho (mesmo cookie `tema`) e o app abre já em
  grafite, sem piscar.
- Vale em todas as telas, inclusive entrar, cadastrar, boas-vindas, o menu do
  usuário (Clerk) e a barra do sistema no app instalado.
- "Seguir o sistema" continua alternando só entre Escuro e Claro.

## A paleta

É um tema **escuro**: grafite no fundo, cinza gelo no texto, teal no destaque.

| Token | Cor | Origem |
|---|---|---|
| `bg` | `#252b33` | grafite da referência |
| `surface` | `#2a313a` | derivada |
| `card` | `#2c333d` | derivada |
| `card2` | `#333b46` | derivada (a mais clara) |
| `border` | `#3b4450` | derivada |
| `border2` | `#4a5462` | derivada |
| `text` | `#f4f6f8` | cinza gelo da referência — 10.45 em `card2` |
| `dim` | `#c6ced8` | derivada — 7.13 em `card2` |
| `dim2` | `#667180` | derivada (desabilitado) |
| `primary` | `#4fc4b5` | teal clareado — 5.34 em `card2` |
| `orange` (hover do primário) | `#6fd3c6` | derivada |

**Por que o teal não é exatamente `#2A9D8F`:** ele dá 4.29 sobre o grafite e
3.41 sobre `card2`, abaixo dos 4.5 que o app exige para texto. O `#4fc4b5` é o
mesmo matiz, mais claro.

Semânticas que mudam, porque reprovam sobre o grafite: vermelho `#ff8080`, azul
`#7ab0ff`, rosa `#f27cc0`, roxo `#b9a3fb`. Verde, dourado e ciano ficam iguais
aos do tema escuro.

## Cores dos potes

A identidade de cada pote não muda. Mas elas vêm do banco e hoje são ajustadas
contra o preto; sobre o grafite, algumas somem (o pote Outros dá 1.90, contra o
mínimo de 3). No tema Grafite elas são **clareadas no mesmo matiz** quando
preciso: mínimo 3 para barra e faixa, 4.5 para texto. Os temas Escuro e Claro
ficam pixel a pixel como hoje.

## Fora do escopo

- Redesenhar telas, gráficos ou componentes como nas imagens de referência. Só
  as cores mudam.
- Versão clara do grafite.
- Ícone do app e tela de abertura (manifesto), que são estáticos.

## Riscos

- O teal do destaque e o verde de "positivo" são matizes próximos. Se
  confundirem na tela, o ajuste é no verde só do tema Grafite.

## Pronto quando

- A opção aparece, aplica e persiste.
- Nenhuma tela fica com laranja ou preto do tema escuro no Grafite.
- Testes passam, incluindo contraste da paleta nova e o espelho entre
  `globals.css` e os hex usados fora do CSS.
