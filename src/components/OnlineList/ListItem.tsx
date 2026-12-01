import { memo, useRef } from 'react'
import { StyleSheet, View, TouchableOpacity } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { scaleSizeH } from '@/utils/pixelRatio'
import { LIST_ITEM_HEIGHT } from '@/config/constant'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle, type RowInfo } from '@/utils/tools'

export const ITEM_HEIGHT = scaleSizeH(LIST_ITEM_HEIGHT)

const useQualityTag = (musicInfo: LX.Music.MusicInfoOnline) => {
  const t = useI18n()
  let text = ''
  if (musicInfo.meta._qualitys.flac24bit) {
    text = t('quality_lossless_24bit')
  } else if (musicInfo.meta._qualitys.flac ?? musicInfo.meta._qualitys.ape) {
    text = t('quality_lossless')
  } else if (musicInfo.meta._qualitys['320k']) {
    text = t('quality_high_quality')
  }
  return text
}

/**
 * 在线歌曲行（Synpair 风格）
 * 完全替换洛雪原生行：序号改成弱化数字、标题 15/600、副信息 11.5，
 * 选中态用品牌色柔光底，行间用发丝线分隔，不再出现原生方块质感。
 */
export default memo(({ item, index, showSource, onPress, onLongPress, onShowMenu, selectedList, rowInfo, isShowAlbumName, isShowInterval }: {
  item: LX.Music.MusicInfoOnline
  index: number
  showSource?: boolean
  onPress: (item: LX.Music.MusicInfoOnline, index: number) => void
  onLongPress: (item: LX.Music.MusicInfoOnline, index: number) => void
  onShowMenu: (item: LX.Music.MusicInfoOnline, index: number, position: { x: number, y: number, w: number, h: number }) => void
  selectedList: LX.Music.MusicInfoOnline[]
  rowInfo: RowInfo
  isShowAlbumName: boolean
  isShowInterval: boolean
}) => {
  const c = useParallaxColors()

  const isSelected = selectedList.includes(item)

  const moreButtonRef = useRef<TouchableOpacity>(null)
  const handleShowMenu = () => {
    if (moreButtonRef.current?.measure) {
      moreButtonRef.current.measure((fx, fy, width, height, px, py) => {
        onShowMenu(item, index, { x: Math.ceil(px), y: Math.ceil(py), w: Math.ceil(width), h: Math.ceil(height) })
      })
    }
  }
  const qualityTag = useQualityTag(item)

  const singer = `${item.singer}${isShowAlbumName && item.meta.albumName ? ` · ${item.meta.albumName}` : ''}`

  return (
    <View style={{ ...styles.listItem, width: rowInfo.rowWidth, height: ITEM_HEIGHT }}>
      <View style={[styles.selBg, isSelected ? { backgroundColor: c.accentSoft } : null]} />
      <TouchableOpacity
        style={styles.listItemLeft}
        activeOpacity={0.65}
        onPress={() => { onPress(item, index) }}
        onLongPress={() => { onLongPress(item, index) }}
      >
        <Text style={styles.sn} size={12} color={isSelected ? c.accentText : c.label3}>{index + 1}</Text>
        <View style={styles.itemInfo}>
          <Text size={15} color={isSelected ? c.accentText : c.label} numberOfLines={1}>{item.name}</Text>
          <View style={styles.listItemSingle}>
            {qualityTag ? (
              <View style={[styles.tag, { borderColor: c.accent }]}>
                <Text size={8.5} color={c.accentText} style={styles.tagText}>{qualityTag}</Text>
              </View>
            ) : null}
            {showSource ? (
              <View style={[styles.tag, { borderColor: c.separatorStrong }]}>
                <Text size={8.5} color={c.label3} style={styles.tagText}>{item.source.toUpperCase()}</Text>
              </View>
            ) : null}
            <Text style={styles.listItemSingleText} size={11.5} color={c.label2} numberOfLines={1}>{singer}</Text>
          </View>
        </View>
        {
          isShowInterval ? (
            <Text size={11} color={c.label3} numberOfLines={1}>{item.interval}</Text>
          ) : null
        }
      </TouchableOpacity>
      <TouchableOpacity onPress={handleShowMenu} ref={moreButtonRef} style={styles.moreButton} hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}>
        <View style={[styles.moreIcon, { backgroundColor: c.fill }]}>
          <Icon name="dots-vertical" size={15} color={c.label2} />
        </View>
      </TouchableOpacity>
      <View style={[styles.divider, { backgroundColor: c.separator }]} />
    </View>
  )
}, (prevProps, nextProps) => {
  return !!(prevProps.item === nextProps.item &&
    prevProps.index === nextProps.index &&
    prevProps.isShowAlbumName === nextProps.isShowAlbumName &&
    prevProps.isShowInterval === nextProps.isShowInterval &&
    nextProps.selectedList.includes(nextProps.item) == prevProps.selectedList.includes(prevProps.item)
  )
})

const styles = createStyle({
  listItem: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    paddingRight: 2,
    alignItems: 'center',
  },
  selBg: {
    ...StyleSheet.absoluteFillObject,
    marginHorizontal: 10,
    marginVertical: 2,
    borderRadius: 14,
  },
  listItemLeft: {
    flex: 1,
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
  },
  sn: {
    width: 26,
    textAlign: 'left',
  },
  itemInfo: {
    flexGrow: 1,
    flexShrink: 1,
    paddingRight: 2,
  },
  listItemSingle: {
    paddingTop: 3,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  listItemSingleText: {
    flexGrow: 0,
    flexShrink: 1,
  },
  tag: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    paddingHorizontal: 3.5,
    paddingVertical: 0.5,
  },
  tagText: {
    fontWeight: '600',
  },
  moreButton: {
    height: '80%',
    paddingLeft: 10,
    paddingRight: 10,
    justifyContent: 'center',
  },
  moreIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    position: 'absolute',
    left: 38,
    right: 46,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
    opacity: 0.7,
  },
})
