import type { ImageSourcePropType } from 'react-native'

export type AppIconKey = LX.AppSetting['theme.appIcon']

/**
 * 软件图标 → 图片资源的统一映射。
 * 设置页顶部固定卡片、更换图标面板共用这一份，保证图标切换后各处显示一致。
 */
export const APP_ICON_SOURCES: Record<AppIconKey, ImageSourcePropType> = {
  default: require('@/resources/images/app_icons/icon_heart.png'),
  sy: require('@/resources/images/app_icons/icon_sy.png'),
  waveform: require('@/resources/images/app_icons/icon_waveform.png'),
  note: require('@/resources/images/app_icons/icon_note.png'),
  heart: require('@/resources/images/app_icons/icon_heart.png'),
  infinity: require('@/resources/images/app_icons/icon_infinity.png'),
}

export const getAppIconSource = (id?: string): ImageSourcePropType =>
  (id && id in APP_ICON_SOURCES) ? APP_ICON_SOURCES[id as AppIconKey] : APP_ICON_SOURCES.default
