import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { PanResponder, StyleSheet, TouchableOpacity, View } from 'react-native'
import PagerView, { type PagerViewOnPageSelectedEvent } from 'react-native-pager-view'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Image from '@/components/common/Image'
import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { useStatusbarHeight } from '@/store/common/hook'
import { useDrag, useWindowSize } from '@/utils/hooks'
import { useIsPlay, usePlayerMusicInfo, usePlayMusicInfo, useProgress } from '@/store/player/hook'
import { togglePlay, playNext, playPrev, collectMusic, uncollectMusic } from '@/core/player/player'
import { getListMusics } from '@/core/list'
import { LIST_IDS, NAV_SHEAR_NATIVE_IDS } from '@/config/constant'
import { showMiniSheet } from '@/core/miniSheet'
import { showCommentSheet } from '@/core/commentSheet'
import { updateSetting } from '@/core/common'
import { useSettingValue } from '@/store/setting/hook'
import { toast } from '@/utils/tools'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import DownloadSheet, { type DownloadSheetType } from '@/components/DownloadSheet'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'
import playerState from '@/store/player/state'
import Lyric from '@/screens/PlayDetail/Vertical/Lyric'
import CoverBackground from '@/screens/PlayDetail/components/CoverBackground'
import { useAppleColors, AM_FONT, AM_RADIUS, type AppleColors } from '../tokens'

const SOURCE_LABEL: Record<string, string> = {
  kw: '酷我',
  kg: '酷狗',
  tx: 'QQ',
  wy: '网易',
  mg: '咪咕',
  local: '本地',
}

const QUALITIES = [
  { key: '128k', label: '标准' },
  { key: '320k', label: '高品' },
  { key: 'flac', label: '无损' },
  { key: 'flac24bit', label: 'Hi-Res' },
] as const

type QualityKey = typeof QUALITIES[number]['key']

const qualityLabel = (quality?: string) => QUALITIES.find(q => q.key == quality)?.label ?? '标准'

/** 当前歌曲是否已在我喜欢列表里 */
const useIsLoved = (id?: string | null) => {
  const [loved, setLoved] = useState(false)

  const check = useCallback(() => {
    if (!id) return
    void getListMusics(LIST_IDS.LOVE).then(list => {
      setLoved(list.some(m => m.id == id))
    }).catch(() => {})
  }, [id])

  useEffect(() => {
    check()
    global.app_event.on('myListMusicUpdate', check)
    return () => { global.app_event.off('myListMusicUpdate', check) }
  }, [check])

  return loved
}

/** Apple 风格进度条：细轨道 + 红色已播部分 + 圆形拖拽点，两侧时间 */
const AppleProgressBar = memo(({ c }: { c: AppleColors }) => {
  const { progress, nowPlayTimeStr, maxPlayTimeStr, maxPlayTime } = useProgress()
  const [draging, setDraging] = useState(false)
  const [dragProgress, setDragProgress] = useState(0)

  const durationRef = useRef(maxPlayTime)
  useEffect(() => { durationRef.current = maxPlayTime }, [maxPlayTime])

  const onSetProgress = useCallback((p: number) => {
    global.app_event.setProgress(p * durationRef.current)
  }, [])
  const { onLayout, onDragStart, onDragEnd, onDrag } = useDrag(onSetProgress, setDraging, setDragProgress)

  const panResponder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => { onDragStart(0, evt.nativeEvent.locationX) },
    onPanResponderMove: (evt, gestureState) => { onDrag(gestureState.dx) },
    onPanResponderRelease: () => { onDragEnd() },
    onPanResponderTerminate: () => { onDragEnd() },
  })).current

  const pct = (draging ? dragProgress : progress) * 100

  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressTrack} onLayout={onLayout}>
        <View style={[styles.progressBase, { backgroundColor: c.fill }]} />
        <View style={[styles.progressFill, { backgroundColor: c.accent, width: `${pct}%` }]} />
        <View style={[styles.progressThumb, { left: `${pct}%`, backgroundColor: c.accent }]} />
        <View style={styles.progressTouch} {...panResponder.panHandlers} />
      </View>
      <View style={styles.progressTimes}>
        <Text size={AM_FONT.footnote} color={c.secondary} style={styles.timeText}>{nowPlayTimeStr}</Text>
        <Text size={AM_FONT.footnote} color={c.secondary} style={styles.timeText}>{maxPlayTimeStr}</Text>
      </View>
    </View>
  )
})

