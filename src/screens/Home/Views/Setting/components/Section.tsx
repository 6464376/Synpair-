import { Children, memo, useMemo } from 'react'
import { View } from 'react-native'

import { createStyle } from '@/utils/tools'
import { useParallaxColors } from '@/theme/parallaxColors'
import Text from '@/components/common/Text'
import InsetContext from '@/components/common/InsetContext'
import { useTheme } from '@/store/theme/hook'
import { accentForIndex, solidCardColor } from '@/theme/cardColors'


interface Props {
  /** 卡片上方的分组标题，传空字符串则不显示 */
  title: string
  /** @deprecated 兼容旧调用点：现在一律全部展开，不再折叠 */
  collapsible?: boolean
  /** @deprecated 兼容旧调用点：现在一律全部展开 */
  defaultCollapsed?: boolean
  children: React.ReactNode | React.ReactNode[]
}

// 卡片之间的正常间距
const GAP = 10

/**
 * 设置二级/三级/四级页面的分组：**全部展开，不做任何折叠**。
 *
 * 之前这里是可点标题收起的手风琴堆叠 + 每张卡错峰 spring 入场动画：
 * - 折叠态把内容压成 PEEK 高的窄条，来回切很乱；
 * - 入场动画 opacity 从 0 开始 + JS 驱动 height，快速进入/滑动时
 *   卡片会整片「消失」、掉帧；
 * - 用户明确要求「二级三级四级窗口里面不要折叠，全部展开就行」。
 *
 * 现在只是纯展示：标题 + 顺序平铺的实色圆角卡片，没有 Animated、
 * 没有测量 setState、没有入场动画，滑多快都稳定。
 */
export default memo(({ title, children }: Props) => {
  const c = useParallaxColors()
  const items = useMemo(() => Children.toArray(children).filter(Boolean), [children])

  const header = title ? (
    <View style={styles.head}>
      <View style={[styles.headBar, { backgroundColor: c.accent }]} />
      <Text style={{ ...styles.title, color: c.label }} size={15}>{title}</Text>
    </View>
  ) : null

  return (
    <View style={styles.container}>
      {header}
      <View style={styles.body}>
        {items.map((child, index) => (
          <FlatCard key={index} index={index} first={index === 0}>
            {child}
          </FlatCard>
        ))}
      </View>
    </View>
  )
})

/** 单张实色卡片：无 transform、无 opacity 动画，直接平铺 */
const FlatCard = memo(({ index, first, children }: {
  index: number
  first: boolean
  children: React.ReactNode
}) => {
  const { isDark } = useTheme()
  const cardColor = solidCardColor(accentForIndex(index), isDark)

  return (
    <View style={[first ? null : { marginTop: GAP }]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: cardColor,
            borderColor: cardColor,
          },
        ]}
      >
        <InsetContext.Provider value={true}>
          {children}
        </InsetContext.Provider>
      </View>
    </View>
  )
})

const styles = createStyle({
  container: {
    marginBottom: 18,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingLeft: 8,
    paddingRight: 10,
    paddingTop: 4,
    paddingBottom: 9,
  },
  headBar: {
    width: 4,
    height: 16,
    borderRadius: 2,
  },
  title: {
    fontWeight: '800',
    letterSpacing: 0.8,
    flex: 1,
  },
  body: {},
  card: {
    borderRadius: 18,
    borderWidth: 1,
    paddingLeft: 16,
    paddingRight: 16,
    paddingTop: 6,
    paddingBottom: 6,
    overflow: 'hidden',
  },
})
