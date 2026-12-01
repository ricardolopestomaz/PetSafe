import * as Location from "expo-location";
import { Platform } from "react-native";

import { normalizarCodigo } from "@/features/medalhas/domain/codigoMedalha";
import { supabase, supabaseConfigurado } from "@/lib/supabaseClient";
import {
  validarCoordenadasChat,
  validarTextoMensagem,
} from "@/features/chat/domain/chatUtils";
import type {
  ChatConversaPublica,
  ChatConversaPublicaInfo,
  ChatConversaResumo,
  ChatMensagem,
  ChatPetResumo,
  StatusConversaChat,
} from "@/features/chat/types";

export class ErroChat extends Error {
  codigo?: string;

  constructor(mensagem: string, codigo?: string) {
    super(mensagem);
    this.name = "ErroChat";
    this.codigo = codigo;
  }
}

function erroDePostgrest(
  err: { message?: string; code?: string } | null | undefined,
  padrao: string,
): ErroChat {
  const codigo = err?.code;
  const msg = err?.message?.trim() || padrao;
  return new ErroChat(msg, codigo);
}

function garantirConfigurado(): void {
  if (!supabaseConfigurado) {
    throw new ErroChat(
      "Conexão com o banco não configurada neste ambiente.",
      "ENV_MISSING",
    );
  }
}

function extrairPet(bruto: unknown): ChatPetResumo | null {
  const item = Array.isArray(bruto) ? bruto[0] : bruto;
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  if (typeof obj.nome !== "string") return null;
  return {
    id: typeof obj.id === "string" ? obj.id : undefined,
    nome: obj.nome,
    especie: typeof obj.especie === "string" ? obj.especie : null,
    foto_url: typeof obj.foto_url === "string" ? obj.foto_url : null,
  };
}

function mapearConversa(row: any): ChatConversaResumo {
  return {
    id: String(row.id),
    pet_id: String(row.pet_id),
    medalha_id: String(row.medalha_id),
    tutor_id: String(row.tutor_id),
    encontrador_nome:
      typeof row.encontrador_nome === "string" ? row.encontrador_nome : null,
    status: row.status === "encerrada" ? "encerrada" : "ativa",
    ultima_mensagem_texto:
      typeof row.ultima_mensagem_texto === "string"
        ? row.ultima_mensagem_texto
        : null,
    ultima_mensagem_em: String(row.ultima_mensagem_em),
    ultima_mensagem_remetente:
      row.ultima_mensagem_remetente === "tutor" ||
      row.ultima_mensagem_remetente === "encontrador"
        ? row.ultima_mensagem_remetente
        : null,
    nao_lidas_tutor: Number(row.nao_lidas_tutor ?? 0),
    nao_lidas_encontrador: Number(row.nao_lidas_encontrador ?? 0),
    criado_em: String(row.criado_em),
    pet: extrairPet(row.pet),
  };
}

function mapearMensagem(row: any): ChatMensagem {
  return {
    id: String(row.id),
    conversa_id: String(row.conversa_id),
    remetente: row.remetente === "tutor" ? "tutor" : "encontrador",
    tipo: row.tipo === "localizacao" ? "localizacao" : "texto",
    conteudo: typeof row.conteudo === "string" ? row.conteudo : null,
    latitude: typeof row.latitude === "number" ? row.latitude : null,
    longitude: typeof row.longitude === "number" ? row.longitude : null,
    lida_em: typeof row.lida_em === "string" ? row.lida_em : null,
    criado_em: String(row.criado_em),
  };
}

const CAMPOS_CONVERSA =
  "id, pet_id, medalha_id, tutor_id, encontrador_nome, status, " +
  "ultima_mensagem_texto, ultima_mensagem_em, ultima_mensagem_remetente, " +
  "nao_lidas_tutor, nao_lidas_encontrador, criado_em, " +
  "pet:pets(id, nome, especie, foto_url)";

