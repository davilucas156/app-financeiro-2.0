CREATE TABLE "ajuste_em_lote" (
	"user_id" text PRIMARY KEY NOT NULL,
	"instante" timestamp with time zone NOT NULL,
	"acao" text NOT NULL,
	"itens" jsonb NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ajuste_em_lote_acao_ck" CHECK ("ajuste_em_lote"."acao" in ('mover','tirar'))
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tirado_por_voce_em" timestamp with time zone;--> statement-breakpoint
-- Preenchimento (escrito à mão, não gerado): os lançamentos que o usuário já
-- tirou do cálculo pela /revisao (`decidirLancamento`, "fora-do-calculo") são
-- `excluido`, sem `par_de`, e **com** `classificado_em` — a decisão o grava. Os
-- excluídos na importação (pagamento de fatura) nunca têm `classificado_em`.
-- Sem este UPDATE eles continuariam descritos como "pagamento de fatura".
-- Um excluído cujo `classificado_em` o `apagarCategoria` já zerou não é
-- reconhecível e fica como está.
UPDATE "transactions" SET "tirado_por_voce_em" = "classificado_em" WHERE "status" = 'excluido' AND "par_de" IS NULL AND "classificado_em" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "ajuste_em_lote" ADD CONSTRAINT "ajuste_em_lote_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_tirado_por_voce_ck" CHECK ("transactions"."tirado_por_voce_em" is null or "transactions"."status" = 'excluido');