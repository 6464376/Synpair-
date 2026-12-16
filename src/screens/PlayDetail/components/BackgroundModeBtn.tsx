import { memo } from 'react'
import { StyleSheet, TouchableOpacity, Text } from 'react-native'

import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import type { CoverBackgroundMode } from './CoverBackground'

const ORDER: CoverBackgroundMode[] = ['none', 'blur', 'original', 'theme']
const LABEL: Record<CoverBackgroundMode, string> = {
  none: '无背景',
  blur: '封面模糊',
  original: '封面原画',
  theme: '主题背景',
}

/**
 * 背景三态切换按钮：无背景 → 封面模糊 → 封面原画 → 循环。
 * 放在播放器页 / 歌词页各自的顶部，两页独立控制。
 */
export default memo(({ value, onChange }: {
  value: CoverBackgroundMode
  onChange: (next: CoverBackgroundMode) => void
}) => {
  const c = useParallaxColors()
  const next = ORDER[(ORDER.indexOf(value) + 1) % ORDER.length]

  return (
    <TouchableOpacity
      style={[styles.btn, { backgroundColor: c.fill, borderColor: c.separator }]}
      activeOpacity={0.6}
      onPress={() => { onChange(next) }}
      accessibilityRole="button"
      accessibilityLabel={`背景：${LABEL[value]}，点按切换`}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Icon name="album" size={13} color={c.label2} />
      <Text style={[styles.text, { color: c.label }]}>{LABEL[value]}</Text>
    </TouchableOpacity>
  )
})

const styles = StyleSheet.create({
  btn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  text: {
    fontSize: 11.5,
    fontWeight: '600',
  },
})
