import { memo } from 'react'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { cyclePlayMode, playModeIcon, showPlayModePicker } from '@/screens/PlayDetail/components/playMode'
import Btn from './Btn'

/** 点击弹出播放模式选择面板；长按仍可快捷循环切换 */
export default memo(() => {
  const mode = useSettingValue('player.togglePlayMethod')
  const t = useI18n()

  return (
    <Btn
      icon={playModeIcon(mode)}
      onPress={() => { void showPlayModePicker(mode, t) }}
      onLongPress={() => { cyclePlayMode(mode, t) }}
    />
  )
})
