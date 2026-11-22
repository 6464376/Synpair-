import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, TouchableOpacity, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { type SearchType } from '@/store/search/state'
import { useI18n } from '@/lang'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { getSearchSetting } from '@/utils/data'

const SEARCH_TYPE_LIST = [
  'music',
  'songlist',
] as const

export default () => {
  const t = useI18n()
  const c = useParallaxColors()
  const [type, setType] = useState<SearchType>('music')

  useEffect(() => {
    void getSearchSetting().then(info => {
      setType(info.type)
    })
  }, [])

  const list = useMemo(() => {
    return SEARCH_TYPE_LIST.map(type => ({ label: t(`search_type_${type}`), id: type }))
  }, [t])

  const handleTypeChange = (nextType: SearchType) => {
    if (nextType === type) return
    setType(nextType)
    global.app_event.searchTypeChanged(nextType)
  }

  return (
    <View style={[styles.segment, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
      {
        list.map(item => {
          const active = type === item.id
          return (
            <TouchableOpacity
              key={item.id}
              style={[styles.item, active ? { backgroundColor: c.accentSoft } : null]}
              onPress={() => { handleTypeChange(item.id) }}
              activeOpacity={0.7}
            >
              <Text size={12} color={active ? c.accentText : c.label2} style={active ? styles.itemActive : undefined}>{item.label}</Text>
            </TouchableOpacity>
          )
        })
      }
    </View>
  )
}

const styles = createStyle({
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    gap: 2,
  },
  item: {
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemActive: {
    fontWeight: '700',
  },
})