/* -------------------------------------------------------------------------- */
/* Funções do Tutor (usuário autenticado)                                     */
/* -------------------------------------------------------------------------- */

export async function listarConversasTutor(): Promise<ChatConversaResumo[]> {
  garantirConfigurado();

  const { data, error } = await supabase
    .from("chat_conversas")
    .select(CAMPOS_CONVERSA)
    .order("ultima_mensagem_em", { ascending: false });

  if (error) {
    throw erroDePostgrest(
      error,
      "Não foi possível carregar suas conversas agora.",
    );
  }

  return (data ?? []).map(mapearConversa);
}

export async function contarNaoLidasTutor(): Promise<number> {
  if (!supabaseConfigurado) return 0;

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user?.id) return 0;

  const { data, error } = await supabase
    .from("chat_conversas")
    .select("nao_lidas_tutor")
    .gt("nao_lidas_tutor", 0);

  if (error || !data) return 0;
  return data.reduce(
    (total, item) => total + Number(item.nao_lidas_tutor ?? 0),
    0,
  );
}

export async function obterConversaTutor(conversaId: string): Promise<{
  conversa: ChatConversaResumo;
  mensagens: ChatMensagem[];
}> {
  garantirConfigurado();

  const [convRes, msgsRes] = await Promise.all([
    supabase
      .from("chat_conversas")
      .select(CAMPOS_CONVERSA)
      .eq("id", conversaId)
      .maybeSingle(),
    supabase
      .from("chat_mensagens")
      .select(
        "id, conversa_id, remetente, tipo, conteudo, latitude, longitude, lida_em, criado_em",
      )
      .eq("conversa_id", conversaId)
      .order("criado_em", { ascending: true })
      .order("id", { ascending: true }),
  ]);

  if (convRes.error) {
    throw erroDePostgrest(
      convRes.error,
      "Não foi possível carregar esta conversa.",
    );
  }
  if (!convRes.data) {
    throw new ErroChat("Conversa não encontrada.", "PT404");
  }
  if (msgsRes.error) {
    throw erroDePostgrest(
      msgsRes.error,
      "Não foi possível carregar as mensagens.",
    );
  }

  return {
    conversa: mapearConversa(convRes.data),
    mensagens: (msgsRes.data ?? []).map(mapearMensagem),
  };
}

export async function enviarMensagemTutor(
  conversaId: string,
  params: { conteudo?: string; latitude?: number; longitude?: number },
): Promise<ChatMensagem> {
  garantirConfigurado();

  const temCoords =
    typeof params.latitude === "number" &&
    typeof params.longitude === "number";

  let payload: {
    conversa_id: string;
    remetente: "tutor";
    tipo: "texto" | "localizacao";
    conteudo: string | null;
    latitude?: number;
    longitude?: number;
  };

  if (temCoords) {
    if (!validarCoordenadasChat(params.latitude!, params.longitude!)) {
      throw new ErroChat("Coordenadas inválidas.", "PT400");
    }
    const textoOpcional = params.conteudo
      ? validarTextoMensagem(params.conteudo)
      : null;
    payload = {
      conversa_id: conversaId,
      remetente: "tutor",
      tipo: "localizacao",
      conteudo: textoOpcional,
      latitude: params.latitude!,
      longitude: params.longitude!,
    };
  } else {
    const texto = validarTextoMensagem(params.conteudo ?? "");
    if (!texto) {
      throw new ErroChat("Digite uma mensagem antes de enviar.", "PT400");
    }
    payload = {
      conversa_id: conversaId,
      remetente: "tutor",
      tipo: "texto",
      conteudo: texto,
    };
  }

  const { data, error } = await supabase
    .from("chat_mensagens")
    .insert(payload)
    .select(
      "id, conversa_id, remetente, tipo, conteudo, latitude, longitude, lida_em, criado_em",
    )
    .single();

  if (error || !data) {
    throw erroDePostgrest(
      error,
      "Não foi possível enviar a mensagem. Verifique se a conversa ainda está ativa.",
    );
  }

  enviarPingConversa(conversaId);
  return mapearMensagem(data);
}

