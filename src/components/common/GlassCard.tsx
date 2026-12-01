import { memo } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { useTheme } from '@/store/theme/hook'
import { useParallaxColors } from '@/theme/parallaxColors'
import { GlassFrost } from '@/components/common/GlassBlur'

/**
 * 磨砂玻璃卡片（iOS 式玻璃拟态）
 *
 * React Native 没有原生 backdrop-filter，真正的「磨砂玻璃」靠四层细节拼出来：
 *  1. 乳白玻璃底（足够高的白度，让底下光斑透上来但又被柔化）；
 *  2. 顶部一道高光（玻璃上缘的反光面，是玻璃最标志性的特征）；
 *  3. 双层描边：外层发丝线 + 内层更亮一圈，营造厚度；
 *  4. 柔和投影（浅色下带主色，深色下纯黑），让卡片从背景浮起来。
 *
 * 注意：不使用 Android elevation（半透明底 + elevation 会被系统画成不透明白板）。
 */
export interface GlassCardProps {
  children?: React.ReactNode
  style?: StyleProp<ViewStyle>
  /** 投影强度：默认 1，0 表示纯平不投影 */
  depth?: number
  /** 是否画顶部高光条 */
  highlight?: boolean
}

export default memo(({ children, style, depth = 1, highlight = true }: GlassCardProps) => {
  const theme = useTheme()
  const c = useParallaxColors()

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: c.glassCard,
          borderColor: c.glassBorderSoft,
          shadowColor: c.glassShadow,
          shadowOpacity: theme.isDark ? 0.45 : 0.22 + 0.12 * depth,
          shadowRadius: 12 + 6 * depth,
          shadowOffset: { width: 0, height: 3 + 2 * depth },
        },
        style,
      ]}
    >
      {/* 内层描边：更亮一圈，营造玻璃厚度 */}
      <View
        pointerEvents="none"
        style={[styles.innerBorder, { borderColor: c.glassBorderInner }]}
      />
      <GlassFrost />
      {children}
      {/* 顶部高光：玻璃上缘反光面 */}
      {highlight
        ? (
            <View
              pointerEvents="none"
              style={[styles.highlight, { backgroundColor: c.glassHighlight }]}
            />
          )
        : null}
    </View>
  )
})

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  innerBorder: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  highlight: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: StyleSheet.hairlineWidth * 1.6,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
})
