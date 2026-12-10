import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Animated,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'

import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import MusicPic from '@/components/common/MusicPic'
import { useStatusbarHeight } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import { getList } from '@/core/songlist'
import songlistState, { type ListInfoItem, type SortInfo, type Source } from '@/store/songlist/state'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { getBoardsList, getListDetail } from '@/core/leaderboard'
import { getPlayHistory, subscribePlayHistory, type PlayHistoryItem } from '@/core/playHistory'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'
import { useSourceListI18n } from '@/components/SourceSelector'
import { useAppleColors, AM_FONT, AM_SPACE, AM_RADIUS, type AppleColors } from '../../tokens'

const PAGE_PADDING = AM_SPACE.page
const RAIL_GAP = AM_SPACE.railGap
const RECOMMEND_COUNT = 15

type OnlineSong = LX.Music.MusicInfoOnline

const pickSorts = (source: Source) => {
  const list = songlistState.sortList[source] ?? []
  if (!list.length) return { recommend: undefined, latest: undefined, hot: undefined, latestPage: 1 }
  const byTid = (tid: SortInfo['tid']) => list.find(s => s.tid === tid)
  const used = new Set<string>()
  const take = (sort: SortInfo | undefined): SortInfo | undefined => {
    if (!sort) return undefined
    const key = String(sort.id)
    if (used.has(key)) return undefined
    used.add(key)
    return sort
  }
  const hot = take(byTid('hot') ?? list[list.length - 1])
  const latest = take(byTid('new') ?? byTid('rise') ?? byTid('hot_collect') ?? list[0])
  const recommend = take(byTid('recommend') ?? list[0]) ?? hot ?? latest
  const latestPage = latest ? 1 : 2
  return { recommend, latest: latest ?? hot, hot, latestPage }
}

const recommendCache = new Map<string, OnlineSong[]>()

/** 区块标题（Apple 大标题风格） */
const SectionHead = ({ title, actionText, onAction, c }: { title: string, actionText?: string, onAction?: () => void, c: AppleColors }) => (
  <View style={styles.sectionHead}>
    <Text size={AM_FONT.headline} color={c.label} style={styles.sectionTitle}>{title}</Text>
    {actionText
      ? (
        <TouchableOpacity onPress={onAction} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text size={AM_FONT.caption} color={c.accent} style={styles.sectionAction}>{actionText}</Text>
        </TouchableOpacity>
        )
      : null}
  </View>
)

