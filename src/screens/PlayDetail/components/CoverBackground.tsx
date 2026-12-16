import { StyleSheet, View } from 'react-native'
import { BlurView } from '@react-native-community/blur'

import Image from '@/components/common/Image'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { toImageUri } from '@/utils/fs'
import { isBuiltinBg, builtinBgColor } from '@/config/builtinBackgrounds'

export type CoverBackgroundMode = 'none' | 'blur' | 'original' | 'theme'

/**
 * 播放页「封面背景」：把当前歌曲封面铺满整页，再压一层暗色遮罩，
 * 让上面的唱片 / 歌词 / 控制区文字始终清晰。
 * - blur：封面模糊铺满（沉浸式）
 * - original：封面原画铺满（不模糊，可看清封面内容）
 * - theme：使用主题背景图 / 自定义背景铺满（供全屏歌词等场景复用主题背景）
 * - none：不渲染
 */
export default ({ mode }: { mode: CoverBackgroundMode }) => {
  const musicInfo = usePlayerMusicInfo()
  const theme = useTheme()
  const customBg = (useSettingValue('theme.customBgImage') as string) || ''

  if (mode === 'none') return null

  if (mode === 'theme') {
    const builtinColor = isBuiltinBg(customBg) ? builtinBgColor(customBg) : ''
    if (builtinColor) {
      return <View style={[StyleSheet.absoluteFill, { backgroundColor: builtinColor }]} pointerEvents="none" />
    }
    const themeImg = theme['bg-image'] as number | { uri: string } | undefined
    const url = typeof themeImg === 'number'
      ? themeImg
      : (customBg ? toImageUri(customBg) : null)
    if (!url) return null
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Image url={url as string | number} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, styles.themeDim]} />
      </View>
    )
  }

  if (!musicInfo?.pic) return null

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Image url={musicInfo.pic} style={StyleSheet.absoluteFill} />
      {mode === 'blur' ? <BlurView style={StyleSheet.absoluteFill} blurType="light" blurRadius={25} /> : null}
      <View style={[StyleSheet.absoluteFill, styles.dim]} />
    </View>
  )
}

const styles = StyleSheet.create({
  dim: {
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
  },
  themeDim: {
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
  },
})
