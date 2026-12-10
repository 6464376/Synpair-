import { memo } from 'react'
import { View, StyleSheet } from 'react-native'
import { BlurView } from '@react-native-community/blur'

import { useSettingValue } from '@/store/setting/hook'
import { useTheme } from '@/store/theme/hook'
import { blurRadiusOf, frostColor, useGlassStrength } from '@/theme/glassFrost'

/**
 * 玻璃模糊层：根据设置 common.glassBlur 在玻璃底上叠加不同效果。
 *  - none    纯透明，不加任何模糊
 *  - blur    真毛玻璃（BlurView，Android 12+ 真模糊，低版本自动降级为半透明遮罩）
 *  - frosted 模拟磨砂（半透明雾层，纯样式实现，无原生依赖）
 *
 * 强度统一由主题设置里的「模糊强度」（common.glassBlurStrength，0~100）控制，
 * 两种模式都吃这个值：blur 换算成原生半径（0~25），frosted 换算成雾层浓度。
 * 作为绝对定位的覆盖层使用，铺满父容器，pointerEvents 透传。
 */
export default memo(() => {
  const glassBlur = useSettingValue('common.glassBlur')
  const strength = useGlassStrength()
  const theme = useTheme()

  if (glassBlur === 'none') return null

  if (glassBlur === 'blur') {
    const radius = blurRadiusOf(strength)
    // radius 为 0 时在 Android 12+ 上会让 Dimezis BlurView 走
    // RenderEffect.createBlurEffect(0)，返回 null 后抛「nativePtr is null」直接闪退，
    // 所以这里强制用 frosted 兜底（和 radius=0 的观感一致，就是几乎无模糊）。
    if (radius <= 0) {
      return (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: frostColor(theme.isDark, strength, 0.35) }]}
        />
      )
    }
    return (
      <>
        <BlurView
          style={StyleSheet.absoluteFill}
          // 原生模糊视图默认会吃掉触摸：不加这一行，盖住它的按钮（播放条、Dock 里的
          // 控件）在「真毛玻璃」模式下会点不动
          pointerEvents="none"
          blurType={theme.isDark ? 'dark' : 'light'}
          // 直接用 blurRadius：库内部会把 blurAmount 乘 0.8 再夹到 25，
          // 走 blurAmount 的话滑块后半段等于白拖
          blurRadius={radius}
          // 关闭 autoUpdate：Dimezis BlurView 在 Android 12+ 每次重建 RenderEffect
          // 都有概率撞上「nativePtr is null」崩溃，半径只在换主题/调强度时变，
          // 交给 React 正常重渲染即可，不需要 onPreDraw 每帧去更新。
          reducedTransparencyFallbackColor={theme.isDark ? 'rgba(22, 28, 42, 0.55)' : 'rgba(248, 250, 255, 0.5)'}
        />
        {/* 半径顶到 25 之后再补一点雾，让「最强」还能继续变厚 */}
        {strength > 0.78
          ? (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, {
                  backgroundColor: frostColor(theme.isDark, (strength - 0.78) / 0.22, 0.35),
                }]}
              />
            )
          : null}
      </>
    )
  }

  // frosted：模拟磨砂，强度越高雾越浓
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: frostColor(theme.isDark, strength) }]}
    />
  )
})

/**
 * 卡片用的零成本雾层
 *
 * 设置分组、资料库卡片这类地方没有原生模糊（每张卡都挂 BlurView 会把整页拖垮），
 * 过去拖「模糊强度」时这里毫无反应。用一层纯色雾表达磨砂厚度：不增加绘制开销，
 * 但强度调高时卡片会明显更「糊」。
 */
export const GlassFrost = memo(({ style }: { style?: object }) => {
  const glassBlur = useSettingValue('common.glassBlur')
  const strength = useGlassStrength()
  const theme = useTheme()

  if (glassBlur === 'none' || strength <= 0.02) return null

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: frostColor(theme.isDark, strength, 0.30) }, style]}
    />
  )
})

/**
 * 弹窗面板用的「真毛玻璃」底：铺一层原生 BlurView，让面板把背后的内容模糊掉，
 * 而不是把整块屏幕背景模糊。用于 MiniSheet / AppDialog / 播放设置这类弹出面板自身。
 *
 * 面板本身是半透明玻璃底 + 这层 BlurView，双击叠出「面板通透、背后内容若隐若现」的质感。
 * - blur 模式：原生真模糊
 * - frosted / 其他：降级为半透明雾层（观感接近，不依赖原生）
 */
export const GlassPanel = memo(({ style, blurType }: { style?: object, blurType?: 'light' | 'dark' }) => {
  const glassBlur = useSettingValue('common.glassBlur')
  const strength = useGlassStrength()
  const theme = useTheme()
  const radius = blurRadiusOf(strength)

  if (glassBlur === 'blur' && radius > 0) {
    return (
      <BlurView
        style={[StyleSheet.absoluteFill, style]}
        pointerEvents="none"
        blurType={blurType ?? (theme.isDark ? 'dark' : 'light')}
        blurRadius={radius}
        reducedTransparencyFallbackColor={theme.isDark ? 'rgba(32, 30, 42, 0.72)' : 'rgba(250, 248, 253, 0.72)'}
      />
    )
  }

  // 非 blur 模式：退化为雾层，观感接近毛玻璃
  if (glassBlur === 'none' || strength <= 0.02) return null
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: frostColor(theme.isDark, strength, 0.30) }, style]}
    />
  )
})
