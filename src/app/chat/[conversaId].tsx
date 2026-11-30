import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner } from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import ChatSala from "@/features/chat/components/ChatSala";
import { mesclarMensagens } from "@/features/chat/domain/chatUtils";
import {
  alterarStatusConversaTutor,
  assinarMensagensTutor,
  capturarLocalizacaoParaChat,
  enviarMensagemTutor,
  marcarConversaComoLidaTutor,
  obterConversaTutor,
} from "@/features/chat/services/chatService";
import type { ChatConversaResumo, ChatMensagem } from "@/features/chat/types";
import { COLORS, DS } from "@/global/themes";

export default function ChatTutorSalaScreen() {
  const { conversaId } = useLocalSearchParams<{ conversaId: string }>();

  const [conversa, setConversa] = useState<ChatConversaResumo | null>(null);
  const [mensagens, setMensagens] = useState<ChatMensagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviandoLocal, setEnviandoLocal] = useState(false);
  const [alterandoStatus, setAlterandoStatus] = useState(false);

  const carregar = useCallback(async () => {
    if (!conversaId) return;
    try {
      const res = await obterConversaTutor(conversaId);
      setConversa(res.conversa);
      setMensagens((atuais) => mesclarMensagens(atuais, res.mensagens));
      setErro(null);
      if (
        res.conversa.nao_lidas_tutor > 0 ||
        res.mensagens.some((m) => m.remetente === "encontrador" && !m.lida_em)
      ) {
        marcarConversaComoLidaTutor(conversaId);
      }
    } catch (e: any) {
      setErro(e?.message || "Não foi possível carregar esta conversa.");
    } finally {
      setCarregando(false);
    }
  }, [conversaId]);

  useFocusEffect(
    useCallback(() => {
      carregar();
      const intervalo = setInterval(() => {
        carregar();
      }, 5000);
      return () => clearInterval(intervalo);
    }, [carregar]),
  );

  useEffect(() => {
    if (!conversaId) return;
    return assinarMensagensTutor(
      conversaId,
      (novaMsg) => {
        setMensagens((atuais) => mesclarMensagens(atuais, [novaMsg]));
        if (novaMsg.remetente === "encontrador") {
          marcarConversaComoLidaTutor(conversaId);
        }
      },
      () => {
        carregar();
      },
    );
  }, [conversaId, carregar]);

  async function lidarEnviarTexto(conteudo: string): Promise<boolean> {
    if (!conversaId) return false;
    setEnviando(true);
    setErro(null);
    try {
      const nova = await enviarMensagemTutor(conversaId, { conteudo });
      setMensagens((atuais) => mesclarMensagens(atuais, [nova]));
      return true;
    } catch (e: any) {
      setErro(e?.message || "Não foi possível enviar sua mensagem.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function lidarEnviarLocalizacao(): Promise<boolean> {
    if (!conversaId) return false;
    setEnviandoLocal(true);
    setErro(null);
    try {
      const coords = await capturarLocalizacaoParaChat();
      const nova = await enviarMensagemTutor(conversaId, coords);
      setMensagens((atuais) => mesclarMensagens(atuais, [nova]));
      return true;
    } catch (e: any) {
      setErro(e?.message || "Não foi possível compartilhar sua localização.");
      return false;
    } finally {
      setEnviandoLocal(false);
    }
  }

  async function lidarAlternarStatus() {
    if (!conversa || !conversaId) return;
    const novoStatus = conversa.status === "ativa" ? "encerrada" : "ativa";
    setAlterandoStatus(true);
    setErro(null);
    try {
      await alterarStatusConversaTutor(conversaId, novoStatus);
      setConversa((atual) =>
        atual ? { ...atual, status: novoStatus } : atual,
      );
    } catch (e: any) {
      setErro(e?.message || "Não foi possível atualizar o status da conversa.");
    } finally {
      setAlterandoStatus(false);
    }
  }

  function voltar() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/chat");
    }
  }

  if (carregando) {
    return (
      <SafeAreaView style={s.tela}>
        <HeaderVoltar titulo="Conversa" fallback="/chat" />
        <View style={s.centro}>
          <ActivityIndicator size="large" color={COLORS.blue} />
        </View>
      </SafeAreaView>
    );
  }

  if (!conversa) {
    return (
      <SafeAreaView style={s.tela}>
        <HeaderVoltar titulo="Conversa" fallback="/chat" />
        <View style={s.erroFallback}>
          <ErrorBanner message={erro || "Conversa não encontrada."} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.tela}>
      <ChatSala
        papel="tutor"
        petNome={conversa.pet?.nome || "Pet"}
        petEspecie={conversa.pet?.especie}
        petFotoUrl={conversa.pet?.foto_url}
        contraparteTitulo={
          conversa.encontrador_nome || "Pessoa que encontrou o pet"
        }
        status={conversa.status}
        mensagens={mensagens}
        enviando={enviando}
        enviandoLocalizacao={enviandoLocal}
        alterandoStatus={alterandoStatus}
        erro={erro}
        onVoltar={voltar}
        onEnviarTexto={lidarEnviarTexto}
        onEnviarLocalizacao={lidarEnviarLocalizacao}
        onAlternarStatus={lidarAlternarStatus}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: DS.colors.bg,
  },
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  erroFallback: {
    padding: 20,
  },
});
