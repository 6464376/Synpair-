import { View, Image, StyleSheet } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import ImageBackground from '@/components/common/ImageBackground'
import VideoBackground from '@/components/common/VideoBackground'
import { useWindowSize } from '@/utils/hooks'
import { useScreenFocused } from '@/navigation/hooks'
import { scaleSizeAbsHR } from '@/utils/pixelRatio'
import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'
import { useBgPic } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { toImageUri } from '@/utils/fs'
import { isBuiltinBg, builtinBgColor } from '@/config/builtinBackgrounds'
import { useIsAppleStyle } from '@/store/uiStyle'

interface Props {
  componentId?: string
  children: React.ReactNode
}

const BLUR_RADIUS = Math.max(scaleSizeAbsHR(26), 16)

/**
 * 全局页面背景
 * 层级：默认主题底图 → 自定义背景图（可调明显程度）/ 动态专辑封面 → 内容。
 * 自定义主题的背景图与透明度都来自设置，实时生效；旧的洛雪主题只影响
 * 最底层的默认图，不会覆盖用户自己选的图片。
 *
 * 修复：设置自定义背景后不再叠加蓝/紫/青彩色光斑（glowLayer），
 * 避免「纯白图片却出现蓝紫区域」。内置纯色背景直接铺满整屏纯色。
 */
