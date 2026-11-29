import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  FlatList,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { SquishyPressable, StaggerFadeItem, TiltCard } from "@/components/ds";
import PetCard from "@/components/PetCard";
import RodapeNav, { RodapeAba } from "@/components/RodapeNav";
import * as AuthController from "@/controller/authController";
import { DS } from "@/global/themes";
import { contarAvisosNaoLidos } from "@/services/avisosApp";
import { Leitura, listarTodasLeituras } from "@/services/leituras";
import { sairDaConta } from "@/services/notificacoesAparelho";
import { listarMeusPets, Pet } from "@/services/pets";
import { styles } from "@/styles/homeStyles";

// Importação dos banners em PNG
import Banner1 from "@/assets/banners/banner1.png";
import Banner2 from "@/assets/banners/banner2.png";
import Banner3 from "@/assets/banners/banner3.png";
import Banner4 from "@/assets/banners/banner4.png";

const banners = [
  {
    imagem: Banner1,
    titulo: "Sua Tag ID inteligente sempre ativa.",
    subtitulo: "Conecte a identificação do seu pet com um clique.",
  },
  {
    imagem: Banner2,
    titulo: "Histórico de leituras em tempo real.",
    subtitulo: "Saiba exatamente onde e quando a medalha foi lida.",
  },
  {
    imagem: Banner3,
    titulo: "Saúde e vacinas organizadas.",
    subtitulo: "Histórico médico e lembretes sempre à mão.",
  },
  {
    imagem: Banner4,
    titulo: "Assistente inteligente 24 horas.",
    subtitulo: "Tire dúvidas sobre cuidados e bem-estar do pet.",
  },
];

