import { memo, useEffect, useState } from 'react'
import { ActivityIndicator, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import Slider from './Slider'

/**
 * 设置二级页统一控件集
 * 目标：同一套字号 / 圆角 / 间距，避免各面板各写一套导致视觉不齐
 */

/** 卡片内的内容块（上下留白由这里给，左右由卡片给） */
export const Block = ({ children, style }: { children: React.ReactNode, style?: StyleProp<ViewStyle> }) => (
  <View style={[styles.block, style]}>{children}</View>
)

/** 说明文字 */
export const Note = ({ children }: { children: React.ReactNode }) => {
  const c = useParallaxColors()
  return <Text size={11} color={c.label3} style={styles.note}>{children}</Text>
}

export interface ChipOption {
  value: string
  label: string
}

/** 胶囊单选（音质 / 字号 / 语言 / 位置等小集合选项） */
export const Chips = memo(({ options, value, onChange, style }: {
  options: ChipOption[]
  value: string
  onChange: (value: string) => void
  style?: StyleProp<ViewStyle>
}) => {
  const c = useParallaxColors()

  return (
    <View style={[styles.chipWrap, style]}>
      {options.map(opt => {
        const active = opt.value === value
        return (
          <TouchableOpacity
            key={opt.value}
            activeOpacity={0.6}
            style={[
              styles.chip,
              {
                backgroundColor: active ? c.accentSoft : 'transparent',
                borderColor: active ? c.accent : c.separator,
              },
            ]}
            onPress={() => { if (!active) onChange(opt.value) }}
          >
            <Text
              size={12.5}
              color={active ? c.accentText : c.label2}
              style={active ? styles.chipActiveText : undefined}
            >
              {opt.label}
            </Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

/** 带说明的可点击行（右值 + 箭头） */
export const ActionRow = memo(({ label, desc, value, onPress, disabled, destructive, right }: {
  label: string
  desc?: string
  value?: string
  onPress?: () => void
  disabled?: boolean
  destructive?: boolean
  right?: React.ReactNode
}) => {
  const c = useParallaxColors()

  return (
    <TouchableOpacity style={styles.row} activeOpacity={0.55} onPress={onPress} disabled={disabled || !onPress}>
      <View style={styles.rowText}>
        <Text size={14.5} color={destructive ? c.red : (disabled ? c.label3 : c.label)} style={styles.rowLabel}>{label}</Text>
        {desc ? <Text size={11} color={c.label2} style={styles.rowDesc}>{desc}</Text> : null}
      </View>
      {right ?? (
        <>
          {value ? <Text size={12.5} color={c.label2} style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
          {onPress ? <Icon name="chevron-right" size={11} color={c.chevron} /> : null}
        </>
      )}
    </TouchableOpacity>
  )
})

/** 软按钮：soft（品牌淡底）/ ghost（描边）/ danger（红） */
export const SoftButton = memo(({ label, icon, onPress, disabled, tone = 'soft', loading, style }: {
  label: string
  icon?: string
  onPress?: () => void
  disabled?: boolean
  tone?: 'soft' | 'ghost' | 'danger'
  loading?: boolean
  style?: StyleProp<ViewStyle>
}) => {
  const c = useParallaxColors()
  const bg = disabled
    ? c.fill
    : tone === 'soft'
      ? c.accentSoft
      : tone === 'danger' ? 'rgba(217, 72, 63, 0.10)' : 'transparent'
  const fg = disabled ? c.label3 : tone === 'danger' ? '#D9483F' : tone === 'ghost' ? c.label : c.accentText

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: bg, borderColor: tone === 'ghost' ? c.separator : 'transparent' },
        style,
      ]}
      activeOpacity={0.6}
      onPress={onPress}
      disabled={disabled}
    >
      {loading ? <ActivityIndicator size="small" color={c.accent} /> : icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <Text size={12.5} color={fg} style={styles.buttonText} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  )
})

/** 指标行：左侧标题 + 右侧大数值 / 清理入口 */
export const MetricRow = memo(({ title, note, value, actionLabel, onAction, actionLoading }: {
  title: string
  note?: string
  value: string
  actionLabel?: string
  onAction?: () => void
  actionLoading?: boolean
}) => {
  const c = useParallaxColors()

  return (
    <View style={styles.metricRow}>
      <View style={styles.rowText}>
        <Text size={14.5} color={c.label} style={styles.rowLabel}>{title}</Text>
        {note ? <Text size={11} color={c.label2} style={styles.rowDesc}>{note}</Text> : null}
      </View>
      <View style={styles.metricRight}>
        <Text size={15.5} color={c.label} style={styles.metricValue}>{value}</Text>
        {actionLabel
          ? (
              <TouchableOpacity
                style={[styles.metricAction, { backgroundColor: c.accentSoft }]}
                activeOpacity={0.6}
                onPress={onAction}
                disabled={actionLoading}
              >
                {actionLoading
                  ? <ActivityIndicator size="small" color={c.accent} />
                  : <Text size={11} color={c.accentText} style={styles.metricActionText}>{actionLabel}</Text>}
              </TouchableOpacity>
            )
          : null}
      </View>
    </View>
  )
})

/** 滑块行：标题 + 右上角数值 + 通栏滑块 */
export const SliderRow = memo(({ label, value, min, max, step = 1, suffix = '', onComplete }: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onComplete: (value: number) => void
}) => {
  const c = useParallaxColors()
  const [local, setLocal] = useState(value)
  const [sliding, setSliding] = useState(false)

  useEffect(() => {
    if (!sliding) setLocal(value)
  }, [value, sliding])

  // 滑杆拖起来容易「差一格」，两侧加减号按 step 单次微调，用于精准操控
  const applyStep = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, Math.round((value + dir * step) * 100) / 100))
    if (next === value) return
    setLocal(next)
    onComplete(next)
  }

  return (
    <View style={styles.sliderRow}>
      <View style={styles.sliderHead}>
        <Text size={14.5} color={c.label} style={styles.rowLabel}>{label}</Text>
        <Text size={12.5} color={c.accentText} style={styles.sliderValue}>
          {`${Math.round(sliding ? local : value)}${suffix}`}
        </Text>
      </View>
      <View style={styles.sliderControlRow}>
        <TouchableOpacity
          style={[styles.stepBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={() => { applyStep(-1) }}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          accessibilityLabel={`${label} 减少`}
        >
          <Text size={15} color={c.label2} style={styles.stepText}>−</Text>
        </TouchableOpacity>
        <View style={styles.sliderFlex}>
          <Slider
            value={value}
            minimumValue={min}
            maximumValue={max}
            step={step}
            onSlidingStart={() => { setSliding(true) }}
            onValueChange={v => { setLocal(v) }}
            onSlidingComplete={v => {
              setSliding(false)
              if (v !== value) onComplete(v)
            }}
          />
        </View>
        <TouchableOpacity
          style={[styles.stepBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={() => { applyStep(1) }}
          hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
          accessibilityLabel={`${label} 增加`}
        >
          <Text size={15} color={c.label2} style={styles.stepText}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  )
})

const toRGB = (value: string) => {
  const rgba = value.match(/rgba?\(([^)]+)\)/)
  if (rgba) {
    const [r, g, b] = rgba[1].split(',').map(n => parseInt(n))
    return `${r},${g},${b}`
  }
  const hex = value.replace('#', '').trim()
  if (hex.length === 6) {
    return `${parseInt(hex.slice(0, 2), 16)},${parseInt(hex.slice(2, 4), 16)},${parseInt(hex.slice(4, 6), 16)}`
  }
  return value
}

/** 圆形色点选择 */
export const ColorDots = memo(({ colors, value, onChange }: {
  colors: readonly string[]
  value: string
  onChange: (color: string) => void
}) => {
  const c = useParallaxColors()
  const activeRGB = toRGB(value)

  return (
    <View style={styles.dotWrap}>
      {colors.map(color => {
        const active = toRGB(color) === activeRGB
        return (
          <TouchableOpacity
            key={color}
            activeOpacity={0.6}
            style={[styles.dotRing, { borderColor: active ? c.accent : 'transparent' }]}
            onPress={() => { onChange(color) }}
          >
            <View style={[styles.dot, { backgroundColor: color, shadowColor: '#000' }]} />
          </TouchableOpacity>
        )
      })}
    </View>
  )
})

const styles = createStyle({
  block: {
    paddingVertical: 12,
  },
  note: {
    marginTop: 8,
    lineHeight: 17,
    paddingRight: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 12,
  },
  chip: {
    height: 32,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActiveText: {
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: 10,
  },
  rowText: {
    flex: 1,
    paddingRight: 12,
  },
  rowLabel: {
    letterSpacing: 0.1,
  },
  rowDesc: {
    marginTop: 3,
    lineHeight: 15,
  },
  rowValue: {
    maxWidth: 150,
    marginRight: 7,
  },
  button: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
  },
  buttonText: {
    fontWeight: '600',
  },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 62,
    paddingVertical: 10,
  },
  metricRight: {
    alignItems: 'flex-end',
    gap: 5,
  },
  metricValue: {
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  metricAction: {
    height: 24,
    minWidth: 46,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricActionText: {
    fontWeight: '600',
  },
  sliderRow: {
    paddingTop: 12,
    paddingBottom: 4,
  },
  sliderControlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sliderFlex: {
    flex: 1,
    alignItems: 'stretch',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontWeight: '700',
    lineHeight: 18,
  },
  sliderHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sliderValue: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  dotWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingVertical: 12,
  },
  dotRing: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 2,
  },
})
