import { useCallback, useRef } from 'react'
import { TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { toast, createStyle } from '@/utils/tools'
import { showMiniSheet } from '@/core/miniSheet'
import { showPlayModePicker, playModeIcon, playModeLabel } from '@/screens/PlayDetail/components/playMode'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import playerState from '@/store/player/state'
import { showCommentSheet } from '@/core/commentSheet'
import DownloadSheet, { type DownloadSheetType } from '@/components/DownloadSheet'
import MvSheet, { type MvSheetType } from '@/components/MvSheet'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'
import LyricLayoutSheet, { type LyricLayoutSheetType } from '@/screens/PlayDetail/components/LyricLayoutSheet'

const QUALITIES = [
  { key: '128k', label: '标准' },
  { key: '320k', label: '高品' },
  { key: 'flac', label: '无损' },
  { key: 'flac24bit', label: 'Hi-Res' },
] as const

type QualityKey = typeof QUALITIES[number]['key']

const qualityLabel = (quality?: string) => QUALITIES.find(q => q.key == quality)?.label ?? '标准'

const ActionItem = ({ icon, label, onPress, active }: {
  icon: string
  label: string
  onPress: () => void
  active?: boolean
}) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={styles.item}
      activeOpacity={0.55}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
    >
      <Icon name={icon} size={21} color={active ? c.accentText : c.label} />
      <Text size={10.5} color={active ? c.accentText : c.label2} style={styles.itemLabel} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
}

/**
 * 播放页功能行：音质 / 下载 / 定时 / 添加 / 评论 / 更多
 *
 * 之前一行硬塞 8 个入口（音质/下载/定时/添加/MV/歌词位/桌面词/评论），
 * 图标又小又挤，字只有 9.5px，看着像一排乱码。
 * 现在只留 5 个高频入口，MV / 歌词位 / 桌面歌词收进「更多」，
 * 图标放大、字放大、间距拉开，一眼能分清。
 */
export default () => {
  const { musicInfo: playMusicInfo } = usePlayMusicInfo()
  const rawInfo = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo : playMusicInfo)
  const musicName = rawInfo?.name ?? ''
  const quality = useSettingValue('player.playQuality')
  const desktopLyricEnable = useSettingValue('desktopLyric.enable')
  const playMode = useSettingValue('player.togglePlayMethod')
  const t = useI18n()
  const timeInfo = useTimeInfo()

  const musicAddRef = useRef<MusicAddModalType>(null)
  const desktopLyricRef = useRef<DesktopLyricEnableType>(null)
  const timeoutRef = useRef<TimeoutExitEditModalType>(null)
  const downloadSheetRef = useRef<DownloadSheetType>(null)
  const mvSheetRef = useRef<MvSheetType>(null)
  const lyricLayoutRef = useRef<LyricLayoutSheetType>(null)

  const handleQuality = useCallback(() => {
    // 旧列表数据可能没有档位表，这时不要让所有音质项都变灰
    const qualitys = (rawInfo?.meta as { _qualitys?: Record<string, unknown> } | undefined)?._qualitys ?? {}
    const hasQualityInfo = Object.keys(qualitys).length > 0
    void showMiniSheet({
      title: '音质选择',
      subtitle: musicName,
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
  }, [musicName, rawInfo, quality])

  const handleAdd = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    if (!info) return
    musicAddRef.current?.show({
      musicInfo: 'progress' in info ? info.metadata.musicInfo : info,
      isMove: false,
      listId: playerState.playMusicInfo.listId!,
    })
  }, [])

  const handleComment = useCallback(() => {
    showCommentSheet()
  }, [])

  const handleDownload = useCallback(() => {
    const info = playerState.playMusicInfo.musicInfo
    if (!info) {
      toast('当前没有播放的歌曲')
      return
    }
    downloadSheetRef.current?.show(info)
  }, [])

  const handleTimeout = useCallback(() => {
    timeoutRef.current?.show()
  }, [])

  const handleMv = useCallback(() => {
    if (!musicName) {
      toast('当前没有播放的歌曲')
      return
    }
    mvSheetRef.current?.show(musicName, rawInfo?.singer)
  }, [musicName, rawInfo])

  const toggleDesktopLyric = useCallback(() => {
    desktopLyricRef.current?.setEnabled(!desktopLyricEnable)
  }, [desktopLyricEnable])

  const handleLyricLayout = useCallback(() => {
    lyricLayoutRef.current?.show()
  }, [])

  // 「更多」：播放模式从底部控制栏挪到这里（底部一行 6 颗太挤），
  // 第一项直接显示当前模式并弹出完整选择面板；低频入口也收在这里
  const handleMore = useCallback(() => {
    void showMiniSheet({
      title: '更多',
      subtitle: musicName,
      items: [
        { key: 'playMode', label: `播放模式 · ${playModeLabel(playMode)}`, icon: playModeIcon(playMode) },
        { key: 'mv', label: '播放 MV', icon: 'play-outline' },
        { key: 'lyricLayout', label: '歌词布局', icon: 'slider' },
        { key: 'desktopLyric', label: desktopLyricEnable ? '关闭桌面歌词' : '开启桌面歌词', icon: desktopLyricEnable ? 'lyric-off' : 'lyric-on' },
      ],
    }).then(key => {
      if (key === 'playMode') void showPlayModePicker(playMode, t)
      else if (key === 'mv') handleMv()
      else if (key === 'lyricLayout') handleLyricLayout()
      else if (key === 'desktopLyric') toggleDesktopLyric()
    })
  }, [musicName, playMode, t, desktopLyricEnable, handleMv, handleLyricLayout, toggleDesktopLyric])

  return (
    <View style={styles.container}>
      <ActionItem icon="leaderboard" label={qualityLabel(quality)} onPress={handleQuality} />
      <ActionItem icon="download-2" label="下载" onPress={handleDownload} />
      <ActionItem icon="music_time" label="定时" onPress={handleTimeout} active={timeInfo.active} />
      <ActionItem icon="add-music" label="添加" onPress={handleAdd} />
      <ActionItem icon="comment" label="评论" onPress={handleComment} />
      <ActionItem icon="dots-vertical" label="更多" onPress={handleMore} />

      <MusicAddModal ref={musicAddRef} />
      <DesktopLyricEnable ref={desktopLyricRef} />
      <TimeoutExitEditModal ref={timeoutRef} timeInfo={timeInfo} />
      <DownloadSheet ref={downloadSheetRef} />
      <MvSheet ref={mvSheetRef} />
      <LyricLayoutSheet ref={lyricLayoutRef} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingTop: 10,
    paddingBottom: 4,
    paddingHorizontal: 2,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    gap: 5,
  },
  itemLabel: {
    fontWeight: '600',
  },
})
