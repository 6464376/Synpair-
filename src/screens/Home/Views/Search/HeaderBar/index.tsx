import { useRef, forwardRef, useImperativeHandle } from 'react'
import { StyleSheet, View } from 'react-native'

import SourceSelector, {
  type SourceSelectorType as _SourceSelectorType,
  type SourceSelectorProps as _SourceSelectorProps,
} from '@/components/SourceSelector'
import SearchInput, { type SearchInputType, type SearchInputProps } from './SearchInput'
import SearchTypeSelector from '../SearchTypeSelector'
import { createStyle } from '@/utils/tools'
import { Icon } from '@/components/common/Icon'
import { useParallaxColors } from '@/theme/parallaxColors'
import { type Source as MusicSource } from '@/store/search/music/state'
import { type Source as SonglistSource } from '@/store/search/songlist/state'

type Sources = Readonly<Array<MusicSource | SonglistSource>>
type SourceSelectorProps = _SourceSelectorProps<Sources>
type SourceSelectorType = _SourceSelectorType<Sources>

export interface HeaderBarProps {
  onSourceChange: SourceSelectorProps['onSourceChange']
  onSearch: SearchInputProps['onSubmit']
}

export interface HeaderBarType {
  setSourceList: SourceSelectorType['setSourceList']
  setText: SearchInputType['setText']
  blur: SearchInputType['blur']
}


export default forwardRef<HeaderBarType, HeaderBarProps>(({ onSourceChange, onSearch }, ref) => {
  const sourceSelectorRef = useRef<SourceSelectorType>(null)
  const searchInputRef = useRef<SearchInputType>(null)
  const c = useParallaxColors()

  useImperativeHandle(ref, () => ({
    setSourceList(list, source) {
      sourceSelectorRef.current?.setSourceList(list, source)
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
      {/* 第二行：类型分段 + 音源，一眼两件事，不额外占标题行 */}
      <View style={styles.optionsRow}>
        <SearchTypeSelector />
        <View style={{ flex: 1 }} />
        <View style={[styles.selectorPill, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
          <SourceSelector ref={sourceSelectorRef} onSourceChange={onSourceChange} center fontSize={12.5} />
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
  },
  selectorPill: {
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
  },
})
