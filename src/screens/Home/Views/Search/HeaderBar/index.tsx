import { useRef, useState, forwardRef, useImperativeHandle } from 'react'
import { StyleSheet, View } from 'react-native'

import SearchInput, { type SearchInputType, type SearchInputProps } from './SearchInput'
import SearchTypeSelector from '../SearchTypeSelector'
import SourceSegment from '@/components/common/SourceSegment'
import { useSourceListI18n } from '@/components/SourceSelector'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { type Source as MusicSource } from '@/store/search/music/state'
import { type Source as SonglistSource } from '@/store/search/songlist/state'

type Sources = Readonly<Array<MusicSource | SonglistSource>>

export interface HeaderBarProps {
  onSourceChange: (source: Sources[number]) => void
  onSearch: SearchInputProps['onSubmit']
}

export interface HeaderBarType {
  setSourceList: (list: Sources, activeSource: Sources[number]) => void
  setText: SearchInputType['setText']
  blur: SearchInputType['blur']
}


export default forwardRef<HeaderBarType, HeaderBarProps>(({ onSourceChange, onSearch }, ref) => {
  const searchInputRef = useRef<SearchInputType>(null)
  const c = useParallaxColors()
  const [list, setList] = useState<Sources>([] as unknown as Sources)
  const [source, setSource] = useState<Sources[number]>('kw')

  const sourceList = useSourceListI18n(list)

  useImperativeHandle(ref, () => ({
    setSourceList(list, source) {
      setList(list)
      setSource(source)
    },
    setText(text) {
      searchInputRef.current?.setText(text)
    },
    blur() {
      searchInputRef.current?.blur()
    },
  }), [])


  return (
    <View style={styles.wrap}>
      {/* 第一行：整条搜索框，页面上只有它一个焦点 */}
      <View style={[styles.searchBox, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <Icon name="search-2" size={16} color={c.label3} />
        <SearchInput
          ref={searchInputRef}
          style={styles.input}
          onChangeText={() => {}}
          onSubmit={text => { onSearch(text) }}
          onBlur={() => {}}
          onTouchStart={() => {}}
        />
      </View>
      {/* 第二行：类型分段（左，固定）+ 音源分段控件（右，均分、一眼看全、点一下切换） */}
      <View style={styles.optionsRow}>
        <SearchTypeSelector />
        <View style={styles.selectorPill}>
          <SourceSegment
            items={sourceList}
            active={String(source)}
            onChange={action => {
              // 同步本地 source，否则 active 不更新、滑块不会跟随点击移动
              setSource(action as Sources[number])
              onSourceChange(action as Sources[number])
            }}
            horizontalPadding={0}
            fontSize={12}
            height={28}
            style={styles.segment}
          />
        </View>
      </View>
    </View>
  )
})

const styles = createStyle({
  wrap: {
    paddingHorizontal: 15,
    paddingTop: 0,
    paddingBottom: 10,
    gap: 10,
    zIndex: 2,
  },
  searchBox: {
    height: 46,
    borderRadius: 23,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 15,
    paddingRight: 8,
  },
  input: {
    height: 44,
    paddingLeft: 0,
  },
  optionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  selectorPill: {
    flex: 1,
    justifyContent: 'center',
  },
  segment: {
    paddingTop: 0,
    paddingBottom: 0,
  },
})
