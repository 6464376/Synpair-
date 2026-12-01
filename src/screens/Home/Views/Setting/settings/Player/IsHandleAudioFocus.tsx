import { updateSetting } from '@/core/common'
import { useI18n } from '@/lang'
import { createStyle, toast } from '@/utils/tools'
import { memo } from 'react'
import { View } from 'react-native'
import TrackPlayer from 'react-native-track-player'
import { useSettingValue } from '@/store/setting/hook'


import CheckBoxItem from '../../components/CheckBoxItem'

/**
 * 音频焦点开关
 *
 * 以前这个开关只写进 setupPlayer 的参数里，播放器已经创建好之后再改完全没反应，
 * 必须杀进程重开才生效，看起来就像「有这个选项但没用」。
 * 现在原生侧补了 setAudioFocusEnabled，改完立刻写回 ExoPlayer 的音频属性：
 * 关掉之后就不再申请音频焦点，可以和抖音 / 视频等其他应用同时外放。
 */
export default memo(() => {
  const t = useI18n()
  const isHandleAudioFocus = useSettingValue('player.isHandleAudioFocus')
  const setHandleAudioFocus = (isHandleAudioFocus: boolean) => {
    updateSetting({ 'player.isHandleAudioFocus': isHandleAudioFocus })
    // 播放器还没初始化时静默跳过，下次启动会按新设置创建
    void (TrackPlayer as unknown as {
      setAudioFocusEnabled?: (enabled: boolean) => Promise<boolean>
    }).setAudioFocusEnabled?.(isHandleAudioFocus).catch(() => {})
    toast(isHandleAudioFocus ? '已开启：其他应用播放时会自动暂停' : '已关闭：可与其他应用同时外放', 'short')
  }

  return (
    <View style={styles.content}>
      <CheckBoxItem check={isHandleAudioFocus} onChange={setHandleAudioFocus} label={t('setting_play_handle_audio_focus')} />
    </View>
  )
})


const styles = createStyle({
  content: {
    marginTop: 5,
  },
})
