import { Lembrete, LembretePayload } from "@/@types/notificacoes";
import { supabase } from "@/lib/supabaseClient";

// O pet vem junto para a tela mostrar a qual animal o lembrete pertence
const CAMPOS = "*, pet:pets(id, nome, especie, foto_url)";

function mensagemErro(acao: string, error: { message: string; code?: string }) {
  // 42501 = RLS/trigger recusou (pet de outra conta ou sessão inválida)
  if (error.code === "42501") {
    return `Não foi possível ${acao}: este pet não pertence à sua conta.`;
  }
  return `Não foi possível ${acao} (${error.message}).`;
}

/**
 * Lista os lembretes do tutor logado. A RLS garante que só voltam os dele;
 * o filtro por pet é opcional.
 */
export async function listarLembretes(petId?: string): Promise<Lembrete[]> {
  let consulta = supabase
    .from("lembretes_saude")
    .select(CAMPOS)
    .order("data_hora", { ascending: true });

  if (petId) consulta = consulta.eq("pet_id", petId);

  const { data, error } = await consulta;
  if (error) throw new Error(mensagemErro("carregar os lembretes", error));
  return (data ?? []) as Lembrete[];
}

export async function obterLembrete(id: string): Promise<Lembrete | null> {
  const { data, error } = await supabase
    .from("lembretes_saude")
    .select(CAMPOS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(mensagemErro("carregar o lembrete", error));
  return (data as Lembrete) ?? null;
}

// tutor_id não é enviado: o banco usa auth.uid() e confere o dono do pet
export async function criarLembrete(
  payload: LembretePayload,
): Promise<Lembrete> {
  const { data, error } = await supabase
    .from("lembretes_saude")
    .insert(payload)
    .select(CAMPOS)
    .single();

  if (error) throw new Error(mensagemErro("criar o lembrete", error));
  return data as Lembrete;
}

export async function atualizarLembrete(
  id: string,
  campos: Partial<LembretePayload>,
): Promise<Lembrete> {
  const { data, error } = await supabase
    .from("lembretes_saude")
    .update(campos)
    .eq("id", id)
    .select(CAMPOS)
    .maybeSingle();

  if (error) throw new Error(mensagemErro("salvar o lembrete", error));
  // Sem linha = lembrete apagado ou de outra conta (RLS)
  if (!data) throw new Error("Lembrete não encontrado na sua conta.");
  return data as Lembrete;
}

export async function definirConclusao(id: string, concluido: boolean) {
  return atualizarLembrete(id, { concluido });
}

export async function excluirLembrete(id: string) {
  const { data, error } = await supabase
    .from("lembretes_saude")
    .delete()
    .eq("id", id)
    .select("id");

  if (error) throw new Error(mensagemErro("excluir o lembrete", error));
  if (!data || data.length === 0) {
    throw new Error("Lembrete não encontrado na sua conta.");
  }
}

/* ----------------------------- Utilitários ----------------------------- */

export function lembreteAtrasado(
  l: Pick<Lembrete, "concluido" | "data_hora">,
  agora = Date.now(),
) {
  return !l.concluido && new Date(l.data_hora).getTime() < agora;
}

const dois = (n: number) => String(n).padStart(2, "0");

// "Hoje às 10:00", "Amanhã às 08:30", "12/03/2027 às 14:00"
export function formatarDataHoraLembrete(iso: string, agora = new Date()) {
  const d = new Date(iso);
  const hora = `${dois(d.getHours())}:${dois(d.getMinutes())}`;
  const inicioDia = (x: Date) =>
    new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDias = Math.round((inicioDia(d) - inicioDia(agora)) / 86_400_000);

  if (diffDias === 0) return `Hoje às ${hora}`;
  if (diffDias === 1) return `Amanhã às ${hora}`;
  if (diffDias === -1) return `Ontem às ${hora}`;
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${hora}`;
}

// Separa ISO em "DD/MM/AAAA" e "HH:MM" (horário local) para o formulário
export function separarDataHora(iso: string) {
  const d = new Date(iso);
  return {
    data: `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`,
    hora: `${dois(d.getHours())}:${dois(d.getMinutes())}`,
  };
}

export function mascararData(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 8);
  if (d.length > 4) return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  if (d.length > 2) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
}

export function mascararHora(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 4);
  if (d.length > 2) return `${d.slice(0, 2)}:${d.slice(2)}`;
  return d;
}

/** Junta "DD/MM/AAAA" + "HH:MM" (horário local) em uma data válida, ou null. */
export function montarDataHora(data: string, hora: string): Date | null {
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(data) || !/^\d{2}:\d{2}$/.test(hora))
    return null;
  const [dd, mm, aaaa] = data.split("/").map(Number);
  const [hh, mi] = hora.split(":").map(Number);
  if (hh > 23 || mi > 59) return null;

  const d = new Date(aaaa, mm - 1, dd, hh, mi, 0, 0);
  const existe =
    d.getFullYear() === aaaa && d.getMonth() === mm - 1 && d.getDate() === dd;
  if (!existe || aaaa < 2000 || aaaa > 2100) return null;
  return d;
}
