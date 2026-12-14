import { useState } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'

import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useMyList } from '@/store/list/hook'
import ListItem from './ListItem'
import CreateUserList from './CreateUserList'
import { useParallaxColors } from '@/theme/parallaxColors'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'

const styles = createStyle({
  list: {
    paddingHorizontal: 16,
    paddingBottom: 20,
    gap: 8,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  createIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    flex: 1,
    fontWeight: '600',
  },
})

const CreateListRow = () => {
  const [isEdit, setEdit] = useState(false)
  const c = useParallaxColors()
  const t = useI18n()

  return (
    <>
      <TouchableOpacity
        style={[styles.createRow, { borderColor: c.glassBorderSoft, backgroundColor: c.fill }]}
        activeOpacity={0.6}
        onPress={() => { setEdit(true) }}
      >
        <View style={[styles.createIconWrap, { backgroundColor: c.accentSoft }]}>
          <Icon name="add_folder" size={14} color={c.accentText} />
        </View>
        <Text size={13.5} color={c.accentText} style={styles.createText}>{t('list_create')}</Text>
      </TouchableOpacity>
      {isEdit ? <CreateUserList isEdit={isEdit} onHide={() => { setEdit(false) }} /> : null}
    </>
  )
}

export default ({ musicInfo, onPress }: {
  musicInfo: LX.Music.MusicInfo
  onPress: (listInfo: LX.List.MyListInfo) => void
}) => {
  const allList = useMyList()

  return (
    <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
      <View style={styles.list} onStartShouldSetResponder={() => true}>
        { allList.map(info => <ListItem key={info.id} listInfo={info} musicInfo={musicInfo} onPress={onPress} />) }
        <CreateListRow />
      </View>
    </ScrollView>
  )
}
