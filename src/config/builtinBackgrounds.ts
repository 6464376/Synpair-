/**
 * 内置背景图（纯色）
 *
 * 这些背景以 `builtin:*` 形式写入 `theme.customBgImage`，在 PageContent 里
 * 渲染成整屏纯色，不走彩色光斑层，保证「纯白就是纯白、纯红就是纯红」。
 */

export interface BuiltinBackground {
  /** 存储键（写入 theme.customBgImage） */
  key: string
  /** 显示名 */
  label: string
  /** 纯色 */
  color: string
}

export const BUILTIN_BACKGROUNDS: BuiltinBackground[] = [
  { key: 'builtin:pure-white', label: '高级纯白', color: '#FFFFFF' },
  { key: 'builtin:pure-red', label: '高级纯红', color: '#C1272D' },
  { key: 'builtin:pure-gray', label: '高级灰', color: '#8E8E93' },
]

export const isBuiltinBg = (value: string): boolean =>
  BUILTIN_BACKGROUNDS.some(item => item.key === value)

export const builtinBgColor = (value: string): string =>
  BUILTIN_BACKGROUNDS.find(item => item.key === value)?.color ?? ''
