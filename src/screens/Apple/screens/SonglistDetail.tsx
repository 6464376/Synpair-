import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { setComponentId } from '@/core/common'
import { COMPONENT_IDS } from '@/config/constant'
import { getListDetail, getListDetailCache } from '@/core/songlist'
import { type ListInfoItem } from '@/store/songlist/state'
import { handlePlay, handleCollect } from '@/screens/SonglistDetail/listAction'
import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { useStatusbarHeight } from '@/store/common/hook'
import { useAppleColors, AM_FONT, AM_SPACE } from '../tokens'
import SongRow from '../components/SongRow'

type Song = LX.Music.MusicInfoOnline

/** 歌单详情（Apple Music 风格）：大封面 + 播放/收藏 + 歌曲列表 */
export default ({ componentId, info }: { componentId: string, info: ListInfoItem }) => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()

  // 首屏同步读第 1 页缓存作为初始列表，避免每次进页先闪空列表
  const [songs, setSongs] = useState<Song[]>(() => getListDetailCache(info.id, info.source)?.list ?? [])
  const [page, setPage] = useState(1)
  const [maxPage, setMaxPage] = useState(1)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [collecting, setCollecting] = useState(false)
  const reqRef = useRef(0)

  useEffect(() => {
    setComponentId(COMPONENT_IDS.songlistDetail, componentId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const load = useCallback(async(p: number, refresh = false) => {
    const req = ++reqRef.current
    setStatus('loading')
    try {
      const res = await getListDetail(info.id, info.source, p, refresh)
      if (req !== reqRef.current) return
      setSongs(prev => (p === 1 ? res.list : [...prev, ...res.list]))
      setPage(p)
      setMaxPage(res.maxPage)
      setStatus('idle')
    } catch {
      if (req === reqRef.current) setStatus('error')
    }
  }, [info.id, info.source])

  useEffect(() => {
    // 命中缓存则直接复用，不强制刷新，避免每次进页都闪一次加载
    void load(1, false)
  }, [load])

  const playSong = useCallback((index: number) => {
    void handlePlay(info.id, info.source, songs, index)
  }, [info.id, info.source, songs])

  const playAll = useCallback(() => {
    if (songs.length) void handlePlay(info.id, info.source, songs, 0)
  }, [info.id, info.source, songs])

  const collect = useCallback(() => {
    setCollecting(true)
    void handleCollect(info.id, info.source, info.name).finally(() => { setCollecting(false) })
  }, [info.id, info.source, info.name])

  const back = useCallback(() => {
    void pop(commonState.componentIds.songlistDetail!)
  }, [])

  const header = (
    <View>
      <View style={[styles.topBar, { paddingTop: statusBarHeight + 8 }]}>
        <TouchableOpacity onPress={back} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Icon name="chevron-left-2" size={26} color={c.accent} />
        </TouchableOpacity>
      </View>

      <View style={styles.hero}>
        <Image url={info.img} style={styles.cover} />
        <Text size={AM_FONT.footnote} color={c.secondary} style={styles.heroLabel} numberOfLines={1}>歌单</Text>
        <Text size={AM_FONT.title} color={c.label} style={styles.heroTitle} numberOfLines={2}>{info.name}</Text>
        {info.desc
          ? <Text size={AM_FONT.caption} color={c.secondary} style={styles.heroDesc} numberOfLines={2}>{info.desc}</Text>
          : null}
        {info.author
          ? <Text size={AM_FONT.caption} color={c.secondary} style={{ marginTop: 4 }} numberOfLines={1}>{info.author}</Text>
          : null}
      </View>

      <View style={styles.actions}>
        <TouchableOpacity activeOpacity={0.85} onPress={playAll} style={[styles.playBtn, { backgroundColor: c.accent }]}>
          <Icon name="play" size={14} color="#fff" />
          <Text size={AM_FONT.subhead} color="#fff" style={styles.playBtnText}>播放全部</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={collect}
          disabled={collecting}
          style={[styles.collectBtn, { backgroundColor: c.fill }]}
        >
          <Icon name="love" size={14} color={c.accent} />
          <Text size={AM_FONT.subhead} color={c.label} style={styles.playBtnText}>{collecting ? '收藏中…' : '收藏歌单'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  )

  return (
    <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
      <FlatList
        data={songs}
        keyExtractor={(item, i) => `${item.source}_${item.id}_${i}`}
        renderItem={({ item, index }) => <SongRow song={item} index={index} onPress={() => { playSong(index) }} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <Text size={AM_FONT.caption} color={c.tertiary} style={{ padding: 20 }}>
            {status === 'loading' ? '加载中…' : status === 'error' ? '加载失败，下拉重试' : '这个歌单暂时没有歌曲'}
          </Text>
        }
        onEndReached={() => { if (status === 'idle' && page < maxPage) void load(page + 1) }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={{ paddingBottom: 60 }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: AM_SPACE.page - 6,
    paddingBottom: 6,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: AM_SPACE.page,
    paddingTop: 6,
  },
  cover: {
    width: 176,
    height: 176,
    borderRadius: 12,
    backgroundColor: 'rgba(128,128,128,0.15)',
  },
  heroLabel: {
    marginTop: 16,
    letterSpacing: 0.5,
  },
  heroTitle: {
    marginTop: 4,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  heroDesc: {
    marginTop: 8,
    textAlign: 'center',
    lineHeight: 18,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: AM_SPACE.page,
    paddingTop: 18,
    paddingBottom: 10,
  },
  playBtn: {
    flex: 1.4,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  collectBtn: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  playBtnText: {
    fontWeight: '700',
  },
})
