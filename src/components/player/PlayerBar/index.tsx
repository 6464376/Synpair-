import { createContext, memo, useContext, useMemo } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import Progress from '../Progress'
import WaveProgress from '../WaveProgressBar'
import { useIsPlay, useProgress } from '@/store/player/hook'
import { togglePlay } from '@/core/player/player'
import { Icon } from '@/components/common/Icon'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import GlassBlur from '@/components/common/GlassBlur'

type PlayBarStyle = LX.AppSetting['common.playBarStyle']

/**
 * 迷你播放器：六种样式可切换（设置 > 基础 > 播放器样式），均适配明暗主题玻璃质感。
 *  - capsule 悬浮胶囊：圆形封面 + 歌名/歌词 + 大圆形播放键
 *  - progress 进度内嵌：紧凑信息条 + 底部一条可拖动进度线
 *  - card 大卡片：大封面 + 歌名歌手分行 + 三键排开
 *  - minimal 极简：小圆封面 + 歌名歌词 + 单个播放键
 *  - wave 波形：封面 + 歌名歌词 + 底部波形进度条
 *  - lyric 歌词：封面 + 居中滚动歌词 + 单个播放键
 */

/**
 * 横屏 / 平板下的宽版标记。
 * 手机竖屏播放条是 78% / 最大 400 的小胶囊，放到平板上像颗糖豆，
 * 这里用 Context 传一个标记下去，把每种样式的宽度上限放到 620。
 */
const WideContext = createContext(false)
/**
 * 宽版样式：除了放宽宽度，还要把底色加厚。
 * 横屏下面板本身是玻璃，播放条再半透明就会把后面的列表文字透出来，
 * 两条内容糊成一片——这里给宽版一个更实的底，保证歌名/按钮清晰。
 */
const useWideStyle = () => {
  const wide = useContext(WideContext)
  const theme = useTheme()
  return wide
    ? [styles.wide, { backgroundColor: theme.isDark ? 'rgba(24, 30, 46, 0.80)' : 'rgba(250, 251, 253, 0.78)' }]
    : undefined
}

/** 玻璃底 + 描边 + 阴影的公共样式（避免 Android elevation 把半透明画成白板） */
const glassSurface = (theme: ReturnType<typeof useTheme>, c: ReturnType<typeof useParallaxColors>) => ({
  backgroundColor: theme.isDark ? 'rgba(28, 34, 50, 0.34)' : 'rgba(248, 250, 255, 0.20)',
  borderColor: theme.isDark ? 'rgba(255,255,255,0.13)' : 'rgba(255, 255, 255, 0.52)',
  shadowColor: c.glassShadow,
})

/** 单个圆形播放/暂停键（minimal / lyric 样式使用） */
const PlayOnlyBtn = memo(() => {
  const isPlay = useIsPlay()
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={togglePlay}
      style={[styles.playOnlyBtn, { backgroundColor: c.accent }]}
    >
      <Icon name={isPlay ? 'pause' : 'play'} color="#fff" size={18} />
    </TouchableOpacity>
  )
})

// ---------------- 样式一：悬浮胶囊 ----------------
const CapsuleBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  return (
    <View style={[styles.capsule, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <Pic isHome={isHome} round />
      <View style={styles.capsuleCenter}>
        <Title isHome={isHome} />
        <PlayInfo isHome={isHome} />
      </View>
      <View style={styles.capsuleRight}>
        <ControlBtn />
      </View>
    </View>
  )
})

// ---------------- 样式二：进度内嵌 ----------------
const ProgressBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  const { progress, maxPlayTime } = useProgress()
  return (
    <View style={[styles.progressBarWrap, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <View style={styles.progressBarTop}>
        <Pic isHome={isHome} />
        <View style={styles.capsuleCenter}>
          <Title isHome={isHome} />
          <PlayInfo isHome={isHome} />
        </View>
        <ControlBtn />
      </View>
      <View style={styles.progressLine}>
        <Progress progress={progress} duration={maxPlayTime} buffered={0} />
      </View>
    </View>
  )
})

// ---------------- 样式三：大卡片 ----------------
const CardBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  return (
    <View style={[styles.card, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <Pic isHome={isHome} />
      <View style={styles.cardCenter}>
        <Title isHome={isHome} />
        <PlayInfo isHome={isHome} />
      </View>
      <View style={styles.cardRight}>
        <ControlBtn />
      </View>
    </View>
  )
})

// ---------------- 样式四：极简 ----------------
const MinimalBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  return (
    <View style={[styles.minimal, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <Pic isHome={isHome} round />
      <View style={styles.minimalCenter}>
        <Title isHome={isHome} />
        <PlayInfo isHome={isHome} />
      </View>
      <PlayOnlyBtn />
    </View>
  )
})

