import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { TouchableOpacity, View } from 'react-native'
import { type Source, type InitState } from '@/store/hotSearch/state'
import { getList } from '@/core/hotSearch'
import Text from '@/components/common/Text'
import { useParallaxColors } from '@/theme/parallaxColors'
import { createStyle } from '@/utils/tools'
import { useI18n } from '@/lang'


interface ListProps {
  onSearch: (keyword: string) => void
}
export interface HotSearchType {
  show: (source: Source) => void
}


export type List = NonNullable<InitState['sourceList'][keyof InitState['sourceList']]>

/** 只展示前 10 条：热搜是“看看现在流行什么”，铺满整页反而没法看 */
const TOP_LIMIT = 10

export default forwardRef<HotSearchType, ListProps>((props, ref) => {
  const [list, setList] = useState<List>([])
  const t = useI18n()
  const c = useParallaxColors()

  const isUnmountedRef = useRef(false)
  useEffect(() => {
    isUnmountedRef.current = false
    return () => {
      isUnmountedRef.current = true
    }
  }, [])

  useImperativeHandle(ref, () => ({
    show(source) {
      void getList(source).then((list) => {
        if (isUnmountedRef.current) return
        setList(list)
      })
    },
  }), [])

  if (!list.length) return null

  return (
    <View>
      <View style={styles.head}>
        <Text size={15} color={c.label} style={styles.title}>{t('search_hot_search')}</Text>
        <Text size={11} color={c.label3} style={styles.tip}>点击直接搜索</Text>
      </View>
      <View style={styles.grid}>
        {list.slice(0, TOP_LIMIT).map((keyword, index) => (
          <TouchableOpacity
            key={keyword}
            style={styles.row}
            activeOpacity={0.55}
            onPress={() => { props.onSearch(keyword) }}
          >
            <Text
              size={12.5}
              color={index < 3 ? c.accentText : c.label3}
              style={index < 3 ? styles.rankTop : styles.rank}
            >{index + 1}</Text>
            <Text size={13} color={c.label} style={styles.word} numberOfLines={1}>{keyword}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  )
})


const styles = createStyle({
  head: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 18,
    paddingBottom: 8,
  },
  title: {
    flex: 1,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  tip: {
    paddingBottom: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  row: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
    paddingRight: 10,
    gap: 9,
  },
  rank: {
    width: 16,
    textAlign: 'center',
    fontWeight: '700',
  },
  rankTop: {
    width: 16,
    textAlign: 'center',
    fontWeight: '800',
  },
  word: {
    flex: 1,
    fontWeight: '500',
  },
})
