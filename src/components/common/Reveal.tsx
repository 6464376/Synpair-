import { memo, useEffect, useRef } from 'react'
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native'

/**
 * 列表入场动画（轻量版）
 *
 * 早期版本给每行挂了 4 个 Animated.Value + 4 个 spring/timing，还带
 * perspective/rotateX 的 3D 变换；在 FlatList 复用 cell 时 index 一变就会
 * 重放动画（滚动时闪烁），而且 3D 变换会打乱卡片叠压的绘制顺序。
 *
 * 现在合并成**单个 progress 时间轴**：一个 timing + 两个 interpolate 派生出
 * 从上方叠入下滑 + 轻微缩放回弹。**刻意不做 opacity 淡入**——淡入会让
 * 快速滚动复用 cell 时出现「半透明挂载」的白块；缩放回弹本身就有弹动感。
 * 且只在挂载时跑一次，滚动复用不再重放。
 *
 * 参数：
 * - index     所在行号（只决定首屏的错峰延迟）
 * - distance  叠入位移
 * - duration  时长
 * - style     透传给外层容器（排行榜那种百分比宽度在这里透传）
 */
export default memo(({ children, index = 0, distance = 26, duration = 280, style }: {
  children: React.ReactNode
  index?: number
  distance?: number
  duration?: number
  style?: StyleProp<ViewStyle>
}) => {
  const progress = useRef(new Animated.Value(0)).current
  // 前 20 行错峰，每行 24ms；再往后统一延迟，避免长列表首屏等待过久
  const delayRef = useRef(Math.min(index, 20) * 24)

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay: delayRef.current,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    anim.start()
    return () => { anim.stop() }
    // 只在挂载时跑一次：FlatList 复用 cell 时 index 变化不应重放入场动画
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 只做缩放回弹 + 轻微叠入，不做 opacity 淡入：卡片始终不透明，
  // 快速滚动复用 cell 时不会出现「半透明挂载」的白块。
  const translateY = progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [-distance, 3, 0] })
  const scale = progress.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.92, 1.03, 1] })

  return (
    <Animated.View style={[style, { transform: [{ translateY }, { scale }] }]}>
      {children}
    </Animated.View>
  )
})
