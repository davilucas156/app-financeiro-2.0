/**
 * Migra a `transactions.impressao` das parcelas para a chave nova (D116, T87).
 *
 * ## Por que existe
 *
 * A impressão (a chave anti-duplicata) não tinha a parcela. Como a fatura traz,
 * em toda parcela, a data da compra original, a `2/12` em diante saía igual à
 * `1/12` e o banco a descartava sem aviso. A chave nova leva a parcela, **só
 * quando existe** (`impressaoDigital`, em `preparar.ts`).
 *
 * Isto troca a impressão das parcelas **já gravadas** pela nova. Sem isso,
 * reenviar uma fatura que já foi importada gravaria a parcela outra vez, com a
 * impressão nova, ao lado da antiga: duplicata.
 *
 * ## O que muda
 *
 * - `transactions.impressao` das linhas com `parcela`. As sem parcela têm a
 *   mesma chave de sempre e **não são tocadas**.
 * - `transactions.par_de` de quem aponta para uma impressão trocada.
 *
 * ## ⚠ Não escreve sem `--aplicar`
 *
 * Sem o argumento, só mede e imprime o que trocaria. Com ele, grava **numa
 * transação só** e antes salva um arquivo `backup-impressao-das-parcelas-*.json`
 * com `id`, impressão de antes e de depois, que é a volta se algo der errado.
 *
 * ## O que ele não faz
 *
 * - **Não recupera as parcelas que já foram descartadas.** Elas não estão no
 *   banco. Só voltam desfazendo o envio da fatura e enviando de novo, com o
 *   código novo (ver a rodada 68 de `REVISAO_ARQUITETURA.md`).
 * - Linha cuja impressão não bate com nenhuma das duas chaves (descrição
 *   normalizada de outro jeito, por exemplo) fica como está e é listada.
 *
 * Uso, da raiz do projeto:
 *
 *     node scripts/migrar-impressao-das-parcelas.mjs            # só mede
 *     node scripts/migrar-impressao-das-parcelas.mjs --aplicar  # grava
 */
import { readFileSync, writeFileSync } from "node:fs";
import ws from "ws";
import { neonConfig, Pool } from "@neondatabase/serverless";
import { planejarMigracao } from "./impressaoDasParcelas.mjs";

neonConfig.webSocketConstructor = ws;

const APLICAR = process.argv.includes("--aplicar");

const url = readFileSync(".env.local", "utf8").match(
  /^DATABASE_URL=["']?([^"'\r\n]+)/m,
)?.[1];

if (!url) {
  console.error("DATABASE_URL não encontrada em .env.local.");
  process.exit(1);
}

const pool = new Pool({ connectionString: url });

const { rows } = await pool.query(`
  select
    id,
    user_id,
    import_id,
    origem,
    to_char(data, 'YYYY-MM-DD') as data,
    direcao,
    valor_centavos,
    descricao_original,
    parcela,
    impressao
  from transactions
  where parcela is not null
`);

const plano = planejarMigracao(
  rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    importId: r.import_id,
    origem: r.origem,
    data: r.data,
    direcao: r.direcao,
    valorCentavos: Number(r.valor_centavos),
    descricao: r.descricao_original,
    parcela: r.parcela,
    impressao: r.impressao,
  })),
);

const { trocas, jaMigradas, semMatch, colisoes } = plano;
const incertas = trocas.filter((t) => t.incerta);

console.log(`${rows.length} lançamentos com parcela.`);
console.log(`  ${trocas.length} a migrar`);
console.log(`  ${jaMigradas.length} já migrados`);
console.log(`  ${semMatch.length} sem correspondência (não serão tocados)`);
console.log(`  ${incertas.length} com ocorrência antiga maior que 1 (conferir)`);
console.log(`  ${colisoes.length} colisões entre impressões novas`);

if (semMatch.length > 0) console.log("\nSem correspondência:", semMatch);
if (incertas.length > 0) {
  console.log("\nOcorrência antiga > 1 (a nova é a posição entre as de mesma parcela):");
  for (const t of incertas) {
    console.log(`  ${t.id}  ${t.ocorrenciaAntiga} → ${t.ocorrenciaNova}`);
  }
}

if (colisoes.length > 0) {
  console.error("\nParou: duas linhas ganhariam a mesma impressão.", colisoes);
  await pool.end();
  process.exit(1);
}

if (!APLICAR) {
  console.log(
    "\nNada foi gravado. Rode com --aplicar para gravar, se os números acima fizerem sentido.",
  );
  await pool.end();
  process.exit(0);
}

if (trocas.length === 0) {
  console.log("\nNada a migrar.");
  await pool.end();
  process.exit(0);
}

const arquivo = `backup-impressao-das-parcelas-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(arquivo, JSON.stringify(trocas, null, 2));
console.log(`\nBackup salvo em ${arquivo}.`);

const cliente = await pool.connect();

try {
  await cliente.query("begin");

  let apontadas = 0;

  for (const t of trocas) {
    // `user_id` no `where`, como em toda escrita do projeto.
    const { rowCount } = await cliente.query(
      `update transactions set impressao = $1
       where id = $2 and user_id = $3 and impressao = $4`,
      [t.para, t.id, t.userId, t.de],
    );

    if (rowCount !== 1) {
      throw new Error(`A linha ${t.id} mudou durante a migração.`);
    }

    const apontando = await cliente.query(
      `update transactions set par_de = $1
       where user_id = $2 and par_de = $3`,
      [t.para, t.userId, t.de],
    );
    apontadas += apontando.rowCount ?? 0;
  }

  await cliente.query("commit");
  console.log(
    `${trocas.length} impressões trocadas; ${apontadas} apontamentos de par atualizados.`,
  );
} catch (erro) {
  await cliente.query("rollback");
  console.error("Nada foi gravado:", erro.message);
  process.exitCode = 1;
} finally {
  cliente.release();
  await pool.end();
}
