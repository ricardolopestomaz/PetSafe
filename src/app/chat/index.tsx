import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ErrorBanner } from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import { PetIconBySpecies } from "@/components/PetIcons";
import RodapeNav from "@/components/RodapeNav";
import { formatarTempoLista } from "@/features/chat/domain/chatUtils";
import {
  assinarConversasTutor,
  listarConversasTutor,
} from "@/features/chat/services/chatService";
import type { ChatConversaResumo } from "@/features/chat/types";
import { COLORS, DS } from "@/global/themes";
import { supabase } from "@/lib/supabaseClient";

const C = DS.colors;

export default function ChatInboxScreen() {
  const [conversas, setConversas] = useState<ChatConversaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const lista = await listarConversasTutor();
      setConversas(lista);
    } catch (e: any) {
      setErro(e?.message || "Não foi possível carregar suas conversas.");
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  useEffect(() => {
    if (!userId) return;
    return assinarConversasTutor(userId, () => {
      carregar();
    });
  }, [userId, carregar]);

  const totalNaoLidas = conversas.reduce(
    (sum, item) => sum + item.nao_lidas_tutor,
    0,
  );

  return (
    <SafeAreaView style={s.tela}>
      <HeaderVoltar titulo="Mensagens" />

      {totalNaoLidas > 0 ? (
        <View style={s.resumoNaoLidas}>
          <Ionicons name="chatbubble-ellipses" size={15} color={COLORS.blue} />
          <Text style={s.resumoNaoLidasTexto}>
            {totalNaoLidas === 1
              ? "1 mensagem não lida"
              : `${totalNaoLidas} mensagens não lidas`}
          </Text>
        </View>
      ) : null}

      {erro ? (
        <View style={s.erroContainer}>
          <ErrorBanner message={erro} />
        </View>
      ) : null}

      {carregando ? (
        <View style={s.centro}>
          <ActivityIndicator size="large" color={COLORS.blue} />
        </View>
      ) : (
        <FlatList
          data={conversas}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            s.lista,
            conversas.length === 0 && s.listaVazia,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={() => {
                setAtualizando(true);
                carregar();
              }}
              tintColor={COLORS.blue}
            />
          }
          renderItem={({ item }) => (
            <ConversaItem
              item={item}
              onPress={() =>
                router.push({
                  pathname: "/chat/[conversaId]",
                  params: { conversaId: item.id },
                })
              }
            />
          )}
          ListEmptyComponent={
            <View style={s.vazio}>
              <View style={s.vazioIcone}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={34}
                  color={COLORS.blue}
                />
              </View>
              <Text style={s.vazioTitulo}>Nenhuma conversa ainda</Text>
              <Text style={s.vazioSub}>
                Quando alguém escanear a medalha do seu pet e enviar uma
                mensagem pelo chat, a conversa aparecerá aqui em tempo real.
              </Text>
            </View>
          }
        />
      )}

      <RodapeNav abaAtiva="chat" />
    </SafeAreaView>
  );
}

function ConversaItem({
  item,
  onPress,
}: {
  item: ChatConversaResumo;
  onPress: () => void;
}) {
  const [erroFoto, setErroFoto] = useState(false);
  const temNaoLidas = item.nao_lidas_tutor > 0;
  const petNome = item.pet?.nome || "Pet";
  const encontrador = item.encontrador_nome || "Quem encontrou o pet";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        s.card,
        temNaoLidas && s.cardNaoLida,
        pressed && s.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Conversa sobre ${petNome} com ${encontrador}`}
    >
      <View style={s.avatar}>
        {item.pet?.foto_url && !erroFoto ? (
          <Image
            source={{ uri: item.pet.foto_url }}
            style={s.avatarImg}
            onError={() => setErroFoto(true)}
          />
        ) : (
          <PetIconBySpecies
            especie={item.pet?.especie ?? undefined}
            size={26}
            fallbackColor={COLORS.blue}
          />
        )}
      </View>

      <View style={s.cardMeio}>
        <View style={s.cardTopo}>
          <Text style={s.petNome} numberOfLines={1}>
            {petNome}
          </Text>
          <Text style={[s.tempo, temNaoLidas && s.tempoNaoLido]}>
            {formatarTempoLista(item.ultima_mensagem_em)}
          </Text>
        </View>

        <View style={s.subLinha}>
          <Text style={s.encontradorNome} numberOfLines={1}>
            {encontrador}
          </Text>
          {item.status === "encerrada" ? (
            <View style={s.encerradaTag}>
              <Text style={s.encerradaTagTexto}>Encerrada</Text>
            </View>
          ) : null}
        </View>

        <View style={s.previewLinha}>
          <Text
            style={[s.previewTexto, temNaoLidas && s.previewNaoLido]}
            numberOfLines={1}
          >
            {item.ultima_mensagem_remetente === "tutor" ? "Você: " : ""}
            {item.ultima_mensagem_texto || "Conversa iniciada"}
          </Text>

          {temNaoLidas ? (
            <View style={s.badge}>
              <Text style={s.badgeTexto}>
                {item.nao_lidas_tutor > 9 ? "9+" : item.nao_lidas_tutor}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: C.bg,
  },
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  resumoNaoLidas: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "center",
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#FFF5DB",
  },
  resumoNaoLidasTexto: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
  },
  erroContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  lista: {
    padding: 16,
    gap: 10,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  listaVazia: {
    flexGrow: 1,
    justifyContent: "center",
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.surface,
    borderRadius: DS.radius.md,
    borderWidth: 1,
    borderColor: C.border,
    padding: 14,
  },
  cardNaoLida: {
    borderColor: COLORS.yellow,
    borderWidth: 1.5,
  },
  cardPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FFF5DB",
    borderWidth: 1.5,
    borderColor: COLORS.yellow,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImg: {
    width: "100%",
    height: "100%",
  },
  cardMeio: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  cardTopo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  petNome: {
    fontSize: 15,
    fontFamily: DS.font.bold,
    color: C.text,
    flex: 1,
  },
  tempo: {
    fontSize: 11,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
  },
  tempoNaoLido: {
    fontFamily: DS.font.bold,
    color: COLORS.blue,
  },
  subLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  encontradorNome: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
    flexShrink: 1,
  },
  encerradaTag: {
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 999,
    backgroundColor: "#F1F5F9",
  },
  encerradaTagTexto: {
    fontSize: 10,
    fontFamily: DS.font.semibold,
    color: C.textMuted,
  },
  previewLinha: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginTop: 2,
  },
  previewTexto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    flex: 1,
  },
  previewNaoLido: {
    fontFamily: DS.font.semibold,
    color: C.text,
  },
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: COLORS.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeTexto: {
    fontSize: 11,
    fontFamily: DS.font.bold,
    color: COLORS.blue,
  },
  vazio: {
    alignItems: "center",
    paddingHorizontal: 28,
    gap: 10,
  },
  vazioIcone: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#FFF5DB",
    alignItems: "center",
    justifyContent: "center",
  },
  vazioTitulo: {
    fontSize: 17,
    fontFamily: DS.font.bold,
    color: C.text,
    textAlign: "center",
  },
  vazioSub: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
});
