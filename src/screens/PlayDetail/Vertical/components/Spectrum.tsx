import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useIsPlay } from '@/store/player/hook'
import { useParallaxColors } from '@/theme/parallaxColors'

/**
 * 播放页频谱动画（装饰性）
 * 一排细柱随播放节奏起伏（fake FFT），暂停时缓缓收起。
 * 用 scaleY + translateY 组合实现「底部锚定」的伸缩效果。
 */
const BAR_COUNT = 5
const BAR_HEIGHT = 26
const BAR_WIDTH = 3.5
// 每根柱子的起伏节奏（互不相同才有「频谱」感）
const BAR_PATTERNS = [
  [0.95, 0.45, 0.75, 0.30, 0.88],
  [0.55, 0.95, 0.40, 0.80, 0.50],
  [0.80, 0.35, 0.95, 0.50, 0.70],
  [0.40, 0.75, 0.55, 0.95, 0.35],
  [0.70, 0.50, 0.90, 0.40, 0.85],
]
const STEP_DURATION = 420
const IDLE_SCALE = 0.16

export default () => {
  const c = useParallaxColors()
  const isPlay = useIsPlay()

  const values = useRef(Array.from({ length: BAR_COUNT }, () => new Animated.Value(IDLE_SCALE))).current
  const animsRef = useRef<Animated.CompositeAnimation[]>([])

  useEffect(() => {
    if (isPlay) {
      // 先停掉收起动画，再启动循环起伏
      values.forEach(v => v.stopAnimation())
      animsRef.current = values.map((value, i) => {
        const pattern = BAR_PATTERNS[i % BAR_PATTERNS.length]
        const sequence = Animated.sequence(
          pattern.map(target => Animated.timing(value, {
            toValue: target,
            duration: STEP_DURATION + Math.round(target * 160),
            easing: Easing.inOut(Easing.quad),
            useNativeDriver: true,
          })),
        )
        const anim = Animated.loop(sequence)
        anim.start()
        return anim
      })
    } else {
      animsRef.current.forEach(anim => anim.stop())
      animsRef.current = []
      values.forEach(value => {
        Animated.timing(value, {
          toValue: IDLE_SCALE,
          duration: 380,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }).start()
      })
    }
    return () => {
      animsRef.current.forEach(anim => anim.stop())
      animsRef.current = []
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlay])

  const bars = useMemo(() => values.map((value, i) => {
    // 底部锚定：scaleY 缩小时向上位移一半差值，让柱子从底部长出来
    const translateY = value.interpolate({
      inputRange: [0, 1],
      outputRange: [BAR_HEIGHT * 0.42, 0],
    })
    const opacity = value.interpolate({
      inputRange: [0.15, 1],
      outputRange: [0.45, 0.95],
    })
    return (
      <Animated.View
        key={i}
        style={{
          width: BAR_WIDTH,
          borderRadius: BAR_WIDTH / 2,
          backgroundColor: c.accent,
          opacity,
          transform: [
            { translateY },
            { scaleY: value },
          ],
        }}
      />
    )
  }), [values, c.accent])

  return <View style={styles.container}>{bars}</View>
}

const styles = createStyle({
  container: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 6,
    marginTop: 6,
  },
})
