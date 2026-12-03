import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";

import { recuperacaoSenhaEmAndamento } from "@/lib/recuperacaoSenha";
import {
  cancelarLembretesLocais,
  configurarApresentacao,
  NOTIFICACOES_SUPORTADAS,
  obterPermissao,
  registrarPushRemoto,
  sincronizarLembretesLocais,
} from "@/services/notificacoesAparelho";

// Só abre rotas internas do app vindas da notificação
function rotaSegura(url: unknown): string | null {
  if (typeof url !== "string") return null;
  if (!/^\/(lembretes|pet|notificacoes)(\/|\?|$)/.test(url)) return null;
  return url;
}

/**
 * Liga as notificações do aparelho à sessão:
 * - ao entrar: registra o push (se já houver permissão) e sincroniza a reserva local;
 * - ao sair/expirar: cancela o que foi agendado localmente;
 * - ao tocar numa notificação: abre o lembrete/pet correspondente.
 * A permissão NÃO é pedida aqui; o tutor ativa nas telas de lembretes/notificações.
 */
export function useNotificacoesSistema(
  usuarioId: string | null,
  navegacaoPronta: boolean,
) {
  const router = useRouter();
  const respostasTratadas = useRef(new Set<string>());

  useEffect(() => {
    configurarApresentacao();
  }, []);

  useEffect(() => {
    if (!NOTIFICACOES_SUPORTADAS) return;
    if (!usuarioId) {
      cancelarLembretesLocais();
      return;
    }
    if (recuperacaoSenhaEmAndamento()) return;

    let ativo = true;
    (async () => {
      if ((await obterPermissao()) !== "concedida") return;
      await registrarPushRemoto();
      if (ativo) await sincronizarLembretesLocais();
    })();
    return () => {
      ativo = false;
    };
  }, [usuarioId]);

  // Toque na notificação -> abre a tela certa (só Android/iOS; na web essas
  // APIs nativas não existem e o aviso fica na caixa de avisos do app)
  useEffect(() => {
    if (!NOTIFICACOES_SUPORTADAS || !usuarioId || !navegacaoPronta) return;

    let ativo = true;
    function abrir(resposta: Notifications.NotificationResponse | null) {
      if (!ativo || !resposta) return;
      if (
        resposta.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER
      ) {
        return;
      }
      const id = resposta.notification.request.identifier;
      if (respostasTratadas.current.has(id)) return;
      respostasTratadas.current.add(id);

      const rota = rotaSegura(resposta.notification.request.content.data?.url);
      if (rota) router.push(rota as any);
    }

    // App aberto pelo toque (estava fechado)
    Notifications.getLastNotificationResponseAsync()
      .then(abrir)
      .catch(() => {});
    // Toques com o app aberto ou em segundo plano
    const assinatura =
      Notifications.addNotificationResponseReceivedListener(abrir);

    return () => {
      ativo = false;
      assinatura.remove();
    };
  }, [usuarioId, navegacaoPronta, router]);
}
