import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { PetIconBySpecies } from "@/components/PetIcons";
import { PetSafeLogo } from "@/components/PetSafeLogo";
import { carregarSessaoChatLocal } from "@/features/chat/storage/sessaoEncontrador";
import ContatoDoTutor from "@/features/medalhas/components/ContatoDoTutor";
import FalhaAoCarregar from "@/features/medalhas/components/FalhaAoCarregar";
import FichaMedicaPublicaCard from "@/features/medalhas/components/FichaMedicaPublicaCard";
import { mensagemParaOTutor } from "@/features/medalhas/domain/contato";
import { descreverIdade } from "@/features/medalhas/domain/idade";
import { useAvisoAoTutor } from "@/features/medalhas/hooks/useAvisoAoTutor";
import { usePaginaDaMedalha } from "@/features/medalhas/hooks/usePaginaDaMedalha";
import type { PetPublico } from "@/features/medalhas/types";
import { COLORS, DS } from "@/global/themes";

const C = DS.colors;

function voltarDaPaginaPublica() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace("/");
  }
}

function TopoPaginaPublica() {
  return (
    <View style={s.topo}>
      <Pressable
        onPress={voltarDaPaginaPublica}
        hitSlop={8}
        style={({ pressed }) => [
          s.botaoVoltar,
          pressed && s.botaoVoltarPressionado,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
      >
        <Ionicons name="arrow-back" size={20} color={C.text} />
      </Pressable>
      <PetSafeLogo size="sm" />
      <View style={s.topoEspaco} />
    </View>
  );
}

/**
 * Página PÚBLICA aberta ao escanear a medalha. Não exige login: quem encontrou
 * o pet vê os dados dele, conversa pelo chat, fala com o tutor e envia a localização.
 */
export default function PaginaPublicaDaMedalha() {
  const { codigoDaMedalha } = useLocalSearchParams<{ codigoDaMedalha: string }>();
  const { pagina, recarregar } = usePaginaDaMedalha(codigoDaMedalha);

  if (pagina.situacao === "carregando") {
    return (
      <SafeAreaView style={s.tela}>
        <Stack.Screen options={{ title: "PetSafe" }} />
        <View style={s.topoContainer}>
          <TopoPaginaPublica />
        </View>
        <View style={s.centroFlex}>
          <ActivityIndicator
            size="large"
            color={COLORS.yellow}
            accessibilityLabel="Carregando os dados do pet"
          />
        </View>
      </SafeAreaView>
    );
  }

  if (pagina.situacao === "falhou") {
    return (
      <SafeAreaView style={s.tela}>
        <Stack.Screen options={{ title: "PetSafe" }} />
        <View style={s.topoContainer}>
          <TopoPaginaPublica />
        </View>
        <View style={[s.centroFlex, { padding: 24 }]}>
          <View style={s.colunaEstreita}>
            <FalhaAoCarregar mensagem={pagina.mensagem} onTentarDeNovo={recarregar} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (pagina.situacao === "nao-encontrada") {
    return (
      <SafeAreaView style={s.tela}>
        <Stack.Screen options={{ title: "Medalha não encontrada | PetSafe" }} />
        <View style={s.topoContainer}>
          <TopoPaginaPublica />
        </View>
        <View style={[s.centroFlex, { padding: 24 }]}>
          <View style={[s.colunaEstreita, s.vazio]}>
            <Ionicons name="paw-outline" size={44} color={C.textSubtle} />
            <Text style={s.vazioTitulo} accessibilityRole="header">
              Medalha não encontrada
            </Text>
            <Text style={s.texto}>
              Esta medalha não existe ou foi desativada pelo tutor. Se você encontrou um
              pet, procure um pet shop ou uma clínica veterinária próxima: eles podem
              ajudar a achar a família.
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return <PetEncontrado dados={pagina.dados} />;
}

function PetEncontrado({ dados }: { dados: PetPublico }) {
  const { pet, tutor, contatosDeEmergencia } = dados;
  const [erroFoto, setErroFoto] = useState(false);
  const [temChatSalvo, setTemChatSalvo] = useState(false);
  const aviso = useAvisoAoTutor(dados.codigo);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      carregarSessaoChatLocal(dados.codigo).then((salva) => {
        if (ativo) setTemChatSalvo(Boolean(salva));
      });
      return () => {
        ativo = false;
      };
    }, [dados.codigo]),
  );

  const idade = descreverIdade(pet.dataNascimento, new Date());
  const mensagemPronta = mensagemParaOTutor(pet.nome);
  const temTelefone = Boolean(tutor.telefone) || contatosDeEmergencia.length > 0;
  const { envio, ocupado } = aviso;

  function abrirChat() {
    router.push({
      pathname: "/medalha/[codigoDaMedalha]/chat",
      params: { codigoDaMedalha: dados.codigo },
    });
  }

  return (
    <SafeAreaView style={s.tela}>
      <Stack.Screen options={{ title: `${pet.nome} | PetSafe` }} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={s.conteudo} keyboardShouldPersistTaps="handled">
          <TopoPaginaPublica />
          {/* CARTÃO DO PET */}
          <View style={s.cartao}>
            <View style={s.foto}>
              {pet.fotoUrl && !erroFoto ? (
                <Image
                  source={{ uri: pet.fotoUrl }}
                  style={s.fotoImagem}
                  resizeMode="cover"
                  onError={() => setErroFoto(true)}
                  accessibilityLabel={`Foto de ${pet.nome}`}
                />
              ) : (
                <PetIconBySpecies
                  especie={pet.especie ?? undefined}
                  size={48}
                  fallbackColor={COLORS.blue}
                />
              )}
            </View>
            <Text style={s.cartaoChamada}>Você encontrou</Text>
            <Text style={s.cartaoNome} accessibilityRole="header">
              {pet.nome}
            </Text>
            <Text style={s.cartaoInfo}>
              {[pet.especie, pet.raca, idade].filter(Boolean).join(" • ") ||
                "Pet identificado pela PetSafe"}
            </Text>
            <Text style={s.cartaoTexto}>
              Este pet tem uma família procurando por ele. Obrigado por ajudar!
            </Text>
          </View>

          {/* CONTATO */}
          <View style={s.secao}>
            <Text style={s.secaoTitulo} accessibilityRole="header">
              Fale com o tutor
            </Text>

            <PrimaryButton
              label={
                temChatSalvo
                  ? "Continuar conversa com o tutor"
                  : "Conversar pelo chat no PetSafe"
              }
              iconRight="chatbubbles"
              onPress={abrirChat}
            />
            <Text style={[s.texto, s.esquerda]}>
              Combine a entrega direto por aqui, sem precisar criar conta nem
              expor seu telefone.
            </Text>

            {tutor.telefone ? (
              <ContatoDoTutor
                nome={tutor.primeiroNome || "Tutor"}
                papel="Tutor"
                telefone={tutor.telefone}
                mensagemPronta={mensagemPronta}
              />
            ) : null}
            {contatosDeEmergencia.map((c, i) => (
              <ContatoDoTutor
                key={`${c.telefone}-${i}`}
                nome={c.nome}
                papel="Contato de emergência"
                telefone={c.telefone}
                mensagemPronta={mensagemPronta}
              />
            ))}
            {!temTelefone ? (
              <Text style={[s.texto, s.esquerda]}>
                O tutor não deixou um telefone público. Use o chat acima ou envie
                sua localização abaixo.
              </Text>
            ) : null}
          </View>

          {/* FICHA MÉDICA */}
          <FichaMedicaPublicaCard ficha={dados.fichaMedica} petNome={pet.nome} />

          {/* LOCALIZAÇÃO */}
          <View style={s.secao}>
            <Text style={s.secaoTitulo} accessibilityRole="header">
              Avise onde o pet está
            </Text>

            {aviso.semConexaoSegura ? (
              <View style={s.sucesso}>
                <Ionicons name="lock-open-outline" size={24} color={C.textMuted} />
                <Text style={[s.texto, s.esquerda, { flex: 1 }]}>
                  Este endereço não é seguro (não começa com https), e o navegador não
                  libera a localização nele. Use o chat ou os botões acima para avisar
                  o tutor.
                </Text>
              </View>
            ) : envio.situacao === "enviado" ? (
              <View style={s.sucesso}>
                <Ionicons name="checkmark-circle" size={28} color="#16A34A" />
                <Text
                  style={[s.texto, s.esquerda, { flex: 1 }]}
                  accessibilityLiveRegion="polite"
                  aria-live="polite"
                >
                  Localização enviada! {tutor.primeiroNome || "O tutor"} vai ver no app
                  onde {pet.nome} foi encontrado(a).
                </Text>
              </View>
            ) : (
              <>
                {/* Finalidade e mínimo necessário (LGPD, aula 14). */}
                <Text style={[s.texto, s.esquerda]}>
                  Sua localização só é enviada se você tocar no botão e permitir. Ela e
                  os campos abaixo, todos opcionais, vão apenas para o tutor deste pet.
                </Text>
                <Field
                  label="Seu nome (opcional)"
                  icon="person-outline"
                  value={aviso.campos.nome}
                  onChangeText={aviso.setNome}
                  maxLength={120}
                  editable={!ocupado}
                  accessibilityLabel="Seu nome, opcional"
                />
                <Field
                  label="Seu telefone (opcional)"
                  icon="call-outline"
                  keyboardType="phone-pad"
                  value={aviso.campos.telefone}
                  onChangeText={aviso.setTelefone}
                  maxLength={30}
                  editable={!ocupado}
                  accessibilityLabel="Seu telefone, opcional"
                />
                <Field
                  label="Recado para o tutor (opcional)"
                  icon="chatbubble-outline"
                  placeholder="Ex.: Está comigo na praça, bem e alimentado."
                  value={aviso.campos.mensagem}
                  onChangeText={aviso.setMensagem}
                  maxLength={500}
                  multiline
                  editable={!ocupado}
                  accessibilityLabel="Recado para o tutor, opcional"
                />

                {envio.situacao === "sem-permissao" ? (
                  <ErrorBanner
                    message={
                      envio.podePerguntarDeNovo
                        ? "Sem a sua localização não dá para mostrar ao tutor onde o pet está. Você ainda pode usar o chat ou ligar."
                        : Platform.OS === "web"
                          ? "A localização está bloqueada para este site. Libere nas configurações do navegador, ou use o chat."
                          : "A localização está bloqueada para este app. Libere nos ajustes do aparelho, ou use o chat."
                    }
                  />
                ) : null}
                {envio.situacao === "falhou" ? <ErrorBanner message={envio.mensagem} /> : null}

                {envio.situacao === "falhou" && !envio.podeRepetir ? null : (
                  <PrimaryButton
                    label={
                      envio.situacao === "localizando"
                        ? "Obtendo localização..."
                        : envio.situacao === "enviando"
                          ? "Enviando..."
                          : "Enviar minha localização"
                    }
                    iconRight="location"
                    loading={ocupado}
                    disabled={ocupado}
                    onPress={aviso.enviar}
                  />
                )}
              </>
            )}
          </View>

          {/* SOBRE */}
          {pet.observacoes ? (
            <View style={s.secao}>
              <Text style={s.secaoTitulo} accessibilityRole="header">
                Sobre {pet.nome}
              </Text>
              <Text style={[s.texto, s.esquerda, { color: C.text }]}>{pet.observacoes}</Text>
            </View>
          ) : null}

          <Text style={s.rodape}>PetSafe · medalha inteligente de identificação</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  centro: { alignItems: "center", justifyContent: "center" },
  centroFlex: { flex: 1, alignItems: "center", justifyContent: "center" },
  topoContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    maxWidth: 560,
    width: "100%",
    alignSelf: "center",
  },
  topo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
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
  botaoVoltarPressionado: {
    opacity: 0.75,
    transform: [{ scale: 0.96 }],
  },
  topoEspaco: { width: 38 },
  colunaEstreita: { width: "100%", maxWidth: 420 },
  conteudo: { padding: 20, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" },

  cartao: {
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    borderRadius: DS.radius.lg,
    backgroundColor: COLORS.yellow,
  },
  foto: {
    width: 120,
    height: 120,
    borderRadius: 60,
    overflow: "hidden",
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "rgba(255, 255, 255, 0.9)",
    marginBottom: 12,
  },
  fotoImagem: { width: "100%", height: "100%" },
  cartaoChamada: { fontSize: 13, fontFamily: DS.font.semibold, color: COLORS.blue },
  cartaoNome: { fontSize: 28, fontFamily: DS.font.bold, color: COLORS.blue },
  cartaoInfo: { fontSize: 14, fontFamily: DS.font.regular, color: COLORS.blue, marginTop: 2 },
  cartaoTexto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: COLORS.blue,
    textAlign: "center",
    marginTop: 12,
  },

  secao: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  secaoTitulo: { fontSize: 16, fontFamily: DS.font.semibold, color: C.text },
  texto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  esquerda: { textAlign: "left" },
  sucesso: { flexDirection: "row", alignItems: "center", gap: 10 },

  vazio: { alignItems: "center", gap: 10 },
  vazioTitulo: { fontSize: 18, fontFamily: DS.font.bold, color: C.text },
  rodape: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
    textAlign: "center",
    marginTop: 4,
  },
});
