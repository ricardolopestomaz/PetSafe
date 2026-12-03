import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Lembrete, TIPOS_LEMBRETE, TipoLembrete } from "@/@types/notificacoes";
import {
  ErrorBanner,
  Field,
  FormHeader,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import LinhaAjuste from "@/components/LinhaAjuste";
import { DS } from "@/global/themes";
import { usePets } from "@/hooks/use-pets";
import {
  atualizarLembrete,
  criarLembrete,
  excluirLembrete,
  mascararData,
  mascararHora,
  montarDataHora,
  obterLembrete,
  separarDataHora,
} from "@/services/lembretes";
import {
  obterPermissao,
  sincronizarLembretesLocais,
  solicitarPermissao,
} from "@/services/notificacoesAparelho";

const C = DS.colors;
const TITULO_MAXIMO = 120;
const DESCRICAO_MAXIMA = 1000;

function confirmarExclusao(): Promise<boolean> {
  const mensagem = "Este lembrete será apagado e não poderá ser recuperado.";
  if (Platform.OS === "web") {
    return Promise.resolve(
      Boolean(globalThis.confirm?.(`Excluir lembrete?\n\n${mensagem}`)),
    );
  }
  return new Promise((resolver) =>
    Alert.alert("Excluir lembrete?", mensagem, [
      { text: "Cancelar", style: "cancel", onPress: () => resolver(false) },
      { text: "Excluir", style: "destructive", onPress: () => resolver(true) },
    ]),
  );
}

export default function EditarLembrete() {
  const params = useLocalSearchParams<{ id?: string; petId?: string }>();
  const id = params.id;
  const editando = Boolean(id);

  const { pets, loading: carregandoPets, error: erroPets } = usePets();

  const [original, setOriginal] = useState<Lembrete | null>(null);
  const [carregando, setCarregando] = useState(editando);
  const [naoEncontrado, setNaoEncontrado] = useState(false);

  const [petEscolhido, setPetId] = useState<string | null>(
    params.petId ?? null,
  );
  const [tipo, setTipo] = useState<TipoLembrete>("vacina");
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [data, setData] = useState("");
  const [hora, setHora] = useState("");
  const [concluido, setConcluido] = useState(false);

  const [salvando, setSalvando] = useState(false);
  const [excluindo, setExcluindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Edição: carrega o lembrete (a RLS só devolve se for do tutor logado)
  useEffect(() => {
    if (!id) return;
    let ativo = true;
    obterLembrete(id)
      .then((l) => {
        if (!ativo) return;
        if (!l) {
          setNaoEncontrado(true);
          return;
        }
        const partes = separarDataHora(l.data_hora);
        setOriginal(l);
        setPetId(l.pet_id);
        setTipo(l.tipo);
        setTitulo(l.titulo);
        setDescricao(l.descricao ?? "");
        setData(partes.data);
        setHora(partes.hora);
        setConcluido(l.concluido);
      })
      .catch(
        (e) =>
          ativo &&
          setErro(e?.message || "Não foi possível carregar o lembrete."),
      )
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [id]);

  // Com um único pet, ele já vem selecionado
  const petId = petEscolhido ?? (pets.length === 1 ? pets[0].id : null);

  function voltar() {
    if (router.canGoBack()) router.back();
    else router.replace("/lembretes" as any);
  }

  function limparErro() {
    if (erro) setErro(null);
  }

  async function salvar() {
    setErro(null);

    const tituloLimpo = titulo.trim().replace(/\s+/g, " ");
    const descricaoLimpa = descricao.trim();

    if (!petId || !pets.some((p) => p.id === petId)) {
      setErro("Escolha para qual pet é o lembrete.");
      return;
    }
    if (!tituloLimpo) {
      setErro("Dê um título ao lembrete (ex.: Vacina V10).");
      return;
    }
    if (tituloLimpo.length > TITULO_MAXIMO) {
      setErro(`O título pode ter até ${TITULO_MAXIMO} caracteres.`);
      return;
    }
    if (descricaoLimpa.length > DESCRICAO_MAXIMA) {
      setErro(`A descrição pode ter até ${DESCRICAO_MAXIMA} caracteres.`);
      return;
    }

    const quando = montarDataHora(data, hora);
    if (!quando) {
      setErro("Data ou horário inválido. Use DD/MM/AAAA e HH:MM.");
      return;
    }

    // Novo horário precisa estar no futuro; um lembrete antigo pode ser editado sem mudar a data
    const horarioMudou =
      !original || new Date(original.data_hora).getTime() !== quando.getTime();
    if (horarioMudou && !concluido && quando.getTime() <= Date.now() + 60_000) {
      setErro("Escolha uma data e um horário no futuro.");
      return;
    }

    const payload = {
      pet_id: petId,
      titulo: tituloLimpo,
      descricao: descricaoLimpa || null,
      tipo,
      data_hora: quando.toISOString(),
      concluido,
    };

    try {
      setSalvando(true);
      if (id) await atualizarLembrete(id, payload);
      else await criarLembrete(payload);

      // Primeiro lembrete: momento certo para pedir a permissão do aparelho
      if (!id && (await obterPermissao()) === "pendente") {
        await solicitarPermissao();
      }
      await sincronizarLembretesLocais();
      voltar();
    } catch (e: any) {
      setErro(e?.message || "Não foi possível salvar o lembrete.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluir() {
    if (!id || !(await confirmarExclusao())) return;
    try {
      setExcluindo(true);
      await excluirLembrete(id);
      await sincronizarLembretesLocais();
      voltar();
    } catch (e: any) {
      setErro(e?.message || "Não foi possível excluir o lembrete.");
    } finally {
      setExcluindo(false);
    }
  }

  const ocupado = salvando || excluindo;
  const tituloTela = editando ? "Editar lembrete" : "Novo lembrete";

  if (carregando || carregandoPets) {
    return (
      <SafeAreaView style={s.container}>
        <HeaderVoltar titulo={tituloTela} fallback="/lembretes" />
        <View style={s.centro}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (naoEncontrado) {
    return (
      <SafeAreaView style={s.container}>
        <HeaderVoltar titulo={tituloTela} fallback="/lembretes" />
        <View style={s.centro}>
          <Ionicons name="search-outline" size={36} color={C.textSubtle} />
          <Text style={s.estadoTitulo}>Lembrete não encontrado</Text>
          <Text style={s.estadoTexto}>
            Ele pode ter sido excluído ou não pertence à sua conta.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <HeaderVoltar
        titulo={tituloTela}
        fallback="/lembretes"
        disabled={ocupado}
      />
      <KeyboardAvoidingView
        style={s.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.formulario}>
            <FormHeader
              eyebrow="Saúde"
              title={editando ? "Editar lembrete" : "Novo lembrete"}
              subtitle="Organize os cuidados que você combinou com o veterinário. Avisamos no horário escolhido."
            />

            {erro ? <ErrorBanner message={erro} /> : null}
            {erroPets ? <ErrorBanner message={erroPets} /> : null}

            <Text style={s.label}>Pet</Text>
            {pets.length === 0 ? (
              <Text style={s.ajuda}>
                Cadastre um pet antes de criar lembretes.
              </Text>
            ) : (
              <View style={s.chips}>
                {pets.map((p) => {
                  const ativo = petId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        setPetId(p.id);
                        limparErro();
                      }}
                      disabled={ocupado}
                      style={[s.chip, ativo && s.chipAtivo]}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: ativo }}
                    >
                      <Ionicons
                        name="paw"
                        size={13}
                        color={ativo ? C.primaryText : C.textMuted}
                      />
                      <Text style={[s.chipTexto, ativo && s.chipTextoAtivo]}>
                        {p.nome}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Text style={s.label}>Tipo de cuidado</Text>
            <View style={s.chips}>
              {TIPOS_LEMBRETE.map((t) => {
                const ativo = tipo === t.valor;
                return (
                  <Pressable
                    key={t.valor}
                    onPress={() => setTipo(t.valor)}
                    disabled={ocupado}
                    style={[s.chip, ativo && s.chipAtivo]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: ativo }}
                  >
                    <Ionicons
                      name={t.icone as any}
                      size={13}
                      color={ativo ? C.primaryText : C.textMuted}
                    />
                    <Text style={[s.chipTexto, ativo && s.chipTextoAtivo]}>
                      {t.rotulo}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Field
              label="Título"
              icon="create-outline"
              value={titulo}
              onChangeText={(v) => {
                setTitulo(v);
                limparErro();
              }}
              placeholder="Ex.: Vacina V10, Vermífugo, Retorno"
              maxLength={TITULO_MAXIMO}
              returnKeyType="next"
              editable={!ocupado}
            />

            <Field
              label="Descrição (opcional)"
              icon="document-text-outline"
              value={descricao}
              onChangeText={setDescricao}
              placeholder="Dose, clínica, o que levar..."
              maxLength={DESCRICAO_MAXIMA}
              multiline
              editable={!ocupado}
            />

            <View style={s.linhaDupla}>
              <View style={s.flex}>
                <Field
                  label="Data"
                  icon="calendar-outline"
                  value={data}
                  onChangeText={(v) => {
                    setData(mascararData(v));
                    limparErro();
                  }}
                  placeholder="DD/MM/AAAA"
                  keyboardType="number-pad"
                  maxLength={10}
                  editable={!ocupado}
                />
              </View>
              <View style={s.campoHora}>
                <Field
                  label="Horário"
                  icon="time-outline"
                  value={hora}
                  onChangeText={(v) => {
                    setHora(mascararHora(v));
                    limparErro();
                  }}
                  placeholder="HH:MM"
                  keyboardType="number-pad"
                  maxLength={5}
                  editable={!ocupado}
                />
              </View>
            </View>

            {editando ? (
              <LinhaAjuste
                icone="checkmark-done-outline"
                rotulo="Concluído"
                detalhe="Lembretes concluídos não geram mais avisos."
                valor={concluido}
                onAlterar={setConcluido}
                desabilitado={ocupado}
                ultima
              />
            ) : null}

            <View style={s.botoes}>
              <PrimaryButton
                label={editando ? "Salvar alterações" : "Criar lembrete"}
                onPress={salvar}
                loading={salvando}
                disabled={ocupado || pets.length === 0}
              />
              {editando ? (
                <SecondaryButton
                  label="Excluir lembrete"
                  onPress={excluir}
                  loading={excluindo}
                  disabled={ocupado}
                />
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  estadoTitulo: {
    fontSize: 16,
    fontFamily: DS.font.semibold,
    color: C.text,
    textAlign: "center",
  },
  estadoTexto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: "center",
  },
  scroll: { flexGrow: 1, alignItems: "center", padding: 20 },
  formulario: { width: "100%", maxWidth: 480 },
  label: {
    fontSize: 13,
    fontFamily: DS.font.semibold,
    color: C.text,
    marginBottom: 8,
  },
  ajuda: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    marginBottom: 16,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 16 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipAtivo: { backgroundColor: C.primary, borderColor: C.primary },
  chipTexto: { fontSize: 13, fontFamily: DS.font.semibold, color: C.textMuted },
  chipTextoAtivo: { color: C.primaryText },
  linhaDupla: { flexDirection: "row", gap: 12 },
  campoHora: { width: 130 },
  botoes: { marginTop: 16, gap: 12 },
});
