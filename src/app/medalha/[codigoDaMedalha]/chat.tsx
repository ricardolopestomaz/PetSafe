import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner, Field, PrimaryButton } from "@/components/ds";
import { PetSafeLogo } from "@/components/PetSafeLogo";
import ChatSala from "@/features/chat/components/ChatSala";
import { mesclarMensagens } from "@/features/chat/domain/chatUtils";
import {
  assinarPingConversa,
  capturarLocalizacaoParaChat,
  enviarMensagemPublica,
  ErroChat,
  iniciarConversaPublica,
  obterConversaPublica,
} from "@/features/chat/services/chatService";
import {
  carregarSessaoChatLocal,
  limparSessaoChatLocal,
  salvarSessaoChatLocal,
} from "@/features/chat/storage/sessaoEncontrador";
import type {
  ChatConversaPublicaInfo,
  ChatMensagem,
  SessaoChatLocal,
} from "@/features/chat/types";
import { normalizarCodigo } from "@/features/medalhas/domain/codigoMedalha";
import { usePaginaDaMedalha } from "@/features/medalhas/hooks/usePaginaDaMedalha";
import { COLORS, DS } from "@/global/themes";

const C = DS.colors;

const MENSAGENS_RAPIDAS = [
  "Encontrei seu pet e ele está seguro comigo!",
  "Vi seu pet por perto agora pouco.",
];

