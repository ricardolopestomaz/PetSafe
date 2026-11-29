// Edge Function: enviar-notificacoes
// ----------------------------------------------------------------------------
// Roda no servidor (Supabase Edge Functions / Deno), chamada pelo pg_cron a
// cada minuto. Nunca é chamada pelo app.
//
// 1. Gera os avisos de lembretes que venceram (função SQL idempotente).
// 2. Reserva a fila de push/e-mail — a função SQL já descarta o que o tutor
//    desligou nas preferências depois que o aviso foi gerado.
// 3. Envia push pela Expo Push API e e-mail pelo Resend (se configurado).
// 4. Grava o resultado de cada aviso em public.notificacoes.
//
// Segredos (configurados com `supabase secrets set`, nunca no app):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY  -> fornecidos pelo Supabase
//   NOTIFICACOES_CRON_SECRET                 -> obrigatório; o cron envia no header
//   EXPO_ACCESS_TOKEN                        -> opcional (push com segurança reforçada)
//   RESEND_API_KEY, EMAIL_REMETENTE          -> opcionais; sem eles, e-mail é ignorado
// ----------------------------------------------------------------------------
import { createClient } from "jsr:@supabase/supabase-js@2";

type ItemFila = {
  id: string;
  usuario_id: string;
  canal: "push" | "email";
  categoria: "lembrete_saude" | "alerta_leitura";
  titulo: string | null;
  mensagem: string | null;
  dados: Record<string, unknown> | null;
};

// "repetir" = falha temporária (rede/HTTP): fica reservado e a fila tenta de novo
// em 5 minutos, até 3 tentativas (controle em reservar_notificacoes_envio).
type Resultado = {
  status: "enviado" | "erro" | "ignorado" | "repetir";
  erro?: string;
};

type TicketExpo =
  | { status: "ok"; id: string }
  | { status: "error"; message?: string; details?: { error?: string } };

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CRON_SECRET = Deno.env.get("NOTIFICACOES_CRON_SECRET") ?? "";
const EXPO_ACCESS_TOKEN = Deno.env.get("EXPO_ACCESS_TOKEN") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const EMAIL_REMETENTE = Deno.env.get("EMAIL_REMETENTE") ?? "";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const LOTE_EXPO = 100;

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// Compara sem vazar tempo (evita adivinhar o segredo por tempo de resposta)
function segredoConfere(recebido: string | null) {
  if (!CRON_SECRET || !recebido || recebido.length !== CRON_SECRET.length) {
    return false;
  }
  let diferenca = 0;
  for (let i = 0; i < recebido.length; i++) {
    diferenca |= recebido.charCodeAt(i) ^ CRON_SECRET.charCodeAt(i);
  }
  return diferenca === 0;
}

function canalAndroid(categoria: ItemFila["categoria"]) {
  return categoria === "lembrete_saude" ? "lembretes" : "alertas";
}

async function enviarPush(
  itens: ItemFila[],
  tokensPorUsuario: Map<string, string[]>,
  tokensInvalidos: Set<string>,
): Promise<Map<string, Resultado>> {
  const resultados = new Map<string, Resultado>();
  const mensagens: { notificacaoId: string; token: string; corpo: unknown }[] =
    [];

  for (const item of itens) {
    const tokens = tokensPorUsuario.get(item.usuario_id) ?? [];
    if (tokens.length === 0) {
      resultados.set(item.id, {
        status: "ignorado",
        erro: "nenhum aparelho com push registrado",
      });
      continue;
    }
    for (const token of tokens) {
      mensagens.push({
        notificacaoId: item.id,
        token,
        corpo: {
          to: token,
          title: item.titulo ?? "PetSafe",
          body: item.mensagem ?? "",
          data: { ...(item.dados ?? {}), notificacaoId: item.id },
          sound: "default",
          priority: "high",
          channelId: canalAndroid(item.categoria),
        },
      });
    }
  }

  const sucesso = new Set<string>();
  const falhas = new Map<string, string>();
  const temporarias = new Set<string>();

  for (let i = 0; i < mensagens.length; i += LOTE_EXPO) {
    const lote = mensagens.slice(i, i + LOTE_EXPO);
    try {
      const resposta = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(EXPO_ACCESS_TOKEN
            ? { Authorization: `Bearer ${EXPO_ACCESS_TOKEN}` }
            : {}),
        },
        body: JSON.stringify(lote.map((m) => m.corpo)),
      });

      if (!resposta.ok) {
        const texto = await resposta.text();
        lote.forEach((m) => {
          falhas.set(
            m.notificacaoId,
            `Expo HTTP ${resposta.status}: ${texto.slice(0, 200)}`,
          );
          temporarias.add(m.notificacaoId);
        });
        continue;
      }

      const { data } = (await resposta.json()) as { data: TicketExpo[] };
      lote.forEach((m, indice) => {
        const ticket = data?.[indice];
        if (ticket?.status === "ok") {
          sucesso.add(m.notificacaoId);
        } else {
          if (ticket?.details?.error === "DeviceNotRegistered") {
            tokensInvalidos.add(m.token);
          }
          falhas.set(
            m.notificacaoId,
            ticket?.message ?? ticket?.details?.error ?? "falha no push",
          );
        }
      });
    } catch (e) {
      lote.forEach((m) => {
        falhas.set(m.notificacaoId, `rede: ${String(e)}`);
        temporarias.add(m.notificacaoId);
      });
    }
  }

  for (const item of itens) {
    if (resultados.has(item.id)) continue;
    // Basta um aparelho receber para o aviso contar como entregue
    resultados.set(
      item.id,
      sucesso.has(item.id)
        ? { status: "enviado" }
        : {
            status: temporarias.has(item.id) ? "repetir" : "erro",
            erro: falhas.get(item.id) ?? "falha no push",
          },
    );
  }
  return resultados;
}

