import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ErrorBanner } from "@/components/ds";
import { PetIconBySpecies } from "@/components/PetIcons";
import {
  formatarHoraMensagem,
  MAX_TAMANHO_MENSAGEM,
  urlMapaLocalizacao,
} from "@/features/chat/domain/chatUtils";
import type {
  ChatMensagem,
  RemetenteChat,
  StatusConversaChat,
} from "@/features/chat/types";
import { COLORS, DS } from "@/global/themes";

const C = DS.colors;

type ChatSalaProps = {
  papel: RemetenteChat;
  petNome: string;
  petEspecie?: string | null;
  petFotoUrl?: string | null;
  contraparteTitulo: string;
  status: StatusConversaChat;
  mensagens: ChatMensagem[];
  enviando?: boolean;
  enviandoLocalizacao?: boolean;
  alterandoStatus?: boolean;
  erro?: string | null;
  onVoltar: () => void;
  onEnviarTexto: (texto: string) => Promise<boolean> | Promise<void>;
  onEnviarLocalizacao: () => Promise<boolean> | Promise<void>;
  onAlternarStatus?: () => void;
};

export default function ChatSala({
  papel,
  petNome,
  petEspecie,
  petFotoUrl,
  contraparteTitulo,
  status,
  mensagens,
  enviando = false,
  enviandoLocalizacao = false,
  alterandoStatus = false,
  erro,
  onVoltar,
  onEnviarTexto,
  onEnviarLocalizacao,
  onAlternarStatus,
}: ChatSalaProps) {
  const [texto, setTexto] = useState("");
  const [inputFocado, setInputFocado] = useState(false);
  const [erroFoto, setErroFoto] = useState(false);
  const listaRef = useRef<FlatList<ChatMensagem>>(null);

  useEffect(() => {
    if (mensagens.length === 0) return;
    const t = setTimeout(() => {
      listaRef.current?.scrollToEnd({ animated: true });
    }, 60);
    return () => clearTimeout(t);
  }, [mensagens.length]);

  async function lidarEnvioTexto() {
    const limpo = texto.trim();
    if (!limpo || enviando || status === "encerrada") return;
    const enviadoComSucesso = await onEnviarTexto(limpo);
    if (enviadoComSucesso !== false) {
      setTexto("");
    }
  }

  function lidarTeclaWeb(e: any) {
    if (Platform.OS !== "web") return;
    const key = e?.nativeEvent?.key;
    const shift = Boolean(e?.nativeEvent?.shiftKey);
    if (key === "Enter" && !shift) {
      e.preventDefault?.();
      lidarEnvioTexto();
    }
  }

  const encerrada = status === "encerrada";
  const ocupado = enviando || enviandoLocalizacao;

  function renderMensagem({ item }: { item: ChatMensagem }) {
    const minha = item.remetente === papel;
    const ehLocal =
      item.tipo === "localizacao" &&
      item.latitude != null &&
      item.longitude != null;

    return (
      <View
        style={[
          s.linhaMensagem,
          minha ? s.linhaMensagemDireita : s.linhaMensagemEsquerda,
        ]}
      >
        <View
          style={[
            s.bolha,
            minha ? s.bolhaMinha : s.bolhaOutra,
          ]}
        >
          {!minha ? (
            <Text style={s.remetenteTag}>
              {item.remetente === "tutor"
                ? contraparteTitulo
                : contraparteTitulo || "Quem encontrou"}
            </Text>
          ) : null}

          {ehLocal ? (
            <View style={s.blocoLocalizacao}>
              <View style={s.localizacaoTopo}>
                <View
                  style={[
                    s.pinoBadge,
                    minha ? s.pinoBadgeMinha : s.pinoBadgeOutra,
                  ]}
                >
                  <Ionicons
                    name="location"
                    size={16}
                    color={COLORS.blue}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      s.localizacaoTitulo,
                      minha ? s.textoBranco : s.textoEscuro,
                    ]}
                  >
                    Localização compartilhada
                  </Text>
                  <Text
                    style={[
                      s.localizacaoCoords,
                      minha ? s.textoBrancoSuave : s.textoMuted,
                    ]}
                  >
                    {Number(item.latitude).toFixed(5)},{" "}
                    {Number(item.longitude).toFixed(5)}
                  </Text>
                </View>
              </View>

              {item.conteudo ? (
                <Text
                  style={[
                    s.mensagemTexto,
                    minha ? s.textoBranco : s.textoEscuro,
                    { marginTop: 6 },
                  ]}
                >
                  {item.conteudo}
                </Text>
              ) : null}

              <Pressable
                onPress={() =>
                  Linking.openURL(
                    urlMapaLocalizacao(item.latitude!, item.longitude!),
                  )
                }
                style={({ pressed }) => [
                  s.botaoMapa,
                  minha ? s.botaoMapaMinha : s.botaoMapaOutra,
                  pressed && s.pressed,
                ]}
                accessibilityRole="link"
                accessibilityLabel="Abrir localização no mapa"
              >
                <Ionicons
                  name="map-outline"
                  size={15}
                  color={minha ? COLORS.blue : COLORS.white}
                />
                <Text
                  style={[
                    s.botaoMapaTexto,
                    minha ? { color: COLORS.blue } : { color: COLORS.white },
                  ]}
                >
                  Abrir no mapa
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text
              style={[
                s.mensagemTexto,
                minha ? s.textoBranco : s.textoEscuro,
              ]}
            >
              {item.conteudo}
            </Text>
          )}

          <View style={s.metaLinha}>
            <Text
              style={[
                s.horaTexto,
                minha ? s.textoBrancoSuave : s.textoSubtle,
              ]}
            >
              {formatarHoraMensagem(item.criado_em)}
            </Text>
            {minha ? (
              <Ionicons
                name={item.lida_em ? "checkmark-done" : "checkmark"}
                size={14}
                color={
                  item.lida_em ? COLORS.yellow : "rgba(255, 255, 255, 0.7)"
                }
              />
            ) : null}
          </View>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* CABEÇALHO DA SALA */}
      <View style={s.header}>
        <Pressable
          onPress={onVoltar}
          hitSlop={8}
          style={({ pressed }) => [s.botaoVoltar, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="arrow-back" size={20} color={C.text} />
        </Pressable>

        <View style={s.avatar}>
          {petFotoUrl && !erroFoto ? (
            <Image
              source={{ uri: petFotoUrl }}
              style={s.avatarImg}
              onError={() => setErroFoto(true)}
            />
          ) : (
            <PetIconBySpecies
              especie={petEspecie ?? undefined}
              size={24}
              fallbackColor={COLORS.blue}
            />
          )}
        </View>

        <View style={s.headerInfo}>
          <View style={s.headerTituloLinha}>
            <Text style={s.headerTitulo} numberOfLines={1}>
              {petNome}
            </Text>
            <View
              style={[
                s.statusBadge,
                encerrada ? s.statusEncerrada : s.statusAtiva,
              ]}
            >
              <Text
                style={[
                  s.statusTexto,
                  encerrada ? s.statusTextoEncerrada : s.statusTextoAtiva,
                ]}
              >
                {encerrada ? "Encerrada" : "Ativa"}
              </Text>
            </View>
          </View>
          <Text style={s.headerSubtitulo} numberOfLines={1}>
            {papel === "tutor"
              ? contraparteTitulo || "Pessoa que encontrou"
              : `Conversando com ${contraparteTitulo || "o tutor"}`}
          </Text>
        </View>

        {papel === "tutor" && onAlternarStatus ? (
          <Pressable
            onPress={onAlternarStatus}
            disabled={alterandoStatus}
            hitSlop={6}
            style={({ pressed }) => [
              s.botaoStatusTutor,
              pressed && s.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              encerrada ? "Reabrir conversa" : "Encerrar conversa"
            }
          >
            {alterandoStatus ? (
              <ActivityIndicator size="small" color={COLORS.blue} />
            ) : (
              <Text style={s.botaoStatusTutorTexto}>
                {encerrada ? "Reabrir" : "Encerrar"}
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      {/* AVISO DE ERRO */}
      {erro ? (
        <View style={s.erroBox}>
          <ErrorBanner message={erro} />
        </View>
      ) : null}

      {/* LISTA DE MENSAGENS */}
      <FlatList
        ref={listaRef}
        data={mensagens}
        keyExtractor={(item) => item.id}
        renderItem={renderMensagem}
        contentContainerStyle={[
          s.listaConteudo,
          mensagens.length === 0 && s.listaVazia,
        ]}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => {
          if (mensagens.length > 0) {
            listaRef.current?.scrollToEnd({ animated: false });
          }
        }}
        ListEmptyComponent={
          <View style={s.vazio}>
            <View style={s.vazioIcone}>
              <Ionicons
                name="chatbubbles-outline"
                size={32}
                color={COLORS.blue}
              />
            </View>
            <Text style={s.vazioTitulo}>Nenhuma mensagem ainda</Text>
            <Text style={s.vazioSub}>
              Envie uma mensagem ou compartilhe a localização para combinar o
              reencontro com segurança.
            </Text>
          </View>
        }
      />

      {/* BARRA DE COMPOSIÇÃO */}
      {encerrada ? (
        <View style={s.barraEncerrada}>
          <Ionicons name="lock-closed-outline" size={16} color={C.textMuted} />
          <Text style={s.barraEncerradaTexto}>
            Conversa encerrada pelo tutor.
          </Text>
          {papel === "tutor" && onAlternarStatus ? (
            <Pressable
              onPress={onAlternarStatus}
              disabled={alterandoStatus}
              style={s.reabrirLink}
            >
              <Text style={s.reabrirLinkTexto}>Reabrir</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={s.composerContainer}>
          <Pressable
            onPress={() => onEnviarLocalizacao()}
            disabled={ocupado}
            style={({ pressed }) => [
              s.botaoLocalizacao,
              ocupado && s.desabilitado,
              pressed && s.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Enviar minha localização atual no chat"
          >
            {enviandoLocalizacao ? (
              <ActivityIndicator size="small" color={COLORS.blue} />
            ) : (
              <Ionicons
                name="location-outline"
                size={22}
                color={COLORS.blue}
              />
            )}
          </Pressable>

          <TextInput
            style={[
              s.input,
              inputFocado && s.inputFocado,
              Platform.OS === "web" && ({ outlineStyle: "none" } as any),
            ]}
            value={texto}
            onChangeText={setTexto}
            onFocus={() => setInputFocado(true)}
            onBlur={() => setInputFocado(false)}
            onKeyPress={lidarTeclaWeb}
            placeholder="Escreva uma mensagem..."
            placeholderTextColor={C.textSubtle}
            textAlignVertical="center"
            multiline
            maxLength={MAX_TAMANHO_MENSAGEM}
            editable={!ocupado}
            accessibilityLabel="Mensagem"
          />

          <Pressable
            onPress={lidarEnvioTexto}
            disabled={ocupado || !texto.trim()}
            style={({ pressed }) => [
              s.botaoEnviar,
              (ocupado || !texto.trim()) && s.botaoEnviarDesabilitado,
              pressed && s.pressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Enviar mensagem"
          >
            {enviando ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <Ionicons name="send" size={18} color={COLORS.white} />
            )}
          </Pressable>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  botaoVoltar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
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
  headerInfo: {
    flex: 1,
    minWidth: 0,
  },
  headerTituloLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerTitulo: {
    fontSize: 16,
    fontFamily: DS.font.bold,
    color: C.text,
    flexShrink: 1,
  },
  headerSubtitulo: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.textMuted,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  statusAtiva: {
    backgroundColor: "#FFF5DB",
  },
  statusEncerrada: {
    backgroundColor: "#F1F5F9",
  },
  statusTexto: {
    fontSize: 10,
    fontFamily: DS.font.bold,
  },
  statusTextoAtiva: {
    color: COLORS.blue,
  },
  statusTextoEncerrada: {
    color: C.textMuted,
  },
  botaoStatusTutor: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  botaoStatusTutorTexto: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
  },
  erroBox: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  listaConteudo: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 10,
    maxWidth: 720,
    width: "100%",
    alignSelf: "center",
  },
  listaVazia: {
    flexGrow: 1,
    justifyContent: "center",
  },
  linhaMensagem: {
    flexDirection: "row",
    width: "100%",
  },
  linhaMensagemDireita: {
    justifyContent: "flex-end",
  },
  linhaMensagemEsquerda: {
    justifyContent: "flex-start",
  },
  bolha: {
    maxWidth: "82%",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bolhaMinha: {
    backgroundColor: COLORS.blue,
    borderBottomRightRadius: 4,
  },
  bolhaOutra: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderBottomLeftRadius: 4,
  },
  remetenteTag: {
    fontSize: 11,
    fontFamily: DS.font.semibold,
    color: COLORS.blue,
    marginBottom: 2,
  },
  mensagemTexto: {
    fontSize: 14,
    fontFamily: DS.font.regular,
    lineHeight: 20,
  },
  textoBranco: { color: COLORS.white },
  textoBrancoSuave: { color: "rgba(255, 255, 255, 0.78)" },
  textoEscuro: { color: C.text },
  textoMuted: { color: C.textMuted },
  textoSubtle: { color: C.textSubtle },
  metaLinha: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    marginTop: 4,
  },
  horaTexto: {
    fontSize: 10,
    fontFamily: DS.font.regular,
  },
  blocoLocalizacao: {
    minWidth: 210,
  },
  localizacaoTopo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pinoBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  pinoBadgeMinha: {
    backgroundColor: COLORS.yellow,
  },
  pinoBadgeOutra: {
    backgroundColor: "#FFF5DB",
  },
  localizacaoTitulo: {
    fontSize: 13,
    fontFamily: DS.font.semibold,
  },
  localizacaoCoords: {
    fontSize: 11,
    fontFamily: DS.font.regular,
  },
  botaoMapa: {
    marginTop: 10,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  botaoMapaMinha: {
    backgroundColor: COLORS.yellow,
  },
  botaoMapaOutra: {
    backgroundColor: COLORS.blue,
  },
  botaoMapaTexto: {
    fontSize: 12,
    fontFamily: DS.font.bold,
  },
  vazio: {
    alignItems: "center",
    paddingHorizontal: 28,
    gap: 8,
  },
  vazioIcone: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#FFF5DB",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  vazioTitulo: {
    fontSize: 16,
    fontFamily: DS.font.bold,
    color: C.text,
  },
  vazioSub: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  barraEncerrada: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: C.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
  },
  barraEncerradaTexto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
  },
  reabrirLink: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reabrirLinkTexto: {
    fontSize: 13,
    fontFamily: DS.font.bold,
    color: COLORS.blue,
  },
  composerContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: C.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.divider,
  },
  botaoLocalizacao: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF5DB",
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: DS.font.regular,
    color: C.text,
  },
  inputFocado: {
    borderColor: COLORS.blue,
  },
  botaoEnviar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.blue,
    alignItems: "center",
    justifyContent: "center",
  },
  botaoEnviarDesabilitado: {
    opacity: 0.45,
  },
  desabilitado: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.97 }],
  },
});
