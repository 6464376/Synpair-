import { memo, useCallback } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { createStyle } from '@/utils/tools'
import { refreshWidgetButtons } from '@/utils/nativeModules/nowPlayingWidget'

interface ActionMeta {
  key: string
  label: string
  icon: string
  rotate?: string
}

const ACTIONS: ActionMeta[] = [
  { key: 'prev', label: '上一首', icon: 'prevMusic' },
  { key: 'next', label: '下一首', icon: 'nextMusic' },
  { key: 'rewind', label: '快退 15 秒', icon: 'back-2' },
  { key: 'forward', label: '快进 15 秒', icon: 'back-2', rotate: '180deg' },
  { key: 'stop', label: '停止', icon: 'full_stop' },
]

interface ThemeOption {
  key: LX.AppSetting['common.widgetTheme']
  label: string
  desc: string
}

const THEME_OPTIONS: ThemeOption[] = [
  { key: 'auto', label: '奶油渐变', desc: '粉到蓝的贴纸底色（推荐）' },
  { key: 'light', label: '纯白', desc: '干净的白色卡片' },
  { key: 'dark', label: '深色', desc: '深紫玻璃，夜间不刺眼' },
]

/** 单个按钮功能选择行 */
const ActionPicker = ({ title, value, onChange, side }: {
  title: string
  value: string
  onChange: (key: string) => void
  side: 'left' | 'right'
}) => {
  const c = useParallaxColors()
  return (
    <View style={styles.pickerBlock}>
      <Text size={13} color={c.label2} style={styles.pickerLabel}>{title}</Text>
      <View style={styles.pickerChips}>
        {ACTIONS.map(item => {
          const active = value === item.key
          return (
            <TouchableOpacity
              key={item.key}
              activeOpacity={0.6}
              style={[
                styles.chip,
                { backgroundColor: active ? c.accent : c.fill2, borderColor: active ? 'transparent' : c.glassBorderSoft },
              ]}
              onPress={() => { onChange(item.key) }}
            >
              <Icon
                name={item.icon}
                size={13}
                color={active ? c.accentText : c.label2}
                style={item.rotate ? { transform: [{ rotate: item.rotate }] } : undefined}
              />
              <Text size={11} color={active ? c.accentText : c.label2} style={styles.chipText}>{item.label}</Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </View>
  )
}

/**
 * 桌面小组件设置
 * - 左 / 右按钮功能自定义（中间固定为播放 / 暂停）
 * - 是否显示专辑封面
 * - 背景样式（跟随封面 / 深色 / 浅色）
 */
export default memo(() => {
  const c = useParallaxColors()
  const left = useSettingValue('common.widgetLeftAction')
  const right = useSettingValue('common.widgetRightAction')
  const showCover = useSettingValue('common.widgetShowCover')
  const theme = useSettingValue('common.widgetTheme')

  const setLeft = useCallback((key: string) => {
    updateSetting({ 'common.widgetLeftAction': key })
    refreshWidgetButtons()
  }, [])
  const setRight = useCallback((key: string) => {
    updateSetting({ 'common.widgetRightAction': key })
    refreshWidgetButtons()
  }, [])
  const toggleCover = useCallback(() => {
    updateSetting({ 'common.widgetShowCover': !showCover })
    refreshWidgetButtons()
  }, [showCover])
  const setTheme = useCallback((key: LX.AppSetting['common.widgetTheme']) => {
    updateSetting({ 'common.widgetTheme': key })
    refreshWidgetButtons()
  }, [])

  return (
    <View style={styles.container}>
      <View style={styles.head}>
        <Text size={15} color={c.label} style={styles.headTitle}>按钮</Text>
        <Text size={11.5} color={c.label3} style={styles.headSub}>
          组件右侧是「左 · 播放/暂停 · 右」三个圆键，中间固定，左右两键可以自定义。
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <ActionPicker title="左按钮" value={String(left ?? 'prev')} onChange={setLeft} side="left" />
        <View style={[styles.divider, { backgroundColor: c.separator }]} />
        <ActionPicker title="右按钮" value={String(right ?? 'next')} onChange={setRight} side="right" />
      </View>

      <View style={[styles.head, { paddingTop: 18 }]}>
        <Text size={15} color={c.label} style={styles.headTitle}>外观</Text>
        <Text size={11.5} color={c.label3} style={styles.headSub}>封面与背景样式。</Text>
      </View>

      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <View style={styles.switchRow}>
          <View style={styles.rowText}>
            <Text size={14} color={c.label} style={styles.rowLabel}>显示专辑封面</Text>
            <Text size={10.5} color={c.label3}>在组件左侧显示当前歌曲的封面图</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.6}
            onPress={toggleCover}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="显示封面"
          >
            <View style={[styles.switchTrack, { backgroundColor: showCover ? c.accent : c.fill2 }]}>
              <View style={[styles.switchThumb, { marginLeft: showCover ? 18 : 0 }]} />
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        {THEME_OPTIONS.map((opt, index) => (
          <TouchableOpacity
            key={opt.key}
            activeOpacity={0.6}
            style={[styles.row, index > 0 ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.separator } : null]}
            onPress={() => { setTheme(opt.key) }}
          >
            <View style={styles.rowText}>
              <Text size={14} color={c.label} style={styles.rowLabel}>{opt.label}</Text>
              <Text size={10.5} color={c.label3} numberOfLines={1}>{opt.desc}</Text>
            </View>
            <Icon name={theme === opt.key ? 'checkbox-marked' : 'checkbox-blank-outline'} size={18} color={theme === opt.key ? c.accentText : c.label3} />
          </TouchableOpacity>
        ))}
      </View>

      <Text size={10.5} color={c.label3} style={styles.footnote}>
        按钮功能修改后立即生效；封面和背景样式修改后，切一次歌或重新添加组件即可看到新外观。
      </Text>
    </View>
  )
})

const styles = createStyle({
  container: {
    paddingTop: 4,
  },
  head: {
    paddingHorizontal: 4,
    paddingBottom: 10,
  },
  headTitle: {
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headSub: {
    marginTop: 3,
    lineHeight: 16,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  pickerBlock: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  pickerLabel: {
    fontWeight: '600',
    marginBottom: 8,
  },
  pickerChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  chipText: {
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  switchTrack: {
    width: 40,
    height: 22,
    borderRadius: 11,
    padding: 2,
  },
  switchThumb: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
  },
  footnote: {
    paddingHorizontal: 4,
    paddingTop: 12,
    lineHeight: 15,
  },
})
