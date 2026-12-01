import { memo, useMemo } from 'react'

import { StyleSheet, TouchableOpacity, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { useI18n } from '@/lang'
import { updateSetting } from '@/core/common'

type PlayBarStyle = LX.AppSetting['common.playBarStyle']

const setPlayBarStyle = (style: PlayBarStyle) => {
  updateSetting({ 'common.playBarStyle': style })
}

export default memo(() => {
  const t = useI18n()
  const c = useParallaxColors()
  const playBarStyle = useSettingValue('common.playBarStyle')

  const list = useMemo(() => {
    return [
      { id: 'capsule', name: t('setting_basic_play_bar_style_capsule') },
      { id: 'progress', name: t('setting_basic_play_bar_style_progress') },
      { id: 'card', name: t('setting_basic_play_bar_style_card') },
      { id: 'minimal', name: t('setting_basic_play_bar_style_minimal') },
      { id: 'wave', name: t('setting_basic_play_bar_style_wave') },
      { id: 'lyric', name: t('setting_basic_play_bar_style_lyric') },
      { id: 'compact', name: t('setting_basic_play_bar_style_compact') },
      { id: 'pill', name: t('setting_basic_play_bar_style_pill') },
    ] as const
  }, [t])

  return (
    <SubTitle title={t('setting_basic_play_bar_style')}>
      {/* 播放条样式改成一排胶囊，选中高亮，比 8 个 checkbox 更紧凑、一眼能扫全 */}
      <View style={styles.list}>
        {list.map(({ id, name }) => {
          const active = playBarStyle === id
          return (
            <TouchableOpacity
              key={id}
              style={[styles.chip, {
                backgroundColor: active ? c.accentSoft : c.fill,
                borderColor: active ? c.accent : c.glassBorderSoft,
              }]}
              activeOpacity={0.7}
              onPress={() => { setPlayBarStyle(id) }}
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
    height: 30,
    paddingHorizontal: 13,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTextActive: {
    fontWeight: '700',
  },
})