export default function ChatPublicoDaMedalhaScreen() {
  const params = useLocalSearchParams<{
    codigoDaMedalha: string;
    conversa?: string;
    token?: string;
  }>();

  const codigoRaw = params.codigoDaMedalha ?? "";
  const codigo = normalizarCodigo(codigoRaw) || codigoRaw.trim().toUpperCase();

  const { pagina } = usePaginaDaMedalha(codigo);

  const [sessao, setSessao] = useState<SessaoChatLocal | null>(null);
  const [sessaoVerificada, setSessaoVerificada] = useState(false);

  const [info, setInfo] = useState<ChatConversaPublicaInfo | null>(null);
  const [mensagens, setMensagens] = useState<ChatMensagem[]>([]);
  const [carregandoSala, setCarregandoSala] = useState(false);

  // Formulário de abertura de conversa
  const [nomeEncontrador, setNomeEncontrador] = useState("");
  const [mensagemInicial, setMensagemInicial] = useState("");
  const [iniciando, setIniciando] = useState(false);
  const [iniciandoComLocal, setIniciandoComLocal] = useState(false);

  // Ações na sala
  const [enviando, setEnviando] = useState(false);
  const [enviandoLocal, setEnviandoLocal] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Restaura sessão por query params ou armazenamento local
  useEffect(() => {
    let ativo = true;
    async function restaurar() {
      if (params.conversa && params.token) {
        const sParam: SessaoChatLocal = {
          conversaId: params.conversa,
          tokenAcesso: params.token,
          encontradorNome: null,
        };
        await salvarSessaoChatLocal(codigo, sParam);
        if (ativo) {
          setSessao(sParam);
          setSessaoVerificada(true);
        }
        return;
      }

      const salva = await carregarSessaoChatLocal(codigo);
      if (ativo) {
        setSessao(salva);
        setSessaoVerificada(true);
      }
    }
    restaurar();
    return () => {
      ativo = false;
    };
  }, [codigo, params.conversa, params.token]);

  const carregarSala = useCallback(
    async (atual: SessaoChatLocal) => {
      try {
        const res = await obterConversaPublica(
          atual.conversaId,
          atual.tokenAcesso,
        );
        setInfo(res.conversa);
        setMensagens((prev) => mesclarMensagens(prev, res.mensagens));
        setErro(null);
      } catch (e: any) {
        if (e instanceof ErroChat && e.codigo === "PT404") {
          await limparSessaoChatLocal(codigo);
          setSessao(null);
          setInfo(null);
          setMensagens([]);
          setErro("Sua conversa anterior não existe mais. Inicie uma nova abaixo.");
        } else {
          setErro(e?.message || "Não foi possível atualizar a conversa.");
        }
      } finally {
        setCarregandoSala(false);
      }
    },
    [codigo],
  );

  useFocusEffect(
    useCallback(() => {
      if (!sessao) return;
      setCarregandoSala((prev) => prev || !info);
      carregarSala(sessao);

      const intervalo = setInterval(() => {
        carregarSala(sessao);
      }, 4000);
      return () => clearInterval(intervalo);
    }, [sessao, carregarSala, info]),
  );

  useEffect(() => {
    if (!sessao) return;
    return assinarPingConversa(sessao.conversaId, () => {
      carregarSala(sessao);
    });
  }, [sessao, carregarSala]);

  function voltarParaMedalha() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace({
        pathname: "/medalha/[codigoDaMedalha]",
        params: { codigoDaMedalha: codigo },
      });
    }
  }

  async function lidarIniciarConversa(comLocalizacao: boolean) {
    setErro(null);
    if (!comLocalizacao && !mensagemInicial.trim()) {
      setErro("Escreva uma mensagem rápida para o tutor antes de iniciar.");
      return;
    }

    if (comLocalizacao) setIniciandoComLocal(true);
    else setIniciando(true);

    try {
      let coords: { latitude?: number; longitude?: number } = {};
      if (comLocalizacao) {
        coords = await capturarLocalizacaoParaChat();
      }

      const iniciada = await iniciarConversaPublica({
        codigo,
        encontradorNome: nomeEncontrador,
        mensagemInicial,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });

      const novaSessao: SessaoChatLocal = {
        conversaId: iniciada.conversaId,
        tokenAcesso: iniciada.tokenAcesso,
        encontradorNome: iniciada.info.encontrador_nome,
      };
      await salvarSessaoChatLocal(codigo, novaSessao);
      setInfo(iniciada.info);
      setSessao(novaSessao);
      setCarregandoSala(true);
      await carregarSala(novaSessao);
    } catch (e: any) {
      setErro(e?.message || "Não foi possível iniciar o chat agora.");
    } finally {
      setIniciando(false);
      setIniciandoComLocal(false);
    }
  }

  async function lidarEnviarTexto(conteudo: string): Promise<boolean> {
    if (!sessao) return false;
    setEnviando(true);
    setErro(null);
    try {
      const nova = await enviarMensagemPublica({
        conversaId: sessao.conversaId,
        token: sessao.tokenAcesso,
        conteudo,
      });
      setMensagens((prev) => mesclarMensagens(prev, [nova]));
      return true;
    } catch (e: any) {
      setErro(e?.message || "Não foi possível enviar sua mensagem.");
      return false;
    } finally {
      setEnviando(false);
    }
  }

  async function lidarEnviarLocalizacao(): Promise<boolean> {
    if (!sessao) return false;
    setEnviandoLocal(true);
    setErro(null);
    try {
      const coords = await capturarLocalizacaoParaChat();
      const nova = await enviarMensagemPublica({
        conversaId: sessao.conversaId,
        token: sessao.tokenAcesso,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      setMensagens((prev) => mesclarMensagens(prev, [nova]));
      return true;
    } catch (e: any) {
      setErro(e?.message || "Não foi possível compartilhar sua localização.");
      return false;
    } finally {
      setEnviandoLocal(false);
    }
  }

  if (!sessaoVerificada || (sessao && carregandoSala && !info)) {
    return (
      <SafeAreaView style={[s.tela, s.centro]}>
        <Stack.Screen options={{ title: "Chat | PetSafe" }} />
        <ActivityIndicator size="large" color={COLORS.blue} />
      </SafeAreaView>
    );
  }

  if (sessao && info) {
    return (
      <SafeAreaView style={s.tela}>
        <Stack.Screen options={{ title: `Chat sobre ${info.pet_nome} | PetSafe` }} />
        <ChatSala
          papel="encontrador"
          petNome={info.pet_nome}
          petEspecie={info.pet_especie}
          petFotoUrl={info.pet_foto_url}
          contraparteTitulo={info.tutor_primeiro_nome || "Tutor"}
          status={info.status}
          mensagens={mensagens}
          enviando={enviando}
          enviandoLocalizacao={enviandoLocal}
          erro={erro}
          onVoltar={voltarParaMedalha}
          onEnviarTexto={lidarEnviarTexto}
          onEnviarLocalizacao={lidarEnviarLocalizacao}
        />
      </SafeAreaView>
    );
  }

  const dadosPet = pagina.situacao === "pronta" ? pagina.dados : null;
  const petNome = dadosPet?.pet.nome || "este pet";
  const tutorNome = dadosPet?.tutor.primeiroNome || "o tutor";
  const ocupado = iniciando || iniciandoComLocal;

  return (
    <SafeAreaView style={s.tela}>
      <Stack.Screen options={{ title: `Chat com ${tutorNome} | PetSafe` }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.conteudo}
          keyboardShouldPersistTaps="handled"
        >
          <View style={s.topo}>
            <Pressable
              onPress={voltarParaMedalha}
              hitSlop={8}
              style={({ pressed }) => [s.botaoVoltar, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Voltar para os dados do pet"
            >
              <Ionicons name="arrow-back" size={20} color={C.text} />
            </Pressable>
            <PetSafeLogo size="sm" />
            <View style={{ width: 38 }} />
          </View>

          <View style={s.card}>
            <View style={s.iconeDestaque}>
              <Ionicons name="chatbubbles" size={26} color={COLORS.blue} />
            </View>
            <Text style={s.titulo} accessibilityRole="header">
              Conversar com {tutorNome}
            </Text>
            <Text style={s.subtitulo}>
              Inicie um chat direto para combinar a devolução de{" "}
              <Text style={s.destaque}>{petNome}</Text>, sem precisar criar conta.
            </Text>

            <View style={s.chipsWrapper}>
              {MENSAGENS_RAPIDAS.map((sugestao) => (
                <Pressable
                  key={sugestao}
                  onPress={() => setMensagemInicial(sugestao)}
                  disabled={ocupado}
                  style={({ pressed }) => [s.chip, pressed && s.pressed]}
                >
                  <Text style={s.chipTexto}>{sugestao}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.campos}>
              <Field
                label="Seu nome (opcional)"
                icon="person-outline"
                placeholder="Ex.: Maria"
                value={nomeEncontrador}
                onChangeText={setNomeEncontrador}
                maxLength={120}
                editable={!ocupado}
              />

              <Field
                label="Mensagem para o tutor"
                labelRight={
                  <Text style={s.contadorTexto}>
                    {mensagemInicial.length}/1000
                  </Text>
                }
                icon="chatbubble-outline"
                placeholder={`Conte onde ${petNome} está ou como combinar o encontro`}
                value={mensagemInicial}
                onChangeText={setMensagemInicial}
                maxLength={1000}
                multiline
                numberOfLines={4}
                editable={!ocupado}
              />
            </View>

            {erro ? (
              <View style={{ width: "100%", marginTop: 10 }}>
                <ErrorBanner message={erro} />
              </View>
            ) : null}

            <View style={s.acoes}>
              <PrimaryButton
                label={iniciando ? "Iniciando chat..." : "Iniciar chat"}
                iconRight="send"
                loading={iniciando}
                disabled={ocupado}
                onPress={() => lidarIniciarConversa(false)}
              />

              <Pressable
                onPress={() => lidarIniciarConversa(true)}
                disabled={ocupado}
                style={({ pressed }) => [
                  s.botaoSecundario,
                  ocupado && { opacity: 0.5 },
                  pressed && s.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Iniciar chat enviando minha localização"
              >
                {iniciandoComLocal ? (
                  <ActivityIndicator size="small" color={COLORS.blue} />
                ) : (
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color={COLORS.blue}
                  />
                )}
                <Text style={s.botaoSecundarioTexto}>
                  {iniciandoComLocal
                    ? "Obtendo localização..."
                    : "Iniciar com minha localização"}
                </Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: C.bg,
  },
  centro: {
    alignItems: "center",
    justifyContent: "center",
  },
  conteudo: {
    padding: 20,
    maxWidth: 560,
    width: "100%",
    alignSelf: "center",
    gap: 16,
  },
  topo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  botaoVoltar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.xl,
    borderWidth: 1,
    borderColor: C.border,
    padding: 22,
    alignItems: "center",
  },
  iconeDestaque: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFF5DB",
    borderWidth: 1.5,
    borderColor: COLORS.yellow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  titulo: {
    fontSize: 20,
    fontFamily: DS.font.bold,
    color: C.text,
    textAlign: "center",
  },
  subtitulo: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 19,
    marginTop: 6,
  },
  destaque: {
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
  },
  chipsWrapper: {
    width: "100%",
    gap: 8,
    marginTop: 16,
  },
  chip: {
    backgroundColor: "#F5F5FA",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  chipTexto: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
  },
  campos: {
    width: "100%",
    marginTop: 16,
  },
  contadorTexto: {
    fontSize: 11,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
  },
  acoes: {
    width: "100%",
    gap: 10,
    marginTop: 4,
  },
  botaoSecundario: {
    height: 48,
    borderRadius: DS.radius.md,
    borderWidth: 1.5,
    borderColor: COLORS.blue,
    backgroundColor: "#FFFDF7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  botaoSecundarioTexto: {
    fontSize: 13,
    fontFamily: DS.font.bold,
    color: COLORS.blue,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
