/**
 * Fern & Amber design tokens from the Review Mobile Figma file (Foundations page).
 * Colors have a light and a dark mode; everything else is shared. Components read
 * colors through `useTheme()`, never as literals.
 */
import type { TextStyle, ViewStyle } from 'react-native'

const light = {
  bgCanvas: '#faf8f4',
  bgSurface: '#ffffff',
  bgSubtle: '#f3f0e9',
  bgSelected: '#e6e1d6',
  bgInverse: '#1c1a17',
  borderDefault: '#e6e1d6',
  borderStrong: '#d2cbbd',
  textPrimary: '#1c1a17',
  textSecondary: '#5c564c',
  textMuted: '#7d766a',
  textOnBrand: '#ffffff',
  textLink: '#23744e',
  textInverse: '#ffffff',
  brandPrimary: '#23744e',
  brandPrimaryHover: '#1c5c3e',
  brandSubtle: '#e1f2e8',
  brandOnSubtle: '#1c5c3e',
  accentDefault: '#d99a2b',
  accentSubtle: '#fbefd6',
  accentOnSubtle: '#9c6a14',
  successDefault: '#2e9e5b',
  successSubtle: '#ddf5e6',
  dangerDefault: '#d64545',
  dangerSubtle: '#fde3e3',
  warningDefault: '#c98a0b',
  warningSubtle: '#fcf1d4',
  codeBg: '#1c1a17',
  codeText: '#faf8f4',
  codeKeyword: '#8ecda8',
  codeString: '#f2c66e',
  codeComment: '#a8a091',
  /** Shadow color: text/primary in light mode, black in dark. */
  shadow: '#1c1a17',
}

export type Colors = typeof light

const dark: Colors = {
  bgCanvas: '#121110',
  bgSurface: '#1c1a17',
  bgSubtle: '#2b2823',
  bgSelected: '#423d35',
  bgInverse: '#f3f0e9',
  borderDefault: '#2b2823',
  borderStrong: '#5c564c',
  textPrimary: '#faf8f4',
  textSecondary: '#d2cbbd',
  textMuted: '#a8a091',
  textOnBrand: '#121110',
  textLink: '#8ecda8',
  textInverse: '#1c1a17',
  brandPrimary: '#57b07f',
  brandPrimaryHover: '#8ecda8',
  brandSubtle: '#0f3021',
  brandOnSubtle: '#bfe3cd',
  accentDefault: '#f2c66e',
  accentSubtle: '#533808',
  accentOnSubtle: '#fbefd6',
  successDefault: '#86d3a4',
  successSubtle: '#0f3a22',
  dangerDefault: '#f2a0a0',
  dangerSubtle: '#4a1414',
  warningDefault: '#f5cf6b',
  warningSubtle: '#4a3305',
  codeBg: '#121110',
  codeText: '#f3f0e9',
  codeKeyword: '#8ecda8',
  codeString: '#f2c66e',
  codeComment: '#7d766a',
  shadow: '#000000',
}

export const colors = { light, dark }

/** Tones shared by Badge, icon tiles and stripes: token names for a subtle fill, its foreground and the solid color. */
export type Tone = 'brand' | 'accent' | 'success' | 'danger' | 'warning' | 'neutral'

type ColorName = keyof Colors

export const tones: Record<Tone, { bg: ColorName; fg: ColorName; solid: ColorName }> = {
  brand: { bg: 'brandSubtle', fg: 'brandOnSubtle', solid: 'brandPrimary' },
  accent: { bg: 'accentSubtle', fg: 'accentOnSubtle', solid: 'accentDefault' },
  success: { bg: 'successSubtle', fg: 'successDefault', solid: 'successDefault' },
  danger: { bg: 'dangerSubtle', fg: 'dangerDefault', solid: 'dangerDefault' },
  warning: { bg: 'warningSubtle', fg: 'warningDefault', solid: 'warningDefault' },
  neutral: { bg: 'bgSubtle', fg: 'textSecondary', solid: 'textMuted' },
}

export const space = { 4: 4, 8: 8, 12: 12, 16: 16, 20: 20, 24: 24 } as const

export const radius = { sm: 6, md: 8, lg: 12, xl: 16, full: 999 } as const

/** Window widths (web) where the desktop chrome appears: sidebar at `wide`, assistant panel at `full`. */
export const breakpoints = { wide: 1024, full: 1280 } as const

/** Font family names as loaded in `src/app/_layout.tsx`. */
export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
  mono: 'GeistMono_400Regular',
  monoMedium: 'GeistMono_500Medium',
  brand: 'Sora_700Bold',
} as const

const t = (fontFamily: string, fontSize: number, lineHeight: number, letterSpacing = 0) =>
  ({ fontFamily, fontSize, lineHeight, letterSpacing }) satisfies TextStyle

/** The type ramp. Each custom font file carries its own weight, so no `fontWeight`. */
export const type = {
  displayLg: t(fonts.bold, 34, 40, -1),
  h1: t(fonts.semibold, 28, 34, -0.5),
  h2: t(fonts.semibold, 22, 28, -0.25),
  h3: t(fonts.semibold, 17, 24),
  bodyLg: t(fonts.regular, 17, 26),
  bodyLgStrong: t(fonts.semibold, 17, 26),
  bodyMd: t(fonts.regular, 15, 22),
  bodyMdStrong: t(fonts.medium, 15, 22),
  bodySm: t(fonts.regular, 13, 18),
  labelMd: t(fonts.medium, 14, 18),
  labelSm: t(fonts.medium, 12, 16),
  labelXs: t(fonts.medium, 11, 14, 0.2),
  statLg: t(fonts.bold, 28, 34, -0.5),
  codeMd: t(fonts.mono, 13, 20),
  codeSm: t(fonts.monoMedium, 12, 16),
  wordmark: t(fonts.brand, 26, 30, -0.8),
} as const

export type TypeVariant = keyof typeof type

/** Shadow/Card and Shadow/Floating. `boxShadow` works on iOS, Android and web in RN ≥ 0.76. */
export const shadow = {
  card: (c: Colors): ViewStyle => ({ boxShadow: `0px 1px 3px ${c.shadow}0F` }),
  floating: (c: Colors): ViewStyle => ({
    boxShadow: `0px 8px 24px ${c.shadow}29, 0px 2px 6px ${c.shadow}14`,
  }),
}
