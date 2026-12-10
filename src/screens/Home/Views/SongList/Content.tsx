import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import MusicPic from '@/components/common/MusicPic'
import { getSongListSetting, saveSongListSetting } from '@/utils/data'
import { getList } from '@/core/songlist'
import songlistState, { type ListInfoItem, type SortInfo, type Source } from '@/store/songlist/state'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useHorizontalMode, useWindowSize } from '@/utils/hooks'
import { toast } from '@/utils/tools'
import { useSourceListI18n } from '@/components/SourceSelector'
import SourceSegment from '@/components/common/SourceSegment'
import { useSettingValue } from '@/store/setting/hook'
import { NAV_SHEAR_NATIVE_IDS, LIST_IDS } from '@/config/constant'
import musicSdk from '@/utils/musicSdk'
import { showMiniSheet } from '@/core/miniSheet'
import { getBoardsList, getListDetail } from '@/core/leaderboard'
import { getPlayHistory, subscribePlayHistory, removePlayHistory, clearPlayHistory, type PlayHistoryItem } from '@/core/playHistory'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { handlePlayLater, handleDislikeMusic, handleShowMusicSourceDetail } from '@/components/OnlineList/listAction'
import { log } from '@/utils/log'
import { registerBackInterceptor } from '@/core/backHandler'
import TilePress from '@/components/common/TilePress'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { usePanelWidth } from '@/screens/Home/Horizontal/panel'
import { useGlassScrollBar } from '@/components/common/GlassScrollBar'

const RAIL_GAP = 8
const PAGE_PADDING = 15
const RECOMMEND_COUNT = 15

type OnlineSong = LX.Music.MusicInfoOnline

const pickSorts = (source: Source) => {
  // 双保险：正常情况下 songlistState 在模块初始化时就填好了排序表，
  // 但音源模块是动态注册的，极端情况下（循环依赖/脚本未就绪）这里会是空的。
  // 空排序表会让三个请求全都不发出，页面就只剩“拿不到歌单”的提示。
  const list = songlistState.sortList[source] ??
    ((musicSdk as any)[source]?.songList?.sortList as SortInfo[] | undefined) ??
    []
  if (!list.length) return { recommend: undefined, latest: undefined, hot: undefined, latestPage: 1 }

  const byTid = (tid: SortInfo['tid']) => list.find(s => s.tid === tid)
  // 「最新上架」和「最热歌单」是并列两栏，必须落到不同的分类上。
  // 以前用 list[1] / list[length-1] 兜底，在只有一个分类的音源（网易 / 咪咕）里
  // 两栏会指向同一个 sortId，按 id 去重后又复用同一份结果，看起来就是「两栏一模一样」。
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
  // 没有独立的「最新」分类时，用同一分类的第 2 页，保证两栏内容不同
  const latestPage = latest ? 1 : 2
  return { recommend, latest: latest ?? hot, hot, latestPage }
}

/** 推荐歌曲按音源缓存，切回来时不用重新拉接口 */
const recommendCache = new Map<string, OnlineSong[]>()