export async function marcarConversaComoLidaTutor(
  conversaId: string,
): Promise<void> {
  if (!supabaseConfigurado) return;
  const { error } = await supabase.rpc("marcar_conversa_lida_tutor", {
    p_conversa_id: conversaId,
  });
  if (error) {
    console.warn("[chat] erro ao marcar como lida:", error.message);
  }
}

export async function alterarStatusConversaTutor(
  conversaId: string,
  status: StatusConversaChat,
): Promise<void> {
  garantirConfigurado();
  const { error } = await supabase
    .from("chat_conversas")
    .update({ status })
    .eq("id", conversaId);

  if (error) {
    throw erroDePostgrest(
      error,
      "Não foi possível atualizar o status da conversa.",
    );
  }

  enviarPingConversa(conversaId);
}

/* -------------------------------------------------------------------------- */
/* Funções do Encontrador (público via código da medalha + token secreto)     */
/* -------------------------------------------------------------------------- */

export async function iniciarConversaPublica(params: {
  codigo: string;
  encontradorNome?: string;
  mensagemInicial?: string;
  latitude?: number;
  longitude?: number;
}): Promise<{
  conversaId: string;
  tokenAcesso: string;
  info: ChatConversaPublicaInfo;
}> {
  garantirConfigurado();

  const codigoLimpo =
    normalizarCodigo(params.codigo) || params.codigo.trim().toUpperCase();
  const texto = params.mensagemInicial
    ? validarTextoMensagem(params.mensagemInicial)
    : null;
  const nome = params.encontradorNome?.trim() || null;

  const { data, error } = await supabase.rpc("iniciar_conversa_publica", {
    p_codigo: codigoLimpo,
    p_encontrador_nome: nome,
    p_mensagem_inicial: texto,
    p_latitude: params.latitude ?? null,
    p_longitude: params.longitude ?? null,
  });

  if (error || !data) {
    throw erroDePostgrest(
      error,
      "Não foi possível iniciar o chat com o tutor agora.",
    );
  }

  const res = data as Record<string, any>;
  const conversaId = String(res.conversa_id);
  const tokenAcesso = String(res.token_acesso);

  enviarPingConversa(conversaId);

  return {
    conversaId,
    tokenAcesso,
    info: {
      id: conversaId,
      status: res.status === "encerrada" ? "encerrada" : "ativa",
      encontrador_nome:
        typeof res.encontrador_nome === "string" ? res.encontrador_nome : null,
      pet_nome: String(res.pet_nome ?? "Pet"),
      pet_especie: typeof res.pet_especie === "string" ? res.pet_especie : null,
      pet_foto_url:
        typeof res.pet_foto_url === "string" ? res.pet_foto_url : null,
      tutor_primeiro_nome: String(res.tutor_primeiro_nome ?? "Tutor"),
      ultima_mensagem_em: new Date().toISOString(),
    },
  };
}

export async function obterConversaPublica(
  conversaId: string,
  token: string,
): Promise<ChatConversaPublica> {
  garantirConfigurado();

  const { data, error } = await supabase.rpc("obter_conversa_publica", {
    p_conversa_id: conversaId,
    p_token: token,
  });

  if (error || !data) {
    throw erroDePostgrest(error, "Não foi possível carregar a conversa.");
  }

  const res = data as Record<string, any>;
  const conv = (res.conversa ?? {}) as Record<string, any>;
  const msgs = Array.isArray(res.mensagens) ? res.mensagens : [];

  return {
    conversa: {
      id: String(conv.id),
      status: conv.status === "encerrada" ? "encerrada" : "ativa",
      encontrador_nome:
        typeof conv.encontrador_nome === "string"
          ? conv.encontrador_nome
          : null,
      pet_nome: String(conv.pet_nome ?? "Pet"),
      pet_especie:
        typeof conv.pet_especie === "string" ? conv.pet_especie : null,
      pet_foto_url:
        typeof conv.pet_foto_url === "string" ? conv.pet_foto_url : null,
      tutor_primeiro_nome: String(conv.tutor_primeiro_nome ?? "Tutor"),
      ultima_mensagem_em: String(
        conv.ultima_mensagem_em ?? new Date().toISOString(),
      ),
    },
    mensagens: msgs.map(mapearMensagem),
  };
}

