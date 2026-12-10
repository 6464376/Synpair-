import { useSettingValue } from './setting/hook'

export type UiStyle = LX.AppSetting['ui.style']

/**
 * 读取当前界面风格（界面一 Synpair / 界面二 Apple Music）。
 * 通过 useSettingValue 订阅 configUpdated，切换后所有组件即时重渲染。
 */
export const useUiStyle = (): UiStyle => {
  const style = useSettingValue('ui.style')
  return style === 'apple' ? 'apple' : 'synpair'
}

/** 是否处于界面二（高仿 Apple Music）风格 */
export const useIsAppleStyle = (): boolean => {
  return useUiStyle() === 'apple'
}
