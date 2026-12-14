import { StyleSheet, View } from 'react-native'
import { BlurView } from '@react-native-community/blur'

import Image from '@/components/common/Image'
import { usePlayerMusicInfo } from '@/store/player/hook'

export type CoverBackgroundMode = 'none' | 'blur' | 'original'

/**
 * 播放页「封面背景」：把当前歌曲封面铺满整页，再压一层暗色遮罩，
 * 让上面的唱片 / 歌词 / 控制区文字始终清晰。
 * - blur：封面模糊铺满（沉浸式）
 * - original：封面原画铺满（不模糊，可看清封面内容）
 * - none：不渲染
 */
export default ({ mode }: { mode: CoverBackgroundMode }) => {
  const musicInfo = usePlayerMusicInfo()
  if (mode === 'none' || !musicInfo?.pic) return null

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
})
