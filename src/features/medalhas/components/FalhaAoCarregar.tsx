import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DS } from '@/global/themes';

const C = DS.colors;

type Props = {
  mensagem: string;
  onTentarDeNovo: () => void;
};

/** Mensagem de falha com o botão de tentar de novo. A região viva faz o
 *  leitor de tela anunciar a falha quando ela aparece. */
export default function FalhaAoCarregar({ mensagem, onTentarDeNovo }: Props) {
  return (
    <View style={s.bloco}>
      <Ionicons name="cloud-offline-outline" size={32} color={C.textMuted} />
      <Text accessibilityLiveRegion="polite" aria-live="polite" style={s.mensagem}>
        {mensagem}
      </Text>
      <Pressable
        onPress={onTentarDeNovo}
        accessibilityRole="button"
        style={({ pressed }) => [s.acao, pressed && s.pressionado]}
      >
        <Ionicons name="refresh" size={18} color={C.primaryText} />
        <Text style={s.acaoTexto}>Tentar de novo</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bloco: { alignItems: 'center', gap: 12, paddingVertical: 24 },
  mensagem: {
    fontSize: 14,
    fontFamily: DS.font.regular,
    color: C.text,
    textAlign: 'center',
    lineHeight: 20,
  },
  acao: {
    minHeight: 48,
    minWidth: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 24,
    backgroundColor: C.primary,
  },
  pressionado: { opacity: 0.8 },
  acaoTexto: { fontSize: 14, fontFamily: DS.font.semibold, color: C.primaryText },
});
