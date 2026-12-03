import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { infoTipoLembrete, Lembrete } from "@/@types/notificacoes";
import { DS } from "@/global/themes";
import {
  formatarDataHoraLembrete,
  lembreteAtrasado,
} from "@/services/lembretes";

const C = DS.colors;

type Props = {
  lembrete: Lembrete;
  onAbrir: () => void;
  onAlternar: () => void;
  alterando?: boolean;
  mostrarPet?: boolean;
  ultima?: boolean;
};

/** Um lembrete: pet + tipo, título, data/hora, situação e botão de concluir. */
export default function LembreteItem({
  lembrete,
  onAbrir,
  onAlternar,
  alterando,
  mostrarPet = true,
  ultima,
}: Props) {
  const tipo = infoTipoLembrete(lembrete.tipo);
  const atrasado = lembreteAtrasado(lembrete);
  const pet = lembrete.pet;
  const nomePet = pet?.nome ?? "Pet";

  return (
    <View style={[s.linha, ultima && s.ultima]}>
      <Pressable
        onPress={onAbrir}
        style={({ pressed }) => [s.principal, pressed && s.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${lembrete.titulo}, ${nomePet}, ${formatarDataHoraLembrete(lembrete.data_hora)}`}
      >
        <View style={s.avatar}>
          {mostrarPet && pet?.foto_url ? (
            <Image
              source={{ uri: pet.foto_url }}
              style={s.foto}
              contentFit="cover"
            />
          ) : (
            <Ionicons
              name={tipo.icone as any}
              size={DS.icon.sm}
              color={C.text}
            />
          )}
        </View>

        <View style={s.textos}>
          <Text
            style={[s.titulo, lembrete.concluido && s.tituloConcluido]}
            numberOfLines={1}
          >
            {lembrete.titulo}
          </Text>
          <Text style={s.meta} numberOfLines={1}>
            {mostrarPet ? `${nomePet} · ${tipo.rotulo}` : tipo.rotulo}
          </Text>
          <View style={s.dataLinha}>
            <Ionicons
              name={atrasado ? "alert-circle" : "time-outline"}
              size={13}
              color={atrasado ? C.danger : C.textSubtle}
            />
            <Text style={[s.data, atrasado && s.dataAtrasada]}>
              {formatarDataHoraLembrete(lembrete.data_hora)}
              {atrasado ? " · Atrasado" : ""}
            </Text>
          </View>
        </View>
      </Pressable>

      <Pressable
        onPress={onAlternar}
        disabled={alterando}
        hitSlop={8}
        style={({ pressed }) => [
          s.check,
          lembrete.concluido && s.checkAtivo,
          pressed && s.pressed,
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: lembrete.concluido,
          disabled: alterando,
        }}
        accessibilityLabel={
          lembrete.concluido ? "Marcar como pendente" : "Marcar como concluído"
        }
      >
        {alterando ? (
          <ActivityIndicator
            size="small"
            color={lembrete.concluido ? C.primaryText : C.primary}
          />
        ) : lembrete.concluido ? (
          <Ionicons name="checkmark" size={18} color={C.primaryText} />
        ) : null}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  linha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  ultima: { borderBottomWidth: 0 },
  principal: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14 },
  pressed: { opacity: 0.6 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  foto: { width: "100%", height: "100%" },
  textos: { flex: 1 },
  titulo: { fontSize: 14, fontFamily: DS.font.semibold, color: C.text },
  tituloConcluido: { color: C.textSubtle, textDecorationLine: "line-through" },
  meta: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    marginTop: 1,
  },
  dataLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  data: { fontSize: 12, fontFamily: DS.font.regular, color: C.textSubtle },
  dataAtrasada: { color: C.danger, fontFamily: DS.font.semibold },
  check: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  checkAtivo: { backgroundColor: C.primary },
});
