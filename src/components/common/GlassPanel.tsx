import { memo, useMemo } from 'react'
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useParallaxColors } from '@/theme/parallaxColors'

/**
 * GlassPanel — 毛玻璃拟态卡片（Synpair 定制版核心组件）
 * 从 decompiled.js 第 424061 行还原：
 *   props: { children, style, radius=16, strong, weak, flat, noSheen }
 * 视觉效果：半透明玻璃底 + 发丝级描边 + 顶部高光 + 底部阴影（iOS）+ 底部遮罩高光贴图
 */

export interface GlassPanelProps {
  children?: React.ReactNode | React.ReactNode[]
  style?: StyleProp<ViewStyle>
  /** 圆角，默认 16 */
  radius?: number
  /** 强玻璃质感（更白、带高光贴图） */
  strong?: boolean
  /** 弱玻璃质感 */
  weak?: boolean
  /** 纯平底（无玻璃底） */
  flat?: boolean
  /** 关闭高光贴图 */
  noSheen?: boolean
}

export default memo(({
  children,
  style,
  radius = 16,
  strong = false,
  weak = false,
  flat = false,
  noSheen = false,
}: GlassPanelProps) => {
  const c = useParallaxColors()

  const panelStyle = useMemo(() => {
    // 玻璃底色：strong ? glassStrong : weak ? glassWeak : glass
    const backgroundColor = strong ? c.glassStrong : weak ? c.glassWeak : c.glass

    const style: ViewStyle = {
      borderRadius: radius,
      backgroundColor: flat ? 'transparent' : backgroundColor,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: c.glassBorderSoft,
      borderTopColor: c.glassBorder,
      overflow: 'hidden',
    }

    // iOS 阴影（原文仅非 android 平台启用）
    if (Platform.OS !== 'android') {
      style.shadowColor = c.glassShadow
      style.shadowOffset = { width: 0, height: 6 }
      style.shadowOpacity = 1
      style.shadowRadius = 14
      style.elevation = 0
    }

    return style
  }, [radius, strong, weak, flat, c])

  const showSheen = strong && !noSheen

  return (
    <View style={[styles.panel, panelStyle, style]}>
      {/* 底部遮罩高光（原文 shade：absolute 底部 26 高，透明度 0.9） */}
      {showSheen && (
        <View
          style={[
            styles.shade,
            {
              borderBottomLeftRadius: radius,
              borderBottomRightRadius: radius,
              backgroundColor: c.glassStrong,
            },
          ]}
        />
      )}
      {children}
    </View>
  )
})

const styles = StyleSheet.create({
  panel: {
    overflow: 'hidden',
  },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 26,
    opacity: 0.9,
  },
})
