import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import AvisoPermissaoNotificacoes from "@/components/AvisoPermissaoNotificacoes";
import { ErrorBanner, PrimaryButton } from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import LembreteItem from "@/components/LembreteItem";
import { DS } from "@/global/themes";
import { useLembretes } from "@/hooks/use-lembretes";
import { lembreteAtrasado } from "@/services/lembretes";
import { usePermissaoNotificacoes } from "@/hooks/use-permissao-notificacoes";
import { usePets } from "@/hooks/use-pets";
import { styles as home } from "@/styles/homeStyles";

const C = DS.colors;

type Aba = "pendentes" | "concluidos";

export default function Lembretes() {
  const params = useLocalSearchParams<{ petId?: string }>();
  const [petFiltro, setPetFiltro] = useState<string | null>(
    params.petId ?? null,
  );
  const [aba, setAba] = useState<Aba>("pendentes");
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  // Lista sempre completa; o filtro por pet é feito aqui para trocar sem recarregar
  const {
    lembretes,
    carregando,
    erro,
    alterando,
    recarregar,
    alternarConclusao,
  } = useLembretes();
  const { pets, loading: carregandoPets } = usePets();
  const { permissao, solicitando, solicitar } = usePermissaoNotificacoes();

  const doPet = useMemo(
    () =>
      petFiltro ? lembretes.filter((l) => l.pet_id === petFiltro) : lembretes,
    [lembretes, petFiltro],
  );
  const pendentes = useMemo(
    () =>
      doPet
        .filter((l) => !l.concluido)
        .sort((a, b) => a.data_hora.localeCompare(b.data_hora)),
    [doPet],
  );
  const concluidos = useMemo(
    () =>
      doPet
        .filter((l) => l.concluido)
        .sort((a, b) =>
          (b.concluido_em ?? b.data_hora).localeCompare(
            a.concluido_em ?? a.data_hora,
          ),
        ),
    [doPet],
  );
  const visiveis = aba === "pendentes" ? pendentes : concluidos;
  const atrasados = pendentes.filter((l) => lembreteAtrasado(l)).length;

  function novo() {
    router.push({
      pathname: "/lembretes/editar" as any,
      params: petFiltro ? { petId: petFiltro } : {},
    });
  }

  async function alternar(id: string) {
    const alvo = lembretes.find((l) => l.id === id);
    if (!alvo) return;
    setErroAcao(null);
    const falha = await alternarConclusao(alvo);
    if (falha) setErroAcao(falha);
  }

  const semPets = !carregandoPets && pets.length === 0;

  return (
    <SafeAreaView style={home.container}>
      <HeaderVoltar titulo="Lembretes de saúde" />

      {carregando ? (
        <View style={s.centro}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : erro && lembretes.length === 0 ? (
        <View style={s.centro}>
          <View style={home.emptyIconCircle}>
            <Ionicons
              name="cloud-offline-outline"
              size={36}
              color={C.textSubtle}
            />
          </View>
          <Text style={s.estadoTitulo}>Não foi possível carregar</Text>
          <Text style={home.emptyText}>{erro}</Text>
          <Pressable
            style={s.botaoTentar}
            onPress={recarregar}
            accessibilityRole="button"
          >
            <Text style={s.botaoTentarTexto}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={home.conteudo}
          showsVerticalScrollIndicator={false}
        >
          <View style={s.topo}>
            <Text style={s.resumo}>
              {pendentes.length === 0
                ? "Nenhum cuidado pendente."
                : `${pendentes.length} pendente(s)` +
                  (atrasados > 0 ? ` · ${atrasados} atrasado(s)` : "")}
            </Text>
            {!semPets ? (
              <PrimaryButton
                label="Novo lembrete"
                onPress={novo}
                style={s.botaoNovo}
              />
            ) : null}
          </View>

          {pendentes.length > 0 ? (
            <AvisoPermissaoNotificacoes
              permissao={permissao}
              solicitando={solicitando}
              onAtivar={solicitar}
            />
          ) : null}

          {erro ? <ErrorBanner message={erro} /> : null}
          {erroAcao ? <ErrorBanner message={erroAcao} /> : null}

          {semPets ? (
            <View style={s.vazio}>
              <View style={home.emptyIconCircle}>
                <Ionicons name="paw-outline" size={36} color={C.textSubtle} />
              </View>
              <Text style={s.estadoTitulo}>Cadastre um pet primeiro</Text>
              <Text style={home.emptyText}>
                Os lembretes ficam ligados a um dos seus pets.
              </Text>
              <Pressable
                style={s.botaoTentar}
                onPress={() => router.push("/pet/novo" as any)}
                accessibilityRole="button"
              >
                <Text style={s.botaoTentarTexto}>Cadastrar pet</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {/* Filtro por pet */}
              {pets.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.chips}
                >
                  <Chip
                    rotulo="Todos"
                    ativo={!petFiltro}
                    onPress={() => setPetFiltro(null)}
                  />
                  {pets.map((p) => (
                    <Chip
                      key={p.id}
                      rotulo={p.nome}
                      ativo={petFiltro === p.id}
                      onPress={() => setPetFiltro(p.id)}
                    />
                  ))}
                </ScrollView>
              ) : null}

              {/* Pendentes x concluídos */}
              <View style={s.abas}>
                <Chip
                  rotulo={`Pendentes (${pendentes.length})`}
                  ativo={aba === "pendentes"}
                  onPress={() => setAba("pendentes")}
                />
                <Chip
                  rotulo={`Concluídos (${concluidos.length})`}
                  ativo={aba === "concluidos"}
                  onPress={() => setAba("concluidos")}
                />
              </View>

              {visiveis.length === 0 ? (
                <View style={s.vazio}>
                  <View style={home.emptyIconCircle}>
                    <Ionicons
                      name={
                        aba === "pendentes"
                          ? "calendar-outline"
                          : "checkmark-done-outline"
                      }
                      size={36}
                      color={C.textSubtle}
                    />
                  </View>
                  <Text style={home.emptyText}>
                    {aba === "pendentes"
                      ? "Nenhum lembrete pendente. Que tal agendar a próxima vacina ou consulta?"
                      : "Os lembretes que você concluir aparecem aqui."}
                  </Text>
                </View>
              ) : (
                visiveis.map((l, i) => (
                  <LembreteItem
                    key={l.id}
                    lembrete={l}
                    alterando={alterando === l.id}
                    ultima={i === visiveis.length - 1}
                    onAlternar={() => alternar(l.id)}
                    onAbrir={() =>
                      router.push({
                        pathname: "/lembretes/editar" as any,
                        params: { id: l.id },
                      })
                    }
                  />
                ))
              )}
            </>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Chip({
  rotulo,
  ativo,
  onPress,
}: {
  rotulo: string;
  ativo: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, ativo && s.chipAtivo]}
      accessibilityRole="tab"
      accessibilityState={{ selected: ativo }}
    >
      <Text style={[s.chipTexto, ativo && s.chipTextoAtivo]} numberOfLines={1}>
        {rotulo}
      </Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  estadoTitulo: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: DS.font.semibold,
    color: C.text,
    textAlign: "center",
  },
  botaoTentar: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: C.primary,
  },
  botaoTentarTexto: {
    color: C.primaryText,
    fontFamily: DS.font.semibold,
    fontSize: 14,
  },

  topo: { marginTop: 20, marginBottom: 16, gap: 12 },
  resumo: { fontSize: 13, fontFamily: DS.font.regular, color: C.textMuted },
  botaoNovo: { alignSelf: "stretch" },

  chips: { gap: 8, paddingBottom: 12 },
  abas: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
    paddingTop: 4,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 8,
  },
  chipAtivo: { backgroundColor: C.primary, borderColor: C.primary },
  chipTexto: { fontSize: 13, fontFamily: DS.font.semibold, color: C.textMuted },
  chipTextoAtivo: { color: C.primaryText },

  vazio: { alignItems: "center", paddingVertical: 32 },
});
