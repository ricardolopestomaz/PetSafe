import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { linkDeLigacao, linkDeWhatsApp } from '@/features/medalhas/domain/contato';
import { DS } from '@/global/themes';

const C = DS.colors;

type Props = {
  nome: string;
  papel: string;
  telefone: string;
  mensagemPronta: string;
};

/** Uma linha de contato com os botões de ligar e de WhatsApp. */
export default function ContatoDoTutor({ nome, papel, telefone, mensagemPronta }: Props) {
  return (
    <View style={s.linha}>
      <View style={s.textos}>
        <Text style={s.nome}>{nome}</Text>
        <Text style={s.papel}>
          {papel} · {telefone}
        </Text>
      </View>
      <Pressable
        style={({ pressed }) => [s.botao, pressed && s.pressionado]}
        onPress={() => Linking.openURL(linkDeLigacao(telefone))}
        accessibilityRole="button"
        accessibilityLabel={`Ligar para ${nome}`}
      >
        <Ionicons name="call" size={20} color={C.primaryText} />
      </Pressable>
      <Pressable
        style={({ pressed }) => [s.botao, s.whatsapp, pressed && s.pressionado]}
        onPress={() => Linking.openURL(linkDeWhatsApp(telefone, mensagemPronta))}
        accessibilityRole="button"
        accessibilityLabel={`Mandar mensagem no WhatsApp para ${nome}`}
      >
        <Ionicons name="logo-whatsapp" size={20} color={C.primaryText} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  textos: { flex: 1 },
  nome: { fontSize: 15, fontFamily: DS.font.semibold, color: C.text },
  papel: { fontSize: 12, fontFamily: DS.font.regular, color: C.textMuted },
  // Alvo de toque de 48 dp (aula 5).
  botao: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whatsapp: { backgroundColor: '#15803D' },
  pressionado: { opacity: 0.75 },
});
