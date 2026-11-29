import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/ds';
import { decidirPelaPermissao } from '@/features/medalhas/domain/permissao';
import { COLORS, DS } from '@/global/themes';

const C = DS.colors;

type Props = {
  ativo: boolean;
  aviso: string | null;
  onLer: (conteudo: string) => void;
};

/** Câmera que lê QR Code. Pede a permissão explicando para que serve e
 *  respeita a recusa. Só uma câmera pode ficar ativa: ela é desmontada quando
 *  a tela perde o foco. */
export default function LeitorDeQr({ ativo, aviso, onLer }: Props) {
  const [permissao, pedirPermissao] = useCameraPermissions();
  const [focada, setFocada] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setFocada(true);
      return () => setFocada(false);
    }, []),
  );

  if (!permissao) {
    return (
      <View style={[s.caixa, s.centro]}>
        <ActivityIndicator color={COLORS.yellow} accessibilityLabel="Preparando a câmera" />
      </View>
    );
  }

  const decisao = decidirPelaPermissao(permissao);

  if (decisao !== 'seguir') {
    return (
      <View style={[s.caixa, s.centro, s.semCamera]}>
        <Ionicons name="camera-outline" size={36} color={C.textMuted} />
        <Text style={s.titulo}>Sem acesso à câmera</Text>
        <Text style={s.texto}>
          A câmera é usada só para ler o QR Code da medalha. Você também pode digitar o código
          abaixo.
        </Text>
        {decisao === 'explicar' ? (
          <PrimaryButton label="Permitir câmera" onPress={pedirPermissao} />
        ) : Platform.OS === 'web' ? (
          <Text style={s.texto}>Libere a câmera nas configurações do navegador.</Text>
        ) : (
          <SecondaryButton label="Abrir ajustes" onPress={() => Linking.openSettings()} />
        )}
      </View>
    );
  }

  return (
    <View style={s.caixa}>
      {ativo && focada ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => onLer(data)}
          accessibilityLabel="Câmera lendo o QR Code da medalha"
        />
      ) : null}
      <View style={s.moldura} pointerEvents="none">
        <View style={[s.canto, s.cantoSE]} />
        <View style={[s.canto, s.cantoSD]} />
        <View style={[s.canto, s.cantoIE]} />
        <View style={[s.canto, s.cantoID]} />
      </View>
      {aviso ? (
        <View style={s.aviso}>
          <Ionicons name="alert-circle" size={16} color={COLORS.white} />
          <Text style={s.avisoTexto} accessibilityLiveRegion="polite" aria-live="polite">
            {aviso}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const CANTO = 28;

const s = StyleSheet.create({
  caixa: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: DS.radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  centro: { alignItems: 'center', justifyContent: 'center' },
  semCamera: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    padding: 24,
    gap: 10,
  },
  titulo: { fontSize: 16, fontFamily: DS.font.semibold, color: C.text, textAlign: 'center' },
  texto: {
    fontSize: 13,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
  moldura: { ...StyleSheet.absoluteFill, margin: '18%' },
  canto: { position: 'absolute', width: CANTO, height: CANTO, borderColor: COLORS.yellow },
  cantoSE: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 10 },
  cantoSD: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 10 },
  cantoIE: { bottom: 0, left: 0, borderBottomWidth: 4, borderLeftWidth: 4, borderBottomLeftRadius: 10 },
  cantoID: { bottom: 0, right: 0, borderBottomWidth: 4, borderRightWidth: 4, borderBottomRightRadius: 10 },
  aviso: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: DS.radius.sm,
    backgroundColor: 'rgba(185, 28, 28, 0.95)',
  },
  avisoTexto: { flex: 1, color: COLORS.white, fontSize: 13, fontFamily: DS.font.semibold },
});
