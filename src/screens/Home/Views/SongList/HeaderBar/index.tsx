import { forwardRef, useImperativeHandle, useRef } from 'react'
import { View } from 'react-native'

import SortTab, { type SortTabProps, type SortTabType } from './SortTab'
import { createStyle } from '@/utils/tools'
import SourceSelector, {
  type SourceSelectorType,
  type SourceSelectorProps,
} from './SourceSelector'
import { type Source } from '@/store/songlist/state'
import Tag, { type TagType, type TagProps } from './Tag'
import OpenList, { type OpenListType } from './OpenList'

export interface HeaderBarProps {
  onSortChange: SortTabProps['onSortChange']
  onTagChange: TagProps['onTagChange']
  onSourceChange: SourceSelectorProps['onSourceChange']
}

export interface HeaderBarType {
  setSource: (source: Source, sortId: string, tagName: string, tagId: string) => void
}


export default forwardRef<HeaderBarType, HeaderBarProps>(({ onSortChange, onTagChange, onSourceChange }, ref) => {
  const sortTabRef = useRef<SortTabType>(null)
  const tagRef = useRef<TagType>(null)
  const openListRef = useRef<OpenListType>(null)
  const sourceSelectorRef = useRef<SourceSelectorType>(null)

  useImperativeHandle(ref, () => ({
    setSource(source, sortId, tagName, tagId) {
      sortTabRef.current?.setSource(source, sortId)
      tagRef.current?.setSelectedTagInfo(source, tagName, tagId)
      sourceSelectorRef.current?.setSource(source)
      openListRef.current?.setInfo(source)
    },
  }), [])


  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.sortWrap}>
          <SortTab ref={sortTabRef} onSortChange={onSortChange} />
        </View>
        <OpenList ref={openListRef} />
      </View>
      <View style={styles.row2}>
        <Tag ref={tagRef} onTagChange={onTagChange} />
      </View>
      {/* 音源单独一行、直接铺开：点一下就能换平台，不用再点开下拉 */}
      <View style={styles.sourceRow}>
        <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} expandable />
      </View>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    paddingTop: 2,
    paddingBottom: 6,
    zIndex: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 15,
    paddingRight: 15,
  },
  sortWrap: {
    flex: 1,
    flexShrink: 1,
  },
  sourceRow: {
    paddingHorizontal: 15,
    paddingTop: 8,
  },
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingTop: 8,
  },
})
