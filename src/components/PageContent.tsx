import { View, Image, StyleSheet } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import ImageBackground from '@/components/common/ImageBackground'
import { useWindowSize } from '@/utils/hooks'
import { scaleSizeAbsHR } from '@/utils/pixelRatio'
import { defaultHeaders } from './common/Image'
import SizeView from './SizeView'
import { useBgPic } from '@/store/common/hook'
import { useSettingValue } from '@/store/setting/hook'
import { toImageUri } from '@/utils/fs'

interface Props {
  children: React.ReactNode
}

const BLUR_RADIUS = Math.max(scaleSizeAbsHR(26), 16)

/**
 * 全局页面背景
 * 层级：默认主题底图 → 自定义背景图（可调明显程度）/ 动态专辑封面 → 内容。
 * 自定义主题的背景图与透明度都来自设置，实时生效；旧的洛雪主题只影响
 * 最底层的默认图，不会覆盖用户自己选的图片。
 */
export default ({ children }: Props) => {
  const theme = useTheme()
  const windowSize = useWindowSize()
  const pic = useBgPic()
  const customBg = (useSettingValue('theme.customBgImage') as string) || ''
  const bgOpacity = Math.min(1, Math.max(0, Number(useSettingValue('theme.customBgOpacity') ?? 30) / 100))
  // 动态背景「明显程度」：0 接近纯色底，100 几乎完整显示专辑封面
  const intensity = Math.min(100, Math.max(0, Number(useSettingValue('theme.dynamicBgIntensity')) || 50)) / 100
  const blurRadius = Math.max(4, Math.round(BLUR_RADIUS + 10 - 24 * intensity))
  const overlayOpacity = Math.max(0.28, Math.min(0.94, 0.94 - 0.58 * intensity))
  const wh = { width: windowSize.width, height: windowSize.height }

  return (
    <>
      <SizeView />
      <View style={styles.root}>
        {/* 最底层：默认主题底图，保证任何情况下都有底色 */}
        <Image
          style={[styles.bg, wh]}
          source={require('@/resources/images/tunewithu_bg.png')}
          resizeMode="cover"
        />

        {customBg
          ? (
              <Image
                source={{ uri: toImageUri(customBg) }}
                style={[styles.bg, wh, { opacity: bgOpacity }]}
                resizeMode="cover"
                blurRadius={Math.max(0, Math.round(8 - 6 * intensity))}
              />
            )
          : pic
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
  cover: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
})
