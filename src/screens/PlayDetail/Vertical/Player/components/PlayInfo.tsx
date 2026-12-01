import { memo } from 'react'
import { View } from 'react-native'

import Progress from '@/components/player/ProgressBar'
import WaveProgress from '@/components/player/WaveProgressBar'
import Status from './Status'
import Text from '@/components/common/Text'
import { useProgress } from '@/store/player/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { createStyle } from '@/utils/tools'
import { useBufferProgress } from '@/plugins/player'

/**
 * 进度区（对齐参考图）：细进度条/波形条 + 左右小号时间 + 中间状态提示
 */
export default memo(() => {
  const c = useParallaxColors()
  const { maxPlayTimeStr, nowPlayTimeStr, progress, maxPlayTime } = useProgress()
  const buffered = useBufferProgress()
  const isWave = useSettingValue('playDetail.isWaveProgressBar')
  const Bar = isWave ? WaveProgress : Progress

  return (
    <View style={styles.container}>
      <View style={styles.progress}>
        <Bar progress={progress} duration={maxPlayTime} buffered={buffered} />
      </View>
      <View style={styles.info}>
        <Text size={11} color={c.label3} style={styles.time}>{nowPlayTimeStr}</Text>
        <View style={styles.status}>
          <Status />
        </View>
        <Text size={11} color={c.label3} style={styles.time}>{maxPlayTimeStr}</Text>
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingTop: 6,
  },
  progress: {
    flexDirection: 'column',
    justifyContent: 'center',
  },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 1,
  },
  time: {
    minWidth: 38,
    fontWeight: '500',
  },
  status: {
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    paddingRight: 10,
  },
})
