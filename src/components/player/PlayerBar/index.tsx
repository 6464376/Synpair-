import { createContext, memo, useContext, useMemo } from 'react'
import { View } from 'react-native'
import { useKeyboard } from '@/utils/hooks'

import Pic from './components/Pic'
import Title from './components/Title'
import PlayInfo from './components/PlayInfo'
import ControlBtn from './components/ControlBtn'
import WaveProgress from '../WaveProgressBar'
import { useProgress } from '@/store/player/hook'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import GlassBlur from '@/components/common/GlassBlur'

type PlayBarStyle = LX.AppSetting['common.playBarStyle']

/**
 * 迷你播放器：只保留两种样式（设置 > 播放界面与歌词 > 播放条），均适配明暗主题玻璃质感。
 *  - card 大卡片：大封面 + 歌名歌手分行 + 播放键
 *  - wave 波形：封面 + 歌名歌词 + 底部波形进度条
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

// ---------------- 样式一：大卡片 ----------------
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

// ---------------- 样式二：波形 ----------------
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

export default memo(({ isHome = false, wide = false }: { isHome?: boolean, wide?: boolean }) => {
  const { keyboardShown } = useKeyboard()
  const autoHidePlayBar = useSettingValue('common.autoHidePlayBar')
  const playBarStyle = useSettingValue('common.playBarStyle') as PlayBarStyle

  const playerComponent = useMemo(() => {
    switch (playBarStyle) {
      case 'wave':
        return <WaveBar isHome={isHome} />
      case 'card':
      default:
        return <CardBar isHome={isHome} />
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
  minimalCenter: {
    flexDirection: 'column',
    flexGrow: 1,
    flexShrink: 1,
    paddingLeft: 10,
    justifyContent: 'center',
  },
  waveLine: {
    // WaveProgress 内部自带 10+10 上下留白 + 26 波形高，总高约 46，
    // 这里要给足高度，否则波形下半段被 overflow:hidden 裁掉
    height: 48,
    marginTop: 2,
  },
})
