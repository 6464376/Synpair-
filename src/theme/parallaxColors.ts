import { useMemo } from 'react'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'

/**
 * Synpair 语义色板（靛蓝品牌，玻璃拟态）。
 * 从 decompiled.js 逐项提取，包含：
 * - glass 系列（玻璃拟态）
 * - label / secondary / tertiary / fill / separator（文字与填充层级）
 * - accent / accentText / accentSoft（品牌强调色）
 * - 功能色（red / link / bg / groupedBg / chevron / switchOff）
 */

export interface ParallaxColors {
  red: string
  redPressed: string
  link: string
  bg: string
  groupedBg: string
  glass: string
  glassStrong: string
  glassWeak: string
  /** 设置页卡片：几乎不带白，让背景透上来 */
  glassCard: string
  glassBorder: string
  glassBorderSoft: string
  glassShadow: string
  glassPageBg: string
  label: string
  label2: string
  label3: string
  secondary: string
  tertiary: string
  fill: string
  fillSolid: string
  fill2: string
  separator: string
  separatorStrong: string
  chevron: string
  switchOff: string
  blue: string
  green: string
  orange: string
  purple: string
  pink: string
  teal: string
  gray: string
  indigo: string
  yellow: string
  accent: string
  accentSoft: string
  accentText: string
}

/** 与 theme/themes/themes.ts 首个主题 c-primary (rgb(90, 132, 231)) 保持一致 */
export const BRAND_ACCENT = '#5A84E7'
export const BRAND_ACCENT_DARK = '#8FAFFF'

export const ALight: ParallaxColors = {
  red: '#FA233B',
  redPressed: '#D91E33',
  link: '#3E62B8',
  bg: 'rgba(255, 255, 255, 0.30)',
  groupedBg: '#F1F4FB',
  glass: 'rgba(255, 255, 255, 0.22)',
  // 卡片只用很淡的一层白，让底层蓝灰渐变透出来（不再是一块白板）
  glassStrong: 'rgba(255, 255, 255, 0.30)',
  glassWeak: 'rgba(255, 255, 255, 0.12)',
  glassCard: 'rgba(255, 255, 255, 0.13)',
  glassBorder: 'rgba(255, 255, 255, 0.62)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.45)',
  glassShadow: 'rgba(40, 60, 110, 0.14)',
  glassPageBg: 'transparent',
  label: '#1B2230',
  label2: 'rgba(48, 62, 92, 0.62)',
  label3: 'rgba(48, 62, 92, 0.34)',
  secondary: '#8E8E93',
  tertiary: '#C7C7CC',
  fill: 'rgba(255, 255, 255, 0.32)',
  fillSolid: '#F1F4FB',
  fill2: 'rgba(110, 130, 170, 0.16)',
  separator: 'rgba(48, 62, 92, 0.16)',
  separatorStrong: 'rgba(48, 62, 92, 0.28)',
  chevron: '#C4C4C6',
  switchOff: 'rgba(120, 120, 128, 0.32)',
  blue: BRAND_ACCENT,
  green: BRAND_ACCENT,
  orange: BRAND_ACCENT,
  purple: BRAND_ACCENT,
  pink: BRAND_ACCENT,
  teal: BRAND_ACCENT,
  gray: '#8E8E93',
  indigo: BRAND_ACCENT,
  yellow: BRAND_ACCENT,
  accent: BRAND_ACCENT,
  accentSoft: 'rgba(90, 132, 231, 0.14)',
  accentText: '#3E62B8',
}

export const ADark: ParallaxColors = {
  red: '#FA233B',
  redPressed: '#D91E33',
  link: '#B9CDFF',
  bg: '#1C1C1E',
  groupedBg: '#000000',
  glass: 'rgba(44, 44, 46, 0.52)',
  glassStrong: 'rgba(44, 44, 46, 0.72)',
  glassWeak: 'rgba(44, 44, 46, 0.36)',
  glassCard: 'rgba(28, 34, 48, 0.44)',
  glassBorder: 'rgba(255, 255, 255, 0.14)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.08)',
  glassShadow: 'rgba(0, 0, 0, 0.45)',
  glassPageBg: 'transparent',
  label: '#FFFFFF',
  label2: 'rgba(235, 235, 245, 0.60)',
  label3: 'rgba(235, 235, 245, 0.30)',
  secondary: '#98989F',
  tertiary: '#5A5A5F',
  fill: 'rgba(120, 120, 128, 0.26)',
  fillSolid: '#2C2C2E',
  fill2: 'rgba(120, 120, 128, 0.30)',
  separator: 'rgba(84, 84, 88, 0.55)',
  separatorStrong: 'rgba(110, 110, 115, 0.70)',
  chevron: '#5A5A5F',
  switchOff: 'rgba(120, 120, 128, 0.36)',
  blue: BRAND_ACCENT_DARK,
  green: BRAND_ACCENT_DARK,
  orange: BRAND_ACCENT_DARK,
  purple: BRAND_ACCENT_DARK,
  pink: BRAND_ACCENT_DARK,
  teal: BRAND_ACCENT_DARK,
  gray: '#8E8E93',
  indigo: BRAND_ACCENT_DARK,
  yellow: BRAND_ACCENT_DARK,
  accent: BRAND_ACCENT_DARK,
  accentSoft: 'rgba(143, 175, 255, 0.18)',
  accentText: '#B9CDFF',
}