export default ({ componentId, children }: Props) => {
  const theme = useTheme()
  const windowSize = useWindowSize()
  const pic = useBgPic()
  const isApple = useIsAppleStyle()
  const customBg = useSettingValue('theme.customBgImage') || ''
  const customBgVideo = useSettingValue('theme.customBgVideo') || ''
  const bgOpacity = Math.min(1, Math.max(0, Number(useSettingValue('theme.customBgOpacity') ?? 30) / 100))
  // 背景模式：default / transparent / custom
  const bgMode = (useSettingValue('theme.bgMode') as string) || 'default'
  const bgColor = useSettingValue('theme.bgColor') || ''
  // 动态背景「明显程度」：0 接近纯色底，100 几乎完整显示专辑封面
  const intensity = Math.min(100, Math.max(0, Number(useSettingValue('theme.dynamicBgIntensity')) || 50)) / 100
  const blurRadius = Math.max(4, Math.round(BLUR_RADIUS + 10 - 24 * intensity))
  const overlayOpacity = Math.max(0.28, Math.min(0.94, 0.94 - 0.58 * intensity))
  const wh = { width: windowSize.width, height: windowSize.height }

  // 透明模式：不显示默认底图、光斑和动态封面，只留一块接近透明的纯色底。
  // 自定义颜色：用用户选的纯色铺满，也不显示默认底图和光斑。
  // 界面二（Apple Music）：纯白/纯黑底，不叠加品牌底图与彩色光斑。
  const flatMode = isApple || bgMode === 'transparent' || bgMode === 'custom' || !!customBgVideo
  const flatColor = isApple
    ? (theme.isDark ? '#0D0D0F' : '#FFFFFF')
    : (bgMode === 'custom' && bgColor ? bgColor : (theme.isDark ? '#0D0D0F' : '#F5F7FB'))

  // 内置纯色背景：直接铺满纯色，不叠加光斑
  const builtinColor = isBuiltinBg(customBg) ? builtinBgColor(customBg) : ''
  // 有自定义背景（内置纯色或用户图片）时，去掉彩色光斑层
  const hasCustomBg = !!customBg
  // 当前页面是否顶层可见：多页面栈下只让顶层页面播放全局背景视频
  const focused = useScreenFocused(componentId)

  return (
    <>
      <SizeView />
      <View style={styles.root}>
        {flatMode
          ? (
              // 透明 / 自定义颜色：纯色底，不再叠加默认壁纸、动态封面和光斑
              <View style={[styles.bg, wh, { backgroundColor: flatColor }]} />
            )
          : hasCustomBg
            ? builtinColor
              ? (
                  // 内置纯色背景（高级纯白 / 纯红 / 高级灰）：整屏纯色，无光斑
                  <View style={[styles.bg, wh, { backgroundColor: builtinColor }]} />
                )
              : (
                  // 用户图片背景：中性纯色底 + 图片（可调明显程度），不再叠加彩色光斑
                  <>
                    <View style={[styles.bg, wh, { backgroundColor: theme.isDark ? '#0D0D0F' : '#FFFFFF' }]} />
                    <Image
                      source={{ uri: toImageUri(customBg) }}
                      style={[styles.bg, wh, { opacity: bgOpacity }]}
                      resizeMode="cover"
                    />
                  </>
                )
            : (
              <>
                {/* 最底层：默认主题底图，保证任何情况下都有底色 */}
                <Image
                  style={[styles.bg, wh]}
                  source={require('@/resources/images/synpair_bg.png')}
                  resizeMode="cover"
                />

                {pic
                  ? (
                      <ImageBackground
                        style={[styles.bg, wh, { backgroundColor: theme['c-content-background'] }]}
                        source={{ uri: pic, headers: defaultHeaders }}
                        resizeMode="cover"
                        blurRadius={blurRadius}
                      >
                        <View style={[styles.cover, { backgroundColor: theme['c-content-background'], opacity: overlayOpacity }]} />
                      </ImageBackground>
                    )
                  : null}

                {/* 彩色光斑：给磨砂玻璃卡片提供可透出的色彩层次，否则玻璃就是一块白板。
                    必须在动态封面之上，否则会被盖住，玻璃又变回白板。
                    用带真实柔边渐隐的 PNG，而不是纯色圆，才有「光晕透过玻璃」的感觉 */}
                <View style={[styles.glowLayer, wh]} pointerEvents="none">
                  <Image
                    source={require('@/resources/images/glow_blue.png')}
                    style={[styles.glow, styles.glowA, { opacity: theme.isDark ? 0.9 : 0.95 }]}
                    resizeMode="stretch"
                  />
                  <Image
                    source={require('@/resources/images/glow_violet.png')}
                    style={[styles.glow, styles.glowB, { opacity: theme.isDark ? 0.85 : 0.9 }]}
                    resizeMode="stretch"
                  />
                  <Image
                    source={require('@/resources/images/glow_cyan.png')}
                    style={[styles.glow, styles.glowC, { opacity: theme.isDark ? 0.8 : 0.85 }]}
                    resizeMode="stretch"
                  />
                  {/* 底部暖光 + 左下冷光：播放条和导航下方也有色彩可透 */}
                  <Image
                    source={require('@/resources/images/glow_rose.png')}
                    style={[styles.glow, styles.glowD, { opacity: theme.isDark ? 0.7 : 0.8 }]}
                    resizeMode="stretch"
                  />
                  <Image
                    source={require('@/resources/images/glow_blue.png')}
                    style={[styles.glow, styles.glowE, { opacity: theme.isDark ? 0.75 : 0.85 }]}
                    resizeMode="stretch"
                  />
                </View>
              </>
              )}

        {customBgVideo && componentId
          ? (
              // 全局背景视频：优先级最高，铺满整屏（静音循环），只在顶层页面播放。
              // 必须放在其它背景层之上、内容之下，否则会被纯色底/模糊封面盖住。
              // 包裹层底色用 transparent：视频首帧/换源瞬间 TextureView 可能是空的，
              // 之前用白色底会「整块白闪一下」，透明则露出下面的主题背景，观感连续。
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'transparent' }]} pointerEvents="none">
                <VideoBackground src={customBgVideo} dim={0.35} playing={focused} style={StyleSheet.absoluteFill} />
              </View>
            )
          : null}

        <View style={styles.content}>{children}</View>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  bg: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
  glowLayer: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    borderRadius: 999,
  },
  glowA: {
    width: 440,
    height: 440,
    top: -120,
    right: -140,
  },
  glowB: {
    width: 400,
    height: 400,
    top: 170,
    left: -170,
  },
  glowC: {
    width: 480,
    height: 480,
    bottom: -30,
    right: -180,
  },
  glowD: {
    width: 400,
    height: 400,
    bottom: -110,
    left: -60,
  },
  glowE: {
    width: 360,
    height: 360,
    top: 40,
    left: -60,
  },
  cover: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
})
