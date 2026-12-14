import { TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle, toast } from '@/utils/tools'
import { useMusicExistsList } from '@/store/list/hook'

export default ({ listInfo, onPress, musicInfo }: {
  listInfo: LX.List.MyListInfo
  onPress: (listInfo: LX.List.MyListInfo) => void
  musicInfo: LX.Music.MusicInfo
}) => {
  const c = useParallaxColors()
  const isExists = useMusicExistsList(listInfo, musicInfo)

  const handlePress = () => {
    if (isExists) {
      toast(global.i18n.t('list_add_tip_exists'))
      return
    }
    onPress(listInfo)
  }

  return (
    <TouchableOpacity
      style={[styles.row, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft, opacity: isExists ? 0.5 : 1 }]}
      activeOpacity={0.6}
      onPress={handlePress}
    >
      <View style={[styles.iconWrap, { backgroundColor: c.accentSoft }]}>
        <Icon name="list-order" size={14} color={c.accentText} />
      </View>
      <Text numberOfLines={1} size={13.5} color={c.label} style={styles.name}>{listInfo.name}</Text>
      {isExists ? <Text size={11} color={c.label3} style={styles.exists}>已在歌单</Text> : null}
    </TouchableOpacity>
  )
}

const styles = createStyle({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    fontWeight: '600',
  },
  exists: {
    marginRight: 2,
  },
})
