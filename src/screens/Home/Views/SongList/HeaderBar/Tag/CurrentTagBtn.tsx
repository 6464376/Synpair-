import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useI18n } from '@/lang'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { forwardRef, useImperativeHandle, useState } from 'react'
import { StyleSheet, TouchableOpacity } from 'react-native'


export interface CurrentTagBtnProps {
  onShowList: () => void
}

export interface CurrentTagBtnType {
  setCurrentTagInfo: (name: string) => void
}

export default forwardRef<CurrentTagBtnType, CurrentTagBtnProps>(({ onShowList }, ref) => {
  const t = useI18n()
  const c = useParallaxColors()
  const [name, setName] = useState('')

  useImperativeHandle(ref, () => ({
    setCurrentTagInfo(name) {
      if (!name) name = t('songlist_tag_default')
      setName(name)
    },
  }))

  return (
    <TouchableOpacity
      style={[styles.chip, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}
      onPress={onShowList}
      activeOpacity={0.65}
      accessibilityLabel="选择标签"
    >
      <Icon name="list-order" size={12} color={c.label3} />
      <Text size={12.5} color={c.label2} style={styles.text} numberOfLines={1}>{name || t('songlist_tag_default')}</Text>
      <Icon name="chevron-right" size={10} color={c.chevron} />
    </TouchableOpacity>
  )
})


const styles = createStyle({
  chip: {
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    maxWidth: 160,
  },
  text: {
    flexShrink: 1,
    fontWeight: '600',
  },
})
