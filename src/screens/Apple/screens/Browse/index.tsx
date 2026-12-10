import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useStatusbarHeight } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { registerBackInterceptor } from '@/core/backHandler'
import { getBoardsList, getListDetail } from '@/core/leaderboard'
import boardState, { type BoardItem } from '@/store/leaderboard/state'
import { getBoardPreview, requestBoardPreview, subscribeBoardPreview } from '@/screens/Home/Views/Leaderboard/boardsPreview'
import { getLeaderboardSetting, saveLeaderboardSetting } from '@/utils/data'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'
import { useSourceListI18n } from '@/components/SourceSelector'
import BigHeader from '../../components/BigHeader'
import SongRow from '../../components/SongRow'
import { useAppleColors, AM_FONT, AM_SPACE, AM_RADIUS, type AppleColors } from '../../tokens'

type Song = LX.Music.MusicInfoOnline

/** 榜单卡渐层配色（与参考图一致的高饱和渐层） */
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

/** 榜单卡片：渐变色底 + 榜单名 + 前三首预览 */
const BoardCard = ({ item, index, width, onPress, c }: {
  item: BoardItem
  index: number
  width: number
  onPress: () => void
  c: AppleColors
}) => {
  const color = PALETTE[index % PALETTE.length]
  const [preview, setPreview] = useState<string[] | undefined>(() => getBoardPreview(item.id))
  useEffect(() => {
    requestBoardPreview(item.id)
    setPreview(getBoardPreview(item.id))
    return subscribeBoardPreview(() => {
      const next = getBoardPreview(item.id)
      if (next) setPreview(prev => (prev && prev.length === next.length ? prev : next))
    })
  }, [item.id])

  const rows = preview ?? []
  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[styles.boardCard, { width, backgroundColor: color.from }]}
    >
      <View style={styles.boardGlow} pointerEvents="none" />
      <Text size={AM_FONT.subhead} color="#fff" style={styles.boardName} numberOfLines={2}>{item.name}</Text>
      <View style={styles.boardTracks}>
        {rows.length
          ? rows.map((name, i) => (
            <View key={`${item.id}_${i}`} style={styles.boardTrackRow}>
              <Text size={10} color="rgba(255,255,255,0.85)" style={styles.boardTrackIndex}>{i + 1}</Text>
              <Text size={11.5} color="rgba(255,255,255,0.95)" style={styles.boardTrackName} numberOfLines={1}>{name}</Text>
            </View>
          ))
          : [0, 1, 2].map(i => (
            <View key={`${item.id}_s_${i}`} style={styles.boardTrackRow}>
              <Text size={10} color="rgba(255,255,255,0.75)" style={styles.boardTrackIndex}>{i + 1}</Text>
              <View style={[styles.boardSkeleton, { width: i === 0 ? '72%' : i === 1 ? '58%' : '64%' }]} />
            </View>
          ))}
      </View>
    </TouchableOpacity>
  )
}

