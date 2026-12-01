import { memo, useCallback, useState } from 'react'
import { View } from 'react-native'

import Status from './Status'
import { usePageVisible } from '@/store/common/hook'
import { COMPONENT_IDS } from '@/config/constant'

/**
 * 播放条副标题：一行歌词（跟随播放进度），风格与 iOS 液态玻璃播放条一致。
 * 只展示歌词/状态文案，不再叠进度条与时间轴。
 * 注意：不使用 flexGrow，播放条高度完全由封面决定，保持紧凑的迷你条。
 */

export default ({ isHome }: { isHome: boolean }) => {
  const [autoUpdate, setAutoUpdate] = useState(true)

  usePageVisible([COMPONENT_IDS.home], useCallback((visible) => {
    if (isHome) setAutoUpdate(visible)
  }, [isHome]))

  return (
    <View style={styles.status}>
      <Status autoUpdate={autoUpdate} />
    </View>
  )
}

const styles = {
  status: {
    flexShrink: 1,
    paddingRight: 5,
  },
}
