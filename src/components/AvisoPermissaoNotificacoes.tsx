import { Ionicons } from "@expo/vector-icons";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { PermissaoNotificacao } from "@/@types/notificacoes";
import { DS } from "@/global/themes";

const C = DS.colors;

type Props = {
  permissao: PermissaoNotificacao | null;
  solicitando?: boolean;
  onAtivar: () => void;
};

/**
 * Faixa exibida quando o aparelho não pode mostrar notificações.
 * Some quando a permissão está concedida.
 */
export default function AvisoPermissaoNotificacoes({
  permissao,
  solicitando,
  onAtivar,
}: Props) {
  if (!permissao || permissao === "concedida") return null;

  const conteudo = {
    pendente: {
      icone: "notifications-off-outline" as const,
      titulo: "Notificações desativadas neste aparelho",
      texto:
        "Permita as notificações para ser avisado no horário dos lembretes.",
      acao: "Ativar notificações",
      onPress: onAtivar,
    },
    negada: {
      icone: "notifications-off-outline" as const,
      titulo: "Notificações bloqueadas",
      texto:
        "Você recusou as notificações do PetSafe. Libere nos ajustes do aparelho para receber os avisos.",
      acao: "Abrir ajustes",
      onPress: () => Linking.openSettings().catch(() => {}),
    },
    indisponivel: {
      icone: "desktop-outline" as const,
      titulo: "Avisos no celular indisponíveis aqui",
      texto:
        "No navegador, os avisos aparecem na caixa de avisos do app (e por e-mail, se ativado). Use o app no celular para receber notificações.",
      acao: null,
      onPress: undefined,
    },
  }[permissao];

  return (
    <View style={s.caixa} accessibilityRole="alert">
      <View style={s.topo}>
        <Ionicons name={conteudo.icone} size={DS.icon.sm} color={C.text} />
        <Text style={s.titulo}>{conteudo.titulo}</Text>
      </View>
      <Text style={s.texto}>{conteudo.texto}</Text>
      {conteudo.acao ? (
        <Pressable
          onPress={conteudo.onPress}
          disabled={solicitando}
          style={({ pressed }) => [s.botao, pressed && s.pressed]}
          accessibilityRole="button"
          accessibilityLabel={conteudo.acao}
        >
          {solicitando ? (
            <ActivityIndicator size="small" color={C.primaryText} />
          ) : (
            <Text style={s.botaoTexto}>{conteudo.acao}</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  caixa: {
    backgroundColor: C.surface,
    borderRadius: DS.radius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 8,
    marginBottom: 16,
  },
  topo: { flexDirection: "row", alignItems: "center", gap: 8 },
  titulo: {
    flex: 1,
    fontSize: 14,
    fontFamily: DS.font.semibold,
    color: C.text,
  },
  texto: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: DS.font.regular,
    color: C.textMuted,
  },
  botao: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: C.primary,
    minWidth: 120,
    alignItems: "center",
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  botaoTexto: {
    fontSize: 12,
    fontFamily: DS.font.semibold,
    color: C.primaryText,
  },
});
