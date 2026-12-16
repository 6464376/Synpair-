import { memo, useCallback } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import Image from '@/components/common/Image'
import { navigations } from '@/navigation'
import commonState from '@/store/common/state'
import { playNext, togglePlay } from '@/core/player/player'
import { useIsPlay, usePlayerMusicInfo, useProgress } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { createStyle } from '@/utils/tools'
import { AM_TAB_BAR_HEIGHT } from '@/components/common/AppleMusicTabBar'
import { NAV_SHEAR_NATIVE_IDS } from '@/config/constant'

/**
 * 界面二：Apple Music 风格 mini 播放条
 *  - 悬浮于底部 Tab Bar 上方的细长圆角条
 *  - 封面缩略图 + 歌名/歌手 + 播放暂停 + 下一首
 *  - 顶部一条极细的播放进度线
 *  - 点击整条进入全屏播放页
 */

export const AM_MINI_HEIGHT = 54

export default memo(() => {
  const musicInfo = usePlayerMusicInfo()
  const isPlay = useIsPlay()
  const theme = useTheme()
  const { progress, maxPlayTime } = useProgress()

  const ratio = maxPlayTime > 0 ? Math.min(1, progress / maxPlayTime) : 0

  const openDetail = useCallback(() => {
    if (!musicInfo.id) return
    navigations.pushPlayDetailScreen(commonState.componentIds.home!)
  }, [musicInfo.id])

  const name = musicInfo?.name ?? '还没有播放中的歌曲'
  const singer = musicInfo?.singer ?? '去挑一首喜欢的歌吧'

  return (
    <TouchableOpacity
      style={[styles.wrap, {
        backgroundColor: theme.isDark ? 'rgba(30, 30, 32, 0.92)' : 'rgba(255, 255, 255, 0.94)',
        borderColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)',
      }]}
      activeOpacity={0.88}
      onPress={openDetail}
      accessibilityLabel="打开播放详情"
    >
      {/* 顶部进度线 */}
      <View style={[styles.progressTrack, { backgroundColor: theme.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.10)' }]}>
        <View style={[styles.progressFill, { width: `${ratio * 100}%`, backgroundColor: theme['c-primary'] }]} />
      </View>

      <View style={styles.row}>
        <Image url={musicInfo?.pic ?? null} style={styles.cover} resizeMode="cover" nativeID={NAV_SHEAR_NATIVE_IDS.playDetail_pic} />

        <View style={styles.info}>
          <Text size={14} color={theme.isDark ? '#FFFFFF' : '#1C1C1E'} numberOfLines={1} style={styles.name}>
            {name}
          </Text>
          <Text size={11.5} color={theme.isDark ? '#AEAEB2' : '#8E8E93'} numberOfLines={1}>
            {singer}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.btn}
          activeOpacity={0.6}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => { void togglePlay() }}
          accessibilityLabel={isPlay ? '暂停' : '播放'}
        >
          <Icon name={isPlay ? 'pause' : 'play'} size={22} color={theme.isDark ? '#FFFFFF' : '#1C1C1E'} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.btn}
          activeOpacity={0.6}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => { void playNext() }}
          accessibilityLabel="下一首"
        >
          <Icon name="nextMusic" size={22} color={theme.isDark ? '#FFFFFF' : '#1C1C1E'} />
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  )
})

const styles = createStyle({
  wrap: {
    position: 'absolute',
    left: 8,
    right: 8,
    bottom: AM_TAB_BAR_HEIGHT + 4,
    height: AM_MINI_HEIGHT,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 40,
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 2,
  },
  progressFill: {
    height: 2,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 10,
    paddingRight: 6,
    paddingTop: 2,
  },
  cover: {
    width: 40,
    height: 40,
    borderRadius: 6,
    backgroundColor: 'rgba(128,128,128,0.2)',
  },
  info: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  name: {
    fontWeight: '600',
  },
  btn: {
    width: 38,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
