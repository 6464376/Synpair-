import { forwardRef, useImperativeHandle, useState } from 'react'
import { ScrollView, View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { type Position } from './ListMenu'
import ListItem, { type ListItemProps } from './ListItem'
import { type BoardItem } from '@/store/leaderboard/state'
import { reportScroll } from '@/utils/scrollDirection'
import { useBottomScrollPadding } from '@/utils/scrollPadding'

export interface ListProps {
  onBoundChange: (listId: string) => void
  onShowMenu: (info: { listId: string, name: string, index: number }, position: Position) => void
}
export interface ListType {
  setList: (list: BoardItem[], activeId: string) => void
  hideMenu: () => void
}

export default forwardRef<ListType, ListProps>(({ onBoundChange, onShowMenu }, ref) => {
  const bottomScrollPadding = useBottomScrollPadding()
  const [activeId, setActiveId] = useState('')
  const [longPressIndex, setLongPressIndex] = useState(-1)
  const [list, setList] = useState<BoardItem[]>([])

  useImperativeHandle(ref, () => ({
    setList(list, activeId) {
      setList(list)
      setActiveId(activeId)
    },
    hideMenu() {
      setLongPressIndex(-1)
    },
  }), [])

  const handleBoundChange = (item: BoardItem) => {
    setActiveId(item.id)
    onBoundChange(item.id)
  }

  const handleShowMenu: ListItemProps['onShowMenu'] = (listId, name, index, position: Position) => {
    setLongPressIndex(index)
    onShowMenu({ listId, name, index }, position)
  }

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[styles.content, { paddingBottom: bottomScrollPadding }]}
      keyboardShouldPersistTaps={'always'}
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={e => { reportScroll(e.nativeEvent.contentOffset.y) }}
    >
      <View style={styles.grid}>
        {
          list.map((item, index) => {
            return (
              <ListItem
                key={item.id}
                item={item}
                index={index}
                longPressIndex={longPressIndex}
                activeId={activeId}
                onShowMenu={handleShowMenu}
                onBoundChange={handleBoundChange}
              />
            )
          })
        }
      </View>
    </ScrollView>
  )
})


const styles = createStyle({
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 15,
    paddingTop: 2,
    paddingBottom: 40,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
})
