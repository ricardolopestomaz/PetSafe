import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { PermissaoNotificacao } from "@/@types/notificacoes";
import {
  ModoEntrega,
  modoEntregaAparelho,
  obterPermissao,
  registrarPushRemoto,
  solicitarPermissao,
} from "@/services/notificacoesAparelho";

/** Situação das notificações neste aparelho; atualiza ao voltar dos Ajustes. */
export function usePermissaoNotificacoes() {
  const [permissao, setPermissao] = useState<PermissaoNotificacao | null>(null);
  const [modo, setModo] = useState<ModoEntrega>("nenhum");
  const [solicitando, setSolicitando] = useState(false);

  const atualizar = useCallback(async () => {
    const atual = await obterPermissao();
    // Permissão dada pelos Ajustes do sistema: registra o push agora
    if (atual === "concedida") await registrarPushRemoto();
    setPermissao(atual);
    setModo(await modoEntregaAparelho());
  }, []);

  useFocusEffect(
    useCallback(() => {
      atualizar();
    }, [atualizar]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (estado) => {
      if (estado === "active") atualizar();
    });
    return () => sub.remove();
  }, [atualizar]);

  const solicitar = useCallback(async () => {
    setSolicitando(true);
    try {
      setPermissao(await solicitarPermissao());
      setModo(await modoEntregaAparelho());
    } finally {
      setSolicitando(false);
    }
  }, []);

  return { permissao, modo, solicitando, solicitar, atualizar };
}
