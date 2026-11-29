import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { urlPublica } from '@/features/medalhas/domain/codigoMedalha';
import { useMedalhaDoPet } from '@/features/medalhas/hooks/useMedalhaDoPet';
import { siteConfigurado } from '@/features/medalhas/services/fonteSupabase';
import { COLORS, DS } from '@/global/themes';

import FalhaAoCarregar from './FalhaAoCarregar';

const C = DS.colors;

type Props = { petId: string; petNome: string };

/** Seção "Medalha" do perfil do pet: mostra a medalha ativa ou leva ao scanner. */
export default function MedalhaPet({ petId, petNome }: Props) {
  const { estado, recarregar, desativar, desativando, aviso, fecharAviso } = useMedalhaDoPet(petId);

  function abrirScanner() {
    router.push({ pathname: '/scanner', params: { petId } });
  }

  function abrirPaginaPublica(codigo: string) {
    // No app, abre o site no navegador, como quem encontrou o pet veria.
    if (Platform.OS !== 'web' && siteConfigurado) {
      Linking.openURL(urlPublica(codigo, siteConfigurado));
      return;
    }
    router.push({ pathname: '/medalha/[codigoDaMedalha]', params: { codigoDaMedalha: codigo } });
  }

  function confirmarDesativar() {
    const texto = `Quem escanear esta medalha não verá mais a página de ${petNome}. Use se ela foi perdida ou trocada.`;
    // Alert.alert com botões não aparece na web (react-native-web).
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(`Desativar medalha?\n\n${texto}`)) desativar();
      return;
    }
    Alert.alert('Desativar medalha?', texto, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Desativar', style: 'destructive', onPress: desativar },
    ]);
  }

  const medalha = estado.situacao === 'pronta' ? estado.medalha : null;

  return (
    <View style={s.secao}>
      <View style={s.cabecalho}>
        <Text style={s.titulo} accessibilityRole="header">
          Medalha PetSafe
        </Text>
        {medalha ? (
          <View style={s.selo}>
            <View style={s.ponto} />
            <Text style={s.seloTexto}>Ativa</Text>
          </View>
        ) : null}
      </View>

      {estado.situacao === 'carregando' ? (
        <ActivityIndicator color={COLORS.yellow} accessibilityLabel="Carregando a medalha" />
      ) : estado.situacao === 'falhou' ? (
        <FalhaAoCarregar mensagem={estado.mensagem} onTentarDeNovo={recarregar} />
      ) : medalha ? (
        <>
          <View style={s.linha}>
            <View style={s.icone}>
              <Ionicons name="qr-code" size={18} color={COLORS.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.rotulo}>Código</Text>
              <Text style={s.codigo}>{medalha.codigo}</Text>
            </View>
          </View>

          {/* Finalidade informada ao titular (LGPD, aula 14). */}
          <Text style={s.rotulo}>
            Quem escanear vê o nome, a foto e as observações de {petNome}, o seu primeiro nome, o
            seu telefone e os contatos de emergência.
          </Text>

          <View style={s.acoes}>
            <Acao
              icone="open-outline"
              texto="Ver página pública"
              onPress={() => abrirPaginaPublica(medalha.codigo)}
            />
            <Acao icone="swap-horizontal" texto="Trocar medalha" onPress={abrirScanner} />
            <Acao
              icone="close-circle-outline"
              texto={desativando ? 'Desativando...' : 'Desativar'}
              perigo
              disabled={desativando}
              onPress={confirmarDesativar}
            />
          </View>
        </>
      ) : (
        <Pressable
          style={({ pressed }) => [s.vazio, pressed && s.pressionado]}
          onPress={abrirScanner}
          accessibilityRole="button"
          accessibilityLabel={`Vincular medalha a ${petNome}`}
        >
          <Ionicons name="qr-code-outline" size={26} color={COLORS.blue} />
          <View style={{ flex: 1 }}>
            <Text style={s.vazioTitulo}>Nenhuma medalha vinculada</Text>
            <Text style={s.rotulo}>Escaneie o QR Code da medalha para proteger {petNome}.</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={C.textMuted} />
        </Pressable>
      )}

      {aviso ? (
        <View style={s.aviso}>
          <Text style={s.avisoTexto} accessibilityLiveRegion="polite" aria-live="polite">
            {aviso}
          </Text>
          <Pressable
            onPress={fecharAviso}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Fechar aviso"
          >
            <Ionicons name="close" size={20} color={C.danger} />
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function Acao({
  icone,
  texto,
  onPress,
  perigo,
  disabled,
}: {
  icone: keyof typeof Ionicons.glyphMap;
  texto: string;
  onPress: () => void;
  perigo?: boolean;
  disabled?: boolean;
}) {
  const cor = perigo ? C.danger : COLORS.blue;
  return (
    <Pressable
      style={({ pressed }) => [
        s.acao,
        perigo && s.acaoPerigo,
        (pressed || disabled) && s.pressionado,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
    >
      <Ionicons name={icone} size={16} color={cor} />
      <Text style={[s.acaoTexto, { color: cor }]}>{texto}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  secao: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 12,
  },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titulo: { fontSize: 16, fontFamily: DS.font.semibold, color: C.text },
  selo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
  },
  ponto: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#16A34A' },
  seloTexto: { fontSize: 12, fontFamily: DS.font.semibold, color: '#166534' },

  linha: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icone: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotulo: { fontSize: 12, fontFamily: DS.font.regular, color: C.textMuted, lineHeight: 17 },
  codigo: { fontSize: 15, fontFamily: DS.font.bold, color: COLORS.blue, letterSpacing: 1 },

  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Alvo de toque de 48 dp (aula 5).
  acao: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  acaoPerigo: { borderColor: C.dangerBorder, backgroundColor: C.dangerBg },
  acaoTexto: { fontSize: 13, fontFamily: DS.font.semibold },

  vazio: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: DS.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  vazioTitulo: { fontSize: 14, fontFamily: DS.font.semibold, color: C.text },
  pressionado: { opacity: 0.7 },

  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: DS.radius.sm,
    backgroundColor: C.dangerBg,
    borderWidth: 1,
    borderColor: C.dangerBorder,
  },
  avisoTexto: { flex: 1, fontSize: 13, fontFamily: DS.font.regular, color: C.danger },
});
