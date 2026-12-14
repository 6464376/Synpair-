import { memo, useCallback, useRef, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import ColorPicker from '@/components/common/ColorPicker'
import FoldSection from '../../components/FoldSection'
import { BRAND_ACCENT, isValidHexColor, useParallaxColors } from '@/theme/parallaxColors'
import { useTheme } from '@/store/theme/hook'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'

/**
 * 播放页歌词高亮颜色。
 * 默认「跟随主题强调色」（界面一是靛蓝，界面二是 Apple 红），
 * 也可以从预设色里挑，或用 HSV 调色盘自定义任意颜色。
 */

const PRESETS = ['#5A84E7', '#FA2D48', '#35B7A8', '#2E9E6B', '#7C6BE8', '#E4903C', '#E878A6', '#8E8E93', '#FFFFFF', '#FFD54F'] as const

const isLightColor = (hex: string) => {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return (r * 299 + g * 587 + b * 114) / 1000 > 150
}

export default memo(() => {
  const c = useParallaxColors()
  const theme = useTheme()
  const raw = useSettingValue('playDetail.lyricHighlightColor')
  const custom = isValidHexColor(raw) ? raw : ''
  const [pickerArmed, setPickerArmed] = useState(false)
  const applyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const write = useCallback((hex: string) => {
    updateSetting({ 'playDetail.lyricHighlightColor': hex.toUpperCase() })
  }, [])

  const handlePickerChange = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    applyTimer.current = setTimeout(() => { write(hex) }, 90)
  }, [write])

  const handlePickerComplete = useCallback((hex: string) => {
    if (applyTimer.current) clearTimeout(applyTimer.current)
    write(hex)
  }, [write])

  const clear = useCallback(() => {
    updateSetting({ 'playDetail.lyricHighlightColor': '' })
  }, [])

  return (
    <FoldSection
      title="歌词高亮颜色"
      desc={custom ? `自定义 ${custom.toUpperCase()}` : '跟随主题强调色'}
      dot={custom || c.accent}
    >
      <View style={styles.followRow}>
        <TouchableOpacity
          style={[styles.followChip, { backgroundColor: custom ? c.fill : c.accentSoft, borderColor: custom ? c.glassBorderSoft : c.accent }]}
          activeOpacity={0.75}
          onPress={clear}
        >
          <Icon name="available_updates" size={12} color={custom ? c.label2 : c.accentText} />
          <Text size={11} color={custom ? c.label2 : c.accentText} style={styles.followText}>跟随主题</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.presetGrid}>
        {PRESETS.map(color => {
          const active = custom.toLowerCase() === color.toLowerCase()
          return (
            <TouchableOpacity
              key={color}
              style={[styles.preset, { backgroundColor: color, borderColor: active ? c.label : 'transparent' }]}
              activeOpacity={0.75}
              onPress={() => { write(color) }}
              accessibilityRole="button"
              accessibilityLabel={`歌词颜色 ${color}`}
            >
              {active ? <Icon name="checkbox-marked" size={12} color={isLightColor(color) ? '#1B2230' : '#fff'} /> : null}
            </TouchableOpacity>
          )
        })}
      </View>

      <Text size={11.5} color={c.label3} style={styles.groupTitle}>自定义取色</Text>
      <View style={styles.pickerWrap}>
        <ColorPicker
          color={custom || BRAND_ACCENT}
          onChange={handlePickerChange}
          onChangeComplete={handlePickerComplete}
          height={140}
          enabled={pickerArmed}
        />
        {!pickerArmed ? (
          <TouchableOpacity
            style={[styles.pickerMask, { backgroundColor: theme.isDark ? 'rgba(20,16,28,0.45)' : 'rgba(255,255,255,0.55)' }]}
            activeOpacity={0.8}
            onPress={() => { setPickerArmed(true) }}
          >
            <View style={[styles.pickerMaskPill, { backgroundColor: c.glassStrong, borderColor: c.glassBorderSoft }]}>
              <Icon name="color-palette" size={13} color={c.accentText} />
              <Text size={11.5} color={c.label} style={styles.pickerMaskText}>点一下开启取色</Text>
            </View>
          </TouchableOpacity>
        ) : null}
      </View>
      {pickerArmed ? (
        <TouchableOpacity style={[styles.pickerDone, { backgroundColor: c.accentSoft }]} activeOpacity={0.7} onPress={() => { setPickerArmed(false) }}>
          <Text size={12} color={c.accentText} style={styles.pickerDoneText}>完成取色</Text>
        </TouchableOpacity>
      ) : null}
    </FoldSection>
  )
})

const styles = createStyle({
  followRow: {
    marginBottom: 8,
  },
  followChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
  },
  followText: {
    fontWeight: '600',
  },
  presetGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 8,
  },
  preset: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 4,
    paddingBottom: 6,
  },
  pickerWrap: {
    position: 'relative',
  },
  pickerMask: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerMaskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pickerMaskText: {
    fontWeight: '700',
  },
  pickerDone: {
    marginTop: 8,
    alignSelf: 'flex-start',
    height: 30,
    paddingHorizontal: 14,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerDoneText: {
    fontWeight: '700',
  },
})
