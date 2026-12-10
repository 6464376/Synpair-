import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { useStatusbarHeight } from '@/store/common/hook'
import { useWindowSize } from '@/utils/hooks'
import { search as searchMusic } from '@/core/search/music'
import { search as searchSonglist } from '@/core/search/songlist'
import searchMusicState, { type Source as MusicSource } from '@/store/search/music/state'
import searchSonglistState, { type Source as SonglistSource } from '@/store/search/songlist/state'
import { addHistoryWord, getSearchHistory, setSearchText } from '@/core/search/search'
import { setTempList } from '@/core/list'
import { playList } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { useSourceListI18n } from '@/components/SourceSelector'
import SongRow from '../../components/SongRow'
import { useAppleColors, AM_FONT, AM_SPACE, AM_RADIUS, type AppleColors } from '../../tokens'

type Song = LX.Music.MusicInfoOnline
type SearchSonglist = import('@/store/songlist/state').ListInfoItem

type SearchType = 'music' | 'songlist'

/** 搜索（Apple Music 风格）：大标题 + 圆角搜索框 + 单曲/歌单分段 + 音源胶囊 */
export default () => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const { width } = useWindowSize()

  const [type, setType] = useState<SearchType>('music')
  const [keyword, setKeyword] = useState('')
  const [source, setSource] = useState<MusicSource | SonglistSource>('kw')
  const [songs, setSongs] = useState<Song[]>([])
  const [songlists, setSonglists] = useState<SearchSonglist[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [history, setHistory] = useState<string[]>([])

  const reqRef = useRef(0)

  const musicSources = searchMusicState.sources
  const songlistSources = searchSonglistState.sources
  const sources = useMemo(() => (type === 'music' ? musicSources : songlistSources), [type, musicSources, songlistSources])
  const sourceList = useSourceListI18n(sources)

  useEffect(() => {
    void getSearchHistory().then(setHistory)
  }, [])

  const doSearch = useCallback((text: string, nextType: SearchType, nextSource: MusicSource | SonglistSource) => {
    const kw = text.trim()
    const req = ++reqRef.current
    setStatus('loading')
    if (kw) {
      setSearchText(kw)
      void addHistoryWord(kw)
      setHistory(prev => Array.from(new Set([kw, ...prev])).slice(0, 10))
    }
    if (!kw) {
      setSongs([])
      setSonglists([])
      setStatus('idle')
      return
    }
    if (nextType === 'music') {
      void searchMusic(kw, 1, nextSource as MusicSource).then(list => {
        if (req !== reqRef.current) return
        setSongs(list)
        setStatus('idle')
      }).catch(() => {
        if (req === reqRef.current) setStatus('error')
      })
    } else {
      void searchSonglist(kw, 1, nextSource as SonglistSource).then(list => {
        if (req !== reqRef.current) return
        setSonglists(list)
        setStatus('idle')
      }).catch(() => {
        if (req === reqRef.current) setStatus('error')
      })
    }
  }, [])

  const handleSubmit = useCallback((text: string) => {
    doSearch(text, type, source)
  }, [doSearch, type, source])

  const switchType = useCallback((next: SearchType) => {
    setType(next)
    setSongs([])
    setSonglists([])
    const nextSources = next === 'music' ? musicSources : songlistSources
    const nextSource = (nextSources.includes(source as never) ? source : nextSources[0] ?? 'kw') as MusicSource | SonglistSource
    setSource(nextSource)
    if (keyword.trim()) doSearch(keyword, next, nextSource)
  }, [source, musicSources, songlistSources, keyword, doSearch])

  const switchSource = useCallback((next: MusicSource | SonglistSource) => {
    setSource(next)
    if (keyword.trim()) doSearch(keyword, type, next)
  }, [keyword, type, doSearch])

  const playSong = useCallback((index: number) => {
    if (!songs[index]) return
    void setTempList('search__music', songs).then(() => {
      void playList(LIST_IDS.TEMP, index)
    })
  }, [songs])

  const openSonglist = useCallback((item: SearchSonglist) => {
    if (!commonState.componentIds.home) return
    navigations.pushSonglistDetailScreen(commonState.componentIds.home, item)
  }, [])

  const cardWidth = useMemo(() => Math.floor((width - AM_SPACE.page * 2 - AM_SPACE.railGap) / 2), [width])

  return (
    <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
      {/* 顶部大标题 + 搜索框 */}
      <View style={{ paddingTop: statusBarHeight + 10 }}>
        <Text size={AM_FONT.title} color={c.label} style={styles.title}>搜索</Text>

        <View style={[styles.searchBar, { backgroundColor: c.fill }]}>
          <Icon name="search-2" size={16} color={c.secondary} />
          <TextInput
            value={keyword}
            onChangeText={setKeyword}
            onSubmitEditing={e => { handleSubmit(e.nativeEvent.text) }}
            placeholder="歌曲、艺人、专辑"
            placeholderTextColor={c.tertiary}
            returnKeyType="search"
            autoCorrect={false}
            style={[styles.input, { color: c.label }]}
          />
          {keyword
            ? (
              <TouchableOpacity onPress={() => { setKeyword(''); setSongs([]); setSonglists([]); setStatus('idle') }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Icon name="close" size={14} color={c.secondary} />
              </TouchableOpacity>
              )
            : null}
        </View>
      </View>

      {/* 单曲 / 歌单 分段 */}
      <View style={styles.segmentRow}>
        <View style={[styles.segment, { backgroundColor: c.fill }]}>
          {(['music', 'songlist'] as const).map(t => {
            const active = t === type
            return (
              <TouchableOpacity
                key={t}
                activeOpacity={0.7}
                onPress={() => { if (t !== type) switchType(t) }}
                style={[styles.segmentItem, active ? { backgroundColor: c.card, borderColor: c.separator } : null]}
              >
                <Text size={AM_FONT.subhead} color={active ? c.label : c.secondary} style={active ? styles.segmentActive : undefined}>
                  {t === 'music' ? '单曲' : '歌单'}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      </View>

      {/* 音源胶囊：整行 wrap、点击选择，扩大点击区域，避免误划到资料库/设置 */}
      <View style={styles.chipWrap}>
        {sourceList.map(item => {
          const active = item.action === source
          return (
            <TouchableOpacity
              key={String(item.action)}
              activeOpacity={0.7}
              onPress={() => { if (item.action !== source) switchSource(item.action as MusicSource | SonglistSource) }}
              style={[styles.chip, { backgroundColor: active ? c.accent : c.fill }]}
            >
              <Text size={AM_FONT.subhead} color={active ? '#fff' : c.label} style={active ? styles.chipActive : undefined}>{item.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {/* 结果 / 历史 */}
      {keyword.trim() === ''
        ? (
          <View style={styles.blank}>
            <Text size={AM_FONT.subhead} color={c.secondary} style={styles.blankTitle}>最近搜索</Text>
            {history.length
              ? (
                <View style={styles.historyWrap}>
                  {history.map(word => (
                    <TouchableOpacity
                      key={word}
                      activeOpacity={0.7}
                      onPress={() => { setKeyword(word); handleSubmit(word) }}
                      style={[styles.historyChip, { backgroundColor: c.fill }]}
                    >
                      <Text size={AM_FONT.caption} color={c.label}>{word}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                )
              : <Text size={AM_FONT.caption} color={c.tertiary}>搜索五大平台的歌曲与歌单</Text>}
          </View>
          )
        : type === 'music'
          ? (
            <FlatList
              data={songs}
              keyExtractor={(item, i) => `${item.source}_${item.id}_${i}`}
              renderItem={({ item, index }) => <SongRow song={item} index={index} onPress={() => { playSong(index) }} />}
              ListEmptyComponent={<Empty status={status} c={c} />}
              contentContainerStyle={{ paddingBottom: 140 }}
              keyboardShouldPersistTaps="handled"
            />
            )
          : (
            <FlatList
              data={songlists}
              keyExtractor={item => item.id}
              numColumns={2}
              columnWrapperStyle={styles.gridRow}
              renderItem={({ item }) => (
                <TouchableOpacity activeOpacity={0.78} onPress={() => { openSonglist(item) }} style={{ width: cardWidth }}>
                  <Image url={item.img} style={{ width: cardWidth, height: cardWidth, borderRadius: AM_RADIUS.card }} />
                  <Text size={AM_FONT.caption} color={c.label} style={styles.gridName} numberOfLines={2}>{item.name}</Text>
                  {item.author ? <Text size={AM_FONT.footnote} color={c.secondary} style={{ marginTop: 3 }} numberOfLines={1}>{item.author}</Text> : null}
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Empty status={status} c={c} />}
              contentContainerStyle={{ paddingHorizontal: AM_SPACE.page, paddingBottom: 140 }}
              keyboardShouldPersistTaps="handled"
            />
            )}
    </View>
  )
}

const Empty = ({ status, c }: { status: 'idle' | 'loading' | 'error', c: AppleColors }) => {
  const text = status === 'loading' ? '搜索中…' : status === 'error' ? '搜索失败，请重试' : '没有找到相关内容'
  return <Text size={AM_FONT.caption} color={c.tertiary} style={{ padding: 20 }}>{text}</Text>
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  title: {
    fontWeight: '900',
    letterSpacing: 0.3,
    paddingHorizontal: AM_SPACE.page,
    marginBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 38,
    marginHorizontal: AM_SPACE.page,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  input: {
    flex: 1,
    padding: 0,
    fontSize: 16,
  },
  segmentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: AM_SPACE.page,
    paddingTop: 14,
    gap: 8,
  },
  segment: {
    flexDirection: 'row',
    height: 32,
    borderRadius: 8,
    padding: 2,
  },
  segmentItem: {
    paddingHorizontal: 14,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  segmentActive: {
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: AM_SPACE.page,
    paddingTop: 12,
  },
  chip: {
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    fontWeight: '700',
  },
  blank: {
    paddingHorizontal: AM_SPACE.page,
    paddingTop: 22,
  },
  blankTitle: {
    fontWeight: '700',
    marginBottom: 12,
  },
  historyWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  historyChip: {
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridRow: {
    paddingHorizontal: AM_SPACE.page,
    gap: AM_SPACE.railGap,
    marginBottom: 4,
  },
  gridName: {
    marginTop: 8,
    fontWeight: '700',
    lineHeight: 17,
  },
})
