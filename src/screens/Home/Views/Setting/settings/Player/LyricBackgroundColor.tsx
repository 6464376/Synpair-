import { memo, useMemo } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import SubTitle from '../../components/SubTitle'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'

type LyricBackgroundColor = LX.AppSetting['playDetail.lyricBackgroundColor']

const setLyricBackgroundColor = (value: LyricBackgroundColor) => {
  updateSetting({ 'playDetail.lyricBackgroundColor': value })
}

/**
 * 全屏歌词「无背景」时的底色：主题色（跟随软件主题背景）或白色，二选一。
 */
export default memo(() => {
  const c = useParallaxColors()
  const value = useSettingValue('playDetail.lyricBackgroundColor')

  const list = useMemo(() => {
    return [
      { id: 'theme', name: '主题色' },
      { id: 'white', name: '白色' },
    ] as const
  }, [])

  return (
    <SubTitle title="全屏歌词底色">
      <View style={styles.list}>
        {list.map(({ id, name }) => {
          const active = value === id
          return (
            <TouchableOpacity
              key={id}
              style={[styles.chip, {
                backgroundColor: active ? c.accentSoft : c.fill,
                borderColor: active ? c.accent : c.glassBorderSoft,
              }]}
              activeOpacity={0.7}
              onPress={() => { setLyricBackgroundColor(id) }}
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
