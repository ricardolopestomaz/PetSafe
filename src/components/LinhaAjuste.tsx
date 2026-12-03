import { Ionicons } from "@expo/vector-icons";
import { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";

import { DS } from "@/global/themes";
import { styles as home } from "@/styles/homeStyles";

const C = DS.colors;

type Props = {
  icone: keyof typeof Ionicons.glyphMap;
  rotulo: string;
  detalhe?: string;
  ultima?: boolean;
  desabilitado?: boolean;
  onPress?: () => void;
  direita?: ReactNode;
  // Interruptor (quando informado, a linha vira um ajuste liga/desliga)
  valor?: boolean;
  onAlterar?: (valor: boolean) => void;
};

/** Linha de ajuste no mesmo padrão das seções abertas do Perfil. */
export default function LinhaAjuste({
  icone,
  rotulo,
  detalhe,
  ultima,
  desabilitado,
  onPress,
  direita,
  valor,
  onAlterar,
}: Props) {
  const interruptor =
    onAlterar !== undefined ? (
      <Switch
        value={Boolean(valor)}
        onValueChange={onAlterar}
        disabled={desabilitado}
        trackColor={{ false: C.divider, true: C.primary }}
        thumbColor={C.surface}
        accessibilityLabel={rotulo}
      />
    ) : null;

  const conteudo = (
    <>
      <View style={s.icone}>
        <Ionicons name={icone} size={DS.icon.sm} color={C.text} />
      </View>
      <View style={s.textos}>
        <Text style={s.rotulo}>{rotulo}</Text>
        {detalhe ? <Text style={s.detalhe}>{detalhe}</Text> : null}
      </View>
      {interruptor ??
        direita ??
        (onPress ? (
          <Ionicons name="chevron-forward" size={18} color={C.textSubtle} />
        ) : null)}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        disabled={desabilitado}
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        style={({ pressed }) => [
          s.linha,
          ultima && s.ultima,
          pressed && s.pressed,
        ]}
      >
        {conteudo}
      </Pressable>
    );
  }
  return (
    <View style={[s.linha, ultima && s.ultima, desabilitado && s.desabilitado]}>
      {conteudo}
    </View>
  );
}

/** Título de seção no padrão da Home/Perfil. */
export function TituloAjustes({ titulo }: { titulo: string }) {
  return (
    <View style={home.headerAcoes}>
      <Text style={home.textoSecao}>{titulo}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  linha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  ultima: { borderBottomWidth: 0 },
  pressed: { opacity: 0.6 },
  desabilitado: { opacity: 0.5 },
  icone: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  textos: { flex: 1 },
  rotulo: { fontSize: 14, fontFamily: DS.font.semibold, color: C.text },
  detalhe: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
    marginTop: 2,
    lineHeight: 17,
  },
});
