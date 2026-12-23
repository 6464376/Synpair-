import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'

import ListMenu, { type ListMenuType, type Position } from './ListMenu'
import ListNameEdit, { type ListNameEditType } from './ListNameEdit'
import ListImportExport, { type ListImportExportType } from './ListImportExport'
import { handleExport, handleImport, handleImportMediaFile, handleRemove, handleSync } from './listAction'
import ListMusicSort, { type ListMusicSortType } from './ListMusicSort'
import DuplicateMusic, { type DuplicateMusicType } from './DuplicateMusic'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { GlassCard, SectionTitle, IconTile, PageHeader } from '@/components/common/GlassUI'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useActiveListId, useListFetching, useMyList } from '@/store/list/hook'
import { toast, createStyle } from '@/utils/tools'
import { LIST_IDS, LXM_FILE_EXT_RXP } from '@/config/constant'
import commonState from '@/store/common/state'
import { navigations } from '@/navigation'
import { setActiveList, getListMusics } from '@/core/list'
import { getListPosition } from '@/utils/data'
import { getCachedListOffset, primeListOffset } from '../MusicList/List'
import { allMusicList } from '@/utils/listManage'
import Loading from '@/components/common/Loading'
import { requestSyncNow } from '@/core/settingPanel'
import { showAppDialog } from '@/core/appDialog'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'
import { useHorizontalMode } from '@/utils/hooks'

/**
 * 资料库图标配色：淡彩多色
 * 之前所有图标都是同一个靛蓝色阶，翻两页像同一个色块；
 * 现在按用途给不同色相（都压成淡色底 + 同色系深图标），既区分又不刺眼。
 */
interface TileTint { bg: string, fg: string }

const TINT_TEMP: TileTint = { bg: '#FFD9D1', fg: '#CF5A47' }
const TINT_LOVE: TileTint = { bg: '#FFD3E3', fg: '#C9487A' }
const TINT_DEFAULT: TileTint = { bg: '#D3E6FF', fg: '#376CC0' }
const TINT_USER: TileTint = { bg: '#E2DBFF', fg: '#6752C4' }
const TINT_CREATE: TileTint = { bg: '#D6F2E3', fg: '#2C8A60' }
const TINT_LOCAL: TileTint = { bg: '#D8F0F4', fg: '#2A8892' }
const TINT_DOWNLOAD: TileTint = { bg: '#FFE8C5', fg: '#AE7116' }
const TINT_STAT: TileTint = { bg: '#E8DDFF', fg: '#694CC0' }
const TINT_BACKUP: TileTint = { bg: '#DCF2DC', fg: '#387A3D' }
const TINT_CLOUD: TileTint = { bg: '#D9F1FB', fg: '#2678A8' }

const tileTint = (id: string): TileTint => {
  switch (id) {
    case LIST_IDS.TEMP: return TINT_TEMP
    case LIST_IDS.LOVE: return TINT_LOVE
    case LIST_IDS.DEFAULT: return TINT_DEFAULT
    default: return TINT_USER
  }
}

/** 已预取过歌曲的歌单 id，避免重复读存储 */
const prefetchedListIds = new Set<string>()

const PlaylistRow = ({ item, index, active, onPress, onShowMenu }: {
  item: LX.List.MyListInfo
  index: number
  active: boolean
  onPress: (item: LX.List.MyListInfo) => void
  onShowMenu: (item: LX.List.MyListInfo, index: number, position: Position) => void
}) => {
  const c = useParallaxColors()
  const fetching = useListFetching(item.id)
  const btnRef = useRef<TouchableOpacity>(null)

  const showMenu = useCallback(() => {
    btnRef.current?.measure((fx, fy, width, height, px, py) => {
      onShowMenu(item, index, { x: Math.ceil(px), y: Math.ceil(py), w: Math.ceil(width), h: Math.ceil(height) })
    })
  }, [index, item, onShowMenu])

  const isLove = item.id === LIST_IDS.LOVE

  return (
    <TouchableOpacity
      activeOpacity={0.65}
      onPress={() => { onPress(item) }}
      onLongPress={showMenu}
      style={[styles.row, active ? { backgroundColor: c.accentSoft } : null]}
    >
      <IconTile
        icon={isLove ? 'love' : 'album'}
        color={tileTint(item.id).bg}
        iconColor={tileTint(item.id).fg}
        size={34}
      />
      <View style={styles.rowText}>
        <Text size={15.5} color={active ? c.accentText : c.label} style={styles.rowTitle} numberOfLines={1}>{item.name}</Text>
      </View>
      {fetching ? <Loading color={c.label3} style={styles.loading} /> : null}
      <TouchableOpacity
        ref={btnRef}
        style={[styles.moreBtn, { backgroundColor: c.fill }]}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        onPress={showMenu}
        activeOpacity={0.6}
        accessibilityLabel="歌单操作"
      >
        <Icon name="dots-vertical" size={12} color={c.label2} />
      </TouchableOpacity>
      <Icon name="chevron-right" size={11} color={c.chevron} />
    </TouchableOpacity>
  )
}

