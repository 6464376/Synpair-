import { View } from 'react-native'

import { type TagInfoItem } from '@/store/songlist/state'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import Text from '@/components/common/Text'
import { Chip } from '@/components/common/GlassUI'

export interface TagGroupProps {
  name: string
  list: TagInfoItem[]
  onTagChange: (name: string, id: string) => void
  activeId: string
}

export default ({ name, list, onTagChange, activeId }: TagGroupProps) => {
  const c = useParallaxColors()
  return (
    <View>
      {
        name
          ? <Text style={styles.tagTypeTitle} size={12} color={c.label3}>{name}</Text>
          : null
      }
      <View style={styles.tagTypeList}>
        {list.map(item => (
          <Chip
            key={item.id}
            label={item.name}
            active={activeId == item.id}
            onPress={() => { if (activeId != item.id) onTagChange(item.name, item.id) }}
          />
        ))}
      </View>
    </View>
  )
}

const styles = createStyle({
  tagTypeTitle: {
    marginTop: 14,
    marginBottom: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  tagTypeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
})