/**
 * 界面二（Apple Music）播放页：大封面 → 歌名/歌手/音源 → 进度条 → 播放控制 → 收藏。
 * 左滑进入全屏歌词（模糊封面背景）。功能按钮保留评论/收藏/更多（音质/下载/定时/添加）。
 */
export default ({ componentId }: { componentId: string }) => {
  const c = useAppleColors()
  const statusBarHeight = useStatusbarHeight()
  const { width: winWidth, height: winHeight } = useWindowSize()
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()

  const { musicInfo: playMusicInfo } = usePlayMusicInfo()
  const source = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo.source : playMusicInfo.source)
  const rawId = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo.id : playMusicInfo.id)
  const loved = useIsLoved(rawId)

  const coverSize = Math.max(160, Math.min(winWidth * 0.74, winHeight * 0.38, 340))

  const bgMode = useSettingValue('playDetail.playerBackgroundMode') ?? 'none'

  const [page, setPage] = useState(0)
  const pagerRef = useRef<PagerView>(null)

  const back = useCallback(() => {
    void pop(commonState.componentIds.playDetail!)
  }, [])

  const toggleLyric = useCallback(() => {
    if (page === 0) pagerRef.current?.setPage(1)
    else pagerRef.current?.setPage(0)
  }, [page])

  const onPageSelected = useCallback(({ nativeEvent }: PagerViewOnPageSelectedEvent) => {
    setPage(nativeEvent.position)
  }, [])

  const handleLove = useCallback(() => {
    if (!rawId) return
    if (loved) uncollectMusic()
    else collectMusic()
  }, [rawId, loved])

  const quality = useSettingValue('player.playQuality')
  const timeInfo = useTimeInfo()
  const musicAddRef = useRef<MusicAddModalType>(null)
  const downloadSheetRef = useRef<DownloadSheetType>(null)
  const timeoutRef = useRef<TimeoutExitEditModalType>(null)

  const handleQuality = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    const rawInfo = info && ('progress' in info ? info.metadata.musicInfo : info)
    const qualitys = (rawInfo?.meta as { _qualitys?: Record<string, unknown> } | undefined)?._qualitys ?? {}
    const hasQualityInfo = Object.keys(qualitys).length > 0
    void showMiniSheet({
      title: '音质选择',
      subtitle: rawInfo?.name ?? '',
      items: QUALITIES.map(q => ({
        key: q.key,
        label: q.label,
        active: q.key == quality,
        disabled: hasQualityInfo && !qualitys[q.key],
      })),
    }).then(key => {
      if (!key || key == quality) return
      updateSetting({ 'player.playQuality': key as QualityKey })
      toast(`已切换为${qualityLabel(key)}`)
    })
  }, [quality])

  const handleAdd = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    if (!info) return
    musicAddRef.current?.show({
      musicInfo: 'progress' in info ? info.metadata.musicInfo : info,
      isMove: false,
      listId: playerState.playMusicInfo.listId!,
    })
  }, [])

  const handleDownload = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    if (!info) {
      toast('当前没有播放的歌曲')
      return
    }
    downloadSheetRef.current?.show(info)
  }, [])

  const handleMore = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    const rawInfo = info && ('progress' in info ? info.metadata.musicInfo : info)
    void showMiniSheet({
      title: '更多',
      subtitle: rawInfo?.name ?? '',
      items: [
        { key: 'quality', label: `音质 · ${qualityLabel(quality)}`, icon: 'leaderboard' },
        { key: 'download', label: '下载', icon: 'download-2' },
        { key: 'timeout', label: '定时退出', icon: 'music_time' },
        { key: 'add', label: '添加到歌单', icon: 'add-music' },
        { key: 'comment', label: '评论', icon: 'comment' },
      ],
    }).then(key => {
      if (key === 'quality') handleQuality()
      else if (key === 'download') handleDownload()
      else if (key === 'timeout') timeoutRef.current?.show()
      else if (key === 'add') handleAdd()
      else if (key === 'comment') showCommentSheet()
    })
  }, [quality, handleQuality, handleDownload, handleAdd])

  return (
    <View style={[styles.container, { backgroundColor: c.background }]}>
      <CoverBackground mode={bgMode} />
      {/* 顶栏：返回 + 歌词切换 */}
      <View style={[styles.topBar, { paddingTop: statusBarHeight + 8 }]} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_header}>
        <TouchableOpacity onPress={back} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="返回">
          <Icon name="chevron-left-2" size={26} color={c.accent} />
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <TouchableOpacity onPress={toggleLyric} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="歌词">
          <Icon name="lyric-on" size={22} color={page === 1 ? c.accent : c.secondary} />
        </TouchableOpacity>
      </View>

      <PagerView ref={pagerRef} style={styles.pager} onPageSelected={onPageSelected} initialPage={0}>
        {/* 封面页 */}
        <View collapsable={false}>
          <View style={styles.hero}>
            <Image url={musicInfo.pic} style={{ width: coverSize, height: coverSize, borderRadius: AM_RADIUS.card }} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} />
            <View style={styles.songInfo}>
              <Text size={AM_FONT.headline} color={c.label} style={styles.title} numberOfLines={1}>{musicInfo.name}</Text>
              <View style={styles.subRow}>
                <Text size={AM_FONT.subhead} color={c.secondary} numberOfLines={1} style={styles.singer}>{musicInfo.singer}</Text>
                {source
                  ? (
                    <View style={[styles.badge, { borderColor: c.separator }]}>
                      <Text size={AM_FONT.footnote} color={c.secondary} style={styles.badgeText}>{SOURCE_LABEL[source] ?? source.toUpperCase()}</Text>
                    </View>
                    )
                  : null}
              </View>
            </View>
          </View>
          <View style={styles.progressSection}>
            <AppleProgressBar c={c} />
          </View>
        </View>

        {/* 歌词页 */}
        <View collapsable={false}>
          <Lyric />
        </View>
      </PagerView>

      {/* 播放控制 */}
      <View style={styles.controls} nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_player}>
        <TouchableOpacity
          style={styles.sideBtn}
          activeOpacity={0.5}
          onPress={() => { void playPrev() }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="上一首"
        >
          <Icon name="prevMusic" size={30} color={c.label} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.playBtn, { backgroundColor: c.accent }]}
          activeOpacity={0.75}
          onPress={() => { togglePlay() }}
          accessibilityRole="button"
          accessibilityLabel={isPlay ? '暂停' : '播放'}
        >
          <Icon name={isPlay ? 'pause' : 'play'} size={28} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.sideBtn}
          activeOpacity={0.5}
          onPress={() => { void playNext() }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="下一首"
        >
          <Icon name="nextMusic" size={30} color={c.label} />
        </TouchableOpacity>
      </View>

      {/* 评论 / 收藏 / 更多 */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={styles.loveBtn}
          activeOpacity={0.6}
          onPress={() => { showCommentSheet() }}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="评论"
        >
          <Icon name="comment" size={20} color={c.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.loveBtn}
          activeOpacity={0.6}
          onPress={handleLove}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={loved ? '取消收藏' : '收藏'}
        >
          <Icon name="love" size={22} color={loved ? c.accent : c.secondary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.loveBtn}
          activeOpacity={0.6}
          onPress={handleMore}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="更多"
        >
          <Icon name="dots-vertical" size={22} color={c.secondary} />
        </TouchableOpacity>
      </View>

      <MusicAddModal ref={musicAddRef} />
      <DownloadSheet ref={downloadSheetRef} />
      <TimeoutExitEditModal ref={timeoutRef} timeInfo={timeInfo} />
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
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  pager: {
    flex: 1,
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  songInfo: {
    alignItems: 'center',
    marginTop: 20,
    alignSelf: 'stretch',
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  singer: {
    flexShrink: 1,
  },
  badge: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  progressSection: {
    paddingHorizontal: 24,
    paddingBottom: 4,
  },
  progressWrap: {
    width: '100%',
  },
  progressTrack: {
    height: 28,
    justifyContent: 'center',
  },
  progressBase: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    borderRadius: 2,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    height: 4,
    borderRadius: 2,
  },
  progressThumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    top: 7,
  },
  progressTouch: {
    position: 'absolute',
    left: -12,
    right: -12,
    top: -12,
    bottom: -12,
  },
  progressTimes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timeText: {
    fontVariant: ['tabular-nums'],
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
    paddingTop: 10,
    paddingBottom: 6,
  },
  sideBtn: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingBottom: 24,
  },
  loveBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
