import { memo, useMemo } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { useParallaxColors } from '@/theme/parallaxColors'
import { useGlassStrength } from '@/theme/glassFrost'
import { useTheme } from '@/store/theme/hook'

/**
 * 列表卡片的「彩色磨砂玻璃」外观。
 *
 * 之前用的是 fillSolid 完全不透明实底，把主题背景整个挡住了，看起来就是
 * 一块普通色块，用户反复反馈「没有毛玻璃质感」。现在改成：
 *  - 半透明玻璃底（glassCard）：能透出背后的主题背景光斑，这是玻璃感的关键；
 *  - 一层静态磨砂雾：把背景冲平，形成磨砂/毛玻璃的厚度（强度跟随设置）；
 *  - 彩色 tint：主题色染层，给卡片颜色，但整份列表统一色调、不花；
 *  - 顶部高光带 + 内描边 + 底部暗边 + 外投影：玻璃边缘与厚度。
 *
 * 折叠列表传入 solidColor 后使用完全不透明的实色卡面：堆叠时上层卡片
 * 会整张盖住下层，不会透出下层文字；半透明玻璃层只用于未折叠的卡片。
 *
 * 性能：列表行用 `ListGlassBackdrop`（纯 props、零 hook）。颜色由列表层
 * 通过 useCardGlass() 订阅一次后传给每一行，避免几十行各挂一个主题/设置订阅。
 * 设置页那种少量带 children 的卡片用 `ListGlassCard`，自带 hook；磨砂雾由
 * GlassLayers 统一提供（跟随玻璃强度），不再重复叠一层 GlassFrost。
 */
export interface CardGlassColors {
  /** 半透明玻璃底 */
  card: string
  /** 外描边 */
  border: string
  /** 内描边 */
  inner: string
  /** 顶部高光 */
  highlight: string
  /** 磨砂雾层 */
  frost: string
  /** 外投影 */
  shadow: string
  /** 默认彩色 tint（调用方可用自己的 tint 覆盖） */
  tint: string
  /** 不透明实底：折叠层 veil 用它盖住下层文字 */
  solid: string
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** 整份列表只调用一次，把算好的颜色传给每一行 */
export const useCardGlass = (): CardGlassColors => {
  const c = useParallaxColors()
  const strength = useGlassStrength()
  const theme = useTheme()
  const isDark = theme.isDark
  // 磨砂雾：强度越高越厚；暗色主题用冷灰雾，亮色用白雾
  // 磨砂雾比旧版更实一点：卡片更乳白干净，行间透出的深色背景不再刺眼，
  // 同时仍能透出底层主题光斑，保留毛玻璃质感
  const alpha = (0.18 + 0.28 * clamp(strength, 0, 1)).toFixed(3)
  const frost = isDark
    ? `rgba(126, 143, 176, ${alpha})`
    : `rgba(255, 255, 255, ${alpha})`
  // 引用稳定：颜色不变时不产生新对象，避免把它传给每行触发全表重渲染
  const colors = useMemo<CardGlassColors>(() => ({
    card: c.glassCard,
    border: c.glassBorderSoft,
    inner: c.glassBorderInner,
    highlight: c.glassHighlight,
    frost,
    shadow: c.glassShadow,
    tint: c.accentSoft,
    solid: c.fillSolid,
  }), [c.glassCard, c.glassBorderSoft, c.glassBorderInner, c.glassHighlight, c.glassShadow, c.accentSoft, c.fillSolid, frost])
  return colors
}

interface GlassProps {
  /** 覆盖默认 tint 的彩色玻璃层，支持 8 位 hex / rgba */
  tint?: string
  /** 传入后使用高不透明实色卡面（ProNotes 风格），不再透明、不再透出下层文字 */
  solidColor?: string
  radius?: number
}

/**
 * 玻璃层：仅用于未折叠的半透明磨砂卡。
 *
 * 参考视频里的卡片是**干净的纯色圆角块**：没有阴影、没有顶部高光、
 * 没有底部暗边、没有内描边。传 solidColor 的实色卡（歌单行 / 设置卡）
 * 一律不加任何装饰层 —— 既贴合视频，也少 3~4 层过度绘制。
 */
const GlassLayers = memo(({ colors, tint, solidColor, radius }: GlassProps & { colors: CardGlassColors }) => (
  solidColor
    ? null
    : (
        <>
          {/* 磨砂雾：把背景光斑冲平，形成毛玻璃厚度 */}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFillObject, { borderRadius: radius, backgroundColor: colors.frost }]}
          />
          {/* 彩色玻璃 tint */}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFillObject, { borderRadius: radius, backgroundColor: tint ?? colors.tint }]}
          />
        </>
      )
))

/** 列表行用的纯背景玻璃卡：零 hook、零订阅 */
export const ListGlassBackdrop = memo(({ colors, tint, solidColor, radius = 16, style }: GlassProps & {
  colors: CardGlassColors
  style?: StyleProp<ViewStyle>
}) => (
  <View
    pointerEvents="none"
    style={[
      styles.card,
      {
        borderRadius: radius,
        backgroundColor: solidColor ?? colors.card,
        borderColor: solidColor ?? colors.border,
      },
      style,
    ]}
  >
    <GlassLayers colors={colors} tint={tint} solidColor={solidColor} radius={radius} />
  </View>
))

/** 设置页等少量带内容的玻璃卡：自带主题订阅与真磨砂层 */
export default memo(({ tint, solidColor, style, radius = 16, children }: GlassProps & {
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
}) => {
  const colors = useCardGlass()
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius,
          backgroundColor: solidColor ?? colors.card,
          borderColor: solidColor ?? colors.border,
        },
        style,
      ]}
    >
      <GlassLayers colors={colors} tint={tint} solidColor={solidColor} radius={radius} />
      {children}
    </View>
  )
})

const styles = StyleSheet.create({
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
})