export default () => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const [source, setSource] = useState<LX.OnlineSource>('kw')
  const [boards, setBoards] = useState<BoardItem[]>([])
  const [opened, setOpened] = useState<BoardItem | null>(null)
  const [songs, setSongs] = useState<Song[]>([])
  const [loadingSongs, setLoadingSongs] = useState(false)

  const sources = boardState.sources
  const sourceList = useSourceListI18n(sources)

  const loadBoards = useCallback((nextSource: LX.OnlineSource) => {
    void getBoardsList(nextSource).then(list => {
      setBoards(list)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    void getLeaderboardSetting().then(({ source: s }) => {
      setSource(s)
      loadBoards(s)
    })
  }, [loadBoards])

  const handleSourceChange = useCallback((next: LX.OnlineSource) => {
    setSource(next)
    setOpened(null)
    loadBoards(next)
  }, [loadBoards])

  const openBoard = useCallback((item: BoardItem) => {
    setOpened(item)
    setLoadingSongs(true)
    void saveLeaderboardSetting({ source, boardId: item.id })
    void getListDetail(item.id, 1).then(res => {
      setSongs(res.list ?? [])
    }).catch(() => {}).finally(() => setLoadingSongs(false))
  }, [source])

  const playSong = useCallback((index: number) => {
    if (!opened || !songs[index]) return
    void setTempList(`board__${opened.id}`, [...songs]).then(() => {
      void playList(LIST_IDS.TEMP, index)
    })
  }, [opened, songs])

  // 榜单详情打开时，拦截系统返回，先退回榜单墙而不是切走标签
  useEffect(() => {
    if (!opened) return
    return registerBackInterceptor({ priority: 10, handle: () => { setOpened(null); return true } })
  }, [opened])

  // 双列榜单墙（Apple Music 浏览网格：左右两列，信息密度更高）
  const { width: winWidth } = useWindowSize()
  const cardWidth = Math.floor((winWidth - AM_SPACE.page * 2 - AM_SPACE.railGap) / 2)

  // 榜单详情（歌曲列表）
  if (opened) {
    return (
      <View style={{ flex: 1 }}>
        <View style={[styles.detailHead, { paddingTop: statusBarHeight + 10 }]}>
          <TouchableOpacity onPress={() => { setOpened(null) }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="chevron-left-2" size={24} color={c.label} />
          </TouchableOpacity>
          <Text size={AM_FONT.title} color={c.label} style={styles.detailTitle} numberOfLines={1}>{opened.name}</Text>
        </View>
        <FlatList
          data={songs}
          keyExtractor={(item, i) => `${item.source}_${item.id}_${i}`}
          renderItem={({ item, index }) => (
            <SongRow song={item} index={index} onPress={() => { playSong(index) }} />
          )}
          ListEmptyComponent={loadingSongs
            ? <Text size={AM_FONT.caption} color={c.tertiary} style={{ padding: 20 }}>加载中…</Text>
            : <Text size={AM_FONT.caption} color={c.tertiary} style={{ padding: 20 }}>这个榜单暂时没有歌曲</Text>}
          contentContainerStyle={{ paddingBottom: 130 }}
        />
      </View>
    )
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        <BigHeader title="浏览" subtitle="排行榜" />

        {/* 音源胶囊 */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRail}>
          {sourceList.map(item => {
            const active = item.action === source
            return (
              <TouchableOpacity
                key={String(item.action)}
                activeOpacity={0.7}
                onPress={() => { if (item.action !== source) handleSourceChange(item.action as LX.OnlineSource) }}
                style={[styles.chip, { backgroundColor: active ? c.accent : c.fill }]}
              >
                <Text size={AM_FONT.subhead} color={active ? '#fff' : c.label} style={active ? styles.chipTextActive : undefined}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>

        {/* 榜单墙 */}
        <View style={styles.boardGrid}>
          {boards.map((item, index) => (
            <BoardCard key={item.id} item={item} index={index} width={cardWidth} onPress={() => { openBoard(item) }} c={c} />
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  chipRail: {
    paddingHorizontal: AM_SPACE.page,
    gap: 8,
    paddingBottom: AM_SPACE.sectionHead,
  },
  chip: {
    height: 32,
    paddingHorizontal: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTextActive: {
    fontWeight: '700',
  },
  boardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: AM_SPACE.page,
    gap: AM_SPACE.railGap,
  },
  boardCard: {
    minHeight: 188,
    borderRadius: AM_RADIUS.large,
    paddingHorizontal: 13,
    paddingTop: 14,
    paddingBottom: 12,
    marginBottom: 4,
    overflow: 'hidden',
  },
  boardGlow: {
    position: 'absolute',
    top: -54,
    right: -40,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  boardName: {
    fontWeight: '800',
    paddingRight: 14,
  },
  boardTracks: {
    marginTop: 10,
    gap: 6,
  },
  boardTrackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 28,
    borderRadius: 14,
    paddingLeft: 8,
    paddingRight: 10,
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.20)',
  },
  boardTrackIndex: {
    width: 16,
    fontWeight: '700',
  },
  boardTrackName: {
    flex: 1,
  },
  boardSkeleton: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.34)',
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: AM_SPACE.page,
    paddingBottom: 12,
  },
  detailTitle: {
    flex: 1,
    fontWeight: '900',
  },
})
