import { type NAV_ID_Type } from './constant'

/**
 * 主导航的 5 个 tab。
 * 竖屏底部 Dock 与横屏/平板左侧玻璃侧栏共用这份配置，
 * 保证两套导航的图标顺序、主题色完全一致（改一处两边同时生效）。
 */
export interface NavTabInfo {
  id: NAV_ID_Type
  icon: string
  /** 每个 tab 的主题色（选中态图标、文字、光晕都用它） */
  tint: string
}

export const NAV_TABS: readonly NavTabInfo[] = [
  { id: 'nav_songlist', icon: 'album', tint: '#EF6D61' }, // 珊瑚
  { id: 'nav_top', icon: 'leaderboard', tint: '#E7A13A' }, // 琥珀
  { id: 'nav_love', icon: 'love', tint: '#E878A6' }, // 粉
  { id: 'nav_search', icon: 'search-2', tint: '#3EAEBD' }, // 青
  { id: 'nav_setting', icon: 'setting', tint: '#8A96C6' }, // 淡紫蓝
]

/** 把 #RRGGBB 转成带透明度的 rgba，用于选中态的淡色底 */
export const tintAlpha = (hex: string, alpha: number) => {
  const v = hex.replace('#', '')
  const r = parseInt(v.slice(0, 2), 16)
  const g = parseInt(v.slice(2, 4), 16)
  const b = parseInt(v.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
