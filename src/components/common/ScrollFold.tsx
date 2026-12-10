import { memo, useMemo } from 'react'
import { Animated, type StyleProp, type ViewStyle } from 'react-native'


/**
 * 折叠效果 = 参考视频 `fold_ref.mp4`（ProNotes iPad「设置」侧栏）1:1 还原。
 *
 * === 视频逐帧结论（frame_001 ~ frame_015） ===
 * - 静止：一列白色圆角卡片完整摊开、间距均匀；
 * - 向下滚：滚到侧栏顶部的卡片被「钉住」，后滚上来的卡片压在它上面，
 *   先滚过去的只露出自己的**顶部一条**（约 30~40px，能看到彩色图标+标题）；
 * - 顶部形成一摞，折叠线**以下**的卡片仍正常平铺；继续滚，一摞不断吞入
 *   新卡片，老的被压下去后滚出视口；
 * - 滚回顶部：逐张向下摊开，完全可逆、全程连续跟手；
 * - **只有顶部堆叠，没有底部反向堆叠**（底部是一个固定的搜索框）；
 * - 卡片是干净的白色圆角卡：**没有缩放、没有透明度渐变、没有透视、
 *   没有阴影/高光/彩色边条、没有淡入淡出、没有错峰弹簧**。
 *
 * === 实现（极致精简，根治「一卡一卡」） ===
 * 只用一个 `translateY` 插值、**3 个采样点的连续线性函数** + 右侧 clamp：
 *
 *   threshold = itemTop - foldLine          卡片顶部到达折叠线时的 scrollY
 *   depth     = (scrollY - threshold)/step  被压深度（连续）
 *   钉住屏幕 y = foldLine + min(depth, maxSlots) * peek
 *   translateY = (scrollY - threshold) + min(depth,maxSlots)*peek
 *
 * 因为 depth 是连续线性的，整段折叠就是一条直线，没有 21 段折线的顿挫感；
 * 超过 maxSlots 后 clamp 到常数，卡片随滚动自然飘出视口（不钉住挡点击）。
 *
 * 卡片是**不透明实色**，上层自然盖住下层内容 —— 不需要任何遮罩层、
 * opacity 动画或淡出，也就没有图层合成开销。
 *
 * 每张卡只有：1 个 Animated.View + 1 个插值节点 + 0 个额外 View。
 * 全部原生驱动，零 setState、零测量循环、零 JS 线程参与。
 */
export interface FoldPreset {
  /** 顶部折叠线距滚动区顶部 */
  foldLine: number
  /** 每张被压卡片露出的顶部边缘高度（视频约 30~40px） */
  peek: number
  /** 行间距，用于算行步长 step = itemHeight + gap */
  gap: number
  /** 最多叠几层，超出后卡片随滚动自然飘出视口 */
  maxSlots: number
}

export const FOLD_PRESET: Record<'list' | 'settings', FoldPreset> = {
  list: {
    foldLine: 8,
    peek: 34,
    gap: 6,
    maxSlots: 3,
  },
  settings: {
    foldLine: 8,
    peek: 34,
    gap: 10,
    maxSlots: 3,
  },
}

export default memo(({
  children, scrollY, baseOffset, itemHeight,
  preset = FOLD_PRESET.list, stackIndex = 0, style,
}: {
  children: React.ReactNode
  scrollY: Animated.Value
  /** 卡片在滚动内容中的绝对顶部坐标（含 header） */
  baseOffset: number
  itemHeight: number
  preset?: FoldPreset
  /** 静态层级：行号越大越靠上（后滚上来的盖住先滚过去的） */
  stackIndex?: number
  style?: StyleProp<ViewStyle>
}) => {
  const step = Math.max(1, itemHeight + preset.gap)
  const threshold = Math.max(0, baseOffset - preset.foldLine)
  const span = preset.maxSlots * step

  const { inputRange, outputRange } = useMemo(() => {
    // 严格递增；第一行 threshold 可能为 0，去掉重复点
    const pts = threshold > 0.001
      ? [0, threshold, threshold + span]
      : [0, threshold + span]
    const outs = pts.map(s => (s <= threshold ? 0 : (s - threshold) * (1 + preset.peek / step)))
    return { inputRange: pts, outputRange: outs }
  }, [threshold, span, step, preset.peek])

  // 右侧必须 clamp：超出 maxSlots 后 translateY 保持常数，卡片才会随滚动
  // 自然飘出视口，而不是永远钉在顶部挡住点击。
  const translateY = scrollY.interpolate({
    inputRange,
    outputRange,
    extrapolate: 'clamp',
  })

  // 被折叠「压到后面」的卡片逐渐淡化到透明：一到折叠线就开始提前渐变，
  // 被下一张卡完整盖住（压入一张卡的高度 step）时已经**完全透明**，
  // 从卡片间隔里再也看不到后面的卡片。原生驱动，不影响滚动帧率。
  const fadeEnd = threshold + step
  const opacity = scrollY.interpolate({
    inputRange: threshold > 0.001 ? [0, threshold, fadeEnd] : [0, fadeEnd],
    outputRange: threshold > 0.001 ? [1, 1, 0] : [1, 0],
    extrapolate: 'clamp',
  })

  return (
    <Animated.View
      style={[
        style,
        {
          zIndex: stackIndex,
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
})
