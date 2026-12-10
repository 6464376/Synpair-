import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ColorPicker from '@/components/common/ColorPicker'
import GlassBlur from '@/components/common/GlassBlur'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { showAppDialog } from '@/core/appDialog'
import { createStyle, toast } from '@/utils/tools'
import { SliderRow } from '../../components/Controls'
import FoldSection from '../../components/FoldSection'

/**
 * 玻璃外观（参考自定义玻璃主题示例）
 *
 * 除了「玻璃质感强度」，再拆出四个能真正看出差别的参数：
 *  - 不透明度：卡片底色的浓淡，越低越透
 *  - 边框亮度：描边、顶部高光的强度，决定玻璃的「厚度感」
 *  - 模糊强度：真毛玻璃模式的背景虚化程度
 *  - 玻璃颜色：玻璃底色，留空则跟随明暗主题（暗色深蓝 / 亮色乳白）
 *
 * 所有值都写进 LX.AppSetting，useParallaxColors() 会实时重算整站色板。
 */

const DEFAULTS = {
  opacity: 50,
  border: 50,
  strength: 65,
  tint: '',
}

/** 预览用的高对比条纹：单双交替，玻璃越糊条纹越淡 */
const STRIPES = Array.from({ length: 26 }, (_, i) => i % 2 === 0)

const TINTS = [
  { label: '跟随主题', value: '' },
  { label: '深蓝', value: '#26334F' },
  { label: '墨紫', value: '#2E2547' },
  { label: '青灰', value: '#18333B' },
  { label: '暖白', value: '#F3F0E8' },
] as const

