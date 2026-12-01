import { memo, useEffect, useRef } from 'react'
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native'

/**
 * 列表进入动画（参考 ProNotes 的列表出现效果）
 *
 * 每一行在挂载时做一次「淡入 + 轻微上浮 + 轻微缩放」，同一批条目按 index 错开，
 * 长列表滚动加载新内容时也会一批一批地浮现，而不是整块硬切上来。
 *
 * - opacity 用 timing（淡入不生硬）
 * - translateY 用 spring（带一点「弹进来」的手感）
 * - scale 用独立 spring，从 0.96 弹性回 1（带轻微 overshoot），
 *   让「缩放视差」的观感更接近 ProNotes 那种列表项逐条弹入的层次感
 * 只动 opacity / transform，全部走原生驱动，长列表也不掉帧；
 * 动画只跑一次（Animated.Value 记在 ref 里），滚动复用不会反复闪。
 */
export default memo(({ children, index = 0, distance = 22, duration = 360, style }: {
  children: React.ReactNode
  index?: number
  distance?: number
  duration?: number
  style?: StyleProp<ViewStyle>
}) => {
  const progress = useRef(new Animated.Value(0)).current
  const offset = useRef(new Animated.Value(0)).current
  const scale = useRef(new Animated.Value(0.94)).current

  useEffect(() => {
    // 前 15 行错峰，再往后统一延迟，让「逐条弹入」的层次感更明显
    const delay = Math.min(index, 15) * 26

    const fade = Animated.timing(progress, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    const slide = Animated.spring(offset, {
      toValue: 0,
      delay,
      friction: 6,
      tension: 55,
      useNativeDriver: true,
    })
    const zoom = Animated.spring(scale, {
      toValue: 1,
      delay,
      friction: 6,
      tension: 75,
      useNativeDriver: true,
    })
    offset.setValue(distance)
    scale.setValue(0.94)
    Animated.parallel([fade, slide, zoom]).start()
    return () => { fade.stop(); slide.stop(); zoom.stop() }
  }, [progress, offset, scale, index, distance, duration])

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            { translateY: offset },
            { scale },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  )
})
