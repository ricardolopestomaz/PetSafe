import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AvisoApp, PreferenciasNotificacao } from "@/@types/notificacoes";
import { ErrorBanner } from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import LinhaAjuste from "@/components/LinhaAjuste";
import { DS } from "@/global/themes";
import { listarAvisos, marcarAvisosComoLidos } from "@/services/avisosApp";
import { obterPreferenciasNotificacao } from "@/services/preferenciasNotificacao";
import { styles as home } from "@/styles/homeStyles";

const C = DS.colors;

function quando(iso: string) {
  const d = new Date(iso);
  const minutos = Math.round((Date.now() - d.getTime()) / 60_000);
  if (minutos < 1) return "Agora";
  if (minutos < 60) return `Há ${minutos} min`;
  if (minutos < 24 * 60) return `Há ${Math.floor(minutos / 60)} h`;
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Só abre rotas internas conhecidas
function rotaDoAviso(aviso: AvisoApp): string | null {
  const url = aviso.dados?.url;
  if (typeof url !== "string") return null;
  return /^\/(lembretes|pet)(\/|\?|$)/.test(url) ? url : null;
}

export default function CaixaDeAvisos() {
  const [avisos, setAvisos] = useState<AvisoApp[]>([]);
  const [preferencias, setPreferencias] =
    useState<PreferenciasNotificacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const [lista, prefs] = await Promise.all([
        listarAvisos(),
        obterPreferenciasNotificacao().catch(() => null),
      ]);
      setAvisos(lista);
      setPreferencias(prefs);
      // Abrir a caixa marca tudo como lido (o destaque continua até sair da tela)
      if (lista.some((a) => !a.lida_em)) {
        marcarAvisosComoLidos().catch((e) =>
          console.warn("[avisos]", e?.message),
        );
      }
    } catch (e: any) {
      setErro(e?.message || "Não foi possível carregar seus avisos.");
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  return (
    <SafeAreaView style={home.container}>
      <HeaderVoltar titulo="Avisos" />

      {carregando ? (
        <View style={s.centro}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={home.conteudo}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={() => {
                setAtualizando(true);
                carregar();
              }}
              tintColor={C.primary}
            />
          }
        >
          <View style={s.espaco} />
          {erro ? <ErrorBanner message={erro} /> : null}

          {preferencias && !preferencias.canalApp ? (
            <View style={s.info}>
              <Text style={s.infoTexto}>
                Os avisos no app estão desligados. Novos avisos não aparecerão
                aqui.
              </Text>
            </View>
          ) : null}

          {avisos.length === 0 && !erro ? (
            <View style={s.vazio}>
              <View style={home.emptyIconCircle}>
                <Ionicons
                  name="notifications-outline"
                  size={36}
                  color={C.textSubtle}
                />
              </View>
              <Text style={home.emptyText}>
                Nenhum aviso por enquanto. Lembretes de saúde e leituras da
                medalha aparecem aqui.
              </Text>
            </View>
          ) : (
            avisos.map((aviso, i) => {
              const rota = rotaDoAviso(aviso);
              const naoLido = !aviso.lida_em;
              return (
                <Pressable
                  key={aviso.id}
                  onPress={rota ? () => router.push(rota as any) : undefined}
                  disabled={!rota}
                  style={({ pressed }) => [
                    s.item,
                    i === avisos.length - 1 && s.itemUltimo,
                    pressed && s.pressed,
                  ]}
                  accessibilityRole={rota ? "button" : undefined}
                >
                  <View style={s.icone}>
                    <Ionicons
                      name={
                        aviso.categoria === "lembrete_saude"
                          ? "medkit-outline"
                          : "qr-code-outline"
                      }
                      size={DS.icon.sm}
                      color={C.text}
                    />
                    {naoLido ? <View style={s.ponto} /> : null}
                  </View>
                  <View style={s.textos}>
                    <Text
                      style={[s.titulo, naoLido && s.tituloNaoLido]}
                      numberOfLines={2}
                    >
                      {aviso.titulo ?? "Aviso do PetSafe"}
                    </Text>
                    {aviso.mensagem ? (
                      <Text style={s.mensagem}>{aviso.mensagem}</Text>
                    ) : null}
                    <Text style={s.data}>{quando(aviso.criado_em)}</Text>
                  </View>
                  {rota ? (
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color={C.textSubtle}
                    />
                  ) : null}
                </Pressable>
              );
            })
          )}

          <View style={s.rodape}>
            <LinhaAjuste
              icone="options-outline"
              rotulo="Configurar notificações"
              detalhe="Escolha canais, assuntos e antecedência."
              onPress={() => router.push("/conta/notificacoes" as any)}
              ultima
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  centro: { flex: 1, alignItems: "center", justifyContent: "center" },
  espaco: { height: 16 },
  info: {
    padding: 14,
    borderRadius: DS.radius.md,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 12,
  },
  infoTexto: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: DS.font.regular,
    color: C.textMuted,
  },
  vazio: { alignItems: "center", paddingVertical: 32 },
  item: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  itemUltimo: { borderBottomWidth: 0 },
  pressed: { opacity: 0.6 },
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
  ponto: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: C.primary,
    borderWidth: 2,
    borderColor: C.bg,
  },
  textos: { flex: 1 },
  titulo: { fontSize: 14, fontFamily: DS.font.regular, color: C.text },
  tituloNaoLido: { fontFamily: DS.font.semibold },
  mensagem: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: DS.font.regular,
    color: C.textMuted,
    marginTop: 2,
  },
  data: {
    fontSize: 11,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
    marginTop: 4,
  },
  rodape: { marginTop: 24 },
});