export default memo(() => {
  const c = useParallaxColors()
  const opacity = Number(useSettingValue('theme.glassOpacity') ?? DEFAULTS.opacity)
  const border = Number(useSettingValue('theme.glassBorder') ?? DEFAULTS.border)
  const strength = Number(useSettingValue('common.glassBlurStrength') ?? DEFAULTS.strength)
  const tint = (useSettingValue('theme.glassTint')) || ''
  const glassIntensity = Number(useSettingValue('theme.glassIntensity') ?? 60)

  const [showPicker, setShowPicker] = useState(false)
  const applyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
  }, [])

  const writeTint = useCallback((hex: string) => {
    const next = hex.toUpperCase()
    if (next === tint.toUpperCase()) return
    updateSetting({ 'theme.glassTint': next })
  }, [tint])

  const handlePickerChange = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    applyTimer.current = setTimeout(() => { writeTint(hex) }, 90)
  }, [writeTint])

  const handlePickerComplete = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    writeTint(hex)
  }, [writeTint])

  const handleReset = useCallback(() => {
    void showAppDialog({
      title: '恢复默认玻璃外观',
      message: '不透明度、边框亮度、模糊强度与玻璃颜色都会回到默认值。',
      actions: [
        { key: 'cancel', text: '取消', kind: 'neutral' },
        { key: 'ok', text: '恢复默认', kind: 'confirm' },
      ],
    }).then(key => {
      if (key !== 'ok') return
      updateSetting({
        'theme.glassOpacity': DEFAULTS.opacity,
        'theme.glassBorder': DEFAULTS.border,
        'common.glassBlurStrength': DEFAULTS.strength,
        'theme.glassTint': DEFAULTS.tint,
      })
      toast('已恢复默认玻璃外观')
    })
  }, [])

  return (
    <>
      {/* 实时预览：底下一排高对比条纹，玻璃盖上去后「糊到什么程度」一眼能看出；
          以前这里只有两块纯色，拖「模糊强度」完全没反馈 */}
      <View style={[styles.preview, { backgroundColor: c.glassWeak, borderColor: c.glassBorderSoft }]}>
        <View style={styles.stripeRow} pointerEvents="none">
          {STRIPES.map((dark, i) => (
            <View
              key={i}
              style={[styles.stripe, { backgroundColor: dark ? c.label3 : c.accent }]}
            />
          ))}
        </View>
        {/* 真正吃「模糊强度」的模糊层，调滑块时这里立刻变化 */}
        <GlassBlur />
        <View style={[styles.previewSheen, { backgroundColor: c.glassHighlight }]} pointerEvents="none" />
        <View style={styles.previewRow}>
          <View style={[styles.previewPane, { backgroundColor: c.glassCard, borderColor: c.glassBorder }]}>
            <Text size={10.5} color={c.label2}>卡片</Text>
          </View>
          <View style={[styles.previewPane, { backgroundColor: c.glassStrong, borderColor: c.glassBorder }]}>
            <Text size={10.5} color={c.label2}>浮层</Text>
          </View>
          <View style={[styles.previewDot, { backgroundColor: c.accent }]} />
          <Text size={10} color={c.label3} style={styles.previewHint}>
            {`不透明 ${opacity}% · 边框 ${border}% · 模糊 ${strength}%`}
          </Text>
        </View>
      </View>

      <FoldSection
        title="玻璃外观"
        desc={`不透明度 ${opacity}% · 边框 ${border}% · 模糊 ${strength}%`}
        icon="eraser"
      >
        <SliderRow
          label="玻璃不透明度"
          value={opacity}
          min={25}
          max={95}
          step={5}
          suffix="%"
          onComplete={v => { updateSetting({ 'theme.glassOpacity': v }) }}
        />
        <SliderRow
          label="边框亮度"
          value={border}
          min={0}
          max={100}
          step={5}
          suffix="%"
          onComplete={v => { updateSetting({ 'theme.glassBorder': v }) }}
        />
        <SliderRow
          label="模糊强度"
          value={strength}
          min={0}
          max={100}
          step={5}
          suffix="%"
          onComplete={v => { updateSetting({ 'common.glassBlurStrength': v }) }}
        />
        <Text size={10.5} color={c.label3} style={styles.hint}>
          {`模糊强度 = 背景被冲淡的程度，真毛玻璃和模拟磨砂都吃它；当前质感强度 ${glassIntensity}%。`}
          {'\n'}0% 能看清背景细节，100% 基本糊成一片；不透明度低于 40% 时文字容易压在背景上不好认。
        </Text>

        <Text size={11.5} color={c.label3} style={styles.groupTitle}>玻璃颜色</Text>
        <View style={styles.tintRow}>
          {TINTS.map(item => {
            const active = item.value
              ? item.value.toLowerCase() === tint.toLowerCase()
              : tint === ''
            return (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.tintChip,
                  {
                    backgroundColor: item.value || c.glassCard,
                    borderColor: active ? c.accent : c.glassBorderSoft,
                  },
                ]}
                activeOpacity={0.7}
                onPress={() => { updateSetting({ 'theme.glassTint': item.value }) }}
                accessibilityRole="button"
                accessibilityLabel={`玻璃颜色 ${item.label}`}
              >
                {item.value
                  ? null
                  : <Icon name="available_updates" size={12} color={c.label2} />}
                <Text
                  size={10}
                  color={item.value ? '#FFFFFF' : c.label2}
                  style={styles.tintText}
                >{item.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <TouchableOpacity
          style={[styles.pickerBtn, { backgroundColor: c.fill }]}
          activeOpacity={0.6}
          onPress={() => { setShowPicker(v => !v) }}
        >
          <View style={[styles.tintDot, { backgroundColor: tint || c.label3 }]} />
          <Text size={12} color={c.label2} style={styles.pickerText}>
            {showPicker ? '收起自定义颜色' : (tint ? `自定义颜色 ${tint.toUpperCase()}` : '自定义玻璃颜色')}
          </Text>
          {/* 图标集里没有上下箭头，用右箭头旋转表达展开 / 收起 */}
          <View style={[styles.chevronDown, showPicker ? styles.chevronUp : undefined]}>
            <Icon name="chevron-right" size={12} color={c.label3} />
          </View>
        </TouchableOpacity>

        {showPicker
          ? (
              <View style={styles.pickerWrap}>
                <ColorPicker
                  color={tint || '#26334F'}
                  onChange={handlePickerChange}
                  onChangeComplete={handlePickerComplete}
                  enabled
                />
              </View>
            )
          : null}
      </FoldSection>

      <TouchableOpacity style={[styles.resetBtn, { borderColor: c.glassBorderSoft }]} activeOpacity={0.7} onPress={handleReset}>
        <Icon name="available_updates" size={12} color={c.label2} />
        <Text size={12} color={c.label2} style={styles.resetText}>恢复默认玻璃外观</Text>
      </TouchableOpacity>
    </>
  )
})

const styles = createStyle({
  preview: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
    marginTop: 4,
    marginBottom: 2,
    overflow: 'hidden',
  },
  stripeRow: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    opacity: 0.42,
  },
  stripe: {
    flex: 1,
    marginHorizontal: 1,
    borderRadius: 2,
  },
  previewSheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: StyleSheet.hairlineWidth * 2,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewPane: {
    minWidth: 54,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  previewDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  previewHint: {
    flex: 1,
    textAlign: 'right',
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 8,
    paddingBottom: 6,
  },
  tintRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tintChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 68,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  tintText: {
    fontWeight: '600',
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
  },
  tintDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
  },
  pickerText: {
    flex: 1,
  },
  chevronDown: {
    transform: [{ rotate: '90deg' }],
  },
  chevronUp: {
    transform: [{ rotate: '-90deg' }],
  },
  pickerWrap: {
    marginTop: 6,
  },
  hint: {
    lineHeight: 15,
    paddingTop: 4,
    paddingBottom: 2,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  resetText: {
    fontWeight: '600',
  },
})
