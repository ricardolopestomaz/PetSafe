import {
  FontAwesome5,
  Ionicons,
  Octicons
} from "@expo/vector-icons";

import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  assinarConversasTutor,
  contarNaoLidasTutor,
} from "@/features/chat/services/chatService";
import { COLORS, DS } from "@/global/themes";
import { supabase } from "@/lib/supabaseClient";

// Abas disponíveis no rodapé
export type RodapeAba = "home" | "scanner" | "mapa" | "chat" | "perfil";

type RodapeNavProps = {
  abaAtiva?: RodapeAba;
  onSelecionarAba?: (aba: RodapeAba) => void;
};

export default function RodapeNav({
  abaAtiva = "scanner",
  onSelecionarAba,
}: RodapeNavProps) {
  const insets = useSafeAreaInsets();
  const [naoLidasChat, setNaoLidasChat] = useState(0);

  const atualizarNaoLidas = useCallback(async () => {
    try {
      const total = await contarNaoLidasTutor();
      setNaoLidasChat(total);
    } catch {
      // Badge de não lidas não deve impedir a renderização ou navegação
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      atualizarNaoLidas();
    }, [atualizarNaoLidas]),
  );

  useEffect(() => {
    let cancelar = () => {};
    let ativo = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        const uid = data.session?.user?.id;
        if (!ativo || !uid) return;
        cancelar = assinarConversasTutor(uid, () => {
          atualizarNaoLidas();
        });
      })
      .catch(() => {});

    return () => {
      ativo = false;
      cancelar();
    };
  }, [atualizarNaoLidas]);

  const paddingBottomCalculado = Math.max(insets.bottom, 10);

  // Navegação entre as abas
  function navegar(aba: RodapeAba) {
    if (onSelecionarAba) {
      onSelecionarAba(aba);
    }

    if (aba === abaAtiva) return;

    switch (aba) {
      case "home":
        router.push("/(tabs)" as any);
        break;

      case "scanner":
        router.push("/scanner" as any);
        break;

      case "mapa":
        router.push("/mapa" as any);
        break;

      case "chat":
        router.push("/chat" as any);
        break;

      case "perfil":
        router.push("/perfil" as any);
        break;
    }
  }

  return (
    <View
      style={[
        styles.rodape,
        {
          paddingBottom: paddingBottomCalculado,
          height: 60 + paddingBottomCalculado,
        },
      ]}
    >
      {/* 1. INÍCIO */}
      <TouchableOpacity
        style={styles.itemRodape}
        onPress={() => navegar("home")}
        accessibilityLabel="Início"
        accessibilityRole="tab"
        accessibilityState={{
          selected: abaAtiva === "home",
        }}
      >
        <Octicons
          name="home"
          size={20}
          color={abaAtiva === "home" ? COLORS.yellow : COLORS.cinzaclaro}
        />

        {abaAtiva === "home" && <View style={styles.tracoAtivo} />}
      </TouchableOpacity>

      {/* 2. MAPA DOS PETS */}
      <TouchableOpacity
        style={styles.itemRodape}
        onPress={() => navegar("mapa")}
        accessibilityLabel="Mapa de localização dos pets"
        accessibilityRole="tab"
        accessibilityState={{
          selected: abaAtiva === "mapa",
        }}
      >
        <FontAwesome5
          name="map"
          size={20}
          color={abaAtiva === "mapa" ? COLORS.yellow : COLORS.cinzaclaro}
        />

        {abaAtiva === "mapa" && <View style={styles.tracoAtivo} />}
      </TouchableOpacity>

      {/* 3. SCANNER QR CODE */}
      <TouchableOpacity
        style={styles.itemRodape}
        onPress={() => navegar("scanner")}
        accessibilityLabel="Scanner de QR Code"
        accessibilityRole="tab"
        accessibilityState={{
          selected: abaAtiva === "scanner",
        }}
      >
        <Ionicons
          name={abaAtiva === "scanner" ? "qr-code" : "qr-code-outline"}
          size={20}
          color={abaAtiva === "scanner" ? COLORS.yellow : COLORS.cinzaclaro}
        />

        {abaAtiva === "scanner" && <View style={styles.tracoAtivo} />}
      </TouchableOpacity>

      {/* 4. CHAT */}
      <TouchableOpacity
        style={styles.itemRodape}
        onPress={() => navegar("chat")}
        accessibilityLabel={
          naoLidasChat > 0
            ? `Mensagens, ${naoLidasChat} não lida(s)`
            : "Mensagens"
        }
        accessibilityRole="tab"
        accessibilityState={{
          selected: abaAtiva === "chat",
        }}
      >
        <View style={styles.iconeComBadge}>
          <Ionicons
            name="chatbubbles-outline"
            size={20}
            color={abaAtiva === "chat" ? COLORS.yellow : COLORS.cinzaclaro}
          />
          {naoLidasChat > 0 ? (
            <View style={styles.badgeChat}>
              <Text style={styles.badgeChatTexto}>
                {naoLidasChat > 9 ? "9+" : naoLidasChat}
              </Text>
            </View>
          ) : null}
        </View>

        {abaAtiva === "chat" && <View style={styles.tracoAtivo} />}
      </TouchableOpacity>

      {/* 5. MEU PERFIL */}
      <TouchableOpacity
        style={styles.itemRodape}
        onPress={() => navegar("perfil")}
        accessibilityLabel="Meu perfil"
        accessibilityRole="tab"
        accessibilityState={{
          selected: abaAtiva === "perfil",
        }}
      >
        <FontAwesome5
          name="user-circle"
          size={20}
          color={abaAtiva === "perfil" ? COLORS.yellow : COLORS.cinzaclaro}
        />

        {abaAtiva === "perfil" && <View style={styles.tracoAtivo} />}
      </TouchableOpacity>
    </View>
  );
}

// Estilização
const styles = StyleSheet.create({
  rodape: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: DS.colors.bg,
    borderTopColor: DS.colors.divider,
    borderTopWidth: StyleSheet.hairlineWidth,
    zIndex: 99,
  },

  itemRodape: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    position: "relative",
  },

  iconeComBadge: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },

  badgeChat: {
    position: "absolute",
    top: -6,
    right: -9,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.blue,
    borderWidth: 1.5,
    borderColor: DS.colors.bg,
  },

  badgeChatTexto: {
    fontSize: 9,
    fontFamily: DS.font.bold,
    color: COLORS.white,
  },

  tracoAtivo: {
    position: "absolute",
    bottom: -8,
    width: 16,
    height: 3,
    backgroundColor: COLORS.yellow,
    borderRadius: 2,
  },
});