// ---------------- 样式五：波形 ----------------
const WaveBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  const { progress, maxPlayTime } = useProgress()
  return (
    <View style={[styles.wave, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <View style={styles.waveTop}>
        <Pic isHome={isHome} round />
        <View style={styles.minimalCenter}>
          <Title isHome={isHome} />
          <PlayInfo isHome={isHome} />
        </View>
        <ControlBtn />
      </View>
      <View style={styles.waveLine}>
        <WaveProgress progress={progress} duration={maxPlayTime} buffered={0} />
      </View>
    </View>
  )
})

// ---------------- 样式六：歌词 ----------------
const LyricBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  return (
    <View style={[styles.lyric, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <View style={styles.lyricHeader}>
        <Pic isHome={isHome} round />
        <View style={styles.minimalCenter}>
          <Title isHome={isHome} />
        </View>
        <PlayOnlyBtn />
      </View>
      <View style={styles.lyricBody}>
        <PlayInfo isHome={isHome} />
      </View>
    </View>
  )
})

// ---------------- 样式七：紧凑歌词 ----------------
const CompactBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  return (
    <View style={[styles.compact, glassSurface(theme, c), wideStyle]}>
      <GlassBlur />
      <Pic isHome={isHome} round />
      <View style={styles.compactCenter}>
        <Title isHome={isHome} />
        <PlayInfo isHome={isHome} />
      </View>
      <PlayOnlyBtn />
    </View>
  )
})

// ---------------- 样式八：居中歌词条（小长方形，进度覆盖整条背景） ----------------
const PillBar = memo(({ isHome }: { isHome: boolean }) => {
  const theme = useTheme()
  const c = useParallaxColors()
  const wideStyle = useWideStyle()
  const { progress } = useProgress()
  return (
    <View style={[styles.pill, glassSurface(theme, c), wideStyle]}>
      {/* 播放进度：整条背景从左到右淡色填充，不明显但能感知进度 */}
      <View
        style={[styles.pillProgress, { width: `${Math.min(1, Math.max(0, progress)) * 100}%`, backgroundColor: c.accent }]}
        pointerEvents="none"
      />
      <GlassBlur />
      <View style={styles.pillInner}>
        <Pic isHome={isHome} round />
        <View style={styles.pillCenter}>
          <Title isHome={isHome} />
          <PlayInfo isHome={isHome} />
        </View>
        <PlayOnlyBtn />
      </View>
    </View>
  )
})

export default memo(({ isHome = false, wide = false }: { isHome?: boolean, wide?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')
  const playBarStyle = useSettingValue('common.playBarStyle') as PlayBarStyle

  const playerComponent = useMemo(() => {
    switch (playBarStyle) {
      case 'progress':
        return <ProgressBar isHome={isHome} />
      case 'card':
        return <CardBar isHome={isHome} />
      case 'minimal':
        return <MinimalBar isHome={isHome} />
      case 'wave':
        return <WaveBar isHome={isHome} />
      case 'lyric':
        return <LyricBar isHome={isHome} />
      case 'compact':
        return <CompactBar isHome={isHome} />
      case 'pill':
        return <PillBar isHome={isHome} />
      case 'capsule':
      default:
        return <CapsuleBar isHome={isHome} />
    }
  }, [playBarStyle, isHome])

  return autoHidePlayBar && keyboardShown
    ? null
    : <WideContext.Provider value={wide}>{playerComponent}</WideContext.Provider>
})

const styles = createStyle({
  // 横屏/平板宽版：每种样式共用同一套宽度覆盖
  wide: {
    width: '100%',
    maxWidth: 620,
  },
  // 悬浮胶囊
  capsule: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 28,
    borderWidth: 1,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  capsuleCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    justifyContent: 'center',
  },
  capsuleRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 4,
    paddingRight: 2,
  },
  // 进度内嵌
  progressBarWrap: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 8,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  progressBarTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressLine: {
    height: 20,
    marginTop: 4,
  },
  // 大卡片
  card: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 8,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  cardCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 12,
    justifyContent: 'center',
  },
  cardRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexGrow: 0,
    flexShrink: 0,
    paddingLeft: 4,
  },
  // 单个播放键
  playOnlyBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 0,
    flexShrink: 0,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowColor: '#000',
  },
  // 极简
  minimal: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 26,
    borderWidth: 1,
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  minimalCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    justifyContent: 'center',
  },
  // 波形
  wave: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingTop: 8,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  waveTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  waveLine: {
    height: 26,
    marginTop: 2,
  },
  // 歌词
  lyric: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  lyricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lyricBody: {
    marginTop: 8,
    paddingHorizontal: 2,
  },
  // 紧凑歌词
  compact: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 22,
    borderWidth: 1,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 10,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  compactCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    justifyContent: 'center',
  },
  // 居中歌词条（小长方形 + 进度覆盖整条背景）
  pill: {
    width: '78%',
    maxWidth: 400,
    marginBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  pillProgress: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    opacity: 0.10,
  },
  pillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 10,
  },
  pillCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    justifyContent: 'center',
  },
})
