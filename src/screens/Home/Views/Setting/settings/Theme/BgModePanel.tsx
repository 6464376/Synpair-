import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { TextInput, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ColorPicker from '@/components/common/ColorPicker'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import FoldSection from '../../components/FoldSection'

/**
 * 背景设置：默认壁纸 / 透明纯色 / 自定义颜色
 *
 * 对应 PageContent 里的 bgMode 渲染逻辑：
 *  - default：默认壁纸 + 动态专辑封面 + 彩色光斑
 *  - transparent：纯色底（近透明），不叠加任何壁纸和光斑
 *  - custom：用户选的颜色铺满，同样不叠加壁纸和光斑
 */

const MODES = [
  { key: 'default', label: '默认壁纸', icon: 'album' },
  { key: 'transparent', label: '透明纯色', icon: 'eraser' },
  { key: 'custom', label: '自定义颜色', icon: 'color' },
] as const

const PRESET_COLORS = [
  '#F5F7FB', // 奶白
  '#1C1C1E', // 近黑
  '#26334F', // 深蓝
  '#2E2547', // 墨紫
  '#18333B', // 青灰
  '#3B2E2E', // 深棕
  '#E8F0E8', // 淡青
  '#F3F0E8', // 暖白
] as const

export default memo(() => {
  const c = useParallaxColors()
  const bgMode = (useSettingValue('theme.bgMode') as string) || 'default'
  const bgColor = useSettingValue('theme.bgColor') || ''

  const [showPicker, setShowPicker] = useState(false)
  const applyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
  }, [])

  const writeColor = useCallback((hex: string) => {
    const next = hex.toUpperCase()
    if (next === bgColor.toUpperCase()) return
    updateSetting({ 'theme.bgColor': next })
  }, [bgColor])

  const handlePickerChange = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    applyTimer.current = setTimeout(() => { writeColor(hex) }, 90)
  }, [writeColor])

  const handlePickerComplete = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    writeColor(hex)
  }, [writeColor])

  // HEX 输入框：本地暂存输入，合法的 6 位十六进制才落地
  const [hexInput, setHexInput] = useState('')
  useEffect(() => {
    if (!showPicker) setHexInput(bgColor ? bgColor.toUpperCase() : '')
  }, [bgColor, showPicker])

  const handleHexSubmit = useCallback(() => {
    const raw = hexInput.trim().replace(/^#/, '')
    const full = raw.length === 3
      ? raw.split('').map(ch => ch + ch).join('')
      : raw
    if (/^[0-9a-fA-F]{6}$/.test(full)) {
      writeColor(`#${full.toUpperCase()}`)
    }
  }, [hexInput, writeColor])

  return (
    <FoldSection
      title="背景"
      desc={bgMode === 'custom' ? `自定义颜色 ${bgColor ? bgColor.toUpperCase() : ''}` : MODES.find(m => m.key === bgMode)?.label ?? '默认壁纸'}
      icon="album"
    >
      <View style={styles.modeRow}>
        {MODES.map(item => {
          const active = bgMode === item.key
          return (
            <TouchableOpacity
              key={item.key}
              style={[
                styles.modeChip,
                {
                  backgroundColor: active ? c.accentSoft : c.fill,
                  borderColor: active ? c.accent : c.glassBorderSoft,
                },
              ]}
              activeOpacity={0.7}
              onPress={() => { updateSetting({ 'theme.bgMode': item.key }) }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Icon name={item.icon} size={13} color={active ? c.accentText : c.label2} />
              <Text size={12} color={active ? c.accentText : c.label2} style={active ? styles.modeTextActive : undefined}>
                {item.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {bgMode === 'custom'
        ? (
            <>
              <Text size={11.5} color={c.label3} style={styles.groupTitle}>预设颜色</Text>
              <View style={styles.presetRow}>
                {PRESET_COLORS.map(color => {
                  const active = color.toLowerCase() === (bgColor || '').toLowerCase()
                  return (
                    <TouchableOpacity
                      key={color}
                      style={[
                        styles.presetDot,
                        { backgroundColor: color, borderColor: active ? c.accent : c.glassBorderSoft },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => { writeColor(color) }}
                      accessibilityRole="button"
                      accessibilityLabel={`背景颜色 ${color}`}
                    />
                  )
                })}
              </View>

              <TouchableOpacity
                style={[styles.pickerBtn, { backgroundColor: c.fill }]}
                activeOpacity={0.6}
                onPress={() => { setShowPicker(v => !v) }}
              >
                <View style={[styles.colorDot, { backgroundColor: bgColor || c.label3 }]} />
                <Text size={12} color={c.label2} style={styles.pickerText}>
                  {showPicker ? '收起自定义颜色' : (bgColor ? `当前 ${bgColor.toUpperCase()}` : '自定义颜色')}
                </Text>
                <View style={[styles.chevron, showPicker ? styles.chevronUp : undefined]}>
                  <Icon name="chevron-right" size={12} color={c.label3} />
                </View>
              </TouchableOpacity>

              {showPicker
                ? (
                    <View style={styles.pickerWrap}>
                      <ColorPicker
                        color={bgColor || '#26334F'}
                        onChange={handlePickerChange}
                        onChangeComplete={handlePickerComplete}
                        enabled
                      />
                      {/* 十六进制输入：拖不动/拖不准时，直接输入精确颜色 */}
                      <View style={[styles.hexRow, { backgroundColor: c.fill, borderColor: c.glassBorderSoft }]}>
                        <Text size={12} color={c.label3} style={styles.hexHash}>#</Text>
                        <TextInput
                          style={[styles.hexInput, { color: c.label }]}
                          value={hexInput.replace(/^#/, '')}
                          onChangeText={text => { setHexInput(text.replace(/[^0-9a-fA-F]/g, '').slice(0, 6)) }}
                          onSubmitEditing={handleHexSubmit}
                          onBlur={handleHexSubmit}
                          placeholder="输入 6 位十六进制颜色，如 FF6699"
                          placeholderTextColor={c.label3}
                          autoCapitalize="none"
                          autoCorrect={false}
                          returnKeyType="done"
                          maxLength={6}
                        />
                        <View style={[styles.hexPreview, { backgroundColor: bgColor || c.label3 }]} />
                      </View>
                    </View>
                  )
                : null}
            </>
          )
        : null}

      <Text size={10.5} color={c.label3} style={styles.hint}>
        透明纯色会去掉默认壁纸和彩色光斑，页面只剩干净的纯色底；自定义颜色则用你选的颜色铺满整个背景。
      </Text>
    </FoldSection>
  )
})

const styles = createStyle({
  modeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  modeTextActive: {
    fontWeight: '700',
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 10,
    paddingBottom: 6,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  presetDot: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
  },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
  },
  colorDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
  },
  pickerText: {
    flex: 1,
  },
  chevron: {
    transform: [{ rotate: '90deg' }],
  },
  chevronUp: {
    transform: [{ rotate: '-90deg' }],
  },
  pickerWrap: {
    marginTop: 6,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
  },
  hexHash: {
    fontWeight: '700',
  },
  hexInput: {
    flex: 1,
    height: '100%',
    padding: 0,
    fontSize: 13,
    letterSpacing: 1,
  },
  hexPreview: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  hint: {
    lineHeight: 15,
    paddingTop: 8,
  },
})
