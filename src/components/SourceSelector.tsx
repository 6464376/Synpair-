import { forwardRef, type Ref, useImperativeHandle, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native'

import DorpDownMenu, { type DorpDownMenuProps as _DorpDownMenuProps } from '@/components/common/DorpDownMenu'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useI18n } from '@/lang'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'

type Sources = Readonly<Array<LX.OnlineSource | 'all'>>

export interface SourceSelectorProps<S extends Sources> {
  fontSize?: number
  center?: _DorpDownMenuProps<any>['center']
  onSourceChange: (source: S[number]) => void
  /**
   * 展开模式：不再弹下拉菜单，而是把音源直接铺成一排可点的胶囊。
   * 搜索页和「现在就听」右上角用它，少一次「点开菜单 → 再选」。
   */
  expandable?: boolean
  /**
   * 展开模式下是否「始终展开」：胶囊常驻显示，点一下直接切换，
   * 不用先点开再选。搜索页用它，切换平台一步到位。
   */
  alwaysOpen?: boolean
}

export interface SourceSelectorType<S extends Sources> {
  setSourceList: (list: S, activeSource: S[number]) => void
}

export const useSourceListI18n = (list: Sources) => {
  // 固定显示音源原名：不再提供「别名 / 原名」切换
  const sourceNameType = 'real'
  const t = useI18n()
  return useMemo(() => {
    return list.map(s => ({ label: t(`source_${sourceNameType}_${s}`), action: s }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, t])
}

const Component = <S extends Sources>({ fontSize = 15, center, onSourceChange, expandable, alwaysOpen }: SourceSelectorProps<S>, ref: Ref<SourceSelectorType<S>>) => {
  // 固定显示音源原名：不再提供「别名 / 原名」切换
  const sourceNameType = 'real'
  const [list, setList] = useState([] as unknown as S)
  const [source, setSource] = useState<S[number]>('kw')
  const [open, setOpen] = useState(!!alwaysOpen)
  const t = useI18n()
  const c = useParallaxColors()

  useImperativeHandle(ref, () => ({
    setSourceList(list, activeSource) {
      setList(list)
      setSource(activeSource)
    },
  }), [])

  const sourceList_t = useSourceListI18n(list)

  type DorpDownMenuProps = _DorpDownMenuProps<typeof sourceList_t>

  const handleChangeSource: DorpDownMenuProps['onPress'] = ({ action }) => {
    onSourceChange(action)
    setSource(action)
    setOpen(false)
  }

  if (expandable) {
    return (
      <View style={styles.expandWrap}>
        {/* alwaysOpen：胶囊常驻展开，不显示可收起的头部；否则保留「当前音源 + 展开箭头」 */}
        {!alwaysOpen
          ? (
              <TouchableOpacity
                style={styles.expandHead}
                activeOpacity={0.65}
                onPress={() => { setOpen(v => !v) }}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                accessibilityLabel="选择音乐来源"
              >
                <Text size={fontSize} color={c.label2} numberOfLines={1}>
                  {t(`source_${sourceNameType}_${source}`)}
                </Text>
                <Icon
                  name="chevron-right"
                  size={11}
                  color={c.label3}
                  style={open ? styles.chevronOpen : undefined}
                />
              </TouchableOpacity>
            )
          : null}
        {(alwaysOpen || open)
          ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
                keyboardShouldPersistTaps="always"
              >
                {sourceList_t.map(item => {
                  const active = item.action === source
                  return (
                    <TouchableOpacity
                      key={String(item.action)}
                      style={[styles.chip, {
                        backgroundColor: active ? c.accentSoft : c.fill,
                        borderColor: active ? c.accent : 'transparent',
                      }]}
                      activeOpacity={0.7}
                      onPress={() => { handleChangeSource(item) }}
                    >
                      <Text size={12} color={active ? c.accentText : c.label2} style={active ? styles.chipTextActive : undefined}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            )
          : null}
      </View>
    )
  }

  return (
    <DorpDownMenu
      menus={sourceList_t}
      center={center}
      onPress={handleChangeSource}
      fontSize={fontSize}
      activeId={source}
    >
      <View style={styles.sourceMenu}>
        <Text style={{ textAlign: center ? 'center' : 'left' }} numberOfLines={1} size={fontSize}>{t(`source_${sourceNameType}_${source}`)}</Text>
      </View>
    </DorpDownMenu>
  )
}

export default forwardRef(Component) as <S extends Sources>(p: SourceSelectorProps<S> & { ref?: Ref<SourceSelectorType<S>> }) => JSX.Element | null


const styles = createStyle({
  sourceMenu: {
    height: '100%',
    justifyContent: 'center',
    // paddingTop: 12,
    // paddingBottom: 12,
    paddingLeft: 15,
    paddingRight: 15,
    // backgroundColor: '#ccc',

  },
  expandWrap: {
    flexShrink: 0,
  },
  expandHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    height: 32,
  },
  chevronOpen: {
    transform: [{ rotate: '90deg' }],
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 2,
    paddingVertical: 2,
  },
  chip: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipTextActive: {
    fontWeight: '700',
  },
})