/** 横向滚动卡片：封面 + 两行标题 + 作者 */
const ListCard = ({ item, width, onPress, metroPress = false }: { item: ListInfoItem, width: number, onPress: () => void, metroPress?: boolean }) => {
  const c = useParallaxColors()
  const inner = (
    <>
      <Image
        url={item.img}
        nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`}
        style={{ width, height: width, borderRadius: 16 }}
      />
      <Text size={13} color={c.label} style={styles.cardTitle} numberOfLines={2}>{item.name}</Text>
      {item.author ? <Text size={11} color={c.label3} style={styles.cardAuthor} numberOfLines={1}>{item.author}</Text> : null}
    </>
  )
  return metroPress
    ? <TilePress onPress={onPress} style={{ width }}>{inner}</TilePress>
    : <TouchableOpacity activeOpacity={0.78} onPress={onPress} style={{ width }}>{inner}</TouchableOpacity>
}

const SectionHead = ({ title, actionText, onAction }: { title: string, actionText?: string, onAction?: () => void }) => {
  const c = useParallaxColors()
  return (
    <View style={styles.sectionHead}>
      <Text size={21} color={c.label} style={styles.sectionTitle}>{title}</Text>
      {actionText
        ? (
          <TouchableOpacity onPress={onAction} activeOpacity={0.6} style={styles.moreBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text size={13} color={c.accentText} style={styles.moreText}>{actionText}</Text>
            <Icon name="chevron-right" size={12} color={c.accentText} />
          </TouchableOpacity>
          )
        : null}
    </View>
  )
}

export default () => {
  const c = useParallaxColors()
  const windowSize = useWindowSize()
  const isHorizontalMode = useHorizontalMode()
  // 横屏时由外壳量出内容面板的真实宽度，卡片按它排，不会撑出面板被裁
  const panelWidth = usePanelWidth()
  // 竖屏时页面大标题交给全局 Header（避免「现在就听」在左上角重复显示）
  const showPageTitle = isHorizontalMode
  const bottomScrollPadding = useBottomScrollPadding()
  const metroPress = useSettingValue('ui.metroTilePress')
  const [source, setSource] = useState<Source>('kw')
  const [refreshing, setRefreshing] = useState(false)
  const [recommend, setRecommend] = useState<ListInfoItem[]>([])
  const [latest, setLatest] = useState<ListInfoItem[]>([])
  const [hot, setHot] = useState<ListInfoItem[]>([])
  const [recSongs, setRecSongs] = useState<OnlineSong[]>(() => [])
  const [recent, setRecent] = useState<PlayHistoryItem[]>(getPlayHistory)
  const [expanded, setExpanded] = useState<{ title: string, list: ListInfoItem[] } | null>(null)

  // 展开页是页面内下钻，不在原生栈里；注册返回拦截器逐级退回列表
  useEffect(() => {
    if (!expanded) return
    return registerBackInterceptor({
      priority: 80,
      handle: () => {
        // 若从展开页 push 了二级页（如歌单详情），先让原生栈逐级 pop，
        // 不要误把展开页关掉。
        if (Object.keys(commonState.componentIds).length > 1) return false
        setExpanded(null)
        return true
      },
    })
  }, [expanded])
  const [loading, setLoading] = useState(true)
  const reqIdRef = useRef(0)
  const recReqIdRef = useRef(0)

  const sources = songlistState.sources
  const sourceList = useSourceListI18n(sources)

  // 横屏/平板：内容放在玻璃面板里，可用宽度取面板实测宽度；
  // 拿不到（页面被单独挂载）时再按「整屏 - 侧栏和边距」估算
  const contentWidth = isHorizontalMode
    ? (panelWidth || Math.max(280, windowSize.width - 100))
    : windowSize.width

  const cardWidth = useMemo(() => {
    const width = contentWidth || 375
    return Math.floor((width - PAGE_PADDING * 2 - RAIL_GAP * 2) / 3)
  }, [contentWidth])

  const recentWidth = useMemo(() => {
    const width = contentWidth || 375
    return Math.round((width - PAGE_PADDING * 2 - RAIL_GAP * 2) / 2.9)
  }, [contentWidth])

  // 推荐歌曲：单行迷你方块，左右滑动看更多（一屏露出三个多一点）
  const tileSize = useMemo(() => {
    const width = contentWidth || 375
    return Math.round((width - PAGE_PADDING * 2 - RAIL_GAP * 2) / 3.2)
  }, [contentWidth])

  // 最近播放（全局记录，播放一首歌就会更新）
  useEffect(() => subscribePlayHistory(() => { setRecent(getPlayHistory()) }), [])

  const loadAll = useCallback(async(nextSource: Source, isRefresh = false) => {
    const sorts = pickSorts(nextSource)
    const reqId = ++reqIdRef.current
    setLoading(true)

    /**
     * 这里必须用「按 sortId 去重 + 串行」，不能 Promise.all 并发。
     * 各音源的 songList 模块内部只有一个模块级 _requestObj_list，
     * 每次 getList 都会先 cancelHttp() 掉上一个请求，
     * 所以三个分类并发时后发的会把先发的取消掉，
     * 表现就是「最新上架」整栏空掉并打出加载失败日志。
     * 另外 kw / bd / tx 只有「最新 + 最热」两个分类，
     * 编辑推荐和最新上架会落到同一个 sortId，去重后只请求一次并复用结果。
     */
    const resultCache = new Map<string, ListInfoItem[]>()
    const fetchSafe = async(sort: SortInfo | undefined, page = 1): Promise<ListInfoItem[]> => {
      if (!sort) return []
      const cacheKey = `${sort.id}__${page}`
      if (resultCache.has(cacheKey)) return resultCache.get(cacheKey)!
      let list: ListInfoItem[] = []
      try {
        const res = await getList(nextSource, '', sort.id, page, isRefresh)
        list = res?.list ?? []
      } catch (err) {
        log.sourceWarn(`歌单加载失败：${nextSource} / ${sort.name ?? sort.id} / P${page} ${err instanceof Error ? err.message : String(err)}`)
      }
      resultCache.set(cacheKey, list)
      return list
    }

    return (async() => {
      const recommendList = await fetchSafe(sorts.recommend)
      let latestList = await fetchSafe(sorts.latest, sorts.latestPage)
      const hotList = await fetchSafe(sorts.hot)
      if (reqId !== reqIdRef.current) return
      // 兜底：极少数音源会忽略 sortId / page，仍然返回同一批数据。
      // 这时把「最新上架」错位展示成后半批，至少两栏不会一模一样。
      if (latestList.length && hotList.length &&
          latestList.slice(0, 3).every((item, i) => hotList[i]?.id === item.id)) {
        const offset = Math.min(Math.ceil(hotList.length / 2), hotList.length - 1)
        latestList = hotList.slice(offset)
      } else if (!latestList.length && hotList.length > 1) {
        // 只有一个分类的音源第 2 页可能没数据，这时错位展示后半批
        const offset = Math.min(Math.ceil(hotList.length / 2), hotList.length - 1)
        latestList = hotList.slice(offset)
      }
      // 编辑推荐：取推荐分类的第 1 个（或前几个）歌单做大横幅。
      // 若推荐分类和最新/最热是同一个 sortId，resultCache 已复用同一份数据。
      const recommendPick = (recommendList.length ? recommendList : (hotList.length ? hotList : latestList)).slice(0, 3)
      setRecommend(recommendPick)
      setLatest(latestList)
      setHot(hotList)
    })().finally(() => {
      if (reqId !== reqIdRef.current) return
      setLoading(false)
      setRefreshing(false)
    })
  }, [])

  /**
   * 推荐歌曲：取该音源最热门榜单的前几首。
   * 歌单接口只给歌单，站长要的是「能直接点开就听」的单曲，
   * 所以这里复用排行榜数据，不额外依赖私有推荐接口。
   */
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
        if (reqId !== recReqIdRef.current) return
        if (!list?.length) return
        const songs: OnlineSong[] = list
        recommendCache.set(nextSource, songs)
        setRecSongs(songs)
      })
      .catch(err => {
        // 榜单拿不到就隐藏这一块，不影响歌单区域
        log.sourceWarn(`推荐歌曲加载失败：${nextSource} ${err?.message ?? err}`)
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

  const handleOpenDetail = useCallback((item: ListInfoItem) => {
    if (!commonState.componentIds.home) return
    navigations.pushSonglistDetailScreen(commonState.componentIds.home, item)
  }, [])

  const handleRefresh = useCallback(() => {
    setRefreshing(true)
    void loadAll(source, true)
    loadRecommendSongs(source, true)
  }, [loadAll, loadRecommendSongs, source])

  const handleSourceChange = useCallback((next: Source) => {
    setSource(next)
    setRecSongs([])
    void saveSongListSetting({ source: next, tagId: '', tagName: '' })
    void loadAll(next)
    loadRecommendSongs(next)
  }, [loadAll, loadRecommendSongs])

  // 点音源胶囊直接列出全部音源让你选。
  // 之前是“点一下切到下一个”，用户根本看不出发生了什么，像是按钮坏了。
  const handlePickSource = useCallback(() => {
    if (sourceList.length < 2) {
      toast('只有一个音源脚本，去设置里导入更多')
      return
    }
    void showMiniSheet({
      title: '选择音源',
      subtitle: '歌单和推荐歌曲会一起切换',
      items: sourceList.map(item => ({
        key: item.action,
        label: item.label,
        active: item.action === source,
      })),
    }).then(key => {
      if (key && key !== source) handleSourceChange(key as Source)
    })
  }, [sourceList, source, handleSourceChange])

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

  const openRecentSheet = useCallback((item: PlayHistoryItem, index: number) => {
    const musicInfo = item.musicInfo
    void showMiniSheet({
      title: musicInfo.name,
      subtitle: musicInfo.singer,
      items: [
        { key: 'play', label: '立即播放', icon: 'play' },
        { key: 'playLater', label: '下一首播放', icon: 'nextMusic' },
        { key: 'remove', label: '从最近播放中移除', icon: 'remove', danger: true },
      ],
    }).then(key => {
      if (key === 'play') playRecent(index)
      else if (key === 'playLater') handlePlayLater(musicInfo as OnlineSong, [], () => {})
      else if (key === 'remove') removePlayHistory(musicInfo)
    })
  }, [playRecent])

  const openSongSheet = useCallback((song: OnlineSong, index: number, songs: OnlineSong[]) => {
    void showMiniSheet({
      title: song.name,
      subtitle: song.singer,
      items: [
        { key: 'play', label: '立即播放', icon: 'play' },
        { key: 'playLater', label: '下一首播放', icon: 'nextMusic' },
        { key: 'source', label: '查看歌曲来源', icon: 'album' },
        { key: 'dislike', label: '不喜欢这首歌', icon: 'remove', danger: true },
      ],
    }).then(key => {
      if (key === 'play') playRecommend(index, songs)
      else if (key === 'playLater') handlePlayLater(song, [], () => {})
      else if (key === 'source') void handleShowMusicSourceDetail(song)
      else if (key === 'dislike') void handleDislikeMusic(song)
    })
  }, [playRecommend])

  const handleClearRecent = useCallback(() => {
    clearPlayHistory()
    toast('已清空最近播放')
  }, [])

  const scrollBar = useGlassScrollBar()

  if (expanded) {
    return (
      <View style={styles.container}>
        <View style={styles.detailHead}>
          <TouchableOpacity
            style={[styles.roundBtn, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
            onPress={() => { setExpanded(null) }}
            activeOpacity={0.6}
          >
            <Icon name="chevron-left-2" size={15} color={c.accentText} />
          </TouchableOpacity>
          <Text size={17} color={c.label} style={styles.detailTitle} numberOfLines={1}>{expanded.title}</Text>
          <Text size={11.5} color={c.label3}>{expanded.list.length} 个</Text>
        </View>
        <ScrollView contentContainerStyle={styles.detailGrid} showsVerticalScrollIndicator={false}>
          {expanded.list.map(item => (
            <View key={item.id} style={{ marginBottom: 16 }}>
              <ListCard item={item} width={cardWidth} onPress={() => { handleOpenDetail(item) }} metroPress={metroPress} />
            </View>
          ))}
        </ScrollView>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={e => {
          scrollBar.handlers.onScroll(e)
          reportScroll(e.nativeEvent.contentOffset.y)
        }}
        onLayout={scrollBar.handlers.onLayout}
        onContentSizeChange={scrollBar.handlers.onContentSizeChange}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[c.accent]} tintColor={c.accent} />}
      >
      <View style={styles.pageHead}>
        <View style={styles.pageHeadMain}>
          {showPageTitle
            ? (
              <>
                <Text size={21} color={c.label} style={styles.pageTitle}>现在就听</Text>
                <Text size={11.5} color={c.label3} style={styles.pageMeta}>
                  最近播放 · 推荐歌曲 · 最新上架 · 最热歌单
                </Text>
              </>
              )
            : <View style={styles.pageHeadSpacer} />}
        </View>
      </View>
      {/* 音源分段控件：一整段圆角底槽，音源均分，选中段有滑块平滑滑动，点一下直接切平台 */}
      <SourceSegment
        items={sourceList}
        active={String(source)}
        onChange={action => { handleSourceChange(action as Source) }}
        containerWidth={contentWidth}
        horizontalPadding={PAGE_PADDING}
        fontSize={13}
      />

      {/* 编辑推荐：单张通栏大图卡片，标签在上方，大图下方压标题/作者，右下角半透明播放按钮 */}
      {recommend.length
        ? (() => {
            const item = recommend[0]
            return (
              <>
                <View style={styles.heroLabelRow}>
                  <Text size={13} color={c.accentText} style={styles.heroLabel}>编辑推荐</Text>
                </View>
                <View style={{ paddingHorizontal: PAGE_PADDING }}>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    style={styles.heroCard}
                    onPress={() => { handleOpenDetail(item) }}
                  >
                    <Image
                      url={item.img}
                      nativeID={`${NAV_SHEAR_NATIVE_IDS.songlistDetail_pic}_from_${item.id}`}
                      style={styles.heroCover}
                    />
                    {/* 右下角半透明圆形播放按钮 */}
                    <View style={styles.heroPlay}>
                      <Icon name="play" size={18} color="#fff" />
                    </View>
                  </TouchableOpacity>
                  <Text size={17} color={c.label} style={styles.heroTitle} numberOfLines={2}>{item.name}</Text>
                  {item.author ? <Text size={12} color={c.label3} numberOfLines={1} style={styles.heroAuthor}>{item.author}</Text> : null}
                </View>
              </>
            )
          })()
        : null}


      {recent.length
        ? (
          <>
            <SectionHead title="最近播放" actionText="清空" onAction={handleClearRecent} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {recent.map((item, index) => {
                const musicInfo = item.musicInfo
                return (
                  <TouchableOpacity
                    key={`${musicInfo.source}_${musicInfo.id}`}
                    activeOpacity={0.78}
                    style={{ width: recentWidth }}
                    onPress={() => { playRecent(index) }}
                    onLongPress={() => { openRecentSheet(item, index) }}
                  >
                    <MusicPic
                      musicInfo={musicInfo}
                      style={{ width: recentWidth, height: recentWidth, borderRadius: 14 }}
                    />
                    <Text size={12.5} color={c.label} style={styles.recentTitle} numberOfLines={1}>{musicInfo.name}</Text>
                    <Text size={11} color={c.label3} style={styles.cardAuthor} numberOfLines={1}>{musicInfo.singer}</Text>
                  </TouchableOpacity>
                )
              })}
            </ScrollView>
          </>
          )
        : (
          <>
            <SectionHead title="最近播放" />
            <Text size={12} color={c.label3} style={styles.emptyHint}>播放过的歌会自动出现在这里</Text>
          </>
          )}

      {recSongs.length
        ? (
          <>
            <SectionHead title="推荐歌曲" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.rail}
              decelerationRate="fast"
            >
              {recSongs.map((song, index) => (
                <TouchableOpacity
                  key={song.id}
                  style={[styles.tile, { width: tileSize }]}
                  activeOpacity={0.75}
                  onPress={() => { playRecommend(index, recSongs) }}
                  onLongPress={() => { openSongSheet(song, index, recSongs) }}
                >
                  <MusicPic musicInfo={song} style={{ width: tileSize, height: tileSize, borderRadius: 14 }} />
                  <Text size={11.5} color={c.label} style={styles.tileName} numberOfLines={1}>{song.name}</Text>
                  <Text size={9.5} color={c.label3} style={styles.tileSinger} numberOfLines={1}>{song.singer}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
          )
        : (
          <>
            <SectionHead title="推荐歌曲" />
            <Text size={12} color={c.label3} style={styles.emptyHint}>推荐加载中或该音源暂不支持，下拉可重试</Text>
          </>
          )}

      <SectionHead title="最新上架" actionText="查看全部" onAction={() => { setExpanded({ title: '最新上架', list: latest }) }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {latest.map(item => (
          <ListCard key={item.id} item={item} width={cardWidth} onPress={() => { handleOpenDetail(item) }} metroPress={metroPress} />
        ))}
        {!latest.length && loading ? <View style={{ height: cardWidth }} /> : null}
      </ScrollView>

      <SectionHead title="最热歌单" actionText="查看全部" onAction={() => { setExpanded({ title: '最热歌单', list: hot }) }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {hot.map(item => (
          <ListCard key={item.id} item={item} width={cardWidth} onPress={() => { handleOpenDetail(item) }} metroPress={metroPress} />
        ))}
      </ScrollView>

      {/* 兜底：整页没有任何内容时给出明确出口，而不是只留一行灰字 */}
      {!latest.length && !hot.length && !loading
        ? (
          <View style={styles.empty}>
            <Text size={12.5} color={c.label3} style={styles.emptyText}>这个音源暂时没有拿到歌单</Text>
            <View style={styles.emptyBtns}>
              <TouchableOpacity
                style={[styles.emptyBtn, { backgroundColor: c.accent }]}
                activeOpacity={0.85}
                onPress={() => { void loadAll(source, true) }}
              >
                <Text size={13} color="#fff" style={styles.emptyBtnText}>重新加载</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.emptyBtn, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}
                activeOpacity={0.72}
                onPress={handlePickSource}
              >
                <Text size={13} color={c.label} style={styles.emptyBtnText}>换个音源</Text>
              </TouchableOpacity>
            </View>
          </View>
          )
        : null}

        <View style={{ height: 8 }} />
      </ScrollView>
      {scrollBar.scrollBar}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    // 底部留白由 useBottomScrollPadding 按屏幕方向给（竖屏约半屏，横屏很小）
  },
  pageHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 2,
    paddingBottom: 12,
    gap: 10,
  },
  pageHeadMain: {
    flex: 1,
  },
  // 竖屏时全局 Header 已显示标题，这里只留很小的高度，避免顶部空白
  pageHeadSpacer: {
    height: 4,
    justifyContent: 'center',
  },
  pageTitle: {
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  pageMeta: {
    marginTop: 4,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 20,
    paddingBottom: 10,
  },
  sectionTitle: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 1,
  },
  moreText: {
    fontWeight: '600',
  },
  rail: {
    paddingHorizontal: PAGE_PADDING,
    gap: RAIL_GAP,
  },
  cardTitle: {
    marginTop: 8,
    fontWeight: '700',
    lineHeight: 17,
  },
  cardAuthor: {
    marginTop: 3,
  },
  recentTitle: {
    marginTop: 7,
    fontWeight: '700',
  },
  // 编辑推荐：单张通栏大图卡片，标签在上、图在中、标题作者在图下
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 18,
    paddingBottom: 10,
  },
  heroLabel: {
    fontWeight: '700',
  },
  heroCard: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 18,
    overflow: 'hidden',
  },
  heroCover: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 18,
  },
  heroTitle: {
    fontWeight: '800',
    letterSpacing: 0.2,
    lineHeight: 24,
    marginTop: 12,
  },
  heroAuthor: {
    marginTop: 4,
  },
  heroPlay: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.42)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  emptyHint: {
    paddingHorizontal: PAGE_PADDING,
    paddingBottom: 2,
  },
  tile: {
    marginBottom: 6,
  },
  tileName: {
    marginTop: 6,
    fontWeight: '600',
  },
  tileSinger: {
    marginTop: 1,
  },
  songRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  songMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 7,
  },
  songPic: {
    width: 44,
    height: 44,
    borderRadius: 12,
  },
  songInfo: {
    flex: 1,
  },
  songName: {
    fontWeight: '700',
  },
  songSinger: {
    marginTop: 3,
  },
  moreBtnHit: {
    width: 34,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 26,
    alignItems: 'center',
  },
  emptyText: {
    textAlign: 'center',
  },
  emptyBtns: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 14,
  },
  emptyBtn: {
    height: 38,
    borderRadius: 19,
    paddingHorizontal: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontWeight: '700',
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 2,
    paddingBottom: 10,
  },
  roundBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailTitle: {
    flex: 1,
    fontWeight: '800',
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 4,
  },
})
