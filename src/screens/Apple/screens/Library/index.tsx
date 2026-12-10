import { useCallback, useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useStatusbarHeight } from '@/store/common/hook'
import { registerBackInterceptor } from '@/core/backHandler'
import { useMyList, useActiveListId } from '@/store/list/hook'
import { getListMusics, setActiveList } from '@/core/list'
import { playList } from '@/core/player/player'
import { LIST_IDS } from '@/config/constant'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { requestSyncNow } from '@/core/settingPanel'
import { toast } from '@/utils/tools'
import BigHeader from '../../components/BigHeader'
import SongRow from '../../components/SongRow'
import { useAppleColors, AM_FONT, AM_SPACE, AM_RADIUS } from '../../tokens'

type Music = LX.Music.MusicInfo
type Playlist = LX.List.MyListInfo

/** 资料库分组卡片：白底圆角 + 行分隔线（iOS grouped） */
const Group = ({ children }: { children: React.ReactNode }) => {
  const c = useAppleColors()
  return <View style={[styles.group, { backgroundColor: c.card }]}>{children}</View>
}

const GroupHeader = ({ title }: { title: string }) => {
  const c = useAppleColors()
  return (
    <View style={styles.groupHead}>
      <Text size={AM_FONT.footnote} color={c.secondary} style={styles.groupHeadText}>{title}</Text>
    </View>
  )
}

/** 资料库（Apple Music 风格）：播放列表 + 其他入口，两层结构 */
export default () => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const allList = useMyList()
  const activeListId = useActiveListId()

  // 第二层：点进某个歌单后的歌曲列表
  const [opened, setOpened] = useState<Playlist | null>(null)
  const [songs, setSongs] = useState<Music[]>([])
  const [loadingSongs, setLoadingSongs] = useState(false)

  const loadSongs = useCallback((list: Playlist) => {
    setLoadingSongs(true)
    void getListMusics(list.id).then(list => {
      setSongs([...list])
    }).catch(() => {}).finally(() => setLoadingSongs(false))
  }, [])

  useEffect(() => {
    if (!opened) return
    setActiveList(opened.id)
    loadSongs(opened)
  }, [opened, loadSongs])

  const openList = useCallback((item: Playlist) => {
    setOpened(item)
  }, [])

  const playSong = useCallback((index: number) => {
    if (!opened || !songs[index]) return
    setActiveList(opened.id)
    void playList(opened.id, index)
  }, [opened, songs])

  const openStat = useCallback(() => {
    if (commonState.componentIds.home) navigations.pushPlayStatScreen(commonState.componentIds.home)
  }, [])

  // 歌单详情打开时，拦截系统返回，先退回资料库首页而不是切走标签
  useEffect(() => {
    if (!opened) return
    return registerBackInterceptor({ priority: 10, handle: () => { setOpened(null); return true } })
  }, [opened])

  // ---- 第二层：歌单详情 ----
  if (opened) {
    return (
      <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
        <View style={[styles.detailHead, { paddingTop: statusBarHeight + 8 }]}>
          <TouchableOpacity onPress={() => { setOpened(null) }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Icon name="chevron-left-2" size={26} color={c.accent} />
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
            ? <Text size={AM_FONT.caption} color={c.tertiary} style={styles.empty}>加载中…</Text>
            : <Text size={AM_FONT.caption} color={c.tertiary} style={styles.empty}>这个歌单还没有歌曲</Text>}
          contentContainerStyle={{ paddingBottom: 140 }}
        />
      </View>
    )
  }

  // ---- 第一层：资料库首页 ----
  const loveList = allList.find(l => l.id === LIST_IDS.LOVE)
  const defaultList = allList.find(l => l.id === LIST_IDS.DEFAULT)
  const userLists = allList.filter(l => l.id !== LIST_IDS.LOVE && l.id !== LIST_IDS.DEFAULT)
  const ordered = [defaultList, loveList, ...userLists].filter(Boolean) as Playlist[]

  return (
    <View style={[styles.container, { backgroundColor: c.groupedBackground }]}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}>
        <BigHeader title="资料库" subtitle="歌单" />

        <GroupHeader title="播放列表" />
        <Group>
          {ordered.map((item, index) => {
            const isLove = item.id === LIST_IDS.LOVE
            const active = item.id === activeListId
            return (
              <View key={item.id}>
                {index > 0 ? <View style={[styles.divider, { backgroundColor: c.separator }]} /> : null}
                <TouchableOpacity
                  activeOpacity={0.6}
                  onPress={() => { openList(item) }}
                  style={styles.row}
                >
                  <View style={[styles.tile, { backgroundColor: c.fill }]}>
                    <Icon name={isLove ? 'love' : 'album'} size={17} color={isLove ? c.accent : c.secondary} />
                  </View>
                  <View style={styles.rowText}>
                    <Text size={AM_FONT.body} color={active ? c.accent : c.label} style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
                  </View>
                  <Icon name="chevron-right" size={15} color={c.tertiary} />
                </TouchableOpacity>
              </View>
            )
          })}
        </Group>

        <GroupHeader title="其他" />
        <Group>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={() => { toast('已下载歌曲即将呈现') }}
            style={styles.row}
          >
            <View style={[styles.tile, { backgroundColor: c.fill }]}>
              <Icon name="download-2" size={17} color={c.secondary} />
            </View>
            <View style={styles.rowText}>
              <Text size={AM_FONT.body} color={c.label} style={styles.rowTitle}>已下载歌曲</Text>
            </View>
            <Icon name="chevron-right" size={15} color={c.tertiary} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: c.separator }]} />
          <TouchableOpacity activeOpacity={0.6} onPress={openStat} style={styles.row}>
            <View style={[styles.tile, { backgroundColor: c.fill }]}>
              <Icon name="leaderboard" size={17} color={c.secondary} />
            </View>
            <View style={styles.rowText}>
              <Text size={AM_FONT.body} color={c.label} style={styles.rowTitle}>听歌统计</Text>
            </View>
            <Icon name="chevron-right" size={15} color={c.tertiary} />
          </TouchableOpacity>
          <View style={[styles.divider, { backgroundColor: c.separator }]} />
          <TouchableOpacity activeOpacity={0.6} onPress={() => { requestSyncNow() }} style={styles.row}>
            <View style={[styles.tile, { backgroundColor: c.fill }]}>
              <Icon name="available_updates" size={17} color={c.secondary} />
            </View>
            <View style={styles.rowText}>
              <Text size={AM_FONT.body} color={c.label} style={styles.rowTitle}>歌单同步</Text>
            </View>
            <Icon name="chevron-right" size={15} color={c.tertiary} />
          </TouchableOpacity>
        </Group>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  group: {
    borderRadius: AM_RADIUS.card,
    overflow: 'hidden',
    marginHorizontal: AM_SPACE.page,
  },
  groupHead: {
    paddingHorizontal: AM_SPACE.page + 4,
    paddingBottom: 8,
    paddingTop: AM_SPACE.sectionHead,
  },
  groupHeadText: {
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 12,
  },
  tile: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
  },
  detailHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: AM_SPACE.page - 6,
    paddingBottom: 8,
  },
  detailTitle: {
    flex: 1,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  empty: {
    padding: 20,
  },
})
