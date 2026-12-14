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
  /** 设置页卡片：乳白磨砂玻璃底，让背景光斑透上来 */
  glassCard: string
  glassBorder: string
  glassBorderSoft: string
  glassShadow: string
  glassPageBg: string
  /** 玻璃顶部高光（一道亮边，模拟磨砂反光面） */
  glassHighlight: string
  /** 玻璃内描边（内层更亮的一圈，营造厚度） */
  glassBorderInner: string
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
/** Apple Music 品牌红 */
export const APPLE_RED = '#FA2D48'

/** 判断是否合法的 #RRGGBB 颜色（歌词高亮等自定义取色用） */
export const isValidHexColor = (v: unknown): v is string =>
  typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)

export const ALight: ParallaxColors = {
  red: '#FA233B',
  redPressed: '#D91E33',
  link: '#3E62B8',
  bg: 'rgba(255, 255, 255, 0.30)',
  groupedBg: '#F1F4FB',
  glass: 'rgba(248, 250, 255, 0.24)',
  // 淡彩半透明底：背景光斑透得上来，才像玻璃而不是白板
  glassStrong: 'rgba(248, 250, 255, 0.34)',
  glassWeak: 'rgba(248, 250, 255, 0.16)',
  glassCard: 'rgba(244, 248, 255, 0.42)',
  glassBorder: 'rgba(255, 255, 255, 0.70)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.46)',
  glassShadow: 'rgba(40, 60, 110, 0.18)',
  glassPageBg: 'transparent',
  glassHighlight: 'rgba(255, 255, 255, 0.34)',
  glassBorderInner: 'rgba(255, 255, 255, 0.30)',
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
  glass: 'rgba(34, 42, 62, 0.38)',
  glassStrong: 'rgba(42, 52, 76, 0.52)',
  glassWeak: 'rgba(30, 38, 58, 0.30)',
  glassCard: 'rgba(28, 36, 56, 0.44)',
  glassBorder: 'rgba(255, 255, 255, 0.17)',
  glassBorderSoft: 'rgba(255, 255, 255, 0.11)',
  glassShadow: 'rgba(0, 0, 0, 0.45)',
  glassPageBg: 'transparent',
  glassHighlight: 'rgba(255, 255, 255, 0.20)',
  glassBorderInner: 'rgba(255, 255, 255, 0.08)',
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
  glassOpacity = 50,
  glassBorder = 50,
  glassTint = '',
  flatColor = '',
): ParallaxColors => {
  const base = isDark ? ADark : ALight
  const accent = /^#[0-9a-fA-F]{3,6}$/.test(String(accentHex || '')) ? accentHex : BRAND_ACCENT
  const a = clamp(Number(accentAlpha) || 0, 0, 100) / 100
  const g = clamp(Number(glassIntensity) || 0, 0, 100) / 100
  const accentText = isDark ? mix(accent, 255, 0.38) : mix(accent, 0, 0.30)
  const accentColor = withAlpha(accent, Math.max(0.32, a))
  const soft = withAlpha(accent, (isDark ? 0.16 : 0.10) + 0.14 * a)

  // 玻璃外观三件套（50 / 50 / 空 为默认，输出与旧版完全一致）：
  //  - glassOpacity：不透明度倍率，小于 50 更透、大于 50 更实
  //  - glassBorder：边框与高光亮度倍率
  //  - glassTint：玻璃底色；暗色直接用，亮色向白色提亮，保持乳白质感
  const opacity = clamp(Number.isFinite(Number(glassOpacity)) ? Number(glassOpacity) : 50, 0, 100) / 50
  const border = 0.4 + 1.2 * clamp(Number.isFinite(Number(glassBorder)) ? Number(glassBorder) : 50, 0, 100) / 100
  const hasTint = /^#[0-9a-fA-F]{6}$/.test(String(glassTint || ''))
  const cardBase = hasTint
    ? (isDark ? glassTint : mix(glassTint, 255, 0.86))
    : (isDark ? '#26334F' : '#F4F8FF')
  const paneBase = hasTint
    ? (isDark ? glassTint : mix(glassTint, 255, 0.90))
    : (isDark ? '#26334F' : '#F8FAFF')
  const strongBase = hasTint
    ? (isDark ? mix(glassTint, 255, 0.10) : mix(glassTint, 255, 0.90))
    : (isDark ? '#31405F' : '#F8FAFF')
  const glassAlpha = (value: number) => clamp(value * opacity, 0.02, 0.94)
  const borderAlpha = (value: number) => clamp(value * border, 0, 1)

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
    // 关键：底色不再是纯白，而是带一点冷色的半透明；配合 PageContent 的柔光斑，
    // 玻璃卡片上会透出蓝紫青的色层，而不是一块白板。
    glassCard: withAlpha(cardBase, glassAlpha(0.46 - 0.10 * g)),
    glass: withAlpha(paneBase, glassAlpha((isDark ? 0.38 : 0.34) - 0.08 * g)),
    glassStrong: withAlpha(strongBase, glassAlpha((isDark ? 0.52 : 0.44) - 0.08 * g)),
    glassWeak: withAlpha(paneBase, glassAlpha((isDark ? 0.30 : 0.24) - (isDark ? 0.06 : 0.05) * g)),
    glassBorder: withAlpha('#FFFFFF', borderAlpha(isDark ? 0.12 + 0.16 * g : 0.54 + 0.26 * g)),
    glassBorderSoft: withAlpha('#FFFFFF', borderAlpha(isDark ? 0.08 + 0.12 * g : 0.40 + 0.24 * g)),
    glassShadow: isDark ? 'rgba(0,0,0,0.48)' : withAlpha(accent, 0.08 + 0.12 * g),
    // 顶部高光 + 内层描边：磨砂玻璃的两处标志性细节
    // 浅色高光压到很低（0.92 → 0.30 左右），否则在浅色玻璃上就是一条生硬白线
    glassHighlight: withAlpha('#FFFFFF', borderAlpha(isDark ? 0.10 + 0.14 * g : 0.28 + 0.10 * g)),
    glassBorderInner: withAlpha('#FFFFFF', borderAlpha(isDark ? 0.05 + 0.07 * g : 0.30 - 0.04 * g)),
  }

  // 自定义纯色背景：把玻璃系列从「半透明白」改成基于纯色的实色，
  // 让卡片 / 导航栏 / 播放条 / 弹窗面板都变成同一块纯色，整个 App 观感统一。
  if (flatColor) {
    const [r, gg, b] = hexToRgb(flatColor)
    const solid = (amount: number) => mix(flatColor, isDark ? 255 : 0, amount)
    // 相对纯色的文字颜色（自动判断明暗，避免纯色底上文字看不清）
    const luminance = (r * 299 + gg * 587 + b * 114) / 1000
    const onFlat = luminance > 150 ? '#161C28' : '#FFFFFF'
    const onFlat2 = luminance > 150 ? 'rgba(22, 28, 40, 0.66)' : 'rgba(255, 255, 255, 0.66)'
    const onFlat3 = luminance > 150 ? 'rgba(22, 28, 40, 0.40)' : 'rgba(255, 255, 255, 0.40)'
    palette.label = onFlat
    palette.label2 = onFlat2
    palette.label3 = onFlat3
    // 玻璃卡片/面板：纯色微调，保持一点层次但不透出背景光斑
    palette.glassCard = solid(isDark ? 0.06 : 0.03)
    palette.glass = solid(isDark ? 0.04 : 0.02)
    palette.glassStrong = solid(isDark ? 0.08 : 0.04)
    palette.glassWeak = solid(isDark ? 0.03 : 0.01)
    palette.fill = solid(isDark ? 0.06 : 0.03)
    palette.fillSolid = solid(isDark ? 0.10 : 0.05)
    palette.fill2 = solid(isDark ? 0.05 : 0.02)
    palette.glassPageBg = flatColor
    palette.groupedBg = solid(isDark ? 0.05 : 0.02)
    palette.glassBorder = withAlpha(luminance > 150 ? '#000000' : '#FFFFFF', 0.10)
    palette.glassBorderSoft = withAlpha(luminance > 150 ? '#000000' : '#FFFFFF', 0.06)
    palette.glassHighlight = withAlpha('#FFFFFF', 0.06)
    palette.glassBorderInner = withAlpha('#FFFFFF', 0.04)
    palette.separator = withAlpha(luminance > 150 ? '#000000' : '#FFFFFF', 0.12)
    palette.separatorStrong = withAlpha(luminance > 150 ? '#000000' : '#FFFFFF', 0.20)
  }

  return palette
}

