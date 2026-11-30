/**
 * Notificações NESTE aparelho (expo-notifications).
 *
 * Quem decide e envia os avisos é o servidor (Supabase: gerar_notificacoes_*
 * + Edge Function enviar-notificacoes), sempre conferindo as preferências do
 * tutor no banco. Este módulo só:
 *   1. pede/consulta a permissão do sistema;
 *   2. registra o token Expo Push do aparelho na conta do tutor;
 *   3. como RESERVA, agenda notificações locais dos lembretes quando o
 *      aparelho não consegue receber push (ex.: Expo Go no Android).
 *      Aparelho com push registrado não agenda nada local -> sem duplicidade.
 *
 * Notificação local não é garantida como a do servidor: ela só existe se o
 * app sincronizou depois da última alteração e some se o app for desinstalado.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import {
  Lembrete,
  PermissaoNotificacao,
  PreferenciasNotificacao,
} from "@/@types/notificacoes";
import { supabase } from "@/lib/supabaseClient";
import { listarLembretes } from "@/services/lembretes";
import { obterPreferenciasNotificacao } from "@/services/preferenciasNotificacao";

export const NOTIFICACOES_SUPORTADAS =
  Platform.OS === "ios" || Platform.OS === "android";

const CHAVE_TOKEN = "petsafe.notificacoes.tokenPush";
const PREFIXO_LOCAL = "lembrete-";
const LIMITE_LOCAIS = 50; // iOS aceita no máximo 64 agendadas por app

export type ModoEntrega = "push" | "local" | "nenhum";

/* ------------------------- Apresentação / canais ------------------------- */

let apresentacaoConfigurada = false;

export function configurarApresentacao() {
  if (!NOTIFICACOES_SUPORTADAS || apresentacaoConfigurada) return;
  apresentacaoConfigurada = true;

  // Mostra o aviso também com o app aberto
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });

  if (Platform.OS === "android") {
    // Os mesmos ids são usados pelo servidor (channelId) e pelas locais
    Notifications.setNotificationChannelAsync("lembretes", {
      name: "Lembretes de saúde",
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: "#FFB101",
    }).catch(() => {});
    Notifications.setNotificationChannelAsync("alertas", {
      name: "Leituras da medalha",
      importance: Notifications.AndroidImportance.MAX,
      lightColor: "#FFB101",
    }).catch(() => {});
  }
}

/* ------------------------------- Permissão ------------------------------- */

function traduzirPermissao(
  status: Notifications.NotificationPermissionsStatus,
): PermissaoNotificacao {
  if (status.granted) return "concedida";
  const ios = status.ios?.status;
  if (
    ios === Notifications.IosAuthorizationStatus.PROVISIONAL ||
    ios === Notifications.IosAuthorizationStatus.EPHEMERAL
  ) {
    return "concedida";
  }
  if (status.status === "denied" && !status.canAskAgain) return "negada";
  return "pendente";
}

export async function obterPermissao(): Promise<PermissaoNotificacao> {
  if (!NOTIFICACOES_SUPORTADAS) return "indisponivel";
  try {
    return traduzirPermissao(await Notifications.getPermissionsAsync());
  } catch {
    return "indisponivel";
  }
}

export async function solicitarPermissao(): Promise<PermissaoNotificacao> {
  if (!NOTIFICACOES_SUPORTADAS) return "indisponivel";
  try {
    configurarApresentacao();
    const status = traduzirPermissao(
      await Notifications.requestPermissionsAsync(),
    );
    if (status === "concedida") {
      await registrarPushRemoto();
      await sincronizarLembretesLocais();
    }
    return status;
  } catch {
    return "indisponivel";
  }
}

/* ------------------------------ Push remoto ------------------------------ */

// Expo Go no Android não recebe push remoto desde o SDK 53
function pushRemotoPossivel() {
  if (!NOTIFICACOES_SUPORTADAS) return false;
  const expoGo =
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  return !(expoGo && Platform.OS === "android");
}

function projectIdEas(): string | undefined {
  return (
    (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
    Constants.easConfig?.projectId
  );
}

async function tokenSalvo() {
  try {
    return await AsyncStorage.getItem(CHAVE_TOKEN);
  } catch {
    return null;
  }
}

/**
 * Registra o token deste aparelho na conta logada. Devolve o token ou null se
 * o aparelho não pode receber push (sem permissão, Expo Go Android, simulador...).
 */
export async function registrarPushRemoto(): Promise<string | null> {
  if (!pushRemotoPossivel()) return null;
  if ((await obterPermissao()) !== "concedida") return null;

  try {
    const projectId = projectIdEas();
    const { data: token } = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );

    const { error } = await supabase.rpc("registrar_dispositivo_push", {
      p_token: token,
      p_plataforma: Platform.OS,
    });
    if (error) throw error;

    await AsyncStorage.setItem(CHAVE_TOKEN, token);
    return token;
  } catch (e: any) {
    console.warn("[notificacoes] push remoto indisponível:", e?.message ?? e);
    await AsyncStorage.removeItem(CHAVE_TOKEN).catch(() => {});
    return null;
  }
}