export default () => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const windowSize = useWindowSize()
  const scrollY = useRef(new Animated.Value(0)).current

  const [source, setSource] = useState<Source>('kw')
  const [refreshing, setRefreshing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [recommend, setRecommend] = useState<ListInfoItem[]>([])
  const [latest, setLatest] = useState<ListInfoItem[]>([])
  const [hot, setHot] = useState<ListInfoItem[]>([])
  const [recSongs, setRecSongs] = useState<OnlineSong[]>([])
  const [recent, setRecent] = useState<PlayHistoryItem[]>(getPlayHistory)

  const reqIdRef = useRef(0)
  const recReqIdRef = useRef(0)

  const sources = songlistState.sources
  const sourceList = useSourceListI18n(sources)

  // 顶部大标题滚动收起：滚动时上移 + 缩小 + 淡出
  const headerTranslateY = scrollY.interpolate({ inputRange: [0, 70], outputRange: [0, -44], extrapolate: 'clamp' })
  const headerScale = scrollY.interpolate({ inputRange: [0, 70], outputRange: [1, 0.82], extrapolate: 'clamp' })
  const headerOpacity = scrollY.interpolate({ inputRange: [0, 40], outputRange: [1, 0], extrapolate: 'clamp' })

  const contentWidth = windowSize.width
  const cardWidth = useMemo(() => Math.floor((contentWidth - PAGE_PADDING * 2 - RAIL_GAP * 2) / 3), [contentWidth])
  const recentWidth = useMemo(() => Math.round((contentWidth - PAGE_PADDING * 2 - RAIL_GAP * 2) / 2.9), [contentWidth])

  useEffect(() => subscribePlayHistory(() => { setRecent(getPlayHistory()) }), [])

  const loadAll = useCallback(async (nextSource: Source, isRefresh = false) => {
    const sorts = pickSorts(nextSource)
    const reqId = ++reqIdRef.current
    setLoading(true)
    const resultCache = new Map<string, ListInfoItem[]>()
    const fetchSafe = async (sort: SortInfo | undefined, page = 1): Promise<ListInfoItem[]> => {
      if (!sort) return []
      const cacheKey = `${sort.id}__${page}`
      if (resultCache.has(cacheKey)) return resultCache.get(cacheKey)!
      let list: ListInfoItem[] = []
      try {
        const res = await getList(nextSource, '', sort.id, page, isRefresh)
        list = res?.list ?? []
      } catch { /* 忽略，保持该栏为空 */ }
      resultCache.set(cacheKey, list)
      return list
    }
    const recommendList = await fetchSafe(sorts.recommend)
    let latestList = await fetchSafe(sorts.latest, sorts.latestPage)
    const hotList = await fetchSafe(sorts.hot)
    if (reqId !== reqIdRef.current) return
    if (latestList.length && hotList.length &&
        latestList.slice(0, 3).every((item, i) => hotList[i]?.id === item.id)) {
      latestList = hotList.slice(Math.min(Math.ceil(hotList.length / 2), hotList.length - 1))
    } else if (!latestList.length && hotList.length > 1) {
      latestList = hotList.slice(Math.min(Math.ceil(hotList.length / 2), hotList.length - 1))
    }
    const recommendPick = (recommendList.length ? recommendList : (hotList.length ? hotList : latestList)).slice(0, 3)
    setRecommend(recommendPick)
    setLatest(latestList)
    setHot(hotList)
    if (reqId !== reqIdRef.current) return
    setLoading(false)
    setRefreshing(false)
  }, [])

  const loadRecommendSongs = useCallback((nextSource: Source, isRefresh = false) => {
    const reqId = ++recReqIdRef.current
    const cached = recommendCache.get(nextSource)
    if (cached && !isRefresh) {
      setRecSongs(cached)
      return
    }
    if (isRefresh) recommendCache.delete(nextSource)
    void getBoardsList(nextSource as LX.OnlineSource)
      .then(async boards => {
        if (!boards?.length) return []
        const board = boards.find(b => /热歌|飙升|流行|新歌/.test(b.name)) ?? boards[0]
        return getListDetail(board.id, 1, isRefresh).then(res => (res.list ?? []).slice(0, RECOMMEND_COUNT))
      })
      .then(list => {
        if (reqId !== recReqIdRef.current || !list?.length) return
        recommendCache.set(nextSource, list)
        setRecSongs(list)
      })
      .catch(() => {
        if (reqId !== recReqIdRef.current) return
        setRecSongs([])
      })
  }, [])

  useEffect(() => {
    void getSongListSetting().then(info => {
      setSource(info.source)
      void loadAll(info.source)
      loadRecommendSongs(info.source)
    })
  }, [loadAll, loadRecommendSongs])

  const handleSourceChange = useCallback((next: Source) => {
    setSource(next)
    setRecSongs([])
    void saveSongListSetting({ source: next, tagId: '', tagName: '' })
    void loadAll(next)
    loadRecommendSongs(next)
  }, [loadAll, loadRecommendSongs])

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    void loadAll(source, true)
    loadRecommendSongs(source, true)
  }, [loadAll, loadRecommendSongs, source])

  const openDetail = useCallback((item: ListInfoItem) => {
    if (!commonState.componentIds.home) return
    navigations.pushSonglistDetailScreen(commonState.componentIds.home, item)
  }, [])

  const playRecent = useCallback((index: number) => {
    const list = getPlayHistory().map(item => item.musicInfo)
    if (!list[index]) return
    void setTempList('play_history', list as unknown as OnlineSong[]).then(() => {
      void playList(LIST_IDS.TEMP, index)
    })
  }, [])

  const playRecommend = useCallback((index: number, songs: OnlineSong[]) => {
    if (!songs[index]) return
    void setTempList(`recommend__${source}`, songs).then(() => {
      void playList(LIST_IDS.TEMP, index)
    })
  }, [source])

  // 底部留白：避开 mini 播放条 + Tab Bar
  const bottomPadding = 130

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={c.accent} colors={[c.accent]} />}
      >
        {/* 大标题（滚动收起） */}
        <Animated.View
          style={[
            styles.bigHeader,
            {
              paddingTop: statusBarHeight + 10,
              opacity: headerOpacity,
              transform: [{ translateY: headerTranslateY }, { scale: headerScale }],
            },
          ]}
        >
          <Text size={AM_FONT.title} color={c.label} style={styles.bigTitle}>现在就听</Text>
          <Text size={AM_FONT.subhead} color={c.secondary} style={{ marginTop: 2 }}>五大平台 · 一站畅听</Text>
        </Animated.View>

        {/* 五个音乐来源平台入口：点击选择，不横向滑动，避免误切到「浏览」 */}
        <View style={{ marginTop: 8 }}>
          <SectionHead title="音乐来源" c={c} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.platformWrap}>
            {sourceList.map(item => {
              const active = item.action === source
              return (
                <TouchableOpacity
                  key={String(item.action)}
                  activeOpacity={0.7}
                  onPress={() => { if (item.action !== source) handleSourceChange(item.action as Source) }}
                  style={[styles.platformChip, {
                    backgroundColor: active ? 'rgba(250, 45, 72, 0.14)' : c.fill,
                    borderColor: active ? c.accent : 'transparent',
                  }]}
                >
                  <Text size={11} color={active ? c.accent : c.label} style={active ? styles.platformChipActive : undefined}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </ScrollView>
        </View>

        {/* 最近播放 */}
        <View style={{ marginTop: AM_SPACE.sectionHead }}>
          <SectionHead title="最近播放" c={c} />
          {recent.length
            ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {recent.map((item, index) => {
                  const musicInfo = item.musicInfo
                  return (
                    <TouchableOpacity
                      key={`${musicInfo.source}_${musicInfo.id}`}
                      activeOpacity={0.78}
                      style={{ width: recentWidth }}
                      onPress={() => { playRecent(index) }}
                    >
                      <MusicPic musicInfo={musicInfo} style={{ width: recentWidth, height: recentWidth, borderRadius: AM_RADIUS.card }} />
                      <Text size={AM_FONT.caption} color={c.label} style={styles.tileName} numberOfLines={1}>{musicInfo.name}</Text>
                      <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 3 }} numberOfLines={1}>{musicInfo.singer}</Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
              )
            : <Text size={AM_FONT.caption} color={c.tertiary} style={styles.emptyHint}>播放过的歌会自动出现在这里</Text>}
        </View>

        {/* 推荐歌曲 */}
        <View style={{ marginTop: AM_SPACE.sectionHead }}>
          <SectionHead title="推荐歌曲" c={c} />
          {recSongs.length
            ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
                {recSongs.map((song, index) => (
                  <TouchableOpacity key={song.id} activeOpacity={0.75} onPress={() => { playRecommend(index, recSongs) }} style={{ width: recentWidth }}>
                    <MusicPic musicInfo={song} style={{ width: recentWidth, height: recentWidth, borderRadius: AM_RADIUS.card }} />
                    <Text size={AM_FONT.caption} color={c.label} style={styles.tileName} numberOfLines={1}>{song.name}</Text>
                    <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 3 }} numberOfLines={1}>{song.singer}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
              )
            : <Text size={AM_FONT.caption} color={c.tertiary} style={styles.emptyHint}>推荐加载中或该音源暂不支持，下拉可重试</Text>}
        </View>

        {/* 最新上架 */}
        <View style={{ marginTop: AM_SPACE.sectionHead }}>
          <SectionHead title="最新上架" c={c} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {latest.map(item => (
              <TouchableOpacity key={item.id} activeOpacity={0.78} style={{ width: cardWidth }} onPress={() => { openDetail(item) }}>
                <Image url={item.img} style={{ width: cardWidth, height: cardWidth, borderRadius: AM_RADIUS.card }} />
                <Text size={AM_FONT.caption} color={c.label} style={styles.tileName} numberOfLines={2}>{item.name}</Text>
                {item.author ? <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 3 }} numberOfLines={1}>{item.author}</Text> : null}
              </TouchableOpacity>
            ))}
            {!latest.length && loading ? <View style={{ height: cardWidth }} /> : null}
          </ScrollView>
        </View>

        {/* 最热歌单 */}
        <View style={{ marginTop: AM_SPACE.sectionHead }}>
          <SectionHead title="最热歌单" c={c} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {hot.map(item => (
              <TouchableOpacity key={item.id} activeOpacity={0.78} style={{ width: cardWidth }} onPress={() => { openDetail(item) }}>
                <Image url={item.img} style={{ width: cardWidth, height: cardWidth, borderRadius: AM_RADIUS.card }} />
                <Text size={AM_FONT.caption} color={c.label} style={styles.tileName} numberOfLines={2}>{item.name}</Text>
                {item.author ? <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 3 }} numberOfLines={1}>{item.author}</Text> : null}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bigHeader: {
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 14,
  },
  bigTitle: {
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 12,
  },
  sectionTitle: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  sectionAction: {
    fontWeight: '600',
  },
  platformWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: PAGE_PADDING,
  },
  platformChip: {
    height: 24,
    paddingHorizontal: 11,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  platformChipActive: {
    fontWeight: '700',
  },
  rail: {
    paddingHorizontal: PAGE_PADDING,
    gap: RAIL_GAP,
  },
  tileName: {
    marginTop: 8,
    fontWeight: '700',
    lineHeight: 17,
  },
  emptyHint: {
    paddingHorizontal: PAGE_PADDING,
  },
})
