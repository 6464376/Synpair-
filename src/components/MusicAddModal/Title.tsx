import { View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

/**
 * 「添加/移动到歌单」弹窗里的歌曲副标题：一行图标 + 歌名 + 歌手，
 * 让用户确认正在操作的到底是哪首歌。
 */
export default ({ musicInfo }: { musicInfo: LX.Music.MusicInfo }) => {
  const c = useParallaxColors()
  return (
    <View style={styles.row}>
      <Icon name="add-music" size={14} color={c.accentText} />
      <Text numberOfLines={1} size={12.5} color={c.label2} style={styles.name}>{musicInfo.name}</Text>
      {musicInfo.singer ? <Text numberOfLines={1} size={11} color={c.label3} style={styles.singer}>{musicInfo.singer}</Text> : null}
    </View>
  )
}

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 12,
  },
  name: {
    flexShrink: 1,
    fontWeight: '600',
  },
  singer: {
    flexShrink: 1,
  },
})
