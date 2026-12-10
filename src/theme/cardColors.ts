/**
 * 卡片实色配色工具。
 *
 * ProNotes 的做法是：每张卡有独立 tint，但卡面本身是高不透明度的
 * surface+tint 混合色，这样叠压时不会透出下层文字。Synpair 沿用这个思路，
 * 把原来半透明磨砂玻璃卡改成实色卡，并按卡片序号分配不同颜色。
 */

/** 逐卡轮转的强调色：设置首页直接用 PanelMeta.color，列表用这套 */
export const CARD_ACCENTS = [
  '#4E7FE8', // 蓝
  '#31A98B', // 青绿
  '#E08A4C', // 橙
  '#9A6FD8', // 紫
  '#DB6F91', // 玫红
  '#D0A83C', // 金
  '#4FA3CF', // 湖蓝
  '#7C8BC4', // 靛蓝
] as const

const LIGHT_BASE = '#F7F9FD'
const DARK_BASE = '#303238'

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

const parseHex = (hex: string): [number, number, number] | null => {
  const m = /^#?([\da-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const toHex = (rgb: [number, number, number]) => rgb
  .map(v => Math.round(clamp01(v / 255) * 255).toString(16).padStart(2, '0'))
  .join('')

/** 把两个 hex 颜色按比例混合，ratio=1 时返回 a */
export const mixColor = (a: string, b: string, ratio: number): string => {
  const ca = parseHex(a)
  const cb = parseHex(b)
  if (!ca || !cb) return a
  const r = clamp01(ratio)
  return `#${toHex([
    ca[0] * r + cb[0] * (1 - r),
    ca[1] * r + cb[1] * (1 - r),
    ca[2] * r + cb[2] * (1 - r),
  ])}`
}

/** 由强调色得到高不透明度的卡面实色（亮/暗主题各自一套） */
export const solidCardColor = (accent: string, isDark: boolean): string => {
  // 再提高强调色占比：用户反馈歌单卡颜色仍偏淡。亮色 32%、暗色 40%。
  // 卡面为实色不透明，堆叠时完整盖住下层；主题文字色在其上对比度足够。
  return mixColor(accent, isDark ? DARK_BASE : LIGHT_BASE, isDark ? 0.40 : 0.32)
}

/** 按序号取强调色 */
export const accentForIndex = (index: number): string => CARD_ACCENTS[((index % CARD_ACCENTS.length) + CARD_ACCENTS.length) % CARD_ACCENTS.length]
