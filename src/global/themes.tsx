export const COLORS = {
  roxoclaro: "#7E7EA8",
  amareloclaro: "#FFD266",
  yellow: "#FFB101",
  blue: "#202055",
  white: "#FFFFFF",
  gray: "#EEEEEE",
  black: "#000000",
  placeholder: "#999999",
  cinzaclaro: "#D1D1D6",
};

/**
 * Design System PetSafe — Identidade Visual Oficial (#202055 Azul profundo + #FFB101 Âmbar).
 * Regra: fundo off-white acolhedor, textos grafite, destaques em Azul profundo (#202055)
 * e acentos em Âmbar (#FFB101), preservando contraste máximo e seções abertas.
 */
export const DS = {
  colors: {
    // Fundo e texto no claro
    bg: "#FAF9F6",
    surface: "#FFFFFF",
    field: "#FFFFFF",
    text: "#0F172A",
    textMuted: "#64748B",
    textSubtle: "#94A3B8",
    divider: "#E2E8F0",
    border: "#E2E8F0",
    ring: "#202055",

    // Card de destaque oficial (Azul profundo #202055) — texto branco, contraste padrão AAA (≥ 7:1)
    card: "#202055",
    cardGradient: ["#202055", "#15153D"] as [string, string],
    cardAlt: "rgba(255, 255, 255, 0.14)",
    cardBorder: "rgba(255, 255, 255, 0.22)",
    cardText: "#FFFFFF",
    cardTextMuted: "rgba(255, 255, 255, 0.88)",
    cardSubtle: "#F1F5F9",
    cardBadgeBg: "rgba(255, 255, 255, 0.16)",
    cardBadgeBorder: "rgba(255, 255, 255, 0.24)",

    // Ações principais (Azul profundo #202055 com profundidade sutil)
    primary: "#202055",
    primaryGradient: ["#202055", "#2D2D72"] as [string, string],
    primaryGradientHover: ["#171742", "#202055"] as [string, string],
    primaryShadow: "#202055",
    primaryText: "#FFFFFF",
    accent: COLORS.yellow,
    brand: COLORS.blue,

    // Estados
    danger: "#DC2626",
    dangerBg: "#FEF2F2",
    dangerBorder: "#FECACA",
  },
  radius: { sm: 12, md: 16, lg: 20, xl: 24 },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  font: {
    regular: "Poppins_400Regular",
    semibold: "Poppins_600SemiBold",
    bold: "Poppins_700Bold",
  },
  icon: { sm: 18, md: 22 },
  hairline: 1,
};

export const themes = {
  colors: COLORS,
  ds: DS,
};
