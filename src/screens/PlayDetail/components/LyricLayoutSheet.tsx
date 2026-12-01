import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import Modal, { type ModalType } from '@/components/common/Modal'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import Slider from '@/components/common/Slider'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSheetSurface } from '@/components/common/MiniSheet'
import { GlassFrost } from '@/components/common/GlassBlur'
import { createStyle, toast } from '@/utils/tools'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

export interface LyricLayoutSheetType {
  show: () => void
  hide: () => void
}

const POSITIONS = [
  { key: 'top', label: '靠上' },
  { key: 'center', label: '居中' },
  { key: 'bottom', label: '靠下' },
] as const

const DEFAULTS = {
  position: 'center' as 'top' | 'center' | 'bottom',
  offset: 0,
  fontSize: 14,
}

const StepBtn = ({ text, onPress }: { text: string, onPress: () => void }) => {
  const c = useParallaxColors()
  return (
    <TouchableOpacity
      style={[styles.stepBtn, { backgroundColor: c.fill }]}
      activeOpacity={0.6}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
    >
      <Text size={15} color={c.label2} style={styles.stepText}>{text}</Text>
    </TouchableOpacity>
  )
}

const ParamRow = ({ label, value, min, max, step, onChange, format }: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
  format: (value: number) => string
}) => {
  const c = useParallaxColors()
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v)))
  return (
    <View style={styles.paramRow}>
      <View style={styles.paramHead}>
        <Text size={12.5} color={c.label} style={styles.paramLabel}>{label}</Text>
        <Text size={12} color={c.label2}>{format(value)}</Text>
      </View>
      <View style={styles.sliderRow}>
        <StepBtn text="−" onPress={() => { onChange(clamp(value - step)) }} />
        <View style={styles.sliderWrap}>
          <Slider
            value={value}
            minimumValue={min}
            maximumValue={max}
            step={step}
            onValueChange={onChange}
            onSlidingComplete={onChange}
          />
        </View>
        <StepBtn text="+" onPress={() => { onChange(clamp(value + step)) }} />
      </View>
    </View>
  )
}

/**
 * 歌词位置面板
 *
 * 唱片机下面的三行歌词（上一句 / 当前句 / 下一句）过去只能在「播放设置」里翻到，
 * 而且因为布局是定高盒子，「位置」选项选了也看不出变化。这里单独给一个入口：
 * 位置（贴近/远离唱片）+ 上下偏移 + 字号，边调边能在播放页直接看到效果。
 */
export default forwardRef<LyricLayoutSheetType, {}>((_props, ref) => {
  const c = useParallaxColors()
  const surface = useSheetSurface()
  const modalRef = useRef<ModalType>(null)
  const [visible, setVisible] = useState(false)

  const position = (useSettingValue('playDetail.vertical.style.lyricPreviewPosition') ?? DEFAULTS.position) as typeof DEFAULTS.position
  const offset = useSettingValue('playDetail.vertical.style.lyricPreviewOffset') ?? DEFAULTS.offset
  const fontSize = useSettingValue('playDetail.vertical.style.lyricPreviewFontSize') ?? DEFAULTS.fontSize

  useImperativeHandle(ref, () => ({
    show() { setVisible(true) },
    hide() { setVisible(false) },
  }))

  useEffect(() => {
    modalRef.current?.setVisible(visible)
  }, [visible])

  const setOffset = useCallback((v: number) => {
    updateSetting({ 'playDetail.vertical.style.lyricPreviewOffset': v })
  }, [])

  const handleReset = useCallback(() => {
    updateSetting({
      'playDetail.vertical.style.lyricPreviewPosition': DEFAULTS.position,
      'playDetail.vertical.style.lyricPreviewOffset': DEFAULTS.offset,
      'playDetail.vertical.style.lyricPreviewFontSize': DEFAULTS.fontSize,
    })
    toast('已恢复默认歌词位置')
  }, [])

  return (
    <Modal ref={modalRef} blur={false} bgColor="rgba(20, 30, 55, 0.36)" onHide={() => { setVisible(false) }}>
      <View style={styles.host} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: surface, borderColor: c.glassBorderSoft }]} onStartShouldSetResponder={() => true}>
          <GlassFrost />
          <View style={styles.grabberWrap} pointerEvents="none">
            <View style={[styles.grabber, { backgroundColor: c.separatorStrong }]} />
          </View>
          <View style={styles.head}>
            <View style={styles.headSide} />
            <Text size={14} color={c.label} style={styles.title}>歌词位置</Text>
            <View style={styles.headSide}>
              <TouchableOpacity
                style={[styles.closeBtn, { backgroundColor: c.fill }]}
                activeOpacity={0.7}
                onPress={() => { setVisible(false) }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="close" size={11} color={c.label2} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} bounces={false}>
            <Text size={11} color={c.label3} style={styles.groupTitle}>唱片机下方的歌词</Text>
            <View style={styles.chipRow}>
              {POSITIONS.map(item => {
                const active = item.key === position
                return (
                  <TouchableOpacity
                    key={item.key}
                    style={[styles.chip, {
                      backgroundColor: active ? c.accentSoft : 'transparent',
                      borderColor: active ? c.accent : c.glassBorderSoft,
                    }]}
                    activeOpacity={0.7}
                    onPress={() => {
                      if (active) return
                      updateSetting({ 'playDetail.vertical.style.lyricPreviewPosition': item.key })
                    }}
                  >
                    <Text size={11.5} color={active ? c.accentText : c.label2} style={active ? styles.chipActive : undefined}>
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            <Text size={10.5} color={c.label3} style={styles.note}>
              「居中」是默认位置，靠上更贴近唱片、靠下更靠近控制区；下面的偏移可以做任意微调。
            </Text>

            <ParamRow
              label="上下偏移"
              value={offset}
              min={-120}
              max={120}
              step={2}
              onChange={setOffset}
              format={v => `${v > 0 ? '+' : ''}${v}`}
            />
            <ParamRow
              label="字号"
              value={fontSize}
              min={10}
              max={24}
              step={1}
              onChange={v => { updateSetting({ 'playDetail.vertical.style.lyricPreviewFontSize': v }) }}
              format={v => `${v}`}
            />

            <TouchableOpacity style={[styles.resetBtn, { borderColor: c.glassBorderSoft }]} activeOpacity={0.7} onPress={handleReset}>
              <Icon name="available_updates" size={12} color={c.label2} />
              <Text size={12} color={c.label2} style={styles.resetText}>恢复默认</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
})

const styles = createStyle({
  host: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 10,
    paddingBottom: 12,
  },
  sheet: {
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 7,
    paddingBottom: 1,
  },
  grabber: {
    width: 32,
    height: 4,
    borderRadius: 2,
    opacity: 0.5,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 4,
  },
  headSide: {
    width: 36,
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
  },
  closeBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 18,
  },
  groupTitle: {
    fontWeight: '700',
    letterSpacing: 0.6,
    paddingTop: 8,
    paddingBottom: 8,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    fontWeight: '700',
  },
  note: {
    lineHeight: 16,
    paddingTop: 8,
  },
  paramRow: {
    paddingTop: 12,
  },
  paramHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  paramLabel: {
    fontWeight: '600',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sliderWrap: {
    flex: 1,
  },
  stepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: {
    fontWeight: '700',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  resetText: {
    fontWeight: '600',
  },
})
