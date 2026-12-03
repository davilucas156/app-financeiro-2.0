/**
 * O que interessa do payload do Clerk, sem confiar no formato.
 *
 * Puro, fora do serviço `server-only`, para ter teste.
 */

/** O que dá para ler do payload, antes de ir para o banco. */
type DadosBrutos = { id: string; email: string | null; nome: string | null };

export function extrairDados(data: unknown): DadosBrutos | null {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  if (typeof d.id !== "string" || !d.id) return null;

  const nome =
    [d.first_name, d.last_name]
      .filter((p): p is string => typeof p === "string" && p.length > 0)
      .join(" ") || null;

  return { id: d.id, email: emailPrimario(d), nome };
}

/**
 * ⚠ **Só o e-mail primário** (T93), a mesma regra do `proxy.ts` e do
 * `garantirUsuario`. Cair para o primeiro da lista deixaria o webhook conferir
 * o convite num endereço que os outros dois nem olham.
 */
function emailPrimario(d: Record<string, unknown>): string | null {
  if (typeof d.primary_email_address_id !== "string") return null;
  if (!Array.isArray(d.email_addresses)) return null;

  for (const e of d.email_addresses) {
    if (typeof e !== "object" || e === null) continue;

    const item = e as Record<string, unknown>;
    if (item.id !== d.primary_email_address_id) continue;

    return typeof item.email_address === "string" ? item.email_address : null;
  }

  return null;
}
