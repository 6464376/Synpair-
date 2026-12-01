
import { memo } from 'react'

import Slider, { type SliderProps } from '@react-native-community/slider'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

export type {
  SliderProps,
}

export default memo(({ value, minimumValue, maximumValue, onSlidingStart, onSlidingComplete, onValueChange, step }: SliderProps) => {
  const c = useParallaxColors()

  return (
    <Slider
      value={value}
      style={styles.slider}
      minimumValue={minimumValue}
      maximumValue={maximumValue}
      // 已滑轨道 / 滑块都用主题主色，跟全 App 强调色一致（不再是固定的绿色）
      minimumTrackTintColor={c.accent}
      maximumTrackTintColor={c.glassBorder}
      thumbTintColor={c.accent}
      onSlidingStart={onSlidingStart}
      onSlidingComplete={onSlidingComplete}
      onValueChange={onValueChange}
      step={step}
    />
  )
})


const styles = createStyle({
  slider: {
    flexShrink: 0,
    flexGrow: 1,
    maxWidth: 300,
    height: 40,
    marginTop: -6,
  },
})
