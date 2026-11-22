import { memo, useEffect, useRef } from 'react'
import { Animated, Easing, View } from 'react-native'

/**
 * 单选圆点（自绘）
 * 用于设置里的「多选一」条目（音源、字号、语言、位置等）
 */
export interface RadioProps {
  checked: boolean
  disabled?: boolean
  size?: number
  tintColors: {
    true: string
    false: string
  }
}

const BASE_SIZE = 23

export default memo(({ checked, disabled, size = 1, tintColors }: RadioProps) => {
  const progress = useRef(new Animated.Value(checked ? 1 : 0)).current

  useEffect(() => {
    Animated.timing(progress, {
      toValue: checked ? 1 : 0,
      duration: 170,
      easing: Easing.bezier(0.3, 0.8, 0.3, 1),
      useNativeDriver: true,
    }).start()
  }, [checked, progress])

  const box = Math.round(BASE_SIZE * size)
  const dot = Math.round(box * 0.46)
  const borderWidth = Math.max(1.5, Math.round(box * 0.085))

  return (
    <View
      style={{
        width: box,
        height: box,
        borderRadius: box / 2,
        borderWidth,
        alignItems: 'center',
        justifyContent: 'center',
        borderColor: checked ? tintColors.true : tintColors.false,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Animated.View
        style={{
          width: dot,
          height: dot,
          borderRadius: dot / 2,
          backgroundColor: tintColors.true,
          transform: [{ scale: progress }],
        }}
      />
    </View>
  )
})