export async function enviarMensagemPublica(params: {
  conversaId: string;
  token: string;
  conteudo?: string;
  latitude?: number;
  longitude?: number;
}): Promise<ChatMensagem> {
  garantirConfigurado();

  const temCoords =
    typeof params.latitude === "number" &&
    typeof params.longitude === "number";

  if (temCoords && !validarCoordenadasChat(params.latitude!, params.longitude!)) {
    throw new ErroChat("Coordenadas inválidas.", "PT400");
  }

  const texto = params.conteudo
    ? validarTextoMensagem(params.conteudo)
    : null;

  if (!temCoords && !texto) {
    throw new ErroChat("Digite uma mensagem antes de enviar.", "PT400");
  }

  const { data, error } = await supabase.rpc("enviar_mensagem_publica", {
    p_conversa_id: params.conversaId,
    p_token: params.token,
    p_conteudo: texto,
    p_latitude: params.latitude ?? null,
    p_longitude: params.longitude ?? null,
  });

  if (error || !data) {
    throw erroDePostgrest(
      error,
      "Não foi possível enviar sua mensagem agora.",
    );
  }

  enviarPingConversa(params.conversaId);
  return mapearMensagem(data);
}

/* -------------------------------------------------------------------------- */
/* Localização GPS para envio direto no chat                                  */
/* -------------------------------------------------------------------------- */

export async function capturarLocalizacaoParaChat(): Promise<{
  latitude: number;
  longitude: number;
}> {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && !window.isSecureContext) {
      throw new ErroChat(
        "O navegador bloqueia a localização fora de HTTPS (em localhost funciona normalmente).",
      );
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      throw new ErroChat(
        "Seu navegador não suporta compartilhamento de localização.",
      );
    }

    return new Promise((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            reject(
              new ErroChat(
                "Permissão de localização negada. Libere no navegador para enviar sua posição no chat.",
              ),
            );
            return;
          }
          reject(
            new ErroChat(
              "Não foi possível obter sua localização agora. Tente novamente.",
            ),
          );
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
      );
    });
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    throw new ErroChat(
      "Permissão de localização negada. Libere nos ajustes do aparelho para enviar sua posição.",
    );
  }

  const pos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  return {
    latitude: pos.coords.latitude,
    longitude: pos.coords.longitude,
  };
}

/* -------------------------------------------------------------------------- */
/* Supabase Realtime (multiplexado para evitar canais duplicados no Stack)    */
/* -------------------------------------------------------------------------- */

let sequenciaCanal = 0;

const canaisPing = new Map<
  string,
  { ouvintes: Set<() => void>; canal: ReturnType<typeof supabase.channel> }
>();

const canaisMensagens = new Map<
  string,
  {
    ouvintes: Set<(msg: ChatMensagem) => void>;
    canal: ReturnType<typeof supabase.channel>;
  }
>();

const canaisInbox = new Map<
  string,
  { ouvintes: Set<() => void>; canal: ReturnType<typeof supabase.channel> }
>();

