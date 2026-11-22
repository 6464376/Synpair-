import { memo, useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'

/**
 * iOS 风格开关（自绘）
 * - 关闭态：浅灰轨道 + 白色圆点
 * - 开启态：品牌色轨道（用 opacity 叠层实现颜色过渡，支持 native driver）
 */
export interface SwitchProps {
  checked: boolean
  disabled?: boolean
  size?: number
  tintColors: {
    true: string
    false: string
  }
}

const BASE_WIDTH = 48
const BASE_HEIGHT = 29
const BASE_PAD = 3

export default memo(({ checked, disabled, size = 1, tintColors }: SwitchProps) => {
  const progress = useRef(new Animated.Value(checked ? 1 : 0)).current

  useEffect(() => {
    Animated.timing(progress, {
      toValue: checked ? 1 : 0,
      duration: 190,
      easing: Easing.bezier(0.3, 0.8, 0.3, 1),
      useNativeDriver: true,
    }).start()
  }, [checked, progress])

  const width = Math.round(BASE_WIDTH * size)
  const height = Math.round(BASE_HEIGHT * size)
  const pad = Math.max(2, Math.round(BASE_PAD * size))
  const knob = height - pad * 2
  const travel = Math.max(0, width - knob - pad * 2)

  return (
    <View
      style={[
        styles.track,
        {
          width,
          height,
          borderRadius: height / 2,
          padding: pad,
          backgroundColor: tintColors.false,
        },
        disabled ? styles.disabled : null,
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          ...StyleSheet.absoluteFillObject,
          borderRadius: height / 2,
          backgroundColor: tintColors.true,
          opacity: progress,
        }}
      />
      <Animated.View
        style={[
          styles.knob,
          {
            width: knob,
            height: knob,
            borderRadius: knob / 2,
            transform: [{
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, travel],
              }),
            }],
          },
        ]}
      />
    </View>
  )
})

const styles = StyleSheet.create({
  track: {
    justifyContent: 'center',
    overflow: 'visible',
  },
  knob: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#3B2430',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  disabled: {
    opacity: 0.5,
  },
})
