import { Ionicons } from "@expo/vector-icons";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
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

import {
  ErrorBanner,
  Field,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ds";
import RodapeNav from "@/components/RodapeNav";
import FalhaAoCarregar from "@/features/medalhas/components/FalhaAoCarregar";
import LeitorDeQr from "@/features/medalhas/components/LeitorDeQr";
import SeletorDePet from "@/features/medalhas/components/SeletorDePet";
import { useVincularMedalha } from "@/features/medalhas/hooks/useVincularMedalha";
import { COLORS, DS } from "@/global/themes";

const C = DS.colors;

/** Tela do tutor: lê o QR Code da medalha e vincula ao pet. */
export default function ScannerMedalha() {
  const { petId } = useLocalSearchParams<{ petId?: string }>();
  const {
    lista,
    pets,
    petSelecionado,
    etapa,
    recarregarPets,
    escolherPet,
    receberLeitura,
    receberCodigoDigitado,
    lerDeNovo,
    vincular,
  } = useVincularMedalha(petId);

  return (
    <SafeAreaView style={s.tela} edges={["top"]}>
      <Stack.Screen options={{ title: "Vincular medalha" }} />
      <View style={s.cabecalho}>
        <Text style={s.titulo} accessibilityRole="header">
          Vincular medalha
        </Text>
        <Text style={s.subtitulo}>Escaneie a medalha para ligá-la ao seu pet</Text>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.conteudo}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {lista.situacao === "carregando" ? (
            <View style={s.centro}>
              <ActivityIndicator
                size="large"
                color={COLORS.yellow}
                accessibilityLabel="Carregando seus pets"
              />
            </View>
          ) : lista.situacao === "falhou" ? (
            <View style={s.bloco}>
              <FalhaAoCarregar mensagem={lista.mensagem} onTentarDeNovo={recarregarPets} />
            </View>
          ) : pets.length === 0 ? (
            <SemPets />
          ) : etapa.etapa === "vinculada" ? (
            <View style={[s.bloco, s.centroBloco]}>
              <View style={s.iconeSucesso}>
                <Ionicons name="checkmark" size={36} color={COLORS.white} />
              </View>
              <Text
                style={s.sucessoTitulo}
                accessibilityLiveRegion="polite"
                aria-live="polite"
              >
                Medalha vinculada!
              </Text>
              <Text style={s.texto}>
                A medalha <Text style={s.codigo}>{etapa.codigo}</Text> agora identifica{" "}
                {etapa.petNome}. Quem escanear vai ver a página dele com o seu contato.
              </Text>
              <View style={s.acoes}>
                <PrimaryButton
                  label={`Ver ${etapa.petNome}`}
                  iconRight="arrow-forward"
                  onPress={() =>
                    router.replace({ pathname: "/pet/[id]", params: { id: etapa.petId } })
                  }
                />
                <SecondaryButton label="Escanear outra medalha" onPress={lerDeNovo} />
              </View>
            </View>
          ) : (
            <>
              <View style={s.bloco}>
                <Text style={s.blocoTitulo}>Qual pet vai usar a medalha?</Text>
                <SeletorDePet
                  pets={pets}
                  selecionadoId={petSelecionado?.id ?? null}
                  desabilitado={etapa.etapa === "vinculando"}
                  onEscolher={escolherPet}
                />
              </View>

              {etapa.etapa === "lendo" ? (
                <>
                  <LeitorDeQr ativo aviso={etapa.aviso} onLer={receberLeitura} />
                  <Text style={s.dica}>
                    Aponte a câmera para o QR Code no verso da medalha.
                  </Text>
                  <CodigoDigitado onEnviar={receberCodigoDigitado} />
                </>
              ) : (
                <View style={s.bloco}>
                  <View style={s.linhaCodigo}>
                    <Ionicons name="qr-code" size={22} color={COLORS.blue} />
                    <View style={{ flex: 1 }}>
                      <Text style={s.rotulo}>Medalha lida</Text>
                      <Text style={s.codigo}>{etapa.codigo}</Text>
                    </View>
                  </View>
                  <Text style={[s.texto, s.textoEsquerda]}>
                    Vincular esta medalha a{" "}
                    <Text style={s.destaque}>{petSelecionado?.nome}</Text>? Se o pet já
                    tiver outra medalha, a antiga será desativada.
                  </Text>
                  {etapa.etapa === "confirmando" && etapa.erro ? (
                    <ErrorBanner message={etapa.erro} />
                  ) : null}
                  <View style={s.acoes}>
                    <PrimaryButton
                      label={etapa.etapa === "vinculando" ? "Vinculando..." : "Vincular medalha"}
                      iconRight="link"
                      loading={etapa.etapa === "vinculando"}
                      disabled={!petSelecionado || etapa.etapa === "vinculando"}
                      onPress={vincular}
                    />
                    <SecondaryButton
                      label="Escanear novamente"
                      disabled={etapa.etapa === "vinculando"}
                      onPress={lerDeNovo}
                    />
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <RodapeNav abaAtiva="scanner" />
    </SafeAreaView>
  );
}

function SemPets() {
  return (
    <View style={[s.bloco, s.centroBloco]}>
      <Ionicons name="paw-outline" size={36} color={C.textSubtle} />
      <Text style={s.blocoTitulo}>Cadastre um pet primeiro</Text>
      <Text style={s.texto}>
        A medalha é vinculada a um pet. Depois de cadastrar, volte aqui para escanear.
      </Text>
      <PrimaryButton
        label="Cadastrar pet"
        iconRight="add"
        onPress={() => router.push("/pet/novo")}
      />
    </View>
  );
}

/** Alternativa à câmera: digitar o código. Valida ao sair do campo e ao enviar,
 *  e mantém o texto digitado quando há erro (aula 7). */
function CodigoDigitado({ onEnviar }: { onEnviar: (texto: string) => string | null }) {
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  function enviar() {
    setErro(onEnviar(texto));
  }

  return (
    <View style={s.bloco}>
      <Pressable
        onPress={() => setAberto((v) => !v)}
        style={s.linhaManual}
        accessibilityRole="button"
        accessibilityState={{ expanded: aberto }}
      >
        <Ionicons name="keypad-outline" size={18} color={C.textMuted} />
        <Text style={s.linkManual}>Digitar o código da medalha</Text>
        <Ionicons name={aberto ? "chevron-up" : "chevron-down"} size={18} color={C.textMuted} />
      </Pressable>
      {aberto ? (
        <View style={{ gap: 12, marginTop: 12 }}>
          <Field
            label="Código da medalha"
            icon="pricetag-outline"
            placeholder="Ex.: PS-7K2Q9X"
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={64}
            value={texto}
            onChangeText={(t) => {
              setTexto(t);
              if (erro) setErro(null);
            }}
            onSubmitEditing={enviar}
            returnKeyType="done"
            accessibilityLabel={erro ? `Código da medalha. ${erro}` : "Código da medalha"}
          />
          {erro ? (
            <Text style={s.erroCampo} accessibilityLiveRegion="polite" aria-live="polite">
              {erro}
            </Text>
          ) : null}
          <SecondaryButton label="Continuar" disabled={!texto.trim()} onPress={enviar} />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.bg },
  cabecalho: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  titulo: { fontSize: 20, fontFamily: DS.font.bold, color: C.text },
  subtitulo: { fontSize: 13, fontFamily: DS.font.regular, color: C.textMuted, marginTop: 2 },
  conteudo: { padding: 20, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" },
  centro: { alignItems: "center", justifyContent: "center", paddingVertical: 60 },
  bloco: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  centroBloco: { alignItems: "center" },
  blocoTitulo: { fontSize: 14, fontFamily: DS.font.semibold, color: C.text },
  rotulo: { fontSize: 11, fontFamily: DS.font.semibold, color: C.textMuted },
  texto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
    lineHeight: 19,
  },
  textoEsquerda: { textAlign: "left" },
  dica: { fontSize: 13, fontFamily: DS.font.regular, color: C.textMuted, textAlign: "center" },
  linhaManual: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 },
  linkManual: { flex: 1, fontSize: 14, fontFamily: DS.font.semibold, color: C.text },
  erroCampo: { fontSize: 13, fontFamily: DS.font.regular, color: C.danger },
  linhaCodigo: { flexDirection: "row", alignItems: "center", gap: 12 },
  codigo: { fontSize: 16, fontFamily: DS.font.bold, color: COLORS.blue, letterSpacing: 1 },
  destaque: { fontFamily: DS.font.semibold, color: C.text },
  acoes: { width: "100%", gap: 10 },
  iconeSucesso: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
  },
  sucessoTitulo: { fontSize: 20, fontFamily: DS.font.bold, color: C.text },
});