export function enviarPingConversa(conversaId: string): void {
  if (!supabaseConfigurado) return;
  try {
    const ativo = canaisPing.get(conversaId)?.canal;
    if (ativo && ativo.state === "joined") {
      ativo
        .send({
          type: "broadcast",
          event: "nova_mensagem",
          payload: { ts: Date.now() },
        })
        .catch(() => {});
      return;
    }

    const canal = supabase.channel(`chat-ping:${conversaId}`);
    if (typeof (canal as any).httpSend === "function") {
      (canal as any)
        .httpSend("nova_mensagem", { ts: Date.now() })
        .catch(() => {})
        .finally(() => {
          if (!canaisPing.has(conversaId)) {
            supabase.removeChannel(canal).catch(() => {});
          }
        });
    } else if (!canaisPing.has(conversaId)) {
      supabase.removeChannel(canal).catch(() => {});
    }
  } catch {
    // Polling de segurança na sala garante entrega mesmo se broadcast falhar
  }
}

export function assinarPingConversa(
  conversaId: string,
  onPing: () => void,
): () => void {
  if (!supabaseConfigurado) return () => {};

  let entry = canaisPing.get(conversaId);
  if (!entry) {
    const ouvintes = new Set<() => void>();
    const canal = supabase
      .channel(`chat-ping:${conversaId}`)
      .on("broadcast", { event: "nova_mensagem" }, () => {
        for (const fn of ouvintes) {
          try {
            fn();
          } catch {
            // Isola falha de um ouvinte dos demais
          }
        }
      })
      .subscribe();
    entry = { ouvintes, canal };
    canaisPing.set(conversaId, entry);
  }

  entry.ouvintes.add(onPing);
  const currentEntry = entry;

  return () => {
    currentEntry.ouvintes.delete(onPing);
    if (currentEntry.ouvintes.size === 0) {
      canaisPing.delete(conversaId);
      supabase.removeChannel(currentEntry.canal).catch(() => {});
    }
  };
}

export function assinarMensagensTutor(
  conversaId: string,
  onNovaMensagem: (msg: ChatMensagem) => void,
  onPing: () => void,
): () => void {
  if (!supabaseConfigurado) return () => {};

  let entry = canaisMensagens.get(conversaId);
  if (!entry) {
    const ouvintes = new Set<(msg: ChatMensagem) => void>();
    const canal = supabase
      .channel(`chat-db:${conversaId}:${++sequenciaCanal}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_mensagens",
          filter: `conversa_id=eq.${conversaId}`,
        },
        (payload) => {
          if (!payload.new) return;
          const msg = mapearMensagem(payload.new);
          for (const fn of ouvintes) {
            try {
              fn(msg);
            } catch {
              // Isola falha de um ouvinte dos demais
            }
          }
        },
      )
      .subscribe();
    entry = { ouvintes, canal };
    canaisMensagens.set(conversaId, entry);
  }

  entry.ouvintes.add(onNovaMensagem);
  const currentEntry = entry;
  const limparPing = assinarPingConversa(conversaId, onPing);

  return () => {
    limparPing();
    currentEntry.ouvintes.delete(onNovaMensagem);
    if (currentEntry.ouvintes.size === 0) {
      canaisMensagens.delete(conversaId);
      supabase.removeChannel(currentEntry.canal).catch(() => {});
    }
  };
}

export function assinarConversasTutor(
  userId: string,
  onChange: () => void,
): () => void {
  if (!supabaseConfigurado || !userId) return () => {};

  let entry = canaisInbox.get(userId);
  if (!entry) {
    const ouvintes = new Set<() => void>();
    const canal = supabase
      .channel(`chat-inbox:${userId}:${++sequenciaCanal}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "chat_conversas",
          filter: `tutor_id=eq.${userId}`,
        },
        () => {
          for (const fn of ouvintes) {
            try {
              fn();
            } catch {
              // Isola falha de um ouvinte dos demais
            }
          }
        },
      )
      .subscribe();
    entry = { ouvintes, canal };
    canaisInbox.set(userId, entry);
  }

  entry.ouvintes.add(onChange);
  const currentEntry = entry;

  return () => {
    currentEntry.ouvintes.delete(onChange);
    if (currentEntry.ouvintes.size === 0) {
      canaisInbox.delete(userId);
      supabase.removeChannel(currentEntry.canal).catch(() => {});
    }
  };
}
