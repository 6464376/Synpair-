import { memo } from 'react'
import { View, TouchableOpacity } from 'react-native'
import { createStyle } from '@/utils/tools'
import { type ListInfoItem } from '@/store/songlist/state'
import Text from '@/components/common/Text'
import { scaleSizeW } from '@/utils/pixelRatio'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import Image from '@/components/common/Image'

const gap = scaleSizeW(15)
export default memo(({ item, index, width, showSource, onPress }: {
  item: ListInfoItem
  index: number
  showSource: boolean
  width: number
  onPress: (item: ListInfoItem, index: number) => void
}) => {
  const itemWidth = width - gap
  const handlePress = () => {
    onPress(item, index)
  }
  return (
    item.source
      ? (
          <View style={{ ...styles.listItem, width: itemWidth }}>
            <TouchableOpacity activeOpacity={0.72} onPress={handlePress} style={styles.coverWrap}>
              <Image
                url={item.img}
                nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`}
                style={{ width: itemWidth, height: itemWidth, borderRadius: 16 }}
              />
              { showSource
                ? (
                  <View style={styles.sourceLabel}>
                    <Text size={9} color="#fff">{item.source}</Text>
                  </View>
                )
                : null }
            </TouchableOpacity>
            <TouchableOpacity activeOpacity={0.72} onPress={handlePress}>
              <Text style={styles.listItemTitle} size={13} numberOfLines={2}>{item.name}</Text>
            </TouchableOpacity>
          </View>
        )
      : <View style={{ ...styles.listItem, width: itemWidth }} />
  )
})

const styles = createStyle({
  listItem: {
    margin: 8,
  },
  coverWrap: {
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 7,
  },
  sourceLabel: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingLeft: 6,
    paddingRight: 6,
    paddingVertical: 1.5,
    borderRadius: 7,
    backgroundColor: 'rgba(0, 0, 0, 0.34)',
  },
  listItemTitle: {
    fontWeight: '600',
    lineHeight: 17.5,
    marginBottom: 6,
    paddingHorizontal: 1,
  },
})