async function enviarEmails(
  itens: ItemFila[],
  emailPorUsuario: Map<string, string>,
): Promise<Map<string, Resultado>> {
  const resultados = new Map<string, Resultado>();

  for (const item of itens) {
    if (!RESEND_API_KEY || !EMAIL_REMETENTE) {
      resultados.set(item.id, {
        status: "ignorado",
        erro: "envio de e-mail não configurado no servidor",
      });
      continue;
    }
    const destino = emailPorUsuario.get(item.usuario_id);
    if (!destino) {
      resultados.set(item.id, { status: "ignorado", erro: "tutor sem e-mail" });
      continue;
    }

    try {
      const resposta = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: EMAIL_REMETENTE,
          to: [destino],
          subject: item.titulo ?? "Aviso do PetSafe",
          // Somente texto: nada do conteúdo do tutor é interpretado como HTML
          text:
            `${item.mensagem ?? ""}\n\n` +
            "Você recebeu este e-mail porque ativou os avisos por e-mail no PetSafe. " +
            "Para desativar, abra o app em Perfil > Notificações.",
        }),
      });
      resultados.set(
        item.id,
        resposta.ok
          ? { status: "enviado" }
          : {
              // 429/5xx são temporários; 4xx (ex.: remetente inválido) não
              status:
                resposta.status === 429 || resposta.status >= 500
                  ? "repetir"
                  : "erro",
              erro: `Resend HTTP ${resposta.status}`,
            },
      );
    } catch (e) {
      resultados.set(item.id, {
        status: "repetir",
        erro: `rede: ${String(e)}`,
      });
    }
  }
  return resultados;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "método não permitido" }, 405);
  if (!segredoConfere(req.headers.get("x-cron-secret"))) {
    return json({ erro: "não autorizado" }, 401);
  }

  const db = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Gera avisos de lembretes vencidos (não duplica se já foram gerados)
  const geracao = await db.rpc("gerar_notificacoes_lembretes");
  if (geracao.error)
    console.error("[gerar_notificacoes_lembretes]", geracao.error.message);

  // 2. Reserva a fila
  const { data, error } = await db.rpc("reservar_notificacoes_envio", {
    p_limite: 200,
  });
  if (error) return json({ erro: error.message }, 500);

  const fila = (data ?? []) as ItemFila[];
  if (fila.length === 0) {
    return json({ gerados: geracao.data ?? 0, processados: 0 });
  }

  const usuarios = [...new Set(fila.map((f) => f.usuario_id))];
  const itensPush = fila.filter((f) => f.canal === "push");
  const itensEmail = fila.filter((f) => f.canal === "email");

  const tokensPorUsuario = new Map<string, string[]>();
  if (itensPush.length > 0) {
    const { data: dispositivos } = await db
      .from("dispositivos_push")
      .select("token, usuario_id")
      .in("usuario_id", usuarios)
      .eq("ativo", true);
    for (const d of dispositivos ?? []) {
      const lista = tokensPorUsuario.get(d.usuario_id) ?? [];
      lista.push(d.token);
      tokensPorUsuario.set(d.usuario_id, lista);
    }
  }

  const emailPorUsuario = new Map<string, string>();
  if (itensEmail.length > 0) {
    const { data: contas } = await db
      .from("usuarios")
      .select("id, email")
      .in("id", usuarios);
    for (const c of contas ?? [])
      if (c.email) emailPorUsuario.set(c.id, c.email);
  }

  const tokensInvalidos = new Set<string>();
  const resultados = new Map<string, Resultado>([
    ...(await enviarPush(itensPush, tokensPorUsuario, tokensInvalidos)),
    ...(await enviarEmails(itensEmail, emailPorUsuario)),
  ]);

  // 3. Grava o resultado
  const agora = new Date().toISOString();
  const enviados = [...resultados]
    .filter(([, r]) => r.status === "enviado")
    .map(([id]) => id);
  if (enviados.length > 0) {
    await db
      .from("notificacoes")
      .update({ status_envio: "enviado", enviado_em: agora, erro: null })
      .in("id", enviados);
  }
  for (const [id, r] of resultados) {
    if (r.status === "enviado") continue;
    await db
      .from("notificacoes")
      .update(
        r.status === "repetir"
          ? { erro: r.erro ?? null } // continua "enviando" até a próxima tentativa
          : { status_envio: r.status, erro: r.erro ?? null },
      )
      .eq("id", id);
  }

  // Aparelhos que desinstalaram o app ou revogaram o push
  if (tokensInvalidos.size > 0) {
    await db
      .from("dispositivos_push")
      .update({ ativo: false })
      .in("token", [...tokensInvalidos]);
  }

  return json({
    gerados: geracao.data ?? 0,
    processados: fila.length,
    enviados: enviados.length,
    tokensDesativados: tokensInvalidos.size,
  });
});
