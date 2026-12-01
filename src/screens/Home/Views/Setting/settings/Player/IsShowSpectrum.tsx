import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { memo } from 'react'
import { View } from 'react-native'
import { useSettingValue } from '@/store/setting/hook'

import CheckBoxItem from '../../components/CheckBoxItem'

const ToggleItem = ({ settingKey, label, defaultValue }: {
  settingKey: 'playDetail.isShowSpectrum' | 'playDetail.isShowAmbientGlow' | 'playDetail.isWaveProgressBar' | 'player.isZoomActiveLrc'
  label: string
  defaultValue: boolean
}) => {
  const value = useSettingValue(settingKey)
  const toggle = (enable: boolean) => {
    updateSetting({ [settingKey]: enable } as any)
  }
  return <CheckBoxItem check={value ?? defaultValue} onChange={toggle} label={label} />
}

export const IsShowAmbientGlow = memo(() => (
  <View style={styles.content}>
    <ToggleItem settingKey="playDetail.isShowAmbientGlow" label="封面氛围光" defaultValue />
  </View>
))

export const IsWaveProgressBar = memo(() => (
  <View style={styles.content}>
    <ToggleItem settingKey="playDetail.isWaveProgressBar" label="波形进度条" defaultValue />
  </View>
))

export const IsZoomActiveLrc = memo(() => (
  <View style={styles.content}>
    <ToggleItem settingKey="player.isZoomActiveLrc" label="当前歌词行放大" defaultValue />
  </View>
))

export default memo(() => {
  const isShowSpectrum = useSettingValue('playDetail.isShowSpectrum')
  const toggle = (enable: boolean) => {
    updateSetting({ 'playDetail.isShowSpectrum': enable })
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isShowSpectrum} onChange={toggle} label="播放页频谱动画" />
    </View>
  )
})


const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