/** hex -> rgb，兼容 #RGB / #RRGGBB */
const hexToRgb = (hex: string): [number, number, number] => {
  let h = String(hex || '').trim().replace('#', '')
  if (h.length === 3) h = h.split('').map(ch => ch + ch).join('')
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [90, 132, 231]
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ]
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const toHex = (v: number) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')
const withAlpha = (hex: string, alpha: number) => {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`
}
const mix = (hex: string, target: number, ratio: number) => {
  const [r, g, b] = hexToRgb(hex)
  return `#${toHex(r + (target - r) * ratio)}${toHex(g + (target - g) * ratio)}${toHex(b + (target - b) * ratio)}`
}

/**
 * 由「自定义主色 + 主色透明度 + 玻璃质感强度」实时生成整套语义色板。
 * 这是新主题系统的核心：所有用 useParallaxColors() 的组件（底部 Dock、
 * 玻璃卡片、按钮、标题、弹窗……）都会立刻跟着用户选的颜色变。
 */
export const makeParallaxColors = (
  isDark: boolean,
  accentHex: string,
  accentAlpha = 100,
  glassIntensity = 60,
): ParallaxColors => {
  const base = isDark ? ADark : ALight
  const accent = /^#[0-9a-fA-F]{3,6}$/.test(String(accentHex || '')) ? accentHex : BRAND_ACCENT
  const a = clamp(Number(accentAlpha) || 0, 0, 100) / 100
  const g = clamp(Number(glassIntensity) || 0, 0, 100) / 100
  const accentText = isDark ? mix(accent, 255, 0.38) : mix(accent, 0, 0.30)
  const accentColor = withAlpha(accent, Math.max(0.32, a))
  const soft = withAlpha(accent, (isDark ? 0.16 : 0.10) + 0.14 * a)
  const palette: ParallaxColors = {
    ...base,
    accent: accentColor,
    accentSoft: soft,
    accentText,
    link: accentText,
    blue: accentColor,
    green: accentColor,
    orange: accentColor,
    purple: accentColor,
    pink: accentColor,
    teal: accentColor,
    indigo: accentColor,
    yellow: accentColor,
    // 玻璃质感：强度越高越通透、高光越明显、阴影越柔。
    // 卡片白度必须够高才看得出「磨砂玻璃」：之前只有 ~19% 白，
    // 背景专辑封面直接透上来，卡片像一块脏污而不是玻璃。
    glassCard: isDark ? withAlpha('#232B3E', 0.82 - 0.14 * g) : withAlpha('#FFFFFF', 0.72 - 0.14 * g),
    glass: isDark ? withAlpha('#2C3448', 0.68 - 0.12 * g) : withAlpha('#FFFFFF', 0.48 - 0.12 * g),
    glassStrong: isDark ? withAlpha('#3A445C', 0.84 - 0.12 * g) : withAlpha('#FFFFFF', 0.64 - 0.14 * g),
    glassWeak: isDark ? withAlpha('#2C3448', 0.52 - 0.10 * g) : withAlpha('#FFFFFF', 0.30 - 0.08 * g),
    glassBorder: isDark ? withAlpha('#FFFFFF', 0.10 + 0.16 * g) : withAlpha('#FFFFFF', 0.56 + 0.34 * g),
    glassBorderSoft: isDark ? withAlpha('#FFFFFF', 0.06 + 0.12 * g) : withAlpha('#FFFFFF', 0.42 + 0.30 * g),
    glassShadow: isDark ? 'rgba(0,0,0,0.50)' : withAlpha(accent, 0.10 + 0.12 * g),
  }
  return palette
}

/** 根据当前明暗主题 + 用户自定义主题参数返回色板 */
export const useParallaxColors = (): ParallaxColors => {
  const theme = useTheme()
  const accent = (useSettingValue('theme.customAccent') as string) || BRAND_ACCENT
  const alpha = Number(useSettingValue('theme.customAccentAlpha') ?? 100)
  const glass = Number(useSettingValue('theme.glassIntensity') ?? 60)
  return useMemo(
    () => makeParallaxColors(theme.isDark, accent, alpha, glass),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme.isDark, accent, alpha, glass],
  )
}
