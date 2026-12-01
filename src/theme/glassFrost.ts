/**
 * 玻璃「模糊强度」的统一换算
 *
 * 一个 0~100 的强度值，要同时喂给两种完全不同的实现：
 *  - blur（真毛玻璃）：@react-native-community/blur 在 Android 上把 blurAmount
 *    乘 0.8 之后再夹到 25，所以过去把滑块上限设成 36 时，实际半径最大也才 25，
 *    而且 0~36 的后半段几乎看不出变化 —— 这就是「模糊强度不够」的来源。
 *    现在直接换算成 blurRadius（0~25），绕开那层 0.8 的损耗，滑块能真的吃到上限。
 *  - frosted（模拟磨砂）：没有原生模糊可用，靠雾层浓度表达「糊」的程度，
 *    强度越高雾越浓，背景的光斑被冲得越平。
 *
 * 另外，绝大多数卡片（设置分组、资料库卡片）根本没有装原生模糊层，
 * 所以以前拖滑块时「整个界面毫无变化」。这里额外提供一个零成本的
 * GlassFrost 雾层给卡片用，让强度在卡片上也能看出来。
 */
import { useSettingValue } from '@/store/setting/hook'

/** 默认强度：偏厚一点，和过去的观感接近但更明显 */
export const GLASS_STRENGTH_DEFAULT = 65
/** 原生模糊半径上限（BlurView 在 Android 上超过 25 会直接抛错） */
export const MAX_BLUR_RADIUS = 25

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** 读取 0~1 的归一化强度（设置项缺失时用默认值） */
export const useGlassStrength = () => {
  const raw = Number(useSettingValue('common.glassBlurStrength'))
  const value = Number.isFinite(raw) ? raw : GLASS_STRENGTH_DEFAULT
  return clamp(value, 0, 100) / 100
}

/** 强度 → 原生模糊半径（0~25） */
export const blurRadiusOf = (strength: number) => Math.round(clamp(strength, 0, 1) * MAX_BLUR_RADIUS)

/**
 * 强度 → 磨砂雾层颜色
 * 强度 0 时几乎全透明（能看清背景），100 时接近一块厚磨砂（背景被冲平）。
 */
export const frostColor = (isDark: boolean, strength: number, weight = 1) => {
  const s = clamp(strength, 0, 1)
  // 0% 几乎透明（能看清背景细节），100% 接近一块厚磨砂。
  // 65%（默认）落在 0.50 左右，和旧版固定 0.55 的观感接近，
  // 但下限放到了 0.10 —— 以前无论怎么调都是同一个厚度，这才是「没效果」的根源。
  const alpha = (0.10 + 0.62 * s) * weight
  return isDark
    ? `rgba(126, 143, 176, ${alpha.toFixed(3)})`
    : `rgba(255, 255, 255, ${alpha.toFixed(3)})`
}
