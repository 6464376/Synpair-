import { useCallback, useRef } from 'react'
import { TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { usePlayMusicInfo } from '@/store/player/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { toast, createStyle } from '@/utils/tools'
import { showMiniSheet } from '@/core/miniSheet'
import MusicAddModal, { type MusicAddModalType } from '@/components/MusicAddModal'
import DesktopLyricEnable, { type DesktopLyricEnableType } from '@/components/DesktopLyricEnable'
import playerState from '@/store/player/state'
import { showCommentSheet } from '@/core/commentSheet'
import DownloadSheet, { type DownloadSheetType } from '@/components/DownloadSheet'
import TimeoutExitEditModal, { type TimeoutExitEditModalType, useTimeInfo } from '@/components/TimeoutExitEditModal'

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
      <Icon name={icon} size={19} color={active ? c.accentText : c.label2} />
      <Text size={9.5} color={active ? c.accentText : c.label3} style={styles.itemLabel} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
}

/**
 * 播放页功能行：音质 / 下载 / 定时 / 添加 / 桌面歌词 / 评论
 * 歌词不再单独给按钮（横滑一下就是歌词页），
 * 「更多」里的播放模式、换源等已经合进「播放设置」面板。
 * 定时退出从顶栏挪到这里，六个入口在一行里等分，顶栏只留返回。
 */
export default () => {
  const { musicInfo: playMusicInfo } = usePlayMusicInfo()
  const rawInfo = playMusicInfo && ('progress' in playMusicInfo ? playMusicInfo.metadata.musicInfo : playMusicInfo)
  const musicName = rawInfo?.name ?? ''
  const quality = useSettingValue('player.playQuality')
  const desktopLyricEnable = useSettingValue('desktopLyric.enable')
  const timeInfo = useTimeInfo()

  const musicAddRef = useRef<MusicAddModalType>(null)
  const desktopLyricRef = useRef<DesktopLyricEnableType>(null)
  const timeoutRef = useRef<TimeoutExitEditModalType>(null)
  const downloadSheetRef = useRef<DownloadSheetType>(null)

  const handleQuality = useCallback(() => {
    const _qualitys = (rawInfo?.meta as any)?._qualitys ?? {}
    const hasQualityInfo = Object.keys(_qualitys).length > 0
    void showMiniSheet({
      title: '音质选择',
      subtitle: musicName,
      items: QUALITIES.map(q => ({
        key: q.key,
        label: q.label,
        active: q.key == quality,
        disabled: hasQualityInfo && !_qualitys[q.key],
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

  const toggleDesktopLyric = useCallback(() => {
    desktopLyricRef.current?.setEnabled(!desktopLyricEnable)
  }, [desktopLyricEnable])

  return (
    <View style={styles.container}>
      <ActionItem icon="leaderboard" label={qualityLabel(quality)} onPress={handleQuality} />
      <ActionItem icon="download-2" label="下载" onPress={handleDownload} />
      <ActionItem icon="music_time" label="定时" onPress={handleTimeout} active={timeInfo.active} />
      <ActionItem icon="add-music" label="添加" onPress={handleAdd} />
      <ActionItem icon={desktopLyricEnable ? 'lyric-on' : 'lyric-off'} label="桌面词" onPress={toggleDesktopLyric} active={desktopLyricEnable} />
      <ActionItem icon="comment" label="评论" onPress={handleComment} />

      <MusicAddModal ref={musicAddRef} />
      <DesktopLyricEnable ref={desktopLyricRef} />
      <TimeoutExitEditModal ref={timeoutRef} timeInfo={timeInfo} />
      <DownloadSheet ref={downloadSheetRef} />
    </View>
  )
}

const styles = createStyle({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 14,
    paddingBottom: 4,
    paddingHorizontal: 4,
  },
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 42,
    gap: 5,
  },
  itemLabel: {
    fontWeight: '600',
  },
})
