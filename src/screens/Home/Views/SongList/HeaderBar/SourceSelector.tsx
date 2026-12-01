import { forwardRef, useImperativeHandle, useRef } from 'react'
import { StyleSheet, View, type ViewStyle } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import SourceSelector, {
  type SourceSelectorType as _SourceSelectorType,
  type SourceSelectorProps as _SourceSelectorProps,
} from '@/components/SourceSelector'
import songlistState, { type Source, type InitState } from '@/store/songlist/state'

type Sources = Readonly<InitState['sources']>
type SourceSelectorCommonProps = _SourceSelectorProps<Sources>
type SourceSelectorCommonType = _SourceSelectorType<Sources>

export interface SourceSelectorProps {
  onSourceChange: SourceSelectorCommonProps['onSourceChange']
  style?: ViewStyle
  /** 展开成一排可点的音源胶囊（现在就听用这个，少一次下拉选择） */
  expandable?: boolean
}

export interface SourceSelectorType {
  setSource: (source: Source) => void
}

/** 歌单音源选择：包成胶囊，替换洛雪原生的裸文字下拉 */
export default forwardRef<SourceSelectorType, SourceSelectorProps>(({ style, onSourceChange, expandable }, ref) => {
  const sourceSelectorRef = useRef<SourceSelectorCommonType>(null)
  const c = useParallaxColors()

  useImperativeHandle(ref, () => ({
    setSource(source) {
      sourceSelectorRef.current?.setSourceList(songlistState.sources, source)
    },
  }), [])


  return (
    <View style={StyleSheet.compose(styles.selector, style)}>
      <View style={[expandable ? styles.plain : styles.pill, { backgroundColor: c.glassCard, borderColor: c.glassBorderSoft }]}>
        <SourceSelector
          ref={sourceSelectorRef}
          onSourceChange={onSourceChange}
          center
          expandable={expandable}
          fontSize={12.5}
        />
      </View>
    </View>
  )
})

const styles = createStyle({
  selector: {
    flexShrink: 0,
  },
  pill: {
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  plain: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'center',
  },
})
