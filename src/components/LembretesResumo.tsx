import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import LembreteItem from "@/components/LembreteItem";
import { DS } from "@/global/themes";
import { useLembretes } from "@/hooks/use-lembretes";

const C = DS.colors;
const MAXIMO = 3;

type Props = { petId: string; petNome?: string };

/** Próximos lembretes do pet (mesmo padrão visual do resumo da Ficha Médica). */
export default function LembretesResumo({ petId, petNome }: Props) {
  const { lembretes, carregando, erro, alterando, alternarConclusao } =
    useLembretes(petId);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const pendentes = lembretes
    .filter((l) => !l.concluido)
    .sort((a, b) => a.data_hora.localeCompare(b.data_hora));
  const proximos = pendentes.slice(0, MAXIMO);

  function novo() {
    router.push({ pathname: "/lembretes/editar" as any, params: { petId } });
  }

  function verTodos() {
    router.push({ pathname: "/lembretes" as any, params: { petId } });
  }

  return (
    <View style={s.card}>
      <View style={s.cabecalho}>
        <View style={s.tituloLinha}>
          <View style={s.iconeCirculo}>
            <Ionicons name="alarm" size={16} color={C.primaryText} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.titulo}>Lembretes de saúde</Text>
            {!carregando && pendentes.length > 0 ? (
              <Text style={s.subtitulo}>{pendentes.length} pendente(s)</Text>
            ) : null}
          </View>
        </View>

        <Pressable
          onPress={novo}
          hitSlop={6}
          style={({ pressed }) => [s.botao, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={
            petNome ? `Novo lembrete para ${petNome}` : "Novo lembrete"
          }
        >
          <Ionicons name="add" size={14} color={C.primaryText} />
          <Text style={s.botaoTexto}>Novo</Text>
        </Pressable>
      </View>

      {carregando ? null : erro ? (
        <Text style={s.erro}>{erro}</Text>
      ) : proximos.length === 0 ? (
        <Text style={s.vazio}>
          Nenhum cuidado agendado. Cadastre vacinas, vermífugos, remédios ou
          consultas para ser avisado no horário.
        </Text>
      ) : (
        <View>
          {erroAcao ? <Text style={s.erro}>{erroAcao}</Text> : null}
          {proximos.map((l, i) => (
            <LembreteItem
              key={l.id}
              lembrete={l}
              mostrarPet={false}
              alterando={alterando === l.id}
              ultima={i === proximos.length - 1}
              onAlternar={async () => {
                setErroAcao(await alternarConclusao(l));
              }}
              onAbrir={() =>
                router.push({
                  pathname: "/lembretes/editar" as any,
                  params: { id: l.id },
                })
              }
            />
          ))}
        </View>
      )}

      {!carregando && lembretes.length > 0 ? (
        <Pressable onPress={verTodos} hitSlop={6} accessibilityRole="button">
          <Text style={s.link}>
            {pendentes.length > MAXIMO
              ? `Ver todos (${lembretes.length})`
              : "Ver histórico de lembretes"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 8,
  },
  cabecalho: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  tituloLinha: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  iconeCirculo: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  titulo: { fontSize: 16, fontFamily: DS.font.semibold, color: C.text },
  subtitulo: { fontSize: 11, fontFamily: DS.font.regular, color: C.textMuted },
  botao: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: C.primary,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  botaoTexto: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: C.primaryText,
  },
  vazio: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    lineHeight: 19,
  },
  erro: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.danger,
    lineHeight: 18,
  },
  link: {
    fontSize: 13,
    fontFamily: DS.font.semibold,
    color: C.primary,
    marginTop: 4,
  },
});