/** 通用行：和歌单行保持同一套 «图标方块 + 标题/副标题 + 箭头» 排版 */
const NavRow = ({ icon, title, desc, onPress, last, tint }: {
  icon: string
  title: string
  desc?: string
  onPress: () => void
  last?: boolean
  tint: TileTint
}) => {
  const c = useParallaxColors()
  return (
    <>
      {last ? null : <View style={[styles.divider, { backgroundColor: c.separator }]} />}
      <TouchableOpacity style={styles.navRow} activeOpacity={0.6} onPress={onPress}>
        <IconTile icon={icon} color={tint.bg} iconColor={tint.fg} size={34} />
        <View style={styles.rowText}>
          <Text size={15} color={c.label} style={styles.navTitle}>{title}</Text>
          {desc ? <Text size={11} color={c.label3} style={styles.navDesc} numberOfLines={1}>{desc}</Text> : null}
        </View>
        <Icon name="chevron-right" size={11} color={c.chevron} />
      </TouchableOpacity>
    </>
  )
}

export default ({ onOpenList, onOpenDownloads }: { onOpenList: () => void, onOpenDownloads: () => void }) => {
  const bottomScrollPadding = useBottomScrollPadding()
  const listMenuRef = useRef<ListMenuType>(null)
  const listNameEditRef = useRef<ListNameEditType>(null)
  const listMusicSortRef = useRef<ListMusicSortType>(null)
  const duplicateMusicRef = useRef<DuplicateMusicType>(null)
  const listImportExportRef = useRef<ListImportExportType>(null)
  const choosePathRef = useRef<ChoosePathType>(null)
  const c = useParallaxColors()
  const isHorizontalMode = useHorizontalMode()
  const allList = useMyList()
  const activeListId = useActiveListId()
  const [importTarget, setImportTarget] = useState<'list' | 'local' | 'exportAll'>('list')

  // 歌单同步：点一下直接弹出「立即同步」的内容选择弹窗（全局宿主），
  // 不再切到设置页，也没有页面切换的卡顿。
  const handleSyncCloud = useCallback(() => {
    requestSyncNow()
  }, [])
  const cloudDesc = '点一下直接选要同步的歌单内容'

  const openStat = () => {
    if (commonState.componentIds.home) navigations.pushPlayStatScreen(commonState.componentIds.home)
  }

  const handleToggleList = useCallback((item: LX.List.MyListInfo) => {
    setActiveList(item.id)
    // 先确保这个歌单的歌曲和上次滚动位置都已经在内存里，再切到详情页。
    // 歌曲缺了首帧就是空列表；位置缺了首帧只能从顶部渲染，等异步读到位置再跳，
    // 跳过去那一段还没渲染 —— 两种都表现为「列表整体消失又出现」。读存储只有几十毫秒。
    const offsetReady = getCachedListOffset(item.id) != null
      ? Promise.resolve()
      : getListPosition(item.id).then((offset) => { primeListOffset(item.id, offset) }, () => {})
    const musicsReady = allMusicList.has(item.id)
      ? Promise.resolve()
      : getListMusics(item.id).catch(() => {})
    void Promise.all([offsetReady, musicsReady]).then(() => { onOpenList() }, () => { onOpenList() })
  }, [onOpenList])

  const handleShowMenu = useCallback((item: LX.List.MyListInfo, index: number, position: Position) => {
    listMenuRef.current?.show({ listInfo: item, index }, position)
  }, [])

  const handleCreate = useCallback(() => {
    listNameEditRef.current?.showCreate(0)
  }, [])

  const defaultList = useMemo(() => allList.find(l => l.id === LIST_IDS.DEFAULT), [allList])

  // 预取各歌单的歌曲到内存缓存：点进歌单时首帧就能直接渲染，
  // 不会再出现「先进去空一下、再刷出列表」的闪屏。
  useEffect(() => {
    let cancelled = false
    void (async() => {
      for (const item of allList) {
        if (cancelled) return
        if (prefetchedListIds.has(item.id)) continue
        prefetchedListIds.add(item.id)
        try {
          await getListMusics(item.id)
        } catch {
          prefetchedListIds.delete(item.id)
        }
      }
    })()
    return () => { cancelled = true }
  }, [allList])

  const handleImportLocal = useCallback(() => {
    if (!defaultList) return
    setImportTarget('local')
    choosePathRef.current?.show({ title: '选择歌曲文件夹', dirOnly: true })
  }, [defaultList])

  const handleImportListFile = useCallback(() => {
    setImportTarget('list')
    choosePathRef.current?.show({ title: '选择歌单文件（.lxmc）', dirOnly: false, filter: LXM_FILE_EXT_RXP })
  }, [])

  const handleExportAll = useCallback(() => {
    if (!allList.length) {
      toast('还没有可导出的歌单')
      return
    }
    setImportTarget('exportAll')
    choosePathRef.current?.show({ title: '选择导出目录', dirOnly: true })
  }, [allList.length])

  // 导入 / 导出合并成一个入口，避免资料库和设置里各摆一份一模一样的两个按钮
  const handleBackup = useCallback(() => {
    void showAppDialog({
      title: '歌单备份',
      message: '导出的文件是 .lxmc 格式，可以在任何设备上重新导入。',
      actions: [
        { key: 'import', text: '导入歌单文件', kind: 'neutral' },
        { key: 'export', text: '导出全部歌单', kind: 'confirm' },
      ],
    }).then(key => {
      if (key === 'import') handleImportListFile()
      else if (key === 'export') handleExportAll()
    })
  }, [handleExportAll, handleImportListFile])

  const handleChoosePath = useCallback((path: string) => {
    switch (importTarget) {
      case 'local':
        if (defaultList) void handleImportMediaFile(defaultList, path)
        break
      case 'list':
        handleImport(path, 0)
        break
      case 'exportAll':
        allList.forEach(list => { handleExport(list, path) })
        break
    }
  }, [allList, defaultList, importTarget])

  return (
    <>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, isHorizontalMode ? styles.contentHorizontal : null, { paddingBottom: bottomScrollPadding }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        onScroll={({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => { reportScroll(nativeEvent.contentOffset.y) }}
        scrollEventThrottle={16}
      >
        {/* 竖屏时页面大标题交给全局 Header（避免「资料库」在左上角重复显示） */}
        {isHorizontalMode
          ? (
            <PageHeader
              title="资料库"
              subtitle="歌单 · 本地歌曲 · 听歌统计"
              icon="album"
              color={c.accent}
            />
            )
          : <View style={styles.headerSpacer} />}

        <SectionTitle title="播放列表" action="新建" onAction={handleCreate} />
        <GlassCard>
          {allList.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: c.separator }]} /> : null}
              <PlaylistRow
                item={item}
                index={index}
                active={item.id === activeListId}
                onPress={handleToggleList}
                onShowMenu={handleShowMenu}
              />
            </View>
          ))}
          <View style={[styles.divider, { backgroundColor: c.separator }]} />
          <TouchableOpacity style={styles.createRow} onPress={handleCreate} activeOpacity={0.6}>
            <IconTile icon="add_folder" color={TINT_CREATE.bg} iconColor={TINT_CREATE.fg} size={34} />
            <Text size={15} color={c.label2} style={styles.createText}>新建播放列表</Text>
          </TouchableOpacity>
        </GlassCard>

        <SectionTitle title="其他" />
        <GlassCard>
          <NavRow icon="available_updates" title="歌单同步" desc={cloudDesc} tint={TINT_CLOUD} onPress={handleSyncCloud} />
          <NavRow icon="add_folder" title="本地歌曲" desc="从文件夹导入音频文件" tint={TINT_LOCAL} onPress={handleImportLocal} />
          <NavRow icon="download-2" title="已下载歌曲" desc="查看下载记录、平台、大小与保存路径" tint={TINT_DOWNLOAD} onPress={onOpenDownloads} />
          <NavRow icon="music_time" title="听歌统计" desc="播放次数、时长与年度歌手" tint={TINT_STAT} onPress={openStat} />
        </GlassCard>

        <SectionTitle title="歌单备份" />
        <GlassCard>
          <NavRow icon="list-order" title="备份与恢复" desc="导入或导出 .lxmc 歌单文件" tint={TINT_BACKUP} onPress={handleBackup} last />
        </GlassCard>
      </ScrollView>

      <ListNameEdit ref={listNameEditRef} />
      <ListMusicSort ref={listMusicSortRef} />
      <DuplicateMusic ref={duplicateMusicRef} />
      <ListImportExport ref={listImportExportRef} />
      <ChoosePath ref={choosePathRef} onConfirm={handleChoosePath} />
      <ListMenu
        ref={listMenuRef}
        onNew={() => { handleCreate() }}
        onRename={info => listNameEditRef.current?.show(info)}
        onSort={info => listMusicSortRef.current?.show(info)}
        onDuplicateMusic={info => duplicateMusicRef.current?.show(info)}
        onImport={(info, position) => listImportExportRef.current?.import(info, position)}
        onExport={(info, position) => listImportExportRef.current?.export(info, position)}
        onRemove={info => { handleRemove(info) }}
        onSync={info => { handleSync(info) }}
        onSelectLocalFile={(info, position) => listImportExportRef.current?.selectFile(info, position)}
      />
    </>
  )
}


const styles = createStyle({
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  contentHorizontal: {
    // 横屏：资料库列表限宽居中，避免横向拉满、右侧大片空白
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  // 竖屏时全局 Header 已显示标题，这里只留很小的间距，避免顶部出现一大块空白
  headerSpacer: {
    height: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    fontWeight: '600',
  },
  loading: {
    marginRight: 4,
  },
  moreBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 55,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 13,
  },
  createText: {
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 12,
  },
  navTitle: {
    fontWeight: '600',
  },
  navDesc: {
    marginTop: 3,
  },
})
