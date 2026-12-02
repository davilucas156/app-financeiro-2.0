"use client";

import {
  useEffect,
  useId,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/Button";
import type { CategoriaEscolhivel } from "@/features/classificacao/revisar-lancamento/categorias";
import { ListaDeCategorias } from "@/features/classificacao/revisar-lancamento/ListaDeCategorias";
import { emReais } from "@/lib/dinheiro";
import { FALHA_DE_CONEXAO } from "@/lib/falhaDeConexao";
import { abreviacaoDoMes, anoDoMes } from "@/lib/mes";
import { contar } from "@/lib/plural";
import { aplicarOAjuste } from "./aplicarAjuste.action";
import { desfazerOAjuste } from "./desfazerAjuste.action";
import { preverAjuste } from "./previaDoAjuste.action";
import type { ResultadoDaPrevia } from "./previaDoAjuste.service";
import {
  fraseDaPrevia,
  fraseDoDesfeito,
  fraseDoFeito,
  mesesAte,
  podeAplicar,
  type Acao,
  type Feito,
} from "./ajuste";

/**
 * "Ajustar vários meses" — mover ou tirar do cálculo uma categoria inteira,
 * nos meses escolhidos (spec 18, tarefas A2 e C6).
 *
 * ## A tela não decide nada
 *
 * Ela escolhe e mostra. **A prévia vem do servidor** (`preverAjuste`), que usa
 * a mesma soma do painel; o "Aplicar" só grava o que a prévia mostrou, e o
 * servidor recusa se os lançamentos mudaram no meio (`esperados`). A regra de
 * quando o botão liga mora em `ajuste.ts`, e o servidor a confere de novo.
 *
 * ## O desfazer não manda estado nenhum
 *
 * `desfazerOAjuste` recebe só o carimbo do ajuste que este cartão mostra: o
 * servidor guardou, na mesma transação do "Aplicar", como cada lançamento
 * estava, e recusa se houve outro ajuste depois (D81).
 *
 * ## ⚠ O sucesso sobrevive ao que muda em volta
 *
 * Trocar de ano não remonta o componente, e aplicar pode esvaziar a última
 * categoria do pote. Nos dois casos a mensagem fica, porque o "Desfazer" só
 * existe aqui. O que ainda não foi aplicado é limpo na troca de ano (T138).
 *
 * ## Recusa definitiva tira o botão (T37)
 *
 * Quando o servidor diz `semVolta`, o "Desfazer" some e fica a explicação:
 * apertar de novo só repetiria a recusa. Falha passageira mantém o botão.
 *
 * ⚠ **A palavra "regra" não aparece na tela, de propósito** (Descoberta 2 da
 * spec): quem lê "regra" espera que o próximo extrato mude, e não muda. Isto
 * corrige o que **já está gravado**.
 */

/**
 * ⚠ **O sucesso guarda uma cópia do que foi enviado.** Lido do formulário, o
 * texto mudaria junto com ele.
 */
type Fase =
  | { nome: "formulario" }
  | { nome: "sucesso"; instante: string; feito: Feito }
  | { nome: "desfeito"; ano: string; quantos: number }
  /** O servidor recusou de vez (T37): sem "Desfazer", só a explicação. */
  | { nome: "recusado"; erro: string };

const NO_FORMULARIO: Fase = { nome: "formulario" };

export type CategoriaParaAjustar = {
  id: string;
  nome: string;
  emoji: string;
  /** Lançamentos dela nos meses mostrados. */
  lancamentos: number;
};

export function AjusteEmVariosMeses({
  poteNome,
  meses,
  comAno,
  categorias,
  destinos,
}: {
  poteNome: string;
  /** Os meses do ano mostrado, do mais antigo ao mais novo. */
  meses: string[];
  comAno: boolean;
  /** As categorias **deste pote** que têm lançamento nos meses mostrados. */
  categorias: CategoriaParaAjustar[];
  /** Todas as categorias da conta: para onde "mover" pode levar. */
  destinos: CategoriaEscolhivel[];
}) {
  const idDoPainel = useId();
  const [aberto, setAberto] = useState(false);
  const [fase, setFase] = useState<Fase>(NO_FORMULARIO);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [acao, setAcao] = useState<Acao | null>(null);
  const [destino, setDestino] = useState<CategoriaEscolhivel | null>(null);
  const [escolhendoDestino, setEscolhendoDestino] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [gravando, iniciar] = useTransition();
  /** Sobe quando o servidor recusa: a prévia mostrada ficou velha (T27). */
  const [rodadaDaPrevia, setRodadaDaPrevia] = useState(0);

  /*
   * A prévia guarda **para qual escolha** ela foi calculada. "Carregando" é a
   * diferença entre a chave atual e a da última resposta — derivado, sem
   * `setState` síncrono dentro de efeito.
   */
  const [previa, setPrevia] = useState<{
    chave: string;
    resultado: ResultadoDaPrevia;
  } | null>(null);

  const mesesMarcados = meses.filter((m) => marcados.has(m));
  const chave =
    categoriaId !== null && mesesMarcados.length > 0
      ? `${categoriaId}|${mesesMarcados.join(",")}|${rodadaDaPrevia}`
      : null;

  useEffect(() => {
    if (chave === null || categoriaId === null) return;

    let cancelado = false;

    const espera = setTimeout(async () => {
      let resultado: ResultadoDaPrevia;

      try {
        resultado = await preverAjuste({
          categoriaId,
          meses: mesesMarcados,
        });
      } catch {
        resultado = { ok: false, erro: FALHA_DE_CONEXAO };
      }

      if (!cancelado) setPrevia({ chave, resultado });
    }, 250);

    return () => {
      cancelado = true;
      clearTimeout(espera);
    };
    // `mesesMarcados`, `categoriaId` e `rodadaDaPrevia` estão dentro de `chave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const rotulo = (mes: string) =>
    `${abreviacaoDoMes(mes)}${comAno ? `/${anoDoMes(mes).slice(2)}` : ""}`;

  const previaAtual = previa !== null && previa.chave === chave ? previa : null;
  const carregandoPrevia = chave !== null && previaAtual === null;
  const dadosDaPrevia = previaAtual?.resultado.ok
    ? previaAtual.resultado
    : null;
  const quantidade = dadosDaPrevia?.quantidade ?? 0;

  const aplicavel =
    !carregandoPrevia &&
    podeAplicar({
      categoriaId,
      mesesMarcados: mesesMarcados.length,
      acao,
      destinoId: destino?.id ?? null,
      quantidade,
    });

  /** Toda mudança na escolha apaga o erro da tentativa anterior (T27). */
  const mudar = (alteracao: () => void) => {
    setErro(null);
    alteracao();
  };

  const limpar = () => {
    setFase(NO_FORMULARIO);
    setCategoriaId(null);
    setMarcados(new Set());
    setAcao(null);
    setDestino(null);
    setEscolhendoDestino(false);
    setErro(null);
    setPrevia(null);
  };

  const fechar = () => {
    limpar();
    setAberto(false);
  };

  /*
   * ⚠ **Ajuste de estado durante o render, e não num efeito:** a tela do outro
   * ano não chega a ser desenhada com a escolha deste. Enquanto grava, espera:
   * se der certo, o sucesso fica; se falhar, a mensagem não pode sumir calada.
   */
  const anoNaTela = anoDoMes(meses.at(-1) ?? "");
  const [anoVisto, setAnoVisto] = useState(anoNaTela);

  if (anoNaTela !== anoVisto && !gravando) {
    setAnoVisto(anoNaTela);

    if (fase.nome !== "sucesso") {
      limpar();
      if (erro === null) setAberto(false);
      else setErro(erro);
    }
  }

  const aplicar = () => {
    if (categoriaId === null || acao === null || !dadosDaPrevia) return;

    const escolha =
      acao === "tirar"
        ? ({ acao } as const)
        : destino
          ? ({ acao, destino } as const)
          : null;

    if (escolha === null) return;

    // Todos os meses marcados são do ano que está na tela.
    const ano = anoDoMes(mesesMarcados[0]);

    const base = {
      categoriaId,
      meses: mesesMarcados,
      esperados: dadosDaPrevia.quantidade,
    };

    iniciar(async () => {
      setErro(null);

      try {
        const r = await aplicarOAjuste(
          escolha.acao === "mover"
            ? { ...base, acao: escolha.acao, destinoId: escolha.destino.id }
            : { ...base, acao: escolha.acao },
        );

        if (!r.ok) {
          setErro(r.erro);
          // A prévia pode ser a causa ("mudaram desde a prévia"): refaz.
          setRodadaDaPrevia((n) => n + 1);
          return;
        }

        setFase({
          nome: "sucesso",
          instante: r.instante,
          feito:
            escolha.acao === "mover"
              ? {
                  acao: escolha.acao,
                  ano,
                  quantos: r.quantos,
                  destinoNome: escolha.destino.nome,
                }
              : { acao: escolha.acao, ano, quantos: r.quantos },
        });
      } catch {
        setErro(FALHA_DE_CONEXAO);
      }
    });
  };

  const desfazer = (instante: string, ano: string) =>
    iniciar(async () => {
      setErro(null);

      try {
        const r = await desfazerOAjuste(instante);

        if (!r.ok) {
          if (r.semVolta) setFase({ nome: "recusado", erro: r.erro });
          else setErro(r.erro);
          return;
        }

        setFase({ nome: "desfeito", ano, quantos: r.quantos });
      } catch {
        setErro(FALHA_DE_CONEXAO);
      }
    });

  const alternarMes = (mes: string) =>
    mudar(() =>
      setMarcados((atual) => {
        const novo = new Set(atual);
        if (novo.has(mes)) novo.delete(mes);
        else novo.add(mes);
        return novo;
      }),
    );

  /*
   * Pote sem nenhuma categoria com lançamento no ano: nada a ajustar, e um botão
   * que só leva a "nenhum lançamento" seria ruído em cada cartão.
   *
   * ⚠ **Menos quando há o que mostrar.** O ajuste que esvazia o pote zera a
   * lista no mesmo instante, e o "Desfazer" sumiria junto (D81).
   */
  const nadaAMostrar = fase.nome === "formulario" && !gravando && erro === null;

  if (categorias.length === 0 && nadaAMostrar) return null;

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        aria-expanded={false}
        aria-controls={idDoPainel}
        className="inline-flex min-h-11 items-center rounded-card border border-border2 px-3 text-3xs font-bold text-text transition-colors hover:bg-card2"
      >
        Ajustar vários meses
      </button>
    );
  }

  const frase = fraseDaPrevia({
    selecionou: chave !== null,
    quantidade,
    valorFormatado: emReais(dadosDaPrevia?.centavos ?? 0),
    mesesAfetados: dadosDaPrevia?.meses.length ?? 0,
    categoriaNome: dadosDaPrevia?.categoriaNome ?? "",
    acao,
    destinoNome: destino?.nome ?? null,
  });

  return (
    <div
      id={idDoPainel}
      className="rounded-pote border border-primary/30 bg-bg/60 p-3"
      aria-busy={gravando || undefined}
    >
      <p className="text-xs font-bold">Ajustar vários meses · {poteNome}</p>
      <p className="mt-1 text-2xs leading-relaxed text-dim">
        Corrige o que já está gravado, nos meses que você marcar. A
        classificação automática dos próximos extratos não muda, mas as
        sugestões da revisão podem levar o ajuste em conta.
      </p>

      {fase.nome !== "formulario" ? (
        <div className="mt-3">
          {fase.nome === "recusado" ? (
            <p role="alert" className="text-xs leading-relaxed text-red">
              {fase.erro}
            </p>
          ) : (
            <p role="status" className="text-xs leading-relaxed text-text">
              {fase.nome === "desfeito"
                ? fraseDoDesfeito(fase.ano, fase.quantos)
                : fraseDoFeito(fase.feito)}
            </p>
          )}

          {fase.nome === "sucesso" && fase.feito.acao === "tirar" && (
            <p className="mt-1 text-2xs leading-relaxed text-dim">
              Eles ficam em &ldquo;Fora da conta&rdquo;, no painel de cada mês,
              e dá para trazer de volta um a um.
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {fase.nome === "sucesso" && (
              <Button
                variant="secondary"
                loading={gravando}
                onClick={() => desfazer(fase.instante, fase.feito.ano)}
              >
                Desfazer
              </Button>
            )}
            <Button variant="secondary" disabled={gravando} onClick={fechar}>
              Fechar
            </Button>
          </div>

          {erro && (
            <p role="alert" className="mt-2 text-2xs leading-relaxed text-red">
              {erro}
            </p>
          )}
        </div>
      ) : (
        <>
          <Passo numero={1} titulo="Categoria">
            {categorias.map((c) => (
              <Opcao
                key={c.id}
                nome={`categoria-${idDoPainel}`}
                marcada={categoriaId === c.id}
                aoEscolher={() =>
                  mudar(() => {
                    setCategoriaId(c.id);

                    // Mover uma categoria para ela mesma não é ajuste.
                    if (destino?.id === c.id) {
                      setDestino(null);
                      setEscolhendoDestino(acao === "mover");
                    }
                  })
                }
                desabilitada={gravando}
              >
                <span>
                  {c.emoji} {c.nome}
                </span>
                <span className="ml-auto font-mono text-3xs text-dim">
                  {contar(c.lancamentos, "lançamento", "lançamentos")}
                </span>
              </Opcao>
            ))}
          </Passo>

          <Passo numero={2} titulo="Meses">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={gravando}
                onClick={() => mudar(() => setMarcados(new Set(meses)))}
                className="min-h-11 rounded-card border border-border2 px-3 text-3xs font-bold text-text transition-colors enabled:hover:bg-card2 disabled:opacity-40"
              >
                Marcar todos
              </button>
              <button
                type="button"
                disabled={gravando || marcados.size === 0}
                onClick={() => mudar(() => setMarcados(new Set()))}
                className="min-h-11 rounded-card border border-border2 px-3 text-3xs font-bold text-text transition-colors enabled:hover:bg-card2 disabled:opacity-40"
              >
                Limpar
              </button>
              <select
                aria-label="Marcar até o mês"
                value=""
                disabled={gravando}
                onChange={(e) => {
                  const ate = e.target.value;
                  if (ate) {
                    mudar(() => setMarcados(new Set(mesesAte(meses, ate))));
                  }
                }}
                className="min-h-11 rounded-card border border-border2 bg-card px-3 text-3xs font-bold text-text disabled:opacity-40"
              >
                <option value="">Marcar até…</option>
                {meses.map((m) => (
                  <option key={m} value={m}>
                    {rotulo(m)}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {meses.map((m) => (
                <label
                  key={m}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-card border border-border px-2 font-mono text-3xs has-[:checked]:border-primary has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40"
                >
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={marcados.has(m)}
                    disabled={gravando}
                    onChange={() => alternarMes(m)}
                  />
                  {rotulo(m)}
                </label>
              ))}
            </div>
          </Passo>

          <Passo numero={3} titulo="O que fazer">
            <Opcao
              nome={`acao-${idDoPainel}`}
              marcada={acao === "mover"}
              aoEscolher={() =>
                mudar(() => {
                  setAcao("mover");
                  setEscolhendoDestino(destino === null);
                })
              }
              desabilitada={gravando}
            >
              Mover para outra categoria
            </Opcao>
            <Opcao
              nome={`acao-${idDoPainel}`}
              marcada={acao === "tirar"}
              aoEscolher={() => mudar(() => setAcao("tirar"))}
              desabilitada={gravando}
            >
              Tirar do cálculo
            </Opcao>

            {acao === "tirar" && (
              <p className="text-2xs leading-relaxed text-dim">
                Saem de todo pote e do que entrou e saiu do mês. Ficam em
                &ldquo;Fora da conta&rdquo; e dá para trazer de volta.
              </p>
            )}

            {acao === "mover" && (
              <div className="mt-1 ml-3 border-l border-border2 pl-3">
                {escolhendoDestino || destino === null ? (
                  <ListaDeCategorias
                    categorias={destinos}
                    direcao="saida"
                    atualId={categoriaId}
                    desabilitada={gravando}
                    aoEscolher={(c) =>
                      mudar(() => {
                        setDestino(c);
                        setEscolhendoDestino(false);
                      })
                    }
                    titulo="Mover para"
                  />
                ) : (
                  <p className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono text-3xs text-dim">
                      Mover para
                    </span>
                    <strong>
                      {destino.emoji} {destino.nome}
                    </strong>
                    <button
                      type="button"
                      disabled={gravando}
                      onClick={() => setEscolhendoDestino(true)}
                      className="min-h-11 text-2xs text-dim underline underline-offset-4 disabled:opacity-40"
                    >
                      Trocar
                    </button>
                  </p>
                )}
              </div>
            )}
          </Passo>

          <div
            role="status"
            aria-live="polite"
            className="mt-4 rounded-card border border-border bg-card p-3 text-xs leading-relaxed"
          >
            <p className="font-mono text-3xs uppercase tracking-widest text-dim">
              Prévia
            </p>
            <p className="mt-1">
              {carregandoPrevia ? (
                <span className="text-dim">Calculando…</span>
              ) : previaAtual && !previaAtual.resultado.ok ? (
                <span className="text-red">{previaAtual.resultado.erro}</span>
              ) : frase.tipo === "escolha" ? (
                <span className="text-dim">
                  Escolha a categoria e os meses para ver o que vai mudar.
                </span>
              ) : frase.tipo === "nenhum" ? (
                <span className="text-gold">
                  Nenhum lançamento nesses meses.
                </span>
              ) : (
                <>
                  <strong>{frase.lancamentos}</strong>,{" "}
                  <strong>{frase.valor}</strong>, em{" "}
                  <strong>{frase.meses}</strong> {frase.desfecho}.
                </>
              )}
            </p>
          </div>

          {erro && (
            <p role="alert" className="mt-2 text-2xs leading-relaxed text-red">
              {erro}
            </p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={!aplicavel} loading={gravando} onClick={aplicar}>
              {gravando ? "Gravando…" : "Aplicar"}
            </Button>
            <Button variant="secondary" disabled={gravando} onClick={fechar}>
              Cancelar
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Passo({
  numero,
  titulo,
  children,
}: {
  numero: number;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="mt-4 min-w-0 space-y-1.5">
      <legend className="mb-1.5 font-mono text-3xs uppercase tracking-widest text-dim">
        {numero} · {titulo}
      </legend>
      {children}
    </fieldset>
  );
}

/** Uma opção de escolha única: caixa inteira tocável, 44px, marcada com borda. */
function Opcao({
  nome,
  marcada,
  aoEscolher,
  desabilitada,
  children,
}: {
  nome: string;
  marcada: boolean;
  aoEscolher: () => void;
  desabilitada: boolean;
  children: ReactNode;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-card border border-border px-3 text-xs has-[:checked]:border-primary has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40">
      <input
        type="radio"
        name={nome}
        className="size-4 shrink-0 accent-primary"
        checked={marcada}
        disabled={desabilitada}
        onChange={aoEscolher}
      />
      {children}
    </label>
  );
}
