import { useCallback, useEffect, useRef, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { GradientFill } from '@/components/common/GlassUI'
import { createStyle } from '@/utils/tools'
import { type BoardItem } from '@/store/leaderboard/state'
import { getBoardPreview, requestBoardPreview, subscribeBoardPreview } from '../boardsPreview'

/** 榜单卡片配色：与参考图一致的高饱和渐层（上浅下深） */
const PALETTE: Array<{ from: string, to: string }> = [
  { from: '#7C97FF', to: '#4A62D8' },
  { from: '#FF847C', to: '#D8433C' },
  { from: '#A88BFF', to: '#6A46D8' },
  { from: '#5FCFAE', to: '#1F8F78' },
  { from: '#FFB067', to: '#D9822B' },
  { from: '#7FB9FF', to: '#3B7BD0' },
  { from: '#F58BB8', to: '#C93F80' },
  { from: '#8FA9BC', to: '#4F6A7B' },
]

export interface ListItemProps {
  item: BoardItem
  index: number
  longPressIndex: number
  activeId: string
  onShowMenu: (id: string, name: string, index: number, position: { x: number, y: number, w: number, h: number }) => void
  onBoundChange: (item: BoardItem) => void
}

export default ({ item, activeId, index, longPressIndex, onBoundChange, onShowMenu }: ListItemProps) => {
  const cardRef = useRef<TouchableOpacity>(null)
  const [preview, setPreview] = useState<string[] | undefined>(() => getBoardPreview(item.id))
  const color = PALETTE[index % PALETTE.length]
  const active = activeId == item.id

  useEffect(() => {
    requestBoardPreview(item.id)
    setPreview(getBoardPreview(item.id))
    return subscribeBoardPreview(() => {
      const next = getBoardPreview(item.id)
      if (!next) return
      setPreview(prev => (prev && prev.length === next.length ? prev : next))
    })
  }, [item.id])

  const measure = useCallback(() => {
    cardRef.current?.measure((fx, fy, width, height, px, py) => {
      onShowMenu(item.id, item.name, index, { x: Math.ceil(px), y: Math.ceil(py), w: Math.ceil(width), h: Math.ceil(height) })
    })
  }, [index, item.id, item.name, onShowMenu])

  const rows = preview ?? []

  return (
    <TouchableOpacity
      ref={cardRef}
      activeOpacity={0.86}
      style={[styles.card, active ? styles.cardActive : null, index === longPressIndex ? { opacity: 0.86 } : null]}
      onPress={() => { onBoundChange(item) }}
      onLongPress={measure}
      delayLongPress={360}
    >
      <GradientFill from={color.from} to={color.to} />
      {/* 右上角柔光，模拟参考图里的斜向高光 */}
      <View style={styles.glow} pointerEvents="none" />

      <View style={styles.head}>
        <Text style={styles.name} size={16.5} color="#fff" numberOfLines={2}>{item.name}</Text>
        {active ? <View style={styles.activeDot} /> : null}
      </View>

      <View style={styles.trackList}>
        {rows.length
          ? rows.map((name, i) => (
            <View key={`${item.id}_${i}`} style={styles.trackRow}>
              <View style={styles.trackIndex}>
                <Text size={9.5} color="#fff" style={styles.trackIndexText}>{i + 1}</Text>
              </View>
              <Text size={11.5} color="rgba(255,255,255,0.95)" style={styles.trackName} numberOfLines={1}>{name}</Text>
            </View>
          ))
          : [0, 1, 2].map(i => (
            <View key={`${item.id}_skeleton_${i}`} style={styles.trackRow}>
              <View style={styles.trackIndex}>
                <Text size={9.5} color="rgba(255,255,255,0.75)" style={styles.trackIndexText}>{i + 1}</Text>
              </View>
              <View style={[styles.skeleton, { width: i === 0 ? '72%' : i === 1 ? '58%' : '64%' }]} />
            </View>
            ))}
      </View>
    </TouchableOpacity>
  )
}

const styles = createStyle({
  card: {
    width: '48.2%',
    minHeight: 188,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingTop: 14,
    paddingBottom: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  cardActive: {
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  glow: {
    position: 'absolute',
    top: -54,
    right: -40,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  head: {
    minHeight: 42,
  },
  name: {
    fontWeight: '800',
    letterSpacing: 0.2,
    paddingRight: 14,
  },
  activeDot: {
    position: 'absolute',
    top: 6,
    right: 2,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  trackList: {
    marginTop: 10,
    gap: 6,
  },
  trackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 30,
    borderRadius: 15,
    paddingLeft: 5,
    paddingRight: 10,
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.20)',
  },
  trackIndex: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackIndexText: {
    fontWeight: '700',
  },
  trackName: {
    flex: 1,
  },
  skeleton: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
})
