import { TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import styles from './style'

/** 滑杆两侧的 − / + 按钮：拖滑杆容易差一格，按 step 单次微调更精准 */
export default ({ value, min, max, step = 1, onStep, children }: {
  value: number
  min: number
  max: number
  step?: number
  onStep: (value: number) => void
  children: React.ReactNode
}) => {
  const change = (dir: 1 | -1) => () => {
    const next = Math.min(max, Math.max(min, Math.round((value + dir * step) * 100) / 100))
    if (next !== value) onStep(next)
  }
  return (
    <View style={styles.stepRow}>
      <TouchableOpacity style={styles.stepBtn} activeOpacity={0.6} onPress={change(-1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.stepText}>−</Text>
      </TouchableOpacity>
      <View style={styles.stepSlider}>{children}</View>
      <TouchableOpacity style={styles.stepBtn} activeOpacity={0.6} onPress={change(1)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.stepText}>+</Text>
      </TouchableOpacity>
    </View>
  )
}
