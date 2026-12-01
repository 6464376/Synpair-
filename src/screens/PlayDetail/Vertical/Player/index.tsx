import { memo, useRef } from 'react'
import { View } from 'react-native'

import SongInfo from './components/SongInfo'
import ActionRow from './components/ActionRow'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import PlaySettingsSheet, { type PlaySettingsSheetType } from '../../components/PlaySettingsSheet'
import { createStyle } from '@/utils/tools'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'

/**
 * 竖屏播放页控制区（对齐参考图）
 * 歌曲信息 → 功能行 → 进度条 → 队列/上一首/播放/下一首/播放设置
 */
export default memo(() => {
  const settingsRef = useRef<PlaySettingsSheetType>(null)

  return (
    <View style={styles.container} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
      <SongInfo />
      <ActionRow />
      <PlayInfo />
      <ControlBtn onOpenSettings={() => { settingsRef.current?.show() }} />
      <PlaySettingsSheet ref={settingsRef} />
    </View>
  )
})

const styles = createStyle({
  container: {
    flex: 0,
    width: '100%',
    paddingHorizontal: 18,
    paddingBottom: 16,
    paddingTop: 0,
    // 控制区整体上移
    marginTop: -34,
    flexDirection: 'column',
  },
})
