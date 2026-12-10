import { memo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useAppleColors, AM_FONT } from '../tokens'

type Song = LX.Music.MusicInfo

interface Props {
  song: Song
  index: number
  active?: boolean
  showCover?: boolean
  onPress: () => void
}

/**
 * Apple Music 风格歌曲行：序号/播放图标 + 歌名/歌手 + 时长，底部分隔线。
 * 供榜单详情、资料库、搜索结果共用。
 */
export default memo(({ song, index, active, showCover, onPress }: Props) => {
  const c = useAppleColors()
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      style={[styles.row, { borderBottomColor: c.separator }]}
    >
      <View style={styles.indexWrap}>
        {active
          ? <Icon name="play" size={13} color={c.accent} />
          : <Text size={AM_FONT.body} color={c.secondary} style={styles.index}>{index + 1}</Text>}
      </View>
      <View style={styles.info}>
        <Text size={AM_FONT.body} color={active ? c.accent : c.label} numberOfLines={1}>{song.name}</Text>
        <Text size={AM_FONT.subhead} color={c.secondary} numberOfLines={1} style={{ marginTop: 2 }}>{song.singer}</Text>
      </View>
      {song.interval
        ? <Text size={AM_FONT.subhead} color={c.secondary}>{song.interval}</Text>
        : null}
    </TouchableOpacity>
  )
})

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  indexWrap: {
    width: 32,
    alignItems: 'flex-start',
  },
  index: {
    fontVariant: ['tabular-nums'],
  },
  info: {
    flex: 1,
    paddingRight: 12,
  },
})
