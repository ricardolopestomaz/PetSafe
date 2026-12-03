import {
  AntecedenciaMinutos,
  PREFERENCIAS_NOTIFICACAO_PADRAO,
  PreferenciasNotificacao,
} from "@/@types/notificacoes";
import { supabase } from "@/lib/supabaseClient";

type LinhaPreferencias = {
  usuario_id: string;
  canal_push: boolean;
  canal_app: boolean;
  canal_email: boolean;
  lembretes_saude: boolean;
  alertas_leitura: boolean;
  antecedencia_minutos: number;
  fuso_horario: string;
};

const ANTECEDENCIAS: AntecedenciaMinutos[] = [0, 15, 60, 1440];

function deLinha(linha: LinhaPreferencias): PreferenciasNotificacao {
  return {
    canalPush: linha.canal_push,
    canalApp: linha.canal_app,
    canalEmail: linha.canal_email,
    lembretesSaude: linha.lembretes_saude,
    alertasLeitura: linha.alertas_leitura,
    antecedenciaMinutos: ANTECEDENCIAS.includes(
      linha.antecedencia_minutos as AntecedenciaMinutos,
    )
      ? (linha.antecedencia_minutos as AntecedenciaMinutos)
      : 0,
  };
}

function paraLinha(usuarioId: string, p: PreferenciasNotificacao) {
  return {
    usuario_id: usuarioId,
    canal_push: p.canalPush,
    canal_app: p.canalApp,
    canal_email: p.canalEmail,
    lembretes_saude: p.lembretesSaude,
    alertas_leitura: p.alertasLeitura,
    antecedencia_minutos: p.antecedenciaMinutos,
    fuso_horario: fusoDoAparelho(),
  };
}

// Fuso usado pelo servidor para escrever o horário na mensagem
export function fusoDoAparelho() {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo"
    );
  } catch {
    return "America/Sao_Paulo";
  }
}

async function usuarioLogado() {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("Sua sessão expirou. Entre novamente.");
  }
  return data.user;
}

// Preferências antigas (antes desta tabela) ficavam em user_metadata.preferencias
function preferenciasLegadas(metadata: any): Partial<PreferenciasNotificacao> {
  const antigas = metadata?.preferencias;
  if (!antigas || typeof antigas !== "object") return {};
  const migradas: Partial<PreferenciasNotificacao> = {};
  if (typeof antigas.alertaEscaneamentoPush === "boolean") {
    migradas.canalPush = antigas.alertaEscaneamentoPush;
  }
  if (typeof antigas.alertaEscaneamentoEmail === "boolean") {
    migradas.canalEmail = antigas.alertaEscaneamentoEmail;
  }
  return migradas;
}

/**
 * Lê as preferências do tutor logado. Na primeira vez cria a linha no banco
 * (com os padrões ou com o que ele já tinha escolhido no perfil), para que o
 * servidor e o app usem exatamente os mesmos valores.
 */
export async function obterPreferenciasNotificacao(): Promise<PreferenciasNotificacao> {
  const user = await usuarioLogado();

  const { data, error } = await supabase
    .from("preferencias_notificacao")
    .select("*")
    .eq("usuario_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Não foi possível carregar suas preferências (${error.message}).`,
    );
  }

  if (data) {
    const linha = data as LinhaPreferencias;
    // Mantém o fuso em dia se o tutor mudou de região
    const fuso = fusoDoAparelho();
    if (linha.fuso_horario !== fuso) {
      supabase
        .from("preferencias_notificacao")
        .update({ fuso_horario: fuso })
        .eq("usuario_id", user.id)
        .then(
          ({ error: e }) => e && console.warn("[preferencias] fuso", e.message),
        );
    }
    return deLinha(linha);
  }

  const iniciais: PreferenciasNotificacao = {
    ...PREFERENCIAS_NOTIFICACAO_PADRAO,
    ...preferenciasLegadas(user.user_metadata),
  };
  return await salvarPreferenciasNotificacao(iniciais);
}

export async function salvarPreferenciasNotificacao(
  preferencias: PreferenciasNotificacao,
): Promise<PreferenciasNotificacao> {
  const user = await usuarioLogado();

  const { data, error } = await supabase
    .from("preferencias_notificacao")
    .upsert(paraLinha(user.id, preferencias), { onConflict: "usuario_id" })
    .select("*")
    .single();

  if (error) {
    throw new Error(
      `Não foi possível salvar suas preferências (${error.message}).`,
    );
  }
  return deLinha(data as LinhaPreferencias);
}