export default function Home() {
  const [nomeUsuario, setNomeUsuario] = useState("Usuário");
  const [indiceAtual, setIndiceAtual] = useState(0);
  const [abaAtiva, setAbaAtiva] = useState<RodapeAba>("home");
  const [filtroAtivo, setFiltroAtivo] = useState("pets");

  // Estado dos Pets
  const [pets, setPets] = useState<Pet[]>([]);
  const [carregandoPets, setCarregandoPets] = useState(true);

  // Estado das Leituras
  const [leituras, setLeituras] = useState<Leitura[]>([]);
  const [carregandoLeituras, setCarregandoLeituras] = useState(false);

  const [opacidade] = useState(() => new Animated.Value(1));
  const [saindo, setSaindo] = useState(false);
  const [avisosNaoLidos, setAvisosNaoLidos] = useState(0);

  // Encerra a sessão e volta para o login
  async function sair() {
    try {
      setSaindo(true);
      // Também desliga os avisos deste aparelho para esta conta
      await sairDaConta();
      router.replace("/(auth)/login");
    } catch {
      Alert.alert("Erro", "Não foi possível encerrar a sessão.");
    } finally {
      setSaindo(false);
    }
  }

  // Carrega pets da API
  async function carregarPets() {
    try {
      const data = await listarMeusPets();
      setPets(data || []);
    } catch {
      setPets([]);
    } finally {
      setCarregandoPets(false);
    }
  }

  // Carrega histórico de escaneamentos
  async function carregarLeituras() {
    try {
      setCarregandoLeituras(true);
      const data = await listarTodasLeituras();
      setLeituras(data || []);
    } catch {
      setLeituras([]);
    } finally {
      setCarregandoLeituras(false);
    }
  }

  // Carrega dados do usuário autenticado
  async function carregarUsuario() {
    try {
      const usuario = await AuthController.carregarUsuarioAtual();
      if (usuario?.nome) {
        setNomeUsuario(usuario.nome);
      }
    } catch {
      // Mantém fallback 'Usuário'
    }
  }

  useEffect(() => {
    let ativo = true;

    async function inicializar() {
      // Os pets são carregados pelo useFocusEffect abaixo
      await Promise.all([carregarUsuario(), carregarLeituras()]);
    }

    if (ativo) {
      inicializar();
    }

    return () => {
      ativo = false;
    };
  }, []);

  // Recarrega os pets sempre que a tela volta a ficar em foco
  // (ex.: depois de cadastrar um pet em /pet/novo)
  useFocusEffect(
    useCallback(() => {
      carregarPets();
      // Contador do sino (avisos do canal "app" ainda não lidos)
      contarAvisosNaoLidos()
        .then(setAvisosNaoLidos)
        .catch(() => setAvisosNaoLidos(0));
    }, []),
  );

  // Animação de entrada em cascata (Staggered Fade-in)
  const animHeader = useRef(new Animated.Value(0)).current;
  const animCard = useRef(new Animated.Value(0)).current;
  const animSection = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(100, [
      Animated.timing(animHeader, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(animCard, {
        toValue: 1,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(animSection, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [animHeader, animCard, animSection]);

  // Animação de Fade automática dos banners
  useEffect(() => {
    const intervalo = setInterval(() => {
      Animated.timing(opacidade, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true,
      }).start(() => {
        setIndiceAtual((prev) => (prev === banners.length - 1 ? 0 : prev + 1));

        Animated.timing(opacidade, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }).start();
      });
    }, 4000);

    return () => clearInterval(intervalo);
  }, [opacidade]);

  const primeiroNome = nomeUsuario
    ? nomeUsuario.trim().split(" ")[0]
    : "Usuário";

  const dadosLista =
    filtroAtivo === "pets"
      ? (pets as any[])
      : filtroAtivo === "historico"
        ? (leituras as any[])
        : [];

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={dadosLista}
        keyExtractor={(item) => item.id || Math.random().toString()}
        contentContainerStyle={styles.conteudo}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* BLOCO 1: CABEÇALHO (SAUDAÇÃO + LOGOUT SQUISHY) */}
            <StaggerFadeItem animValue={animHeader}>
              <View style={styles.topo}>
                <View style={styles.saudacaoWrapper}>
                  <Text style={styles.saudacaoLabel}>Bem-vindo de volta</Text>
                  <Text style={styles.titulo} numberOfLines={1}>
                    Olá, {primeiroNome}!
                  </Text>
                </View>

                {/* Caixa de avisos (lembretes de saúde e leituras da medalha) */}
                <SquishyPressable
                  onPress={() => router.push("/notificacoes" as any)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={
                    avisosNaoLidos > 0
                      ? `Avisos, ${avisosNaoLidos} não lido(s)`
                      : "Avisos"
                  }
                  iconAnimType="rotate"
                  style={{ marginRight: 10 }}
                >
                  {({ iconStyle }) => (
                    <View style={styles.botaoSair}>
                      <Animated.View style={iconStyle}>
                        <Ionicons
                          name="notifications-outline"
                          size={DS.icon.md}
                          color={DS.colors.text}
                        />
                      </Animated.View>
                      {avisosNaoLidos > 0 ? (
                        <View style={styles.badgeAvisos}>
                          <Text style={styles.badgeAvisosTexto}>
                            {avisosNaoLidos > 9 ? "9+" : avisosNaoLidos}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  )}
                </SquishyPressable>

                <SquishyPressable
                  onPress={sair}
                  disabled={saindo}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Sair da conta"
                  iconAnimType="slide"
                >
                  {({ iconStyle }) => (
                    <View
                      style={[styles.botaoSair, saindo && { opacity: 0.5 }]}
                    >
                      {saindo ? (
                        <ActivityIndicator
                          size="small"
                          color={DS.colors.text}
                        />
                      ) : (
                        <Animated.View style={iconStyle}>
                          <Ionicons
                            name="log-out-outline"
                            size={DS.icon.md}
                            color={DS.colors.text}
                          />
                        </Animated.View>
                      )}
                    </View>
                  )}
                </SquishyPressable>
              </View>
            </StaggerFadeItem>

            {/* BLOCO 2: CARD PRINCIPAL (BANNER CARROSSEL + INDICADORES) */}
            <StaggerFadeItem animValue={animCard}>
              <TouchableOpacity
                activeOpacity={0.9}
                style={styles.bannerWrapper}
                onPress={() => {
                  if (indiceAtual === 1) {
                    router.push("/mapa" as any);
                  }
                }}
              >
                <Animated.View
                  style={[styles.bannerContainer, { opacity: opacidade }]}
                >
                  <Image
                    source={banners[indiceAtual].imagem}
                    style={styles.imagemBanner}
                    resizeMode="cover"
                  />

                  <View style={styles.textoBanner}>
                    <Text style={styles.tituloBanner} numberOfLines={2}>
                      {banners[indiceAtual].titulo}
                    </Text>
                    <Text style={styles.subtituloBanner} numberOfLines={2}>
                      {banners[indiceAtual].subtitulo}
                    </Text>
                  </View>
                </Animated.View>
              </TouchableOpacity>

              {/* INDICADORES DO CARROSSEL */}
              <View style={styles.indicadores}>
                {banners.map((_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.indicador,
                      index === indiceAtual && styles.indicadorAtivo,
                    ]}
                  />
                ))}
              </View>
            </StaggerFadeItem>

            {/* BLOCO 3: SEÇÃO SEGUINTE (FILTROS + LISTA DE OPÇÕES / PETS) */}
            <StaggerFadeItem animValue={animSection}>
              {/* FILTROS HORIZONTAIS COM SCROLL */}
              <View style={styles.scrollWrapper}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.containerBotoesScroll}
                >
                  <SquishyPressable
                    style={
                      filtroAtivo === "pets" ? styles.botaoAtivo : styles.botao
                    }
                    onPress={() => setFiltroAtivo("pets")}
                  >
                    <Text
                      style={
                        filtroAtivo === "pets"
                          ? styles.textoBotaoAtivo
                          : styles.textoBotao
                      }
                    >
                      Meus Pets
                    </Text>
                  </SquishyPressable>

                  <SquishyPressable
                    style={
                      filtroAtivo === "historico"
                        ? styles.botaoAtivo
                        : styles.botao
                    }
                    onPress={() => {
                      setFiltroAtivo("historico");
                      carregarLeituras();
                    }}
                  >
                    <Text
                      style={
                        filtroAtivo === "historico"
                          ? styles.textoBotaoAtivo
                          : styles.textoBotao
                      }
                    >
                      Histórico de Escaneamento
                    </Text>
                  </SquishyPressable>

                  <SquishyPressable
                    style={
                      filtroAtivo === "outro" ? styles.botaoAtivo : styles.botao
                    }
                    onPress={() => setFiltroAtivo("outro")}
                  >
                    <Text
                      style={
                        filtroAtivo === "outro"
                          ? styles.textoBotaoAtivo
                          : styles.textoBotao
                      }
                    >
                      Parcerias
                    </Text>
                  </SquishyPressable>
                </ScrollView>
              </View>

              {/* CABEÇALHO DA SEÇÃO DE PETS */}
              {filtroAtivo === "pets" && (
                <View style={styles.headerAcoes}>
                  <Text style={styles.textoSecao}>Meus Pets</Text>
                  <SquishyPressable
                    style={styles.adicionar}
                    onPress={() => router.push("/pet/novo" as any)}
                    iconAnimType="rotate"
                  >
                    {({ iconStyle }) => (
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Animated.View style={iconStyle}>
                          <Ionicons
                            name="add"
                            size={DS.icon.sm}
                            color={DS.colors.text}
                          />
                        </Animated.View>
                        <Text style={styles.textoAdicionar}>Adicionar</Text>
                      </View>
                    )}
                  </SquishyPressable>
                </View>
              )}

              {/* CABEÇALHO DO HISTÓRICO DE LEITURAS */}
              {filtroAtivo === "historico" && (
                <>
                  <View style={styles.headerAcoes}>
                    <Text style={styles.textoSecao}>Leituras das Medalhas</Text>
                    <SquishyPressable
                      style={styles.adicionar}
                      onPress={() => router.push("/mapa" as any)}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Ionicons
                          name="map-outline"
                          size={14}
                          color={DS.colors.text}
                        />
                        <Text style={styles.textoAdicionar}>Ver no Mapa</Text>
                      </View>
                    </SquishyPressable>
                  </View>

                  {/* BANNER DE ACESSO AO MAPA (3D Tilt Effect + Contraste Padrão AAA) */}
                  <TiltCard
                    variant="gradient"
                    style={{ marginBottom: 16 }}
                    contentStyle={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                    padding={16}
                    onPress={() => router.push("/mapa" as any)}
                  >
                    <View style={styles.bannerMapaIconeTexto}>
                      <View
                        style={{
                          width: 44,
                          height: 44,
                          borderRadius: 22,
                          backgroundColor: "rgba(255, 255, 255, 0.2)",
                          borderWidth: 1,
                          borderColor: "rgba(255, 255, 255, 0.28)",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name="map" size={22} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.bannerMapaTitulo,
                            { color: "#FFFFFF", fontFamily: "Poppins_700Bold" },
                          ]}
                        >
                          Mapa Interativo de Leituras
                        </Text>
                        <Text
                          style={[
                            styles.bannerMapaSubtitulo,
                            {
                              color: "rgba(255, 255, 255, 0.92)",
                              fontFamily: "Poppins_400Regular",
                              marginTop: 2,
                            },
                          ]}
                        >
                          Explore todos os locais onde as tags foram lidas
                        </Text>
                      </View>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color="#FFFFFF"
                    />
                  </TiltCard>
                </>
              )}

              {/* LOADING STATE DA LISTA (skeleton pets) */}
              {filtroAtivo === "pets" && carregandoPets && (
                <View style={styles.loading}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={styles.skeletonRow}>
                      <View style={styles.skeletonAvatar} />
                      <View style={styles.skeletonLines}>
                        <View style={styles.skeletonLineLg} />
                        <View style={styles.skeletonLineSm} />
                      </View>
                    </View>
                  ))}
                </View>
              )}

              {/* LOADING STATE DE LEITURAS */}
              {filtroAtivo === "historico" && carregandoLeituras && (
                <View style={{ paddingVertical: 24, alignItems: "center" }}>
                  <ActivityIndicator size="large" color={DS.colors.primary} />
                </View>
              )}

              {/* EMPTY STATE DA LISTA DE PETS */}
              {filtroAtivo === "pets" &&
                !carregandoPets &&
                pets.length === 0 && (
                  <View style={styles.emptyContainer}>
                    <View style={styles.emptyIconCircle}>
                      <Ionicons
                        name="paw-outline"
                        size={36}
                        color={DS.colors.textSubtle}
                      />
                    </View>
                    <Text style={styles.emptyText}>
                      Nenhum pet cadastrado ainda.
                    </Text>
                  </View>
                )}

              {/* EMPTY STATE DE HISTÓRICO */}
              {filtroAtivo === "historico" &&
                !carregandoLeituras &&
                leituras.length === 0 && (
                  <View style={styles.emptyContainer}>
                    <View style={styles.emptyIconCircle}>
                      <Ionicons
                        name="location-outline"
                        size={36}
                        color={DS.colors.textSubtle}
                      />
                    </View>
                    <Text style={styles.emptyText}>
                      Nenhuma leitura registrada ainda.
                    </Text>
                  </View>
                )}

              {filtroAtivo === "outro" && (
                <View style={styles.emptyContainer}>
                  <Text style={styles.emptyText}>Em breve...</Text>
                </View>
              )}
            </StaggerFadeItem>
          </>
        }
        renderItem={({ item }) => {
          if (filtroAtivo === "pets") {
            const pet = item as Pet;
            return (
              <PetCard
                pet={pet}
                onPress={() => router.push(`/pet/${pet.id}` as any)}
              />
            );
          }

          if (filtroAtivo === "historico") {
            const leitura = item as Leitura;
            return (
              <SquishyPressable
                style={styles.cardLeitura}
                onPress={() =>
                  router.push({
                    pathname: "/mapa" as any,
                    params: { petId: leitura.pet_id },
                  })
                }
              >
                <View style={styles.cardLeituraIcone}>
                  <MaterialCommunityIcons
                    name="paw"
                    size={18}
                    color={DS.colors.brand}
                  />
                </View>
                <View style={styles.cardLeituraInfo}>
                  <Text style={styles.cardLeituraPet}>
                    {leitura.pet?.nome || "Medalha PetSafe"}
                  </Text>
                  <Text style={styles.cardLeituraEndereco} numberOfLines={1}>
                    {leitura.endereco_aproximado ||
                      `${leitura.bairro || ""} ${leitura.cidade || ""}`.trim() ||
                      `Lat: ${leitura.latitude.toFixed(4)}, Long: ${leitura.longitude.toFixed(4)}`}
                  </Text>
                  <Text style={styles.cardLeituraData}>
                    {new Date(leitura.criado_em).toLocaleString("pt-BR")}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={DS.colors.textSubtle}
                />
              </SquishyPressable>
            );
          }

          return null;
        }}
      />

      {/* NAVEGAÇÃO INFERIOR UNIFICADA (BOTTOM BAR) */}
      <RodapeNav
        abaAtiva={abaAtiva}
        onSelecionarAba={(aba) => setAbaAtiva(aba)}
      />
    </SafeAreaView>
  );
}
