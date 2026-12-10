import { useTheme } from '@/store/theme/hook'

/**
 * Apple Music 设计 token（独立于界面一的玻璃拟态体系）。
 * 界面二走 iOS 系统级视觉：纯白/纯黑底、系统灰文字、大红强调色、
 * 大标题、分组列表、系统分隔线。不依赖 useParallaxColors 的 glass 系列。
 */

/** Apple Music 品牌红 */
export const APPLE_RED = '#FA2D48'

export interface AppleColors {
  /** 品牌强调色（红） */
  accent: string
  /** 页面纯色底 */
  background: string
  /** 分组底（设置页/列表底） */
  groupedBackground: string
  /** 卡片 / 浮层实底 */
  card: string
  /** 主要文字 */
  label: string
  /** 次要文字 */
  secondary: string
  /** 三级文字 */
  tertiary: string
  /** 系统分隔线 */
  separator: string
  /** 半透明填充（搜索框底、图标底） */
  fill: string
  /** 浅色填充（选中高亮底） */
  fill2: string
}

export const appleColors = (isDark: boolean): AppleColors => ({
  accent: APPLE_RED,
  background: isDark ? '#000000' : '#FFFFFF',
  groupedBackground: isDark ? '#1C1C1E' : '#F2F2F7',
  card: isDark ? '#1C1C1E' : '#FFFFFF',
  label: isDark ? '#FFFFFF' : '#1C1C1E',
  secondary: isDark ? '#AEAEB2' : '#6C6C70',
  tertiary: isDark ? '#6C6C70' : '#AEAEB2',
  separator: isDark ? 'rgba(84, 84, 88, 0.60)' : 'rgba(60, 60, 67, 0.29)',
  fill: isDark ? 'rgba(120, 120, 128, 0.24)' : 'rgba(120, 120, 128, 0.12)',
  fill2: isDark ? 'rgba(120, 120, 128, 0.32)' : 'rgba(120, 120, 128, 0.18)',
})

export const useAppleColors = (): AppleColors => {
  const theme = useTheme()
  return appleColors(theme.isDark)
}

/** 字号（SF 风格：大标题超大、正文偏大、注释偏小） */
export const AM_FONT = {
  /** 大标题 */
  title: 34,
  /** 区块标题 */
  headline: 22,
  /** 正文 */
  body: 17,
  /** 副标题 */
  subhead: 15,
  /** 说明 */
  caption: 13,
  /** 角标 */
  footnote: 11,
} as const

/** 间距（Apple 留白较大） */
export const AM_SPACE = {
  page: 20,
  section: 28,
  sectionHead: 18,
  item: 16,
  railGap: 16,
} as const

/** 圆角 */
export const AM_RADIUS = {
  tile: 10,
  card: 12,
  large: 18,
  full: 999,
} as const