/** 根据当前明暗主题 + 用户自定义主题参数返回色板 */
export const useParallaxColors = (): ParallaxColors => {
  const theme = useTheme()
  const uiStyle = useSettingValue('ui.style')
  // 注意：所有 useSettingValue 必须无条件调用，绝不能放进三元/条件分支里，
  // 否则切换界面风格时 hook 数量变化会导致 fiber hook 链表错位、全局崩溃。
  const customAccent = useSettingValue('theme.customAccent')
  // 界面二（Apple Music）：强调色强制用 Apple 红，忽略用户自定义主色
  const accent = uiStyle === 'apple' ? APPLE_RED : (customAccent || BRAND_ACCENT)
  const alpha = Number(useSettingValue('theme.customAccentAlpha') ?? 100)
  const glass = Number(useSettingValue('theme.glassIntensity') ?? 60)
  const glassOpacity = Number(useSettingValue('theme.glassOpacity') ?? 50)
  const glassBorder = Number(useSettingValue('theme.glassBorder') ?? 50)
  const glassTint = (useSettingValue('theme.glassTint')) || ''
  // 自定义纯色背景：整个 App 都是一种纯色，玻璃层也退成跟随纯色的实色，
  // 否则半透明白玻璃会透出背景色形成「花斑」，不像「整个都是一个颜色」。
  const bgMode = (useSettingValue('theme.bgMode') as string) || 'default'
  const bgColor = useSettingValue('theme.bgColor') || ''
  const flatColor = bgMode === 'custom' && bgColor ? bgColor : ''
  return useMemo(
    () => makeParallaxColors(theme.isDark, accent, alpha, glass, glassOpacity, glassBorder, glassTint, flatColor),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme.isDark, accent, alpha, glass, glassOpacity, glassBorder, glassTint, flatColor],
  )
}
