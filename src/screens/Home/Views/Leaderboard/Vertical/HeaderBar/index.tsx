import { forwardRef, useImperativeHandle, useState } from 'react'
import { View } from 'react-native'

import Text from '@/components/common/Text'
import { Chip } from '@/components/common/GlassUI'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { useSourceListI18n } from '@/components/SourceSelector'
import leaderboardState, { type Source } from '@/store/leaderboard/state'

export interface HeaderBarProps {
  onShowBound: () => void
  onSourceChange: (source: LX.OnlineSource) => void
}

export interface HeaderBarType {
  setBound: (source: LX.OnlineSource, id: string, name: string) => void
}

/** 各音源的品牌点色，用于胶囊前的小圆点 */
const SOURCE_DOT: Record<string, string> = {
  kw: '#4C7EF3',
  kg: '#F0554E',
  tx: '#8B7BF0',
  wy: '#35B7A8',
  mg: '#F0A23C',
  qs: '#2BC9C0',
  all: '#5A84E7',
  local: '#9AA0AE',
}

/**
 * 排行榜顶栏（对齐参考图）
 * 音源胶囊整行铺开、自动换行，选中项品牌色描边 + 淡底；
 * 下面一行灰字提示“长按榜单可播放或收藏”。
 */
export default forwardRef<HeaderBarType, HeaderBarProps>(({ onSourceChange }, ref) => {
  const c = useParallaxColors()
  const [source, setSource] = useState<Source>('kw')
  const sources = leaderboardState.sources
  const sourceList = useSourceListI18n(sources)

  useImperativeHandle(ref, () => ({
    setBound(nextSource) {
      setSource(nextSource)
    },
  }), [])

  return (
    <View style={styles.wrap}>
      <View style={styles.chips}>
        {sourceList.map(item => (
          <Chip
            key={item.action}
            label={item.label}
            active={source === item.action}
            dotColor={SOURCE_DOT[item.action] ?? c.accent}
            onPress={() => { if (item.action !== source) onSourceChange(item.action as LX.OnlineSource) }}
            style={styles.chip}
          />
        ))}
      </View>
      <Text size={11.5} color={c.label3} style={styles.hint}>长按榜单可播放或收藏</Text>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    paddingBottom: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 15,
    paddingTop: 2,
  },
  chip: {
    height: 40,
    borderRadius: 20,
    paddingHorizontal: 16,
  },
  hint: {
    paddingHorizontal: 17,
    paddingTop: 12,
    letterSpacing: 0.2,
  },
})
