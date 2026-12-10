import { memo, useMemo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'
import { setTheme } from '@/core/theme'

type UiStyle = LX.AppSetting['ui.style']

const setUiStyle = (style: UiStyle) => {
  updateSetting({
    'ui.style': style,
    // 界面二：播放页用大封面（Apple Music 风格）；界面一：恢复唱片机
    'player.playStyle': style === 'apple' ? 'cover' : 'vinyl',
  })
  // 界面风格与主题色联动：界面二用 Apple Music 红色主题，界面一用品牌蓝主题
  setTheme(style === 'apple' ? 'apple' : 'green')
}

export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const uiStyle = useSettingValue('ui.style')

  const list = useMemo(() => {
    return [
      { id: 'synpair', name: t('setting_basic_ui_style_synpair') },
      { id: 'apple', name: t('setting_basic_ui_style_apple') },
    ] as const
  }, [t])

  return (
    <SubTitle title={t('setting_basic_ui_style')}>
      <View style={styles.list}>
        {list.map(({ id, name }) => {
          const active = uiStyle === id
          return (
            <TouchableOpacity
              key={id}
              style={[styles.chip, {
                backgroundColor: active ? c.accentSoft : c.fill,
                borderColor: active ? c.accent : c.glassBorderSoft,
              }]}
              activeOpacity={0.7}
              onPress={() => { setUiStyle(id) }}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={name}
            >
              <Text size={12} color={active ? c.accentText : c.label2} style={active ? styles.chipTextActive : undefined} numberOfLines={1}>
                {name}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>
    </SubTitle>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
  },
  chip: {
    height: 32,
    paddingHorizontal: 15,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTextActive: {
    fontWeight: '700',
  },
})
