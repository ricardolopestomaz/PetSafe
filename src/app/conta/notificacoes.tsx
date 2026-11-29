import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  OPCOES_ANTECEDENCIA,
  PreferenciasNotificacao,
} from "@/@types/notificacoes";
import AvisoPermissaoNotificacoes from "@/components/AvisoPermissaoNotificacoes";
import { ErrorBanner } from "@/components/ds";
import HeaderVoltar from "@/components/HeaderVoltar";
import LinhaAjuste, { TituloAjustes } from "@/components/LinhaAjuste";
import { DS } from "@/global/themes";
import { usePermissaoNotificacoes } from "@/hooks/use-permissao-notificacoes";
import { sincronizarLembretesLocais } from "@/services/notificacoesAparelho";
import {
  obterPreferenciasNotificacao,
  salvarPreferenciasNotificacao,
} from "@/services/preferenciasNotificacao";
import { styles as home } from "@/styles/homeStyles";

const C = DS.colors;

export default function ConfigurarNotificacoes() {
  const [preferencias, setPreferencias] =
    useState<PreferenciasNotificacao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroCarregar, setErroCarregar] = useState<string | null>(null);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const { permissao, modo, solicitando, solicitar } =
    usePermissaoNotificacoes();

  // Incrementar repete a busca ("Tentar novamente")
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    obterPreferenciasNotificacao()
      .then((p) => ativo && setPreferencias(p))
      .catch(
        (e) =>
          ativo &&
          setErroCarregar(
            e?.message || "Não foi possível carregar suas preferências.",
          ),
      )
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  function carregar() {
    setCarregando(true);
    setErroCarregar(null);
    setTentativa((n) => n + 1);
  }

  // Salva na hora (atualização otimista) e desfaz se o banco recusar
  async function alterar(parcial: Partial<PreferenciasNotificacao>) {
    if (!preferencias || salvando) return;
    const anteriores = preferencias;
    const novas = { ...preferencias, ...parcial };

    setPreferencias(novas);
    setErroSalvar(null);
    setSalvando(true);
    try {
      const salvas = await salvarPreferenciasNotificacao(novas);
      setPreferencias(salvas);
      // A reserva local deste aparelho segue as mesmas escolhas
      sincronizarLembretesLocais({ preferencias: salvas });
    } catch (e: any) {
      setPreferencias(anteriores);
      setErroSalvar(e?.message || "Não foi possível salvar. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <SafeAreaView style={home.container}>
        <HeaderVoltar titulo="Notificações" fallback="/perfil" />
        <View style={s.centro}>
          <ActivityIndicator size="large" color={C.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!preferencias) {
    return (
      <SafeAreaView style={home.container}>
        <HeaderVoltar titulo="Notificações" fallback="/perfil" />
        <View style={s.centro}>
          <View style={home.emptyIconCircle}>
            <Ionicons
              name="cloud-offline-outline"
              size={36}
              color={C.textSubtle}
            />
          </View>
          <Text style={s.estadoTitulo}>Não foi possível carregar</Text>
          <Text style={home.emptyText}>{erroCarregar}</Text>
          <Pressable
            style={s.botaoTentar}
            onPress={carregar}
            accessibilityRole="button"
          >
            <Text style={s.botaoTentarTexto}>Tentar novamente</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const p = preferencias;
  const nenhumCanal = !p.canalPush && !p.canalApp && !p.canalEmail;
  const nenhumaCategoria = !p.lembretesSaude && !p.alertasLeitura;

  const detalhePush =
    permissao === "indisponivel"
      ? "Disponível no app para celular."
      : modo === "push"
        ? "Este aparelho recebe os avisos enviados pelo PetSafe."
        : modo === "local"
          ? "Este aparelho não recebe push remoto; os lembretes são agendados nele mesmo."
          : "Ative a permissão do aparelho para receber.";

  return (
    <SafeAreaView style={home.container}>
      <HeaderVoltar
        titulo="Notificações"
        fallback="/perfil"
        disabled={salvando}
      />
      <ScrollView
        contentContainerStyle={home.conteudo}
        showsVerticalScrollIndicator={false}
      >
        <View style={s.intro}>
          <Text style={s.introTexto}>
            Escolha como e sobre o que o PetSafe deve avisar você. As escolhas
            ficam salvas na sua conta e valem para todos os seus aparelhos.
          </Text>
        </View>

        {p.canalPush ? (
          <AvisoPermissaoNotificacoes
            permissao={permissao}
            solicitando={solicitando}
            onAtivar={solicitar}
          />
        ) : null}

        {erroSalvar ? <ErrorBanner message={erroSalvar} /> : null}

        <TituloAjustes titulo="Como avisar" />
        <LinhaAjuste
          icone="phone-portrait-outline"
          rotulo="Notificações no celular"
          detalhe={detalhePush}
          valor={p.canalPush}
          onAlterar={(v) => alterar({ canalPush: v })}
          desabilitado={salvando}
        />
        <LinhaAjuste
          icone="notifications-outline"
          rotulo="Avisos no app"
          detalhe="Ficam guardados na caixa de avisos do PetSafe."
          valor={p.canalApp}
          onAlterar={(v) => alterar({ canalApp: v })}
          desabilitado={salvando}
        />
        <LinhaAjuste
          icone="mail-outline"
          rotulo="E-mail"
          detalhe="Enviado para o e-mail da sua conta."
          valor={p.canalEmail}
          onAlterar={(v) => alterar({ canalEmail: v })}
          desabilitado={salvando}
          ultima
        />
        {nenhumCanal ? (
          <Text style={s.alerta}>
            Com todos os canais desligados você não receberá nenhum aviso.
          </Text>
        ) : null}

        <TituloAjustes titulo="Sobre o que avisar" />
        <LinhaAjuste
          icone="medkit-outline"
          rotulo="Lembretes de saúde"
          detalhe="Vacinas, remédios, consultas e outros cuidados que você agendar."
          valor={p.lembretesSaude}
          onAlterar={(v) => alterar({ lembretesSaude: v })}
          desabilitado={salvando}
        />
        <LinhaAjuste
          icone="qr-code-outline"
          rotulo="Leituras da medalha"
          detalhe="Quando alguém escanear a medalha de um dos seus pets."
          valor={p.alertasLeitura}
          onAlterar={(v) => alterar({ alertasLeitura: v })}
          desabilitado={salvando}
          ultima
        />
        {nenhumaCategoria ? (
          <Text style={s.alerta}>
            Com as duas opções desligadas você não receberá nenhum aviso.
          </Text>
        ) : null}

        <TituloAjustes titulo="Quando avisar" />
        <Text style={s.legenda}>Antecedência dos lembretes de saúde</Text>
        <View style={s.chips}>
          {OPCOES_ANTECEDENCIA.map((opcao) => {
            const ativo = p.antecedenciaMinutos === opcao.valor;
            const bloqueado = salvando || !p.lembretesSaude;
            return (
              <Pressable
                key={opcao.valor}
                onPress={() => alterar({ antecedenciaMinutos: opcao.valor })}
                disabled={bloqueado}
                style={[
                  s.chip,
                  ativo && s.chipAtivo,
                  bloqueado && !ativo && s.desabilitado,
                ]}
                accessibilityRole="radio"
                accessibilityState={{ selected: ativo, disabled: bloqueado }}
              >
                <Text style={[s.chipTexto, ativo && s.chipTextoAtivo]}>
                  {opcao.rotulo}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <TituloAjustes titulo="Atalhos" />
        <LinhaAjuste
          icone="file-tray-outline"
          rotulo="Caixa de avisos"
          detalhe="Veja os avisos que você já recebeu."
          onPress={() => router.push("/notificacoes" as any)}
        />
        <LinhaAjuste
          icone="calendar-outline"
          rotulo="Lembretes de saúde"
          detalhe="Crie e acompanhe os cuidados dos seus pets."
          onPress={() => router.push("/lembretes" as any)}
          ultima
        />

        <Text style={s.nota}>
          O PetSafe só organiza os cuidados que você mesmo cadastra. Ele não faz
          recomendações médicas; em caso de dúvida, fale com o veterinário.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  estadoTitulo: {
    marginTop: 16,
    fontSize: 16,
    fontFamily: DS.font.semibold,
    color: C.text,
    textAlign: "center",
  },
  botaoTentar: {
    marginTop: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: C.primary,
  },
  botaoTentarTexto: {
    color: C.primaryText,
    fontFamily: DS.font.semibold,
    fontSize: 14,
  },

  intro: { marginTop: 20, marginBottom: 16 },
  introTexto: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: DS.font.regular,
    color: C.textMuted,
  },

  alerta: {
    fontSize: 12,
    lineHeight: 18,
    fontFamily: DS.font.semibold,
    color: C.danger,
    marginTop: 4,
  },
  legenda: {
    fontSize: 13,
    fontFamily: DS.font.semibold,
    color: C.text,
    marginTop: 14,
    marginBottom: 10,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  chipAtivo: { backgroundColor: C.primary, borderColor: C.primary },
  chipTexto: { fontSize: 13, fontFamily: DS.font.semibold, color: C.textMuted },
  chipTextoAtivo: { color: C.primaryText },
  desabilitado: { opacity: 0.5 },

  nota: {
    fontSize: 12,
    fontFamily: DS.font.regular,
    color: C.textSubtle,
    marginTop: 24,
    lineHeight: 18,
  },
});