/** Como os lembretes chegam a ESTE aparelho (para mostrar ao tutor). */
export async function modoEntregaAparelho(): Promise<ModoEntrega> {
  if ((await obterPermissao()) !== "concedida") return "nenhum";
  return (await tokenSalvo()) ? "push" : "local";
}

/** Tira este aparelho da conta (antes do logout) e limpa o que foi agendado. */
export async function desvincularAparelho() {
  const token = await tokenSalvo();
  if (token) {
    const { error } = await supabase
      .from("dispositivos_push")
      .delete()
      .eq("token", token);
    if (error) console.warn("[notificacoes] remover aparelho:", error.message);
  }
  await AsyncStorage.removeItem(CHAVE_TOKEN).catch(() => {});
  await cancelarLembretesLocais();
}

/** Logout que também para os avisos neste aparelho. */
export async function sairDaConta() {
  try {
    await desvincularAparelho();
  } catch (e) {
    console.warn("[notificacoes] desvincular aparelho:", e);
  }
  await supabase.auth.signOut();
}

/* --------------------------- Reserva: locais --------------------------- */

export async function cancelarLembretesLocais() {
  if (!NOTIFICACOES_SUPORTADAS) return;
  try {
    const agendadas = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      agendadas
        .filter((n) => n.identifier.startsWith(PREFIXO_LOCAL))
        .map((n) =>
          Notifications.cancelScheduledNotificationAsync(n.identifier),
        ),
    );
  } catch (e) {
    console.warn("[notificacoes] cancelar locais:", e);
  }
}

/** Quais lembretes devem virar notificação local agora (função pura, testável). */
export function lembretesParaAgendar(
  lembretes: Lembrete[],
  preferencias: PreferenciasNotificacao,
  agora = Date.now(),
) {
  if (!preferencias.canalPush || !preferencias.lembretesSaude) return [];
  const antecedenciaMs = preferencias.antecedenciaMinutos * 60_000;

  return (
    lembretes
      .filter((l) => !l.concluido)
      .map((l) => ({
        lembrete: l,
        avisarEm: new Date(l.data_hora).getTime() - antecedenciaMs,
      }))
      // Só o que ainda vai acontecer; avisos já vencidos ficam com o servidor
      .filter((x) => x.avisarEm > agora + 5_000)
      .sort((a, b) => a.avisarEm - b.avisarEm)
      .slice(0, LIMITE_LOCAIS)
  );
}

let filaSincronizacao: Promise<void> = Promise.resolve();

/**
 * Refaz as notificações locais de reserva. Chamado ao entrar, ao mudar
 * preferências e sempre que um lembrete é criado/editado/concluído/excluído.
 */
export function sincronizarLembretesLocais(dados?: {
  lembretes?: Lembrete[];
  preferencias?: PreferenciasNotificacao;
}): Promise<void> {
  filaSincronizacao = filaSincronizacao
    .then(() => executarSincronizacao(dados))
    .catch((e) =>
      console.warn("[notificacoes] sincronizar locais:", e?.message ?? e),
    );
  return filaSincronizacao;
}

async function executarSincronizacao(dados?: {
  lembretes?: Lembrete[];
  preferencias?: PreferenciasNotificacao;
}) {
  if (!NOTIFICACOES_SUPORTADAS) return;
  await cancelarLembretesLocais();

  if ((await obterPermissao()) !== "concedida") return;
  if (await tokenSalvo()) return; // aparelho recebe push do servidor

  const { data } = await supabase.auth.getSession();
  if (!data.session) return;

  const [lembretes, preferencias] = await Promise.all([
    dados?.lembretes ?? listarLembretes(),
    dados?.preferencias ?? obterPreferenciasNotificacao(),
  ]);

  for (const { lembrete, avisarEm } of lembretesParaAgendar(
    lembretes,
    preferencias,
  )) {
    const pet = lembrete.pet?.nome;
    await Notifications.scheduleNotificationAsync({
      identifier: `${PREFIXO_LOCAL}${lembrete.id}`,
      content: {
        title: pet ? `${lembrete.titulo} · ${pet}` : lembrete.titulo,
        body: lembrete.descricao?.trim() || "Toque para ver o lembrete.",
        sound: "default",
        data: {
          categoria: "lembrete_saude",
          lembreteId: lembrete.id,
          petId: lembrete.pet_id,
          url: `/lembretes/editar?id=${lembrete.id}`,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(avisarEm),
        channelId: "lembretes",
      },
    });
  }
}
