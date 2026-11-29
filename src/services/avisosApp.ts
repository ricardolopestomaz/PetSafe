import { AvisoApp } from "@/@types/notificacoes";
import { supabase } from "@/lib/supabaseClient";

// Avisos do canal "app" (gerados pelo servidor conforme as preferências do tutor).
// A RLS só devolve as notificações do próprio tutor.

export async function listarAvisos(limite = 50): Promise<AvisoApp[]> {
  const { data, error } = await supabase
    .from("notificacoes")
    .select("id, categoria, titulo, mensagem, dados, criado_em, lida_em")
    .eq("canal", "app")
    .order("criado_em", { ascending: false })
    .limit(limite);

  if (error)
    throw new Error(
      `Não foi possível carregar seus avisos (${error.message}).`,
    );
  return (data ?? []) as AvisoApp[];
}

export async function contarAvisosNaoLidos(): Promise<number> {
  const { count, error } = await supabase
    .from("notificacoes")
    .select("id", { count: "exact", head: true })
    .eq("canal", "app")
    .is("lida_em", null);

  if (error) throw new Error(error.message);
  return count ?? 0;
}

// O app só pode alterar a coluna lida_em (grant por coluna no banco)
export async function marcarAvisosComoLidos(ids?: string[]) {
  let consulta = supabase
    .from("notificacoes")
    .update({ lida_em: new Date().toISOString() })
    .eq("canal", "app")
    .is("lida_em", null);

  if (ids && ids.length > 0) consulta = consulta.in("id", ids);

  const { error } = await consulta;
  if (error)
    throw new Error(`Não foi possível marcar como lido (${error.message}).`);
}
