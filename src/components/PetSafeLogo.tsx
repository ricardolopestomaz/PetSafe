import React from "react";
import { StyleSheet, TextStyle, View, ViewStyle } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { COLORS } from "@/global/themes";

export type PetSafeLogoVariant =
  | "default"
  | "light"
  | "amber"
  | "icon"
  | "icon-amber";

interface PetSafeLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  variant?: PetSafeLogoVariant;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

const HEIGHTS: Record<NonNullable<PetSafeLogoProps["size"]>, number> = {
  sm: 26,
  md: 34,
  lg: 42,
  xl: 52,
};

const DOG_PROFILE_PATH =
  "M21 91 C15 85 15 75 19 64 L29 37 C31 32 34 30 39 29 L60 10 C65 6 69 8 69 15 L69 30 Q78 34 83 44 L90 52 L105 55 Q110 56 108 62 Q104 76 89 79 L76 80 L71 93 Q69 98 62 99 L37 102 Q26 102 21 91 Z M36 42 Q32 43 31 49 L25 73 Q24 80 29 81 Q35 82 38 74 L46 48 Q48 40 44 39 Q42 38 36 42 Z";

const WORDMARK_GLYPHS: readonly { x: number; d: string }[] = [
  {
    x: 133,
    d: "M339 252H233V0H62V702H339Q423 702 481.0 673.0Q539 644 568.0 593.0Q597 542 597 476Q597 415 569.0 364.5Q541 314 483.0 283.0Q425 252 339 252ZM423 476Q423 518 399.0 541.0Q375 564 326 564H233V388H326Q375 388 399.0 411.0Q423 434 423 476Z",
  },
  {
    x: 171.384,
    d: "M585 238H198Q202 186 231.5 158.5Q261 131 304 131Q368 131 393 185H575Q561 130 524.5 86.0Q488 42 433.0 17.0Q378 -8 310 -8Q228 -8 164.0 27.0Q100 62 64.0 127.0Q28 192 28 279Q28 366 63.5 431.0Q99 496 163.0 531.0Q227 566 310 566Q391 566 454.0 532.0Q517 498 552.5 435.0Q588 372 588 288Q588 264 585 238ZM413 333Q413 377 383.0 403.0Q353 429 308 429Q265 429 235.5 404.0Q206 379 199 333Z",
  },
  {
    x: 209.24,
    d: "M373 145V0H286Q193 0 141.0 45.5Q89 91 89 194V416H21V558H89V694H260V558H372V416H260V192Q260 167 272.0 156.0Q284 145 312 145Z",
  },
  {
    x: 233.236,
    d: "M42 210H224Q228 171 251.0 150.5Q274 130 311 130Q349 130 371.0 147.5Q393 165 393 196Q393 222 375.5 239.0Q358 256 332.5 267.0Q307 278 260 292Q192 313 149.0 334.0Q106 355 75.0 396.0Q44 437 44 503Q44 601 115.0 656.5Q186 712 300 712Q416 712 487.0 656.5Q558 601 563 502H378Q376 536 353.0 555.5Q330 575 294 575Q263 575 244.0 558.5Q225 542 225 511Q225 477 257.0 458.0Q289 439 357 417Q425 394 467.5 373.0Q510 352 541.0 312.0Q572 272 572 209Q572 149 541.5 100.0Q511 51 453.0 22.0Q395 -7 316 -7Q239 -7 178.0 18.0Q117 43 80.5 92.0Q44 141 42 210Z",
  },
  {
    x: 271.026,
    d: "M274 566Q333 566 377.5 542.0Q422 518 446 479V558H617V0H446V79Q421 40 376.5 16.0Q332 -8 273 -8Q205 -8 149.0 27.5Q93 63 60.5 128.5Q28 194 28 280Q28 366 60.5 431.0Q93 496 149.0 531.0Q205 566 274 566ZM324 417Q273 417 237.5 380.5Q202 344 202 280Q202 216 237.5 178.5Q273 141 324 141Q375 141 410.5 178.0Q446 215 446 279Q446 343 410.5 380.0Q375 417 324 417Z",
  },
  {
    x: 313.04,
    d: "M342 416H250V0H79V416H17V558H79V574Q79 677 138.0 730.5Q197 784 311 784Q330 784 339 783V638Q290 641 270.0 624.0Q250 607 250 563V558H342Z",
  },
  {
    x: 334.0,
    d: "M585 238H198Q202 186 231.5 158.5Q261 131 304 131Q368 131 393 185H575Q561 130 524.5 86.0Q488 42 433.0 17.0Q378 -8 310 -8Q228 -8 164.0 27.0Q100 62 64.0 127.0Q28 192 28 279Q28 366 63.5 431.0Q99 496 163.0 531.0Q227 566 310 566Q391 566 454.0 532.0Q517 498 552.5 435.0Q588 372 588 288Q588 264 585 238ZM413 333Q413 377 383.0 403.0Q353 429 308 429Q265 429 235.5 404.0Q206 379 199 333Z",
  },
];

const VARIANT_PALETTE: Record<
  PetSafeLogoVariant,
  { symbol: string; wordmark: string; eye: string; tileBg?: string }
> = {
  default: {
    symbol: COLORS.blue,
    wordmark: COLORS.blue,
    eye: COLORS.yellow,
  },
  light: {
    symbol: COLORS.white,
    wordmark: COLORS.white,
    eye: COLORS.yellow,
  },
  amber: {
    symbol: COLORS.blue,
    wordmark: COLORS.blue,
    eye: COLORS.yellow,
  },
  icon: {
    symbol: COLORS.blue,
    wordmark: COLORS.blue,
    eye: COLORS.yellow,
  },
  "icon-amber": {
    symbol: COLORS.blue,
    wordmark: COLORS.blue,
    eye: COLORS.yellow,
    tileBg: COLORS.yellow,
  },
};

/**
 * Assinatura visual oficial PetSafe (Manual de Identidade Visual).
 * Usa os vetores oficiais (PetSafe.svg / Icone.svg) respeitando fundo, olho âmbar e proporção.
 */
export function PetSafeLogo({
  size = "md",
  variant = "default",
  style,
}: PetSafeLogoProps) {
  const height = HEIGHTS[size];
  const palette = VARIANT_PALETTE[variant];
  const isIcon = variant === "icon" || variant === "icon-amber";
  const width = isIcon ? height : Math.round(height * (381 / 116));

  return (
    <View
      style={[styles.container, style]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="PetSafe"
    >
      {isIcon ? (
        <Svg width={width} height={height} viewBox="0 0 128 128" fill="none">
          {palette.tileBg ? (
            <Rect width={128} height={128} rx={28} fill={palette.tileBg} />
          ) : null}
          <G transform="translate(1, 8)">
            <Path
              fill={palette.symbol}
              fillRule="evenodd"
              d={DOG_PROFILE_PATH}
            />
            <Circle cx={78} cy={49} r={3} fill={palette.eye} />
          </G>
        </Svg>
      ) : (
        <Svg width={width} height={height} viewBox="0 0 381 116" fill="none">
          <Path
            fill={palette.symbol}
            fillRule="evenodd"
            d={DOG_PROFILE_PATH}
          />
          <Circle cx={78} cy={49} r={3} fill={palette.eye} />
          <G fill={palette.wordmark}>
            {WORDMARK_GLYPHS.map((glyph, index) => (
              <G
                key={index}
                transform={`matrix(0.066, 0, 0, -0.066, ${glyph.x}, 81)`}
              >
                <Path d={glyph.d} />
              </G>
            ))}
          </G>
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
});
